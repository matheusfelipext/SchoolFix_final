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

function navegador({ search = "", local = {} } = {}) {
  const chamadas = [];
  const window = {
    location: { protocol: "https:", hostname: "schoolfix.test", search, pathname: "/index.html" },
    sessionStorage: storage(),
  };
  const contexto = {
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

test("a suggestion with an image appears to every profile in the shared browser demo", async () => {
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
    /sua área/,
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
    assert.match(html, /Postagens da Escola/);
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
