/* reclamacoes.js — Lista de chamados + painel de detalhes.

   GET  /api/chamados                 (lista de todas as postagens para usuários autenticados)
   GET  /api/chamados/<id>            (detalhe com respostas e imagem)
   PUT  /api/chamados/<id>/status     (gestão)
   POST /api/chamados/<id>/respostas  (gestão)

   Filtro por status e busca são feitos no navegador sobre a lista carregada
   (a lista é pequena; evita uma requisição a cada tecla). */

let lista = [];
let selecionadoId = null;
let filtroStatus = "";
let filtroTipo = "";
let pagina = 1;            // página atual
const POR_PAGINA = 10;     // itens por página
const colunasTabela = () => 4;
const campo = id => document.getElementById(id);
const normalizarBusca = texto => texto.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

document.addEventListener("DOMContentLoaded", async () => {
  configurarFiltros();
  configurarAcoesDetalhe();
  try {
    lista = await apiFetch("/api/chamados");
  } catch (e) {
    campo("tabela-reclamacoes").innerHTML = linhaVazia(colunasTabela(), e.message);
    return;
  }
  acompanharPrazos(lista, atualizarPrazos);
  restaurarVista();
  window.addEventListener("popstate", restaurarVista);
});

async function atualizarPrazos() {
  try {
    lista = await apiFetch("/api/chamados");
    acompanharPrazos(lista, atualizarPrazos);
    const atual = lista.find(c => c.id === selecionadoId);
    if (atual) exibirPrazo(atual);
    else if (!selecionadoId) renderizarTabela();
  } catch (erro) { toast(erro.message, "erro"); }
}

