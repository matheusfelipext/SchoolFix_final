/* Conversas do aluno e do professor. A direção é o contato inicial. */
let conversaId = null;
let ultimaEm = null;
let timer = null;

document.addEventListener("DOMContentLoaded", iniciar);

async function iniciar() {
  configurarEnvio();
  const seletor = document.getElementById("fd-conversa");
  const box = document.getElementById("fd-mensagens");
  try {
    const contatos = await apiFetch("/api/usuarios/contatos");
    const diretor = contatos.find(c => c.perfil === "diretor");
    const principal = diretor ? await apiFetch("/api/conversas", {method:"POST",body:{destinatario_id:diretor.id}}) : null;
    const lista = await apiFetch("/api/conversas");
    if (!lista.length) { I18n.marcar(box, "Canal indisponível."); return; }
    seletor.replaceChildren(...lista.map(c => new Option(c.outro_nome + " · " + rotuloPerfil(c.outro_perfil), c.id)));
    document.getElementById("fd-escolha").hidden = lista.length < 2;
    const alvo = new URLSearchParams(location.search).get("conversa");
    const abrir = id => {
      const c = lista.find(x => x.id === id);
      if (!c) return;
      clearInterval(timer);
      seletor.value = conversaId = c.id;
      ultimaEm = null;
      const nome = document.getElementById("fd-titulo");
      delete nome.dataset.i18n;
      nome.textContent = c.outro_nome;
      const sub = document.getElementById("fd-sub");
      delete sub.dataset.i18n;
      sub.textContent = rotuloPerfil(c.outro_perfil) + " · " + t("Mensagem direta");
      document.getElementById("fd-input").disabled = false;
      document.getElementById("fd-input").value = "";
      document.getElementById("fd-enviar").disabled = false;
      box.innerHTML = "";
      buscarMensagens(true);
      timer = setInterval(() => buscarMensagens(false), 4000);
    };
    seletor.onchange = () => abrir(seletor.value);
    abrir(lista.find(c => c.id === alvo)?.id || principal?.id || lista[0].id);
  } catch (e) { box.textContent = t(e.message); }
}

function boasVindas() {
  return '<p class="td-vazio msg-boas-vindas" data-i18n="Inicie a conversa enviando uma mensagem.">Inicie a conversa enviando uma mensagem.</p>';
}

async function buscarMensagens(inicial) {
  if (!conversaId) return;
  const box = document.getElementById("fd-mensagens");
  try {
    const q = ultimaEm ? `?depois=${encodeURIComponent(ultimaEm)}` : "";
    const atual = conversaId;
    const msgs = await apiFetch(`/api/conversas/${atual}/mensagens${q}`);
    if (atual !== conversaId) return;

    if (inicial) box.innerHTML = "";                        // tira o "Carregando..."
    if (inicial && !msgs.length) { box.innerHTML = boasVindas(); return; }
    if (!msgs.length) return;

    box.querySelector(".msg-boas-vindas")?.remove();
    const meuId = getUsuario()?.id;
    box.insertAdjacentHTML("beforeend", msgs.map((m) => `
      <article class="msg ${m.autor_id === meuId ? "msg-minha" : ""}">
        <div class="msg-topo"><strong>${escapeHtml(m.autor_id === meuId ? t("Você") : m.autor_nome)}</strong><span>${formatarHora(m.criado_em)}</span></div>
        <p>${escapeHtml(m.texto)}</p>
      </article>`).join(""));
    ultimaEm = msgs[msgs.length - 1].criado_em;
    box.scrollTop = box.scrollHeight;
  } catch (e) {
    if (inicial) box.innerHTML = `<p class="td-vazio">${escapeHtml(t(e.message))}</p>`;
  }
}

function configurarEnvio() {
  const input = document.getElementById("fd-input");
  const btn = document.getElementById("fd-enviar");
  const enviar = async () => {
    const texto = input.value.trim();
    if (!texto || !conversaId) return;
    input.value = "";
    try {
      await apiFetch(`/api/conversas/${conversaId}/mensagens`, { method: "POST", body: { texto } });
      buscarMensagens(false);
    } catch (e) { toast(e.message, "erro"); input.value = texto; }
  };
  btn.addEventListener("click", enviar);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); enviar(); } });
}
