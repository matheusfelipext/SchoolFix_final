/* chat.js — Chat geral por canais.

   GET  /api/canais                               canais que meu perfil vê
   GET  /api/canais/<id>/mensagens?depois=<ISO>   novas desde a última consulta
   POST /api/canais/<id>/mensagens

   Não há WebSocket: usamos "polling" — a cada 4 s pedimos só as mensagens
   novas (parâmetro `depois`) e as acrescentamos no fim da conversa. */

let canalAtualId = null;
let ultimaMensagemEm = null;
let timerPolling = null;

document.addEventListener("DOMContentLoaded", () => {
  carregarCanais();
  configurarEnvio();
});

async function carregarCanais() {
  const box = document.getElementById("lista-canais");
  try {
    const canais = await apiFetch("/api/canais");
    if (!canais.length) { box.innerHTML = '<div class="notif-vazio" data-i18n="Nenhum canal disponível.">Nenhum canal disponível.</div>'; return; }
    const seletor = document.getElementById("canal-mobile");
    seletor.replaceChildren(...canais.map(c => new Option("# " + t(c.nome), c.id)));
    seletor.onchange = () => { const c = canais.find(x => x.id === seletor.value); if (c) selecionarCanal(c.id,t(c.nome),t(c.descricao || "")); };
    box.innerHTML = canais.map((c) => `
      <button type="button" class="channel-item" data-id="${c.id}" data-nome="${escapeHtml(t(c.nome))}" data-desc="${escapeHtml(t(c.descricao || ""))}">
        <strong># ${escapeHtml(t(c.nome))} ${c.privado ? '<i class="ti ti-lock" title="Privado" data-i18n-title="Privado"></i>' : ""}</strong>
        <p>${escapeHtml(t(c.descricao || ""))}</p>
      </button>`).join("");
    box.querySelectorAll(".channel-item").forEach((el) =>
      el.addEventListener("click", () => selecionarCanal(el.dataset.id, el.dataset.nome, el.dataset.desc)));
    selecionarCanal(canais[0].id, t(canais[0].nome), t(canais[0].descricao || ""));
  } catch (e) {
    box.innerHTML = `<div class="notif-vazio">${escapeHtml(t(e.message))}</div>`;
  }
}

function selecionarCanal(id, nome, descricao) {
  if (canalAtualId !== id) document.getElementById("chat-input").value = "";
  document.getElementById("canal-mobile").value = id;
  canalAtualId = id;
  ultimaMensagemEm = null;
  document.querySelectorAll(".channel-item").forEach((el) => el.classList.toggle("active", el.dataset.id === id));
  delete document.getElementById("canal-nome-atual").dataset.i18n;
  delete document.getElementById("canal-desc-atual").dataset.i18n;
  document.getElementById("canal-nome-atual").textContent = `# ${nome}`;
  document.getElementById("canal-desc-atual").textContent = descricao || "";
  document.getElementById("chat-input").disabled = false;
  document.getElementById("chat-enviar").disabled = false;
  document.getElementById("chat-mensagens").innerHTML = '<p class="td-vazio" data-i18n="Carregando...">Carregando...</p>';

  clearInterval(timerPolling);
  buscarMensagens(true);
  timerPolling = setInterval(() => buscarMensagens(false), 4000);
}

async function buscarMensagens(inicial) {
  if (!canalAtualId) return;
  const box = document.getElementById("chat-mensagens");
  const canalNaHora = canalAtualId;
  try {
    const q = ultimaMensagemEm ? `?depois=${encodeURIComponent(ultimaMensagemEm)}` : "";
    const msgs = await apiFetch(`/api/canais/${canalNaHora}/mensagens${q}`);
    if (canalNaHora !== canalAtualId) return;   // usuário trocou de canal no meio

    if (inicial) box.innerHTML = msgs.length ? "" : '<p class="td-vazio" data-i18n="Nenhuma mensagem neste canal ainda.">Nenhuma mensagem neste canal ainda.</p>';
    if (msgs.length) {
      if (box.querySelector(".td-vazio")) box.innerHTML = "";
      box.insertAdjacentHTML("beforeend", msgs.map(renderMensagem).join(""));
      ultimaMensagemEm = msgs[msgs.length - 1].criado_em;
      box.scrollTop = box.scrollHeight;
    }
  } catch (e) {
    if (inicial) box.innerHTML = `<p class="td-vazio">${escapeHtml(t(e.message))}</p>`;
  }
}

function renderMensagem(m) {
  const minha = m.autor_id === getUsuario()?.id;
  return `
    <article class="msg ${minha ? "msg-minha" : ""}">
      <div class="msg-topo">
        <strong>${escapeHtml(m.autor_nome)} <span class="text-muted">· ${rotuloPerfil(m.autor_perfil)}</span></strong>
        <span>${formatarHora(m.criado_em)}</span>
      </div>
      <p>${escapeHtml(m.texto)}</p>
    </article>`;
}

function configurarEnvio() {
  const input = document.getElementById("chat-input");
  const btn = document.getElementById("chat-enviar");

  const enviar = async () => {
    const texto = input.value.trim();
    if (!texto || !canalAtualId) return;
    input.value = "";
    try {
      await apiFetch(`/api/canais/${canalAtualId}/mensagens`, { method: "POST", body: { texto } });
      buscarMensagens(false);
    } catch (e) { toast(e.message, "erro"); input.value = texto; }
  };

  btn.addEventListener("click", enviar);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); enviar(); } });
}