function restaurarVista() {
  const query = new URLSearchParams(location.search);
  for (const [id, chave] of [["escopo", "escopo"], ["filtros-status", "status"]]) {
    const select = campo(id);
    select.value = query.get(chave) || "";
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  filtroStatus = campo("filtros-status").value;
  selecionarTipo(["reclamacao", "sugestao"].includes(query.get("tipo")) ? query.get("tipo") : "");
  campo("busca-reclamacoes").value = query.get("busca") || "";
  if (query.has("status") || query.has("tipo") || query.has("escopo")) campo("filtros-avancados").open = true;
  pagina = Math.max(1, parseInt(query.get("pagina"), 10) || 1);
  const id = query.get("id");
  if (id) abrirDetalhes(id);
  else mostrarMural();
}

function mostrarMural() {
  const anterior = selecionadoId;
  selecionadoId = null;
  campo("painel-detalhes").hidden = true;
  campo("mural").hidden = false;
  renderizarTabela();
  if (anterior) {
    const origem = [...document.querySelectorAll("[data-detalhe]")].find(b => b.dataset.detalhe === anterior);
    (origem || campo("busca-reclamacoes")).focus();
  }
}

function voltarAoMural() {
  if (history.state?.abertoNoMural) return history.back();
  const url = new URL(location.href);
  url.searchParams.delete("id");
  history.replaceState(null, "", url);
  mostrarMural();
}

const tipoPostagem = (item) => item.tipo ?? "reclamacao";
const rotuloTipo = (item) => tipoPostagem(item) === "sugestao" ? t("Sugestão") : t("Reclamação");

function selecionarTipo(tipo) {
  filtroTipo = tipo;
  pagina = 1;
  document.querySelectorAll("#filtros-tipo button").forEach((botao) => {
    const ativo = botao.dataset.tipo === tipo;
    botao.classList.toggle("active", ativo);
    botao.setAttribute("aria-pressed", String(ativo));
  });
}

// ---------------------------------------------------------------------------
function renderizarTabela() {
  const tbody = document.getElementById("tabela-reclamacoes");
  const contagem = document.getElementById("contagem-reclamacoes");
  const termo = normalizarBusca(campo("busca-reclamacoes").value).replace(/^#/, "");
  const escopo = campo("escopo").value;

  const titulo = campo("titulo-mural");
  const padrao = getUsuario()?.perfil === "gestor" ? "Mural da área" : "Mural da escola";
  I18n.marcar(titulo, escopo === "minhas" ? "Minhas postagens" : filtroStatus === "aberto" ? "Postagens em aberto" : padrao);
  const ativos = [filtroStatus, filtroTipo, escopo].filter(Boolean).length;
  campo("filtros-ativos").textContent = ativos ? t("{n} em uso", {n:ativos}) : "";
  const filtradas = filtrarEscopo(lista, escopo).filter((c) => {
    const okStatus = filtroStatus === "aberto" ? c.status !== "resolvido" : !filtroStatus || c.status === filtroStatus;
    const texto = normalizarBusca(`${c.titulo} ${c.autor_nome || ""} ${c.protocolo} ${t(c.categoria)} ${rotuloTipo(c)}`);
    return okStatus && (!filtroTipo || tipoPostagem(c) === filtroTipo) && texto.includes(termo);
  });

  if (["gestor", "diretor", "coordenador"].includes(getUsuario()?.perfil)) filtradas.sort(ordenarAtendimento);
  // paginação: recorta só a fatia da página atual
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  if (pagina > totalPaginas) pagina = totalPaginas;      // o filtro encolheu a lista? volta para a última válida
  const inicio = (pagina - 1) * POR_PAGINA;              // página 1 → 0, página 2 → 10, ...
  const visiveis = filtradas.slice(inicio, inicio + POR_PAGINA);
  renderizarPaginacao(totalPaginas);
  if (!selecionadoId) {
    const query = new URLSearchParams();
    if (escopo) query.set("escopo", escopo);
    if (filtroStatus) query.set("status", filtroStatus);
    if (filtroTipo) query.set("tipo", filtroTipo);
    if (campo("busca-reclamacoes").value) query.set("busca", campo("busca-reclamacoes").value);
    if (pagina > 1) query.set("pagina", pagina);
    history.replaceState(null, "", location.pathname + (query.size ? "?" + query : ""));
    campo("limpar-filtros").disabled = !query.size;
  }

  const vazio = termo || filtroStatus || filtroTipo ? "Sem resultados. Tente outro termo ou limpe os filtros."
    : escopo === "minhas" ? "Você ainda não publicou no mural." : "Nenhuma postagem encontrada.";
  contagem.textContent = filtradas.length
    ? t("Exibindo {inicio}-{fim} de {total} postagens", {inicio: inicio + 1, fim: inicio + visiveis.length, total: filtradas.length})
    : "";
  if (!visiveis.length) { tbody.innerHTML = linhaVazia(colunasTabela(), vazio); return; }

  tbody.innerHTML = visiveis.map(c => {
    const destino = new URL(location.href);
    destino.searchParams.set("id", c.id);
    const dias = c.dias_aberto;
    const espera = dias == null ? t("Encerrado") : dias === 0 ? t("Menos de 1 dia") : dias === 1 ? t("1 dia") : t("{n} dias", {n:dias});
    const foto = c.tem_imagem ? '<span class="mural-foto"><i class="ti ti-photo" aria-hidden="true"></i><span data-i18n="Imagem anexada">' + t("Imagem anexada") + '</span></span>' : "";
    return `<tr>
      <th scope="row" class="postagem-identidade"><a class="abrir-postagem" href="${escapeHtml(destino.pathname + destino.search)}" data-detalhe="${escapeHtml(c.id)}">${escapeHtml(c.titulo)} <i class="ti ti-chevron-right" aria-hidden="true"></i></a>
        <small>${rotuloTipo(c)} · ${escapeHtml(t(c.categoria))} ${foto}</small></th>
      <td data-rotulo="${t("Status")}">${badgeStatus(c.status)}</td>
      <td data-rotulo="${t("Prioridade")}">${badgePrioridade(c.prioridade)}</td>
      <td data-rotulo="${t("Tempo em aberto")}">${espera}</td>
    </tr>`;
  }).join("");

}

/* Desenha os botões ‹ 1 2 3 › no rodapé da tabela e liga o clique */
function renderizarPaginacao(totalPaginas) {
  const nav = document.getElementById("paginacao-reclamacoes");
  if (!nav) return;
  if (totalPaginas <= 1) { nav.innerHTML = ""; return; }   // uma página só: não mostra nada
  const botao = (p, rotulo, ativo = false, desabilitado = false) =>
    `<button type="button" class="pagina ${ativo ? "ativo" : ""}" data-pagina="${p}" ${desabilitado ? "disabled" : ""} ${ativo ? 'aria-current="page"' : ""}>${rotulo}</button>`;
  let html = botao(pagina - 1, "‹", false, pagina === 1);
  for (let p = 1; p <= totalPaginas; p++) html += botao(p, p, p === pagina);
  html += botao(pagina + 1, "›", false, pagina === totalPaginas);
  nav.innerHTML = html;
  nav.querySelectorAll("button:not([disabled])").forEach((b) =>
    b.addEventListener("click", () => { pagina = Number(b.dataset.pagina); renderizarTabela(); }));
}

function configurarFiltros() {
  function filtrar() {
    filtroStatus = campo("filtros-status").value;
    pagina = 1;
    renderizarTabela();
  }
  campo("busca-reclamacoes").addEventListener("input", filtrar);
  campo("escopo").addEventListener("change", filtrar);
  campo("filtros-status").addEventListener("change", filtrar);
  campo("filtros-tipo").addEventListener("click", e => {
    const botao = e.target.closest("[data-tipo]");
    if (!botao) return;
    selecionarTipo(botao.dataset.tipo);
    filtrar();
  });
  campo("limpar-filtros").addEventListener("click", () => {
    campo("busca-reclamacoes").value = "";
    campo("escopo").value = "";
    campo("filtros-status").value = "";
    selecionarTipo("");
    filtrar();
    campo("busca-reclamacoes").focus();
  });
  campo("tabela-reclamacoes").addEventListener("click", e => {
    const botao = e.target.closest("[data-detalhe]");
    if (!botao || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set("id", botao.dataset.detalhe);
    history.pushState({ abertoNoMural: true }, "", url);
    abrirDetalhes(botao.dataset.detalhe);
  });
  campo("voltar-mural").addEventListener("click", voltarAoMural);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && selecionadoId && !campo("menu-aberto").checked &&
        !e.target.closest("textarea, select, .sidebar, .notif-wrap, .acess-menu")) voltarAoMural();
  });
}

