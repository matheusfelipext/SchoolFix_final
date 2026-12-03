const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const raiz = path.resolve(__dirname, "..");
const codigo = fs.readFileSync(path.join(raiz, "js/i18n.js"), "utf8");
function carregarIdioma(idioma) {
  const documento = { documentElement: {}, addEventListener() {} };
  const ctx = vm.createContext({
    document: documento,
    localStorage: { getItem: chave => chave === "schoolfix_idioma" ? idioma : null },
    sessionStorage: { getItem: () => null },
  });
  vm.runInContext(codigo, ctx);
  return { traduzir: vm.runInContext("t", ctx), idioma: documento.documentElement.lang };
}

test("recupera o idioma salvo e interpola texto do usuário sem traduzir seu conteúdo", () => {
  const en = carregarIdioma("en-US");
  assert.equal(en.idioma, "en-US");
  assert.equal(en.traduzir("Em Análise"), "Under review");
  assert.equal(en.traduzir("Olá, {nome}!", { nome: "Aluno" }), "Hello, Aluno!");
  assert.equal(carregarIdioma("pt-BR").traduzir("Em Análise"), "Em Análise");
  assert.equal(carregarIdioma("inexistente").idioma, "pt-BR");
});

test("todas as páginas carregam o dicionário e cada portal tem um único sino funcional", () => {
  const pastas = ["", "aluno", "professor", "gestor", "diretor"];
  for (const pasta of pastas) {
    const dir = path.join(raiz, pasta);
    for (const arquivo of fs.readdirSync(dir).filter(nome => nome.endsWith(".html"))) {
      const html = fs.readFileSync(path.join(dir, arquivo), "utf8");
      assert.match(html, /<title data-i18n=/, arquivo);
      assert.ok(html.indexOf("js/i18n.js") >= 0 && html.indexOf("js/i18n.js") < html.indexOf("js/app.js"), arquivo);
      const configuracao = ["configuracao.html", "configuracoes.html"].includes(arquivo);
      assert.equal((html.match(/data-language/g) || []).length, configuracao ? 1 : 0, arquivo);
      assert.equal((html.match(/js\/acessibilidade\.js/g) || []).length, 1, arquivo);
      assert.doesNotMatch(html, /vw-access-button|new VLibras.Widget/, arquivo);
      if (pasta) {
        const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0] || "";
        assert.equal((header.match(/id="notif-btn"/g) || []).length, 1, arquivo);
        assert.equal((header.match(/ti ti-bell"/g) || []).length, 1, arquivo);
        assert.equal((header.match(/🔔/g) || []).length, 0, arquivo);
      }
    }
  }
});
