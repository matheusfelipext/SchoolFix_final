/* ============================================================================
   acessibilidade.js — leitura em voz alta com a voz do navegador (Web Speech API).
   Carregado em todas as páginas (login e os quatro portais), sempre por último.
   Ligado na barra ♿ ("Ler em voz alta"): o que está sob o mouse ou sob o foco do
   teclado é lido em português. "Ler a página inteira" lê o <main> do início ao fim.
   ========================================================================== */
(function () {
  // Esc fecha o painel de notificações
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const p = document.getElementById("notif-painel"); if (p) p.style.display = "none"; } });

  const botaoLibras = document.getElementById("acess-libras");
  const widget = document.querySelector("[vw]");
  if (botaoLibras && widget) {
    botaoLibras.addEventListener("click", () => {
      if (widget.dataset.pronto) { widget.querySelector("[vw-access-button]")?.click(); return; }
      botaoLibras.disabled = true;
      const script = document.createElement("script");
      script.src = "https://vlibras.gov.br/app/vlibras-plugin.js";
      function falhar() {
        widget.hidden = true;
        botaoLibras.disabled = false;
        script.remove();
        toast("Não foi possível carregar o VLibras. Tente novamente.", "erro");
      }
      script.onload = () => {
        if (!window.VLibras?.Widget) return falhar();
        widget.hidden = false;
        new window.VLibras.Widget("https://vlibras.gov.br/app");
        widget.dataset.pronto = "1";
        botaoLibras.disabled = false;
      };
      script.onerror = falhar;
      document.head.appendChild(script);
    });
  }
  for (const id of ["acess-fonte", "acess-contraste", "acess-espaco"]) {
    const campo = document.getElementById(id);
    if (!campo) continue;
    campo.checked = localStorage.getItem("schoolfix_" + id) === "1";
    campo.addEventListener("change", () => localStorage.setItem("schoolfix_" + id, campo.checked ? "1" : "0"));
  }
  const CHAVE = "schoolfix_voz";
  const sintese = window.speechSynthesis;
  const chk = document.getElementById("acess-voz");
  const btnTudo = document.getElementById("acess-ler-pagina");
  if (!sintese || !chk) { chk?.closest("label")?.remove(); btnTudo?.remove(); return; }

  let ultimo = null, timer = null;
  const SELETOR = "h1, h2, h3, p, li, td, th, label, button, a, summary, .kpi-value, .stat-value, .badge, .toast";

  function falar(texto, cancelar = true) {
    if (!texto) return;
    if (cancelar) sintese.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = I18n.idioma; u.rate = 1.05;
    const voz = sintese.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith(I18n.idioma.slice(0, 2)));
    if (voz) u.voice = voz;
    sintese.speak(u);
  }
  function textoDe(el) {
    if (el.matches("input, select, textarea")) {
      const rotulo = el.labels?.[0]?.textContent || el.getAttribute("aria-label") || el.placeholder || "";
      return el.type === "password" ? rotulo.trim() : `${rotulo.trim()}. ${el.value ? t("Valor: {valor}", {valor: el.value}) : t("campo vazio")}`;
    }
    const alvo = el.closest(SELETOR) || el;
    return (alvo.getAttribute("aria-label") || alvo.textContent || "").replace(/\s+/g, " ").trim().slice(0, 300);
  }
  function aoPassar(e) {
    const el = e.target.closest(SELETOR + ", input, select, textarea");
    if (!el || el === ultimo) return;
    ultimo = el; clearTimeout(timer);
    timer = setTimeout(() => chk.checked && falar(textoDe(el)), 180);
  }
  function aoFocar(e) { ultimo = e.target; if (chk.checked) falar(textoDe(e.target)); }
  function ligar(ativo) {
    chk.checked = ativo; localStorage.setItem(CHAVE, ativo ? "1" : "0");
    document[ativo ? "addEventListener" : "removeEventListener"]("mouseover", aoPassar);
    document[ativo ? "addEventListener" : "removeEventListener"]("focusin", aoFocar);
    if (ativo) falar(t("Leitura em voz alta ligada. Passe o mouse ou use Tab para ouvir.")); else sintese.cancel();
  }
  chk.addEventListener("change", () => ligar(chk.checked));
  if (localStorage.getItem(CHAVE) === "1") ligar(true);

  btnTudo?.addEventListener("click", () => {
    if (sintese.speaking) { sintese.cancel(); btnTudo.classList.remove("ativo"); return; }
    const main = document.querySelector("main") || document.body;
    const partes = [...main.querySelectorAll("h1, h2, h3, p, li, td, th, label, .kpi-label, .kpi-value")]
      .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim()).filter((t) => t.length > 1);
    sintese.cancel(); btnTudo.classList.add("ativo");
    partes.forEach((p, i) => falar(p, i === 0));
    const fim = setInterval(() => { if (!sintese.speaking) { btnTudo.classList.remove("ativo"); clearInterval(fim); } }, 500);
  });


})();