function exibirPrazo(c) {
  campo("detalhe-protocolo").textContent = [rotuloTipo(c), "#" + c.protocolo, tempoAberto(c)].filter(Boolean).join(" · ");
  document.getElementById("detalhe-badge-prioridade").innerHTML = badgePrioridade(c.prioridade) +
      (c.prioridade_original !== c.prioridade ? `<small class="tempo-aberto">${t("Prioridade inicial: {prioridade}", {prioridade:t(ROTULO_PRIORIDADE[c.prioridade_original])})}</small>` : "");
}

async function abrirDetalhes(id) {
  const novo = selecionadoId !== id;
  selecionadoId = id;
  const painel = campo("painel-detalhes");
  try {
    const c = await apiFetch(`/api/chamados/${id}`);
    if (selecionadoId !== id) return;
    const set = (elId, txt) => { const el = document.getElementById(elId); if (el) el.textContent = txt; };
    const usuario = getUsuario();
    const podeGerir = usuario?.perfil === "diretor" || usuario?.perfil === "coordenador" ||
      (usuario?.perfil === "gestor" && c.area_id === usuario.area_id);

    exibirPrazo(c);
    set("detalhe-titulo", c.titulo);
    const autor = c.anonimo ? t("Anônimo") : (c.autor_nome || "—");
    set("ficha-autor", autor);
    set("ficha-data", formatarData(c.criado_em, true));
    set("ficha-categoria", t(c.categoria));
    set("ficha-area", t(c.area || "—"));
    set("detalhe-descricao", c.descricao);
    I18n.marcar(campo("orientacao-status"), {pendente:"Aguardando a primeira análise da equipe.",em_analise:"O chamado está em atendimento. Veja as respostas abaixo.",resolvido:"O atendimento foi encerrado. As respostas continuam disponíveis abaixo."}[c.status]);
    const selStatus = document.getElementById("detalhe-status");
    if (selStatus) selStatus.value = c.status;
    const badgeAtual = document.getElementById("detalhe-badge-status");   // "Status atual" (aluno/professor)
    if (badgeAtual) badgeAtual.innerHTML = badgeStatus(c.status);

    const img = document.getElementById("detalhe-imagem");
    if (img) {
      img.style.display = c.imagem ? "block" : "none";
      if (c.imagem) img.src = c.imagem;
      else img.removeAttribute("src");
      img.alt = c.imagem ? t("Imagem anexada à postagem: {titulo}", {titulo: c.titulo}) : "";
    }

    renderizarRespostas(c.respostas);
    campo("mural").hidden = true;
    painel.hidden = false;
    if (novo) {
      painel.querySelector(".ficha-dados").open = false;
      if (campo("texto-resposta")) campo("texto-resposta").value = "";
      painel.focus({preventScroll: true});
      window.scrollTo(0, 0);
    }

    // Todos podem consultar; somente a gestão responsável pode alterar o chamado.
    ["detalhe-status", "btn-atualizar-status", "texto-resposta", "btn-enviar-resposta"].forEach((id) => {
      const el = document.getElementById(id); if (!el) return;
      el.style.display = podeGerir ? "" : "none";
      const rotulo = el.previousElementSibling; if (rotulo?.classList.contains("section-label")) rotulo.style.display = podeGerir ? "" : "none";
    });
  } catch (e) {
    if (selecionadoId !== id) return;
    history.replaceState(null, "", location.pathname);
    mostrarMural();
    toast(e.message, "erro");
  }
}

