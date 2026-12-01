"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes, scryptSync, timingSafeEqual, createHash } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const site = path.resolve(__dirname, "../SchoolFix_3(1)/SchoolFix");
const { criarServico, dadosIniciais, ErroApi } = require(path.join(site, "js/dados.js"));

const MAX_FOTO = 2 * 1024 * 1024;
const MAX_JSON = 4 * Math.ceil(MAX_FOTO / 3) + 65536;
const perfis = ["aluno", "professor", "gestor", "coordenador", "diretor"];
const tipos = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", png: "image/png" };
const rotas = [
  [/^auth\/login$/, ["POST"]], [/^auth\/logout$/, ["POST"]], [/^auth\/me$/, ["GET", "PUT"]],
  [/^auth\/me\/(contato|preferencias)$/, ["GET", "PUT"]], [/^auth\/me\/senha$/, ["PUT"]],
  [/^chamados$/, ["GET", "POST"]], [/^chamados\/estatisticas$/, ["GET"]],
  [/^chamados\/[\w-]+$/, ["GET", "DELETE"]], [/^chamados\/[\w-]+\/status$/, ["PUT"]],
  [/^chamados\/[\w-]+\/respostas$/, ["POST"]], [/^(areas|canais|usuarios\/contatos)$/, ["GET"]],
  [/^canais\/[\w-]+\/mensagens$/, ["GET", "POST"]], [/^conversas$/, ["GET", "POST"]],
  [/^conversas\/[\w-]+\/mensagens$/, ["GET", "POST"]], [/^usuarios$/, ["GET", "POST"]],
  [/^usuarios\/[\w-]+$/, ["PUT", "DELETE"]], [/^notificacoes(\/nao-lidas)?$/, ["GET"]],
  [/^notificacoes\/(ler-todas|[\w-]+\/lida)$/, ["PUT"]], [/^configuracoes$/, ["GET", "PUT"]]
];

function proteger(senha) {
  const sal = randomBytes(16).toString("hex");
  return sal + ":" + scryptSync(senha, sal, 32).toString("hex");
}
function conferir(senha, protegida) {
  const [sal, hash] = protegida.split(":");
  return typeof senha === "string" && !!hash && timingSafeEqual(scryptSync(senha, sal, 32), Buffer.from(hash, "hex"));
}
const digest = valor => createHash("sha256").update(valor).digest("hex");

