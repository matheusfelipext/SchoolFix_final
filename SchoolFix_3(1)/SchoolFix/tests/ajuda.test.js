const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const raiz = path.resolve(__dirname, "..");
const portais = ["aluno", "professor", "gestor", "diretor"];
const pessoais = ["aluno", "professor"];
const ler = (...partes) => fs.readFileSync(path.join(raiz, ...partes), "utf8");
const menu = /<a\b[^>]*href="ajuda\.html"[^>]*><i class="ti ti-help"[^>]*><\/i><span data-i18n="Ajuda">Ajuda<\/span><\/a>/g;

test("cada tela autenticada oferece Ajuda e a criação explica a visibilidade antes do formulário", () => {
  assert.doesNotMatch(ler("index.html"), menu);
  for (const portal of portais) {
    for (const nome of fs.readdirSync(path.join(raiz, portal)).filter(n => n.endsWith(".html"))) {
      const html = ler(portal, nome);
      assert.equal((html.match(menu) || []).length, 1, portal + "/" + nome);
      if (nome.startsWith("nova-")) {
        const aviso = html.match(/<details class="ajuda-contextual">[\s\S]*?<\/details>/)?.[0];
        assert.ok(aviso?.includes("Quem pode ver esta postagem?"));
        assert.ok(aviso.includes('href="' + (pessoais.includes(portal) ? "fale-direcao" : "mensagens") + '.html"'));
        assert.ok(html.indexOf(aviso) < html.indexOf('<form id="form-nova-ocorrencia">'));
      }
    }
  }
});

function renderizar(perfil, idioma) {
  function criar(tagName) {
    return { tagName, dataset: {}, filhos: [], textContent: "", hasAttribute(k) {return k === "data-i18n" && "i18n" in this.dataset;}, getAttribute() {return null;},
      append(...filhos) { this.filhos.push(...filhos); }, replaceChildren(...filhos) { this.filhos = filhos; } };
  }
  const lista = criar("div");
  const eventos = [];
  const ctx = vm.createContext({
    getUsuario: () => ({perfil}), localStorage: {getItem: chave => chave === "schoolfix_idioma" ? idioma : null}, sessionStorage: {getItem: () => null},
    paginaReclamacoes: () => pessoais.includes(perfil) ? "minhas-reclamacoes.html" : "reclamacoes.html",
    document: { createElement: criar, getElementById: () => lista, documentElement: {},
      addEventListener: (evento, fn) => eventos.push(fn) },
  });
  vm.runInContext(ler("js","i18n.js"), ctx);
  vm.runInContext(ler("js","ajuda.js"), ctx);
  eventos.at(-1)();
  return lista.filhos.flatMap(grupo => grupo.filhos.filter(el => el.tagName === "details"));
}

test("as oito dúvidas têm tradução, atalhos válidos e instruções específicas para cada perfil", () => {
  const comuns = ["publicar", "acompanhar", "mensagem-privada"];
  const todos = new Set();
  for (const perfil of [...portais, "coordenador"]) {
    const pessoal = pessoais.includes(perfil);
    const portal = perfil === "coordenador" ? "diretor" : perfil;
    const pt = renderizar(perfil, "pt-BR");
    const en = renderizar(perfil, "en-US");
    const ids = pt.map(el => el.id);
    assert.deepEqual(ids, pessoal ? comuns : [...comuns, ...(perfil==="gestor"?["meu-setor"]:[]),
      "responder","prioridade", ...(perfil==="gestor"?[]:["fila"]), "exportar"]);
    for(const [i, item] of pt.entries()) {
      todos.add(item.id);
      assert.deepEqual(item.filhos.map(f=>f.tagName), ["summary","p","a"]);
      for(const [j,el] of item.filhos.entries()) {
        assert.equal(el.textContent, el.dataset.i18n);
        assert.notEqual(en[i].filhos[j].textContent, el.textContent);
      }
      const link = new URL(item.filhos[2].href, "https://schoolfix.example/"+portal+"/");
      assert.equal(link.pathname.split("/")[1],portal);
      const destino = ler(link.pathname.slice(1));
      if(link.hash) assert.ok(destino.includes('id="'+link.hash.slice(1)+'"'));
      if(item.id==="mensagem-privada") assert.equal(link.pathname.split("/").pop(), pessoal ? "fale-direcao.html" : "mensagens.html");
    }
  }
  assert.equal(todos.size,8);
});
