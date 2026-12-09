/* Núcleo dos portais SchoolFix: sessão por aba, dados da demonstração, navegação,
   notificações, datas e rótulos. API_BASE_URL é mantida para compatibilidade. */
const API_BASE_URL = (() => {
  const forcada = localStorage.getItem("schoolfix_api");
  if (forcada) return forcada.replace(/\/$/, "");
  const h = window.location.hostname;
  const local = h === "localhost" || h === "127.0.0.1" || h === "" || h.startsWith("192.168.");
  return local ? "http://127.0.0.1:5000" : "https://teste-schoofix.onrender.com";
})();

// ---------------------------------------------------------------------------
// 2. Sessão (token + usuário)
// ---------------------------------------------------------------------------
const CHAVE_TOKEN = "schoolfix_token";
const CHAVE_USUARIO = "schoolfix_usuario";

// Migra a sessão da versão anterior uma vez. A base da demonstração continua compartilhada nesta origem.
if (!sessionStorage.getItem(CHAVE_TOKEN) && localStorage.getItem(CHAVE_TOKEN) && localStorage.getItem(CHAVE_USUARIO)) {
  sessionStorage.setItem(CHAVE_TOKEN, localStorage.getItem(CHAVE_TOKEN));
  sessionStorage.setItem(CHAVE_USUARIO, localStorage.getItem(CHAVE_USUARIO));
}
localStorage.removeItem(CHAVE_TOKEN);
localStorage.removeItem(CHAVE_USUARIO);

function getToken() { return sessionStorage.getItem(CHAVE_TOKEN); }
function setToken(token) { sessionStorage.setItem(CHAVE_TOKEN, token); }
function getUsuario() {
  try { return JSON.parse(sessionStorage.getItem(CHAVE_USUARIO) || "null"); }
  catch { return null; }
}
function setUsuario(usuario) { sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario)); }
function encerrarSessao() {
  const conta = getUsuario();
  if (conta) sessionStorage.removeItem("schoolfix_rascunho_" + conta.id);
  sessionStorage.removeItem(CHAVE_TOKEN);
  sessionStorage.removeItem(CHAVE_USUARIO);
}
function logout(perguntar = true) {
  if (perguntar && !confirm(t("Deseja realmente sair da sua conta?"))) return;
  encerrarSessao();
  window.location.href = "../index.html";
}

