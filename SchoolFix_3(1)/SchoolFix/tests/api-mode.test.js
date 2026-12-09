const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
function storage(values = {}) {
  return {
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => { values[key] = String(value); },
    removeItem: (key) => { delete values[key]; },
  };
}

function navegador({ search = "", local = {}, Relogio = Date } = {}) {
  const chamadas = [];
  const window = {
    location: { protocol: "https:", hostname: "schoolfix.test", search, pathname: "/index.html" },
    sessionStorage: storage(),
  };
  const contexto = {
    Date: Relogio,
    window,
    localStorage: storage(local),
    sessionStorage: window.sessionStorage,
    document: { addEventListener() {} },
    URLSearchParams,
    FormData,
    setTimeout,
    console,
    fetch: async (url, options) => {
      chamadas.push({ url, options });
      return { status: 200, ok: true, json: async () => [{ id: "remote-report" }] };
    },
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(path.join(root, "js/dados.js"), "utf8"), contexto);
  vm.runInContext(fs.readFileSync(path.join(root, "js/app.js"), "utf8"), contexto);
  return { window, chamadas };
}

test("postagem com foto respeita a área dos gestores e mantém o anonimato", async () => {
  const browser = navegador({ search: "?demo=1" });
  assert.equal(browser.window.API_DEMO.ativo, true);
  const login = await browser.window.apiFetch("/api/auth/login", {
    method: "POST",
    body: { email: "aluno@schoolfix.com", senha: "123456" },
  });
  browser.window.setToken(login.access_token);
  const imagem = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jUx8AAAAASUVORK5CYII=";
  const criada = await browser.window.apiFetch("/api/chamados", {
    method: "POST",
    body: {
      titulo: "Sugestão de teste",
      descricao: "Uma proposta para validar a publicação.",
      tipo: "sugestao",
      categoria: "Infraestrutura",
      prioridade: "media",
      imagem,
      anonimo: true,
    },
  });
  assert.equal(criada.tem_imagem, true);
  assert.equal(criada.tipo, "sugestao");
  const perfis = [
    "demo-u-aluno", "demo-u-aluna", "demo-u-prof", "demo-u-ginfra",
    "demo-u-glimp", "demo-u-gti", "demo-u-coord", "demo-u-dir",
  ];
  for (const token of perfis) {
    browser.window.setToken(token);
    const lista = await browser.window.apiFetch("/api/chamados");
    const visivel = lista.find((item) => item.id === criada.id);
    if (["demo-u-glimp", "demo-u-gti"].includes(token)) {
      assert.equal(visivel, undefined);
      await assert.rejects(browser.window.apiFetch("/api/chamados/" + criada.id), /não encontrado/);
      continue;
    }
    assert.ok(visivel, "postagem deve estar visível para " + token);
    assert.equal(visivel.tipo, "sugestao");
    assert.equal(visivel.tem_imagem, true);
    assert.equal(visivel.meu, token === "demo-u-aluno");
    assert.equal(visivel.autor_id, null);
    assert.equal(visivel.autor_nome, "Anônimo");
    const detalhe = await browser.window.apiFetch("/api/chamados/" + criada.id);
    assert.equal(detalhe.imagem, imagem, "imagem deve estar visível para " + token);
  }

  browser.window.setToken("demo-u-aluno");
  await assert.rejects(
    browser.window.apiFetch("/api/chamados/" + criada.id + "/status", { method: "PUT", body: { status: "resolvido" } }),
    /Sem permissão para atualizar status/,
  );
  browser.window.setToken("demo-u-glimp");
  await assert.rejects(
    browser.window.apiFetch("/api/chamados/" + criada.id + "/status", { method: "PUT", body: { status: "resolvido" } }),
    /não encontrado/,
  );
  browser.window.setToken("demo-u-ginfra");
  const resposta = await browser.window.apiFetch("/api/chamados/" + criada.id + "/respostas", {
    method: "POST",
    body: { texto: "A equipe responsável recebeu a sugestão." },
  });
  assert.equal(resposta.texto, "A equipe responsável recebeu a sugestão.");
});