function abrirBanco(arquivo, demo) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const sql = new DatabaseSync(arquivo);
  sql.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY, demo INTEGER NOT NULL, dados TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, usuario TEXT NOT NULL, expira INTEGER NOT NULL);`);
  const existente = sql.prepare("SELECT demo FROM estado WHERE id=1").get();
  if (existente && Boolean(existente.demo) !== demo) throw new Error("Use o banco correspondente ao modo escolhido.");
  if (existente) return sql;
  const db = dadosIniciais();
  if (!demo) {
    const email = process.env.SCHOOLFIX_ADMIN_EMAIL?.trim().toLowerCase();
    const senha = process.env.SCHOOLFIX_ADMIN_SENHA;
    if (!email || !senha || senha.length < 8) throw new Error("No primeiro início, informe SCHOOLFIX_ADMIN_EMAIL e SCHOOLFIX_ADMIN_SENHA (mínimo de 8 caracteres), ou use --demo para a apresentação.");
    const diretor = db.usuarios.find(u => u.perfil === "diretor");
    Object.assign(diretor, { nome: "Direção", email, senha, matricula: null });
    db.usuarios = [diretor];
    for (const chave of ["chamados", "conversas", "mensagens_canal", "mensagens_diretas", "notificacoes"]) db[chave] = [];
    for (const area of db.areas) Object.assign(area, { gestor_id: null, gestor_nome: null });
  }
  for (const u of db.usuarios) u.senha = proteger(u.senha);
  sql.prepare("INSERT INTO estado VALUES (1, ?, ?)").run(Number(demo), JSON.stringify(db));
  return sql;
}

function repositorioFotos(sql) {
  return {
    gravar(id, imagem) {
      if (typeof imagem !== "string") throw new ErroApi("Anexo inválido.", 400);
      const cab = /^data:image\/(png|jpeg|webp);base64,/.exec(imagem);
      if (!cab) throw new ErroApi("Selecione uma imagem PNG, JPEG ou WebP.", 400);
      const base64 = imagem.slice(cab[0].length);
      const bytes = Buffer.from(base64, "base64");
      if (bytes.length > MAX_FOTO) throw new ErroApi("Imagem maior que 2 MB.", 413);
      const tipo = cab[1];
      const valido = tipo === "png" ? bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a","hex"))
        : tipo === "jpeg" ? bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))
        : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
      if (!valido || bytes.toString("base64") !== base64) throw new ErroApi("Formato da imagem inválido.", 400);
      sql.prepare("INSERT INTO fotos VALUES (?, ?, ?)").run(id, tipo, bytes);
      return id;
    },
    ler(id) {
      const foto = sql.prepare("SELECT mime, bytes FROM fotos WHERE id=?").get(id);
      return foto ? "data:image/" + foto.mime + ";base64," + Buffer.from(foto.bytes).toString("base64") : null;
    },
    excluir(id) { sql.prepare("DELETE FROM fotos WHERE id=?").run(id); }
  };
}

async function corpoJson(req) {
  if (!["POST", "PUT"].includes(req.method)) return {};
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > MAX_JSON) throw new ErroApi("Arquivo ou texto muito grande.", 413);
    partes.push(parte);
  }
  if (!total) return {};
  if (!req.headers["content-type"]?.startsWith("application/json")) throw new ErroApi("Envie dados em JSON.", 415);
  try {
    const body = JSON.parse(Buffer.concat(partes).toString());
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error();
    return body;
  } catch { throw new ErroApi("JSON inválido.", 400); }
}

function validarCampos(rota, body) {
  for (const [k, v] of Object.entries(body)) {
    if (k === "imagem") continue;
    if (k === "notificacoes" && rota === "auth/me/preferencias" && v && typeof v === "object" && !Array.isArray(v)) continue;
    if (v !== null && !["boolean", "string"].includes(typeof v)) throw new ErroApi("Campo inválido.", 400);
    if (typeof v === "string" && v.length > (["descricao", "texto"].includes(k) ? 8000 : 500)) throw new ErroApi("Texto muito longo.", 400);
  }
  if (body.perfil !== undefined && !perfis.includes(body.perfil)) throw new ErroApi("Perfil inválido.", 400);
  if (rota.startsWith("usuarios") && body.senha !== undefined && (typeof body.senha !== "string" || body.senha.length < 6)) throw new ErroApi("A senha deve ter ao menos 6 caracteres.", 400);
  if (rota === "auth/me/preferencias") {
    if (body.fuso_horario) {
      try { new Intl.DateTimeFormat("pt-BR", {timeZone: body.fuso_horario}); } catch { throw new ErroApi("Fuso horário inválido.", 400); }
    }
    if (body.idioma && !["pt-BR","en-US"].includes(body.idioma)) throw new ErroApi("Idioma inválido.", 400);
  }
}

function criarServidor(arquivo, demo = false) {
  const sql = abrirBanco(arquivo, demo);
  const fotos = repositorioFotos(sql);
  const revogar = sql.prepare("DELETE FROM sessoes WHERE usuario=?");
  const credenciais = { conferir, proteger, entrar(usuario) {
    const token = randomBytes(32).toString("hex");
    sql.prepare("DELETE FROM sessoes WHERE expira <= ?").run(Date.now());
    sql.prepare("INSERT INTO sessoes VALUES (?, ?, ?)").run(digest(token), usuario, Date.now() + 12 * 3600000);
    return token;
  }};
  function atenderApi(rota, req, url, body) {
    if (rota === "health" && req.method === "GET") return {status:"ok", demonstracao: demo};
    const metodos = rotas.find(([padrao]) => padrao.test(rota))?.[1];
    if (!metodos) throw new ErroApi("Recurso não encontrado.", 404);
    if (!metodos.includes(req.method)) throw new ErroApi("Método não permitido.", 405);
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || "")?.[1];
    const sessao = token && sql.prepare("SELECT usuario FROM sessoes WHERE hash=? AND expira>?").get(digest(token), Date.now());
    if (rota !== "auth/login" && !sessao) throw new ErroApi("Faça login novamente.", 401);
    if (rota === "auth/logout") { sql.prepare("DELETE FROM sessoes WHERE hash=?").run(digest(token)); return null; }
    validarCampos(rota, body);
    // A leitura, a modificação, o anexo e as notificações formam uma única transação.
    sql.exec("BEGIN IMMEDIATE");
    try {
      const db = JSON.parse(sql.prepare("SELECT dados FROM estado WHERE id=1").get().dados);
      let alterado = false;
      const tratar = criarServico(db, () => { alterado = true; }, credenciais, fotos);
      const valor = tratar(req.method, url.pathname + url.search, body, sessao?.usuario);
      if (alterado) sql.prepare("UPDATE estado SET dados=? WHERE id=1").run(JSON.stringify(db));
      if (rota === "auth/me/senha") sql.prepare("DELETE FROM sessoes WHERE usuario=? AND hash<>?").run(sessao.usuario,digest(token));
      if (rota.startsWith("usuarios/") && (req.method === "DELETE" || body.ativo === false || body.senha || body.perfil)) {
        const alvo = rota.split("/")[1];
        if (alvo !== sessao.usuario) revogar.run(alvo);
      }
      sql.exec("COMMIT"); return valor;
    } catch (e) { sql.exec("ROLLBACK"); throw e; }
  }
  const servidor = http.createServer(async (req, res) => {
    const json = (status, obj) => {res.writeHead(status, {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(obj == null ? undefined : JSON.stringify(obj));};
    res.setHeader("X-Content-Type-Options","nosniff");
    try {
      const url = new URL(req.url, "http://schoolfix.local");
      if (url.pathname.startsWith("/api/")) {
        const valor = atenderApi(url.pathname.slice(5), req, url, await corpoJson(req));
        return json(valor == null ? 204 : 200, valor);
      }
      if (!["GET","HEAD"].includes(req.method)) return json(405,{erro:"Método não permitido."});
      const nome = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      if (!/^(index\.html|(aluno|professor|gestor|diretor)\/[\w-]+\.html|(js|css|imagens|recursos\/(bibliotecas|fontes|icones))\/[\w.-]+)$/.test(nome)) return json(404,{erro:"Página não encontrada."});
      const arquivo = path.join(site, nome);
      const mime = tipos[path.extname(arquivo).slice(1)];
      if (!mime || !fs.existsSync(arquivo)) return json(404,{erro:"Arquivo não encontrado."});
      res.writeHead(200, {"Content-Type":mime});
      if (req.method === "HEAD") return res.end();
      const stream=fs.createReadStream(arquivo);stream.on("error",()=>res.destroy());stream.pipe(res);
    } catch(e) {
      if (!(e instanceof ErroApi)) console.error(e);
      json(e instanceof ErroApi ? e.status : 500, {erro:e instanceof ErroApi ? e.message : "Falha ao processar a solicitação."});
    }
  });
  servidor.on("close", () => sql.close());
  return servidor;
}

if (require.main === module) {
  const demo = process.argv.includes("--demo");
  const arquivo = process.env.SCHOOLFIX_DB || path.join(__dirname, "../var", demo ? "demo.sqlite" : "schoolfix.sqlite");
  const port = Number(process.env.PORT || 3000);
  criarServidor(arquivo, demo).listen(port, process.env.HOST || "0.0.0.0", () => console.log("SchoolFix na porta " + port));
}
module.exports = { criarServidor };