/** Redireciona para o login se não houver sessão. Retorna true se está logado. */
function exigirLogin() {
  const usuario = getUsuario();
  if (!getToken() || !usuario) {
    window.location.replace("../index.html");
    return false;
  }
  const portal = usuario.perfil === "coordenador" ? "diretor" : usuario.perfil;
  const pasta = window.location.pathname.split("/").at(-2);
  if (["aluno","professor","gestor","diretor"].includes(portal) && pasta !== portal) {
    window.location.replace("../" + portal + "/index.html");
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// 3. Cliente HTTP
// ---------------------------------------------------------------------------
/** Nesta branch de apresentação, as rotas são respondidas pelo serviço local de dados.js. */
async function apiFetch(path, options = {}) {
  return window.API_DEMO.chamar(path, options);
}

// ---------------------------------------------------------------------------
// 4. Helpers de interface
// ---------------------------------------------------------------------------
/** Evita XSS: todo texto vindo do usuário passa por aqui antes do innerHTML. */
function escapeHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Preferências do usuário (Configurações): idioma, fuso, formato de exportação, tema, notificações
const PREFERENCIAS_PADRAO = {
  notificacoes: { chamados_urgentes: true, status_chamados: true, respostas: true, mensagens_diretas: true },
  idioma: "pt-BR", fuso_horario: "America/Sao_Paulo", formato_exportacao: "xlsx", tema: "claro",
};
function obterPreferencias() {
  const p = getUsuario()?.preferencias || {};
  // A antiga opção "CSV (planilha)" passa a usar a planilha formatada.
  const formato = ["pdf", "csv-simples"].includes(p.formato_exportacao) ? p.formato_exportacao : "xlsx";
  return { ...PREFERENCIAS_PADRAO, ...p, formato_exportacao: formato, idioma: I18n.idioma, notificacoes: { ...PREFERENCIAS_PADRAO.notificacoes, ...(p.notificacoes || {}) } };
}
async function salvarPreferencias(parcial) {
  const prefs = await apiFetch("/api/auth/me/preferencias", { method: "PUT", body: parcial });
  const u = getUsuario(); if (u) setUsuario({ ...u, preferencias: prefs });
  if (prefs.tema && window.alternarTema) window.alternarTema(prefs.tema === "escuro");
  return prefs;
}

function formatarData(iso, comHora = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  const { idioma, fuso_horario } = obterPreferencias();
  const op = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: fuso_horario };
  if (comHora) Object.assign(op, { hour: "2-digit", minute: "2-digit" });
  try { return d.toLocaleString(idioma, op); } catch { return d.toLocaleString("pt-BR", op); }
}

function formatarHora(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const { idioma, fuso_horario } = obterPreferencias();
  return d.toLocaleTimeString(idioma, { hour: "2-digit", minute: "2-digit", timeZone: fuso_horario });
}

const ROTULO_STATUS = { pendente: "Pendente", em_analise: "Em Análise", resolvido: "Resolvido" };
const ROTULO_PRIORIDADE = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" };
const ROTULO_PERFIL = { aluno: "Aluno", professor: "Professor", gestor: "Gestor", coordenador: "Coordenador", diretor: "Diretor" };

function badgeStatus(status) {
  const s = status || "pendente";
  const classe = { pendente: "badge-pendente", em_analise: "badge-analise", resolvido: "badge-resolvido" }[s] || "badge-pendente";
  return `<span class="badge ${classe}" data-i18n="${escapeHtml(ROTULO_STATUS[s] || s)}">${escapeHtml(t(ROTULO_STATUS[s] || s))}</span>`;
}

function badgePrioridade(p) {
  const prio = p || "media";
  return `<span class="badge-prio badge-${escapeHtml(prio)}" data-i18n="${escapeHtml(ROTULO_PRIORIDADE[prio] || prio)}">${escapeHtml(t(ROTULO_PRIORIDADE[prio] || prio))}</span>`;
}

function rotuloPerfil(p) { return (ROTULO_PERFIL[p] && t(ROTULO_PERFIL[p])) || (p ? p.charAt(0).toUpperCase() + p.slice(1) : "—"); }

/** Mensagem flutuante no canto (substitui os alert()). tipo: sucesso | erro | info */
function toast(mensagem, tipo = "info", ms = 3200) {
  let area = document.getElementById("toast-area");
  if (!area) {
    area = document.createElement("div");
    area.id = "toast-area";
    document.body.appendChild(area);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${tipo}`;
  I18n.marcar(el, mensagem);
  area.appendChild(el);
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 300); }, ms);
}

/** Estado de carregamento/vazio dentro de um <tbody>. */
function linhaVazia(colunas, texto) {
  return `<tr><td colspan="${colunas}" class="td-vazio">${escapeHtml(t(texto))}</td></tr>`;
}

// ---------------------------------------------------------------------------
// 5. Layout comum (header, sidebar, notificações)
// ---------------------------------------------------------------------------
const PAGINAS_POR_PERFIL = {
  // Página → perfis que podem vê-la no menu (ausente = todos)
  "usuarios.html": ["diretor"],
  "relatorios.html": ["diretor", "coordenador", "gestor"],
};

function preencherHeader() {
  const u = getUsuario();
  if (!u) return;
  const nome = u.nome || u.email || t("Usuário");
  const set = (id, txt) => { const el = document.getElementById(id); if (el) { delete el.dataset.i18n; el.textContent = txt; } };
  set("user-nome", nome);
  set("user-role", rotuloPerfil(u.perfil));
  set("user-avatar", nome.charAt(0).toUpperCase());
  set("greeting-title", t("Olá, {nome}!", {nome: nome.split(" ")[0]}));

  // Qualquer elemento com data-usuario="nome|primeiro-nome|inicial|email|matricula|perfil"
  // recebe o dado da conta (usado nas páginas de aluno e professor).
  const valores = {
    nome, "primeiro-nome": nome.split(" ")[0], inicial: nome.charAt(0).toUpperCase(),
    email: u.email, matricula: u.matricula, perfil: rotuloPerfil(u.perfil),
  };
  document.querySelectorAll("[data-usuario]").forEach((el) => {
    if (el.dataset.usuario in valores) el.textContent = valores[el.dataset.usuario] || "—";
  });
}

/** Página da lista de chamados: aluno/professor usam "minhas-reclamacoes.html", a gestão usa "reclamacoes.html". */
function paginaReclamacoes() {
  return ["aluno", "professor"].includes(getUsuario()?.perfil) ? "minhas-reclamacoes.html" : "reclamacoes.html";
}

function filtrarEscopo(lista, escopo) {
  if (escopo === "minhas") return lista.filter(c => c.meu);
  if (escopo === "area") {
    const area = getUsuario()?.area_id;
    return lista.filter(c => area && c.area_id === area);
  }
  return lista;
}

function ajustarSidebar() {
  const atual = window.location.pathname.split("/").pop() || "index.html";
  const perfil = getUsuario()?.perfil;
  document.querySelectorAll(".sidebar .nav-item").forEach((link) => {
    const href = (link.getAttribute("href") || "").split("/").pop();
    const ativo = href === atual || (atual === "perfil-editar.html" && href === "perfil.html");
    link.classList.toggle("active", ativo);
    if (ativo) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
    const permitidos = PAGINAS_POR_PERFIL[href];
    if (permitidos && !permitidos.includes(perfil)) link.style.display = "none";
  });
}

/** Mostra o nome da escola (vindo das configurações) no header. */
async function carregarNomeEscola() {
  const el = document.getElementById("header-escola");
  if (!el) return;
  try {
    const cfg = await apiFetch("/api/configuracoes");
    if (cfg.nome_escola) { delete el.dataset.i18n; el.textContent = cfg.nome_escola; }
  } catch { /* mantém o texto padrão do HTML */ }
}

// --- Sininho -------------------------------------------------------------
async function atualizarBadgeNotificacoes() {
  const badge = document.getElementById("notif-badge");
  if (!badge) return;
  try {
    const { total } = await apiFetch("/api/notificacoes/nao-lidas");
    badge.textContent = total > 99 ? "99+" : total;
    badge.style.display = total > 0 ? "inline-flex" : "none";
  } catch { /* silencioso */ }
}

async function abrirNotificacoes() {
  const painel = document.getElementById("notif-painel");
  if (!painel) return;
  const aberto = painel.style.display === "block";
  painel.style.display = aberto ? "none" : "block";
  document.getElementById("notif-btn").setAttribute("aria-expanded", String(!aberto));
  if (aberto) return;

  painel.innerHTML = '<div class="notif-vazio" data-i18n="Carregando...">Carregando...</div>';
  try {
    const lista = await apiFetch("/api/notificacoes");
    if (!lista.length) {
      painel.innerHTML = '<div class="notif-vazio" data-i18n="Nenhuma notificação.">Nenhuma notificação.</div>';
      return;
    }
    painel.innerHTML = `
      <div class="notif-topo">
        <strong data-i18n="Notificações">Notificações</strong>
        <button type="button" class="link-action" id="notif-ler-todas" data-i18n="Marcar todas como lidas">Marcar todas como lidas</button>
      </div>
      ${lista.map((n) => `
        <button type="button" class="notif-item ${n.lida ? "" : "nao-lida"}" data-id="${n.id}" data-chamado="${escapeHtml(n.chamado_id || "")}" data-conversa="${escapeHtml(n.conversa_id || "")}" data-tipo="${escapeHtml(n.tipo)}">
          <span class="notif-titulo">${escapeHtml(tituloNotificacao(n))}</span>
          <span class="notif-data">${formatarData(n.criado_em, true)}</span>
        </button>`).join("")}`;

    painel.querySelector("#notif-ler-todas").onclick = async () => {
      await apiFetch("/api/notificacoes/ler-todas", { method: "PUT" });
      painel.querySelectorAll(".nao-lida").forEach((el) => el.classList.remove("nao-lida"));
      atualizarBadgeNotificacoes();
    };
    painel.querySelectorAll(".notif-item").forEach((item) => {
      item.onclick = async () => {
        if (item.classList.contains("nao-lida")) {
          await apiFetch(`/api/notificacoes/${item.dataset.id}/lida`, { method: "PUT" }).catch(() => {});
          item.classList.remove("nao-lida");
          atualizarBadgeNotificacoes();
        }
        if (item.dataset.tipo === "nova_mensagem") {
          const url = ["aluno", "professor"].includes(getUsuario().perfil) ? "fale-direcao.html" : "mensagens.html";
          window.location.href = url + (item.dataset.conversa ? "?conversa=" + encodeURIComponent(item.dataset.conversa) : "");
        } else if (item.dataset.chamado) window.location.href = `${paginaReclamacoes()}?id=${item.dataset.chamado}`;
      };
    });
  } catch (e) {
    painel.innerHTML = `<div class="notif-vazio">${escapeHtml(t(e.message))}</div>`;
  }
}

function tempoAberto(c) {
  if (c.dias_aberto == null) return "";
  if (!c.dias_aberto) return t("Aberto há menos de 1 dia");
  return c.dias_aberto === 1 ? t("Há 1 dia em aberto") : t("Há {n} dias em aberto", {n:c.dias_aberto});
}

// Atualiza a tela apenas quando um chamado completa outro dia.
// Não substitui a resposta digitada nem o status escolhido no formulário.
function acompanharPrazos(itens, atualizar) {
  clearTimeout(acompanharPrazos.timer);
  const viradas = itens.filter(c => c.dias_aberto != null)
    .map(c => Date.parse(c.reaberto_em || c.criado_em) + 86400000 * (c.dias_aberto + 1));
  if (viradas.length) acompanharPrazos.timer = setTimeout(atualizar, Math.max(1000, Math.min(...viradas) - Date.now() + 100));
}

function ordenarAtendimento(a, b) {
  const peso = { urgente: 0, alta: 1, media: 2, baixa: 3 };
  const fechado = c => Number(c.status === "resolvido");
  return fechado(a) - fechado(b) || (fechado(a) ? Date.parse(b.atualizado_em) - Date.parse(a.atualizado_em) :
    peso[a.prioridade] - peso[b.prioridade] || Date.parse(a.reaberto_em || a.criado_em) - Date.parse(b.reaberto_em || b.criado_em));
}

function tituloNotificacao(n) {
  if (n.tipo === "prazo") return t("{titulo} · {dias} dias em aberto · {prioridade}", {titulo:n.titulo, dias:n.dias, prioridade:t(ROTULO_PRIORIDADE[n.prioridade])});
  const titulo = n.titulo || "";
  const modelos = {
    novo_chamado_urgente: [/^URGENTE em (.*?): ([\s\S]*)$/, "URGENTE em {area}: {titulo}", ([, area, titulo]) => ({area: t(area), titulo})],
    novo_chamado: [/^Novo chamado \((.*?)\) em (.*?): ([\s\S]*)$/, "Novo chamado ({prioridade}) em {area}: {titulo}", ([, p, area, titulo]) => ({prioridade: t(ROTULO_PRIORIDADE[p] || p), area: t(area), titulo})],
    status_atualizado: [/^Seu chamado "([\s\S]*)" mudou para: (.*)$/, 'Seu chamado "{titulo}" mudou para: {status}', ([, titulo, status]) => ({titulo, status: t(status)})],
    nova_resposta: [/^Seu chamado "([\s\S]*)" recebeu uma resposta oficial\.$/, 'Seu chamado "{titulo}" recebeu uma resposta oficial.', ([, titulo]) => ({titulo})],
    nova_mensagem: [/^Nova mensagem de (.*)$/, "Nova mensagem de {nome}", ([, nome]) => ({nome})],
  };
  const modelo = modelos[n.tipo];
  const partes = modelo && titulo.match(modelo[0]);
  return partes ? t(modelo[1], modelo[2](partes)) : titulo;
}

document.addEventListener("idiomaAlterado", () => {
  if (!getUsuario()) return;
  preencherHeader();
  const painel = document.getElementById("notif-painel");
  if (painel?.style.display === "block") { painel.style.display = "none"; abrirNotificacoes(); }
});

function configurarNotificacoes() {
  const btn = document.getElementById("notif-btn");
  if (!btn) return;
  btn.setAttribute("aria-controls", "notif-painel");
  btn.setAttribute("aria-expanded", "false");
  btn.addEventListener("click", (e) => { e.stopPropagation(); abrirNotificacoes(); });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || btn.getAttribute("aria-expanded") !== "true") return;
    e.stopImmediatePropagation();
    abrirNotificacoes();
    btn.focus();
  }, true);
  document.addEventListener("click", (e) => {
    const painel = document.getElementById("notif-painel");
    if (painel && !painel.contains(e.target) && painel.style.display === "block") abrirNotificacoes();
  });
  atualizarBadgeNotificacoes();
  setInterval(atualizarBadgeNotificacoes, 30000);
}

// --- Inicialização comum ---------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  // Páginas públicas (login) marcam <body data-publica="true">
  if (document.body.dataset.publica === "true") return;
  if (!exigirLogin()) return;

  preencherHeader();
  ajustarSidebar();
  const conta = getUsuario();
  if (conta.perfil === "gestor") {
    document.querySelectorAll("[data-area-gestor]").forEach(el => {
      I18n.marcar(el, "Minha área: {area}", {area:t(conta.area_nome || "—")});
    });
  }
  const menu = document.getElementById("menu-aberto");
  const fechar = document.querySelector(".fechar-menu");
  const principal = document.querySelector(".main");
  const celular = matchMedia("(max-width: 768px)");
  function atualizarMenu() {
    const aberto = celular.matches && menu.checked;
    principal.inert = aberto;
    menu.setAttribute("aria-expanded", String(aberto));
    if (aberto) fechar.focus();
  }
  function fecharMenu() {
    menu.checked = false;
    atualizarMenu();
    menu.focus();
  }
  menu.setAttribute("aria-controls", "menu-principal");
  atualizarMenu();
  menu.addEventListener("change", atualizarMenu);
  window.addEventListener("pageshow", () => { menu.checked = false; atualizarMenu(); });
  fechar.addEventListener("click", fecharMenu);
  celular.addEventListener("change", () => { menu.checked = false; atualizarMenu(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.checked) fecharMenu();
  });
  { const t = obterPreferencias().tema; if (window.alternarTema) window.alternarTema(t === "escuro"); }
  configurarNotificacoes();
  carregarNomeEscola();

  // Revalida o token em segundo plano e atualiza dados do usuário
  apiFetch("/api/auth/me").then((u) => { setUsuario(u); preencherHeader(); }).catch(() => {});
});

// Expõe no window para os atributos onclick="" do HTML
Object.assign(window, {
  API_BASE_URL, getToken, setToken, getUsuario, setUsuario, logout, exigirLogin, apiFetch,
  escapeHtml, formatarData, formatarHora, badgeStatus, badgePrioridade, rotuloPerfil, toast, linhaVazia, obterPreferencias, salvarPreferencias, paginaReclamacoes,
  ROTULO_STATUS, ROTULO_PRIORIDADE, ROTULO_PERFIL,
});