function renderizarRespostas(respostas) {
  const box = document.getElementById("lista-respostas");
  if (!respostas?.length) {
    box.innerHTML = '<p class="td-vazio" style="padding:8px 0" data-i18n="Nenhum feedback enviado ainda.">Nenhum feedback enviado ainda.</p>';
    return;
  }
  box.innerHTML = respostas.map((r) => `
    <div class="resposta-item">
      <div class="resposta-meta">
        <strong>${escapeHtml(r.autor_nome)} <span class="text-muted">(${rotuloPerfil(r.autor_perfil)})</span></strong>
        <span>${formatarData(r.criado_em, true)}</span>
      </div>
      <p>${escapeHtml(r.texto)}</p>
    </div>`).join("");
}

function configurarAcoesDetalhe() {
  document.getElementById("btn-atualizar-status")?.addEventListener("click", async () => {
    if (!selecionadoId) return;
    const status = document.getElementById("detalhe-status").value;
    try {
      const atualizado = await apiFetch(`/api/chamados/${selecionadoId}/status`, { method: "PUT", body: { status } });
      const idx = lista.findIndex((c) => c.id === atualizado.id);
      if (idx >= 0) lista[idx] = atualizado;
      acompanharPrazos(lista, atualizarPrazos);
      renderizarTabela();
      if (atualizado.id === selecionadoId) await abrirDetalhes(atualizado.id);
      toast("Status atualizado!", "sucesso");
    } catch (e) { toast(e.message, "erro"); }
  });

  document.getElementById("btn-enviar-resposta")?.addEventListener("click", async () => {
    if (!selecionadoId) return;
    const id = selecionadoId;
    const ta = document.getElementById("texto-resposta");
    const texto = ta.value.trim();
    if (!texto) return toast("Escreva a resposta antes de enviar.", "erro");
    const enviar = campo("btn-enviar-resposta");
    enviar.disabled = true;
    try {
      await apiFetch(`/api/chamados/${id}/respostas`, { method: "POST", body: { texto } });
      if (id !== selecionadoId) return;
      ta.value = "";
      toast("Resposta enviada!", "sucesso");
      await abrirDetalhes(id);
    } catch (e) { toast(e.message, "erro"); }
    finally { enviar.disabled = false; }
  });
}