test("every user portal exposes the shared list, suggestion filter, image details, and mobile CSS", () => {
  for (const perfil of ["aluno", "professor", "gestor", "diretor"]) {
    const arquivo = perfil === "gestor" || perfil === "diretor"
      ? "reclamacoes.html"
      : "minhas-reclamacoes.html";
    const html = fs.readFileSync(path.join(root, perfil, arquivo), "utf8");
    assert.match(html, perfil === "gestor" ? /Postagens da área/ : /Postagens da Escola/);
    assert.match(html, /data-tipo="sugestao"/);
    assert.match(html, /tabela-scroll/);
    assert.match(html, /detalhe-imagem/);
  }
  const css = fs.readFileSync(path.join(root, "css/responsivo.css"), "utf8");
  assert.match(css, /max-width:\s*1024px/);
  assert.match(css, /max-width:\s*768px/);
  assert.match(css, /max-width:\s*480px/);
});

test("image selection rejects non-images and oversized files, and clears stale preview", () => {
  const label = { dataset: { rotuloPadrao: "<strong>Selecione uma imagem</strong>" }, innerHTML: "Arquivo anterior" };
  const preview = { src: "data:image/png;base64,old", removeAttribute(name) { if (name === "src") this.src = ""; } };
  const container = { hidden: false };
  const elements = { "file-label": label, "img-preview": preview, "container-preview": container };
  const mensagens = [];
  class FileReaderFake {
    readAsDataURL() { this.result = "data:image/png;base64,valid"; this.onload(); }
  }
  const contexto = {
    document: { addEventListener() {}, getElementById: (id) => elements[id] || null },
    toast: (message) => mensagens.push(message),
    escapeHtml: (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
    FileReader: FileReaderFake,
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(path.join(root, "js/nova-ocorrencia.js"), "utf8"), contexto);

  const entrada = (file) => ({ files: [file], value: "arquivo" });
  const pdf = entrada({ name: "documento.pdf", type: "application/pdf", size: 20 });
  contexto.previewImagem({ target: pdf });
  assert.equal(pdf.value, "");
  assert.equal(container.hidden, true);
  assert.equal(preview.src, "");
  assert.equal(label.innerHTML, label.dataset.rotuloPadrao);

  const grande = entrada({ name: "foto.png", type: "image/png", size: 2 * 1024 * 1024 + 1 });
  contexto.previewImagem({ target: grande });
  assert.equal(grande.value, "");
  assert.match(mensagens.at(-1), /máx\. 2 MB/);

  const imagem = entrada({ name: "foto.png", type: "image/png", size: 1024 });
  contexto.previewImagem({ target: imagem });
  assert.equal(preview.src, "data:image/png;base64,valid");
  assert.equal(container.hidden, false);
  assert.match(label.innerHTML, /foto\.png/);
});

test("mural, detalhe, relatórios e sino seguem a área do gestor", async () => {
  const { window: w } = navegador();
  for (const [token,area,total] of [["ginfra","a-infra",3],["glimp","a-limp",1],["gti","a-ti",1],["dir",null,8],["coord",null,8]]) {
    w.setToken("demo-u-" + token);
    const lista = await w.apiFetch("/api/chamados");
    assert.equal(lista.length,total);
    if (area) assert.ok(lista.every(c => c.area_id === area));
    const stats = await w.apiFetch("/api/chamados/estatisticas");
    assert.equal(stats.total,total);
    assert.equal(Object.values(stats.por_prioridade).reduce((a,b) => a+b,0),total);
    const sino = await w.apiFetch("/api/notificacoes");
    assert.ok(sino.every(n => !n.chamado_id || lista.some(c => c.id === n.chamado_id)));
  }
  w.setToken("demo-u-ginfra");
  await assert.rejects(w.apiFetch("/api/chamados", {method:"POST",body:{titulo:"Novo item",descricao:"Computador sem vídeo",categoria:"TI"}}), /sua área/);
});

test("faixas de espera, alerta único, preferência, resolução e reabertura", async () => {
  const local = {};
  let instante = Date.now();
  class Relogio extends Date {
    constructor(...args) { super(...(args.length ? args : [instante])); }
    static now() { return instante; }
  }
  const { window: w } = navegador({local, Relogio});
  w.setToken("demo-u-ginfra");
  const mudar = f => {
    const db = JSON.parse(local.schoolfix_demo_db);
    f(db.chamados.find(c => c.id === "c-3"), db.usuarios.find(u => u.id === "u-ginfra"));
    local.schoolfix_demo_db = JSON.stringify(db);
  };
  const inicio = instante;
  mudar(c => { c.criado_em = new Date(inicio).toISOString(); c.prioridade = "baixa"; });
  const dias = n => { instante = inicio + n * 86400000; };
  const detalhe = () => w.apiFetch("/api/chamados/c-3");
  const alertas = async () => (await w.apiFetch("/api/notificacoes")).filter(n => n.tipo === "prazo" && n.chamado_id === "c-3");
  for (const [n,prioridade,qtd] of [[1.99,"baixa",0],[2,"media",1],[3,"media",1],[4,"alta",2],[7,"urgente",3],[12,"urgente",3]]) {
    dias(n);
    const c = await detalhe();
    assert.equal(c.dias_aberto,Math.floor(n));
    assert.equal(c.prioridade,prioridade);
    assert.equal((await alertas()).length,qtd);
    assert.equal((await alertas()).filter(n => !n.lida).length, Math.min(1, qtd));
  }
  const status = s => w.apiFetch("/api/chamados/c-3/status",{method:"PUT",body:{status:s}});
  assert.equal((await status("em_analise")).prioridade,"urgente");
  const fim = await status("resolvido");
  assert.equal(fim.dias_aberto,null);
  assert.ok((await alertas()).every(n => n.lida));
  assert.equal(fim.prioridade,"urgente");
  assert.equal((await status("pendente")).dias_aberto,0);
  mudar((c,u) => {instante += 3*86400000; u.preferencias.notificacoes.prazos=false;});
  assert.equal((await alertas()).length,3);
  mudar((c,u) => {u.preferencias.notificacoes.prazos=true; c.prioridade="alta";});
  assert.equal((await detalhe()).prioridade,"alta");
  assert.equal((await alertas()).length,4);
});

test("o aviso de mensagem leva à conversa correta e o aluno responde ao gestor", async () => {
  const {window:w} = navegador();
  w.setToken("demo-u-ginfra");
  const conversa = await w.apiFetch("/api/conversas",{method:"POST",body:{destinatario_id:"u-aluno"}});
  const enviar = texto => w.apiFetch("/api/conversas/"+conversa.id+"/mensagens",{method:"POST",body:{texto}});
  await enviar("O reparo foi agendado.");
  w.setToken("demo-u-aluno");
  const aviso = (await w.apiFetch("/api/notificacoes")).find(n => n.conversa_id === conversa.id);
  assert.equal(aviso.tipo,"nova_mensagem");
  assert.ok((await w.apiFetch("/api/conversas")).some(c => c.id === aviso.conversa_id && c.outro_id === "u-ginfra"));
  await enviar("Obrigado pelo retorno!");
  w.setToken("demo-u-ginfra");
  assert.equal((await w.apiFetch("/api/conversas/"+conversa.id+"/mensagens")).at(-1).texto,"Obrigado pelo retorno!");
  w.setToken("demo-u-prof");
  assert.ok(!(await w.apiFetch("/api/conversas")).some(c => c.id === conversa.id));
});
