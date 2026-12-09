/* nova-ocorrencia.js — Formulário de cadastro de chamado.
   POST /api/chamados com título, descrição, categoria, prioridade,
   anônimo e (opcional) imagem em base64. */

const TAMANHO_MAX_IMAGEM = 2 * 1024 * 1024; // 2 MB

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form-nova-ocorrencia");
  const usuario = getUsuario();
  if (usuario?.perfil === "gestor") {
    const categoria = document.getElementById("categoria");
    for (const opt of Array.from(categoria.options)) {
      if (window.API_DEMO.categoriasPorArea[opt.value] !== usuario.area_nome) opt.remove();
    }
    categoria.disabled = categoria.options.length < 2;
    if (!categoria.options.length) {
      form.querySelector("[type=submit]").disabled = true;
      toast("Nenhuma área atribuída.", "erro");
    }
  }
  const inputImg = document.getElementById("oc-imagem");

  if (inputImg) {
    const label = document.getElementById("file-label");
    if (label) label.dataset.rotuloPadrao = label.innerHTML;
    // Alguns navegadores restauram o arquivo no recarregamento da página.
    // Uma foto só acompanha o rascunho se a pessoa a selecionar novamente.
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
      const limpar = () => limparSelecaoImagem(inputImg, label, document.getElementById("img-preview"), document.getElementById("container-preview"));
      limpar();
      window.addEventListener("pageshow", limpar, {once:true});
    }
    inputImg.addEventListener("change", previewImagem);
    document.getElementById("remover-imagem").addEventListener("click", () => {
      limparSelecaoImagem(inputImg, label, document.getElementById("img-preview"), document.getElementById("container-preview"));
      inputImg.focus();
    });
  }
  prepararRascunho(form);
  form.addEventListener("submit", salvarOcorrencia);

  // Professor pode marcar "prioridade pedagógica"; para os demais o campo some
  const boxPedagogico = document.getElementById("box-pedagogico");
  if (boxPedagogico && getUsuario()?.perfil !== "professor") boxPedagogico.style.display = "none";
});

function previewImagem(e) {
  const input = e.target;
  const file = e.target.files[0];
  const label = document.getElementById("file-label");
  const preview = document.getElementById("img-preview");
  const container = document.getElementById("container-preview");

  if (!file) { limparSelecaoImagem(input, label, preview, container); return; }
  if (!file.type || !file.type.startsWith("image/")) {
    toast("Selecione um arquivo de imagem válido.", "erro");
    limparSelecaoImagem(input, label, preview, container);
    return;
  }
  if (file.size > TAMANHO_MAX_IMAGEM) {
    toast("Imagem muito grande (máx. 2 MB).", "erro");
    limparSelecaoImagem(input, label, preview, container);
    return;
  }
  if (label) label.innerHTML = `<strong data-i18n="Arquivo selecionado:">Arquivo selecionado:</strong> ${escapeHtml(file.name)}`;
  const reader = new FileReader();
  reader.onload = () => { if (input.files[0] === file && preview && container) { preview.src = reader.result; container.hidden = false; } };
  reader.readAsDataURL(file);
}

function limparSelecaoImagem(input, label, preview, container) {
  if (input) input.value = "";
  if (container) container.hidden = true;
  if (preview) preview.removeAttribute("src");
  if (label) label.innerHTML = label.dataset.rotuloPadrao || "<strong>Clique para selecionar uma imagem</strong> (máx. 2 MB)";
}

function lerImagemBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function salvarOcorrencia(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  const file = document.getElementById("oc-imagem")?.files?.[0];

  if (file && (!file.type || !file.type.startsWith("image/"))) {
    return toast("Selecione um arquivo de imagem válido.", "erro");
  }
  if (file && file.size > TAMANHO_MAX_IMAGEM) {
    return toast("Imagem muito grande (máx. 2 MB).", "erro");
  }

  const tipo = document.getElementById("oc-tipo")?.value;
  if (tipo === "") return toast("Selecione um tipo de postagem.", "erro");
  const dados = {
    ...(tipo ? { tipo } : {}),
    titulo: document.getElementById("oc-titulo").value.trim(),
    descricao: document.getElementById("oc-descricao").value.trim(),
    categoria: document.getElementById("categoria").value,
    prioridade: document.getElementById("prioridade").value,     // já em minúsculo (baixa/media/alta/urgente)
    anonimo: document.getElementById("oc-anonimo")?.checked || false,
    canal_prioridade_pedagogica: document.getElementById("oc-pedagogico")?.checked || false,
  };

  if (dados.titulo.length < 3) return toast("Informe um título com pelo menos 3 caracteres.", "erro");
  if (dados.descricao.length < 10) return toast("Informe uma descrição com pelo menos 10 caracteres.", "erro");

  btn.disabled = true;
  try {
    dados.imagem = file ? await lerImagemBase64(file) : null;
    const criado = await apiFetch("/api/chamados", { method: "POST", body: dados });
    try { sessionStorage.removeItem(chaveRascunho()); } catch {}
    toast(t("Postagem publicada! Protocolo #{protocolo}", {protocolo: criado.protocolo}), "sucesso");
    setTimeout(() => (window.location.href = `${paginaReclamacoes()}?id=${criado.id}`), 900);
  } catch (err) {
    toast(err.message, "erro");
    btn.disabled = false;
  }
}

// Somente texto e opções. A foto nunca é escrita no armazenamento de rascunhos.
function chaveRascunho() { return "schoolfix_rascunho_" + getUsuario().id; }
function prepararRascunho(form) {
  const ids = ["oc-tipo","oc-titulo","categoria","prioridade","oc-descricao","oc-anonimo","oc-pedagogico"];
  const campos = ids.map(id => document.getElementById(id)).filter(Boolean);
  const chave = chaveRascunho();
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chave) || "null");
    if (salvo && campos.some(c => c.id === "oc-titulo" && salvo[c.id] || c.id === "oc-descricao" && salvo[c.id])) {
      for (const c of campos) {
        if (!(c.id in salvo) || c.disabled) continue;
        if (c.type === "checkbox") c.checked = salvo[c.id] === true;
        else if (c.tagName !== "SELECT" || Array.from(c.options).some(o => o.value === salvo[c.id])) c.value = salvo[c.id];
      }
      const aviso = document.getElementById("rascunho-aviso");
      I18n.marcar(aviso, "Rascunho recuperado nesta aba. Se usou uma foto, selecione-a novamente.");
      aviso.hidden = false;
    }
  } catch { /* O formulário funciona sem armazenamento. */ }
  const gravar = () => {
    const valores = Object.fromEntries(campos.map(c => [c.id,c.type === "checkbox" ? c.checked : c.value]));
    try {
      if (!(valores["oc-titulo"] || "").trim() && !(valores["oc-descricao"] || "").trim()) sessionStorage.removeItem(chave);
      else sessionStorage.setItem(chave,JSON.stringify(valores));
    } catch { /* O envio continua disponível. */ }
  };
  form.addEventListener("input",gravar);
  form.addEventListener("change",gravar);
}
