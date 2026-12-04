/* relatorios.js — Gráficos e KPIs (Chart.js) a partir de /api/chamados/estatisticas.
   As cores são lidas das variáveis CSS para funcionar no tema claro e escuro. */

let chartPrioridade = null;
let chartCategoria = null;
let statsCache = null;

document.addEventListener("DOMContentLoaded", () => { carregarRelatorios(); document.getElementById("btn-exportar")?.addEventListener("click", exportarRelatorio); });
document.addEventListener("idiomaAlterado", () => { if (statsCache) { preencherCards(statsCache); desenharGraficos(statsCache); } });
document.addEventListener("temaAlterado", () => statsCache && desenharGraficos(statsCache));

async function carregarRelatorios() {
  try {
    statsCache = await apiFetch("/api/chamados/estatisticas");
    preencherCards(statsCache);
    desenharGraficos(statsCache);
  } catch (e) {
    toast(e.message, "erro");
  }
}

function preencherCards(s) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set("stat-total", s.total);
  set("stat-taxa", `${s.taxa_resolucao}%`);
  set("stat-taxa-nota", t("{n} de {total} resolvidos", {n: s.por_status.resolvido, total: s.total}));
  set("stat-categoria", t(s.categoria_mais_frequente || "—"));
  const qtdCat = s.categoria_mais_frequente ? s.por_categoria[s.categoria_mais_frequente] : 0;
  set("stat-categoria-nota", qtdCat ? t("{n} ocorrências nesta categoria", {n: qtdCat}) : "");
  set("stat-espera", s.maior_espera === null ? "—" : s.maior_espera === 1 ? t("1 dia") : s.maior_espera === 0 ? t("Menos de 1 dia") : t("{n} dias", {n:s.maior_espera}));
  set("stat-espera-nota", t("Entre chamados em aberto"));
  set("stat-urgentes", s.urgentes_abertos);
}

function coresTema() {
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim();
  return {
    texto: v("--text-secondary"), grade: v("--border"), fundo: v("--bg-card"),
    paleta: [v("--success"), v("--warning"), v("--danger"), "#8b5cf6", v("--info"), v("--primary"), "#ec4899", "#06b6d4"],
  };
}

function desenharGraficos(s) {
  if (typeof Chart === "undefined") return;
  const cor = coresTema();
  const fonte = { family: "Inter", size: 12 };

  // --- Donut de prioridades ---
  const cvP = document.getElementById("chartPrioridade");
  const distribuicao = ["baixa","media","alta","urgente"].map(k => t(ROTULO_PRIORIDADE[k]) + " (" + s.por_prioridade[k] + ")");
  cvP.setAttribute("aria-label", distribuicao.join(", "));
  if (chartPrioridade) chartPrioridade.destroy();
  chartPrioridade = new Chart(cvP, {
    type: "doughnut",
    plugins: [{
      id: "totalNoCentro",
      afterDatasetsDraw(chart) {
        const arco = chart.getDatasetMeta(0).data[0];
        if (!arco || !arco.innerRadius) return;
        const ctx = chart.ctx;
        ctx.save();
        ctx.fillStyle = cor.texto;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "600 " + Math.min(32, arco.innerRadius * 0.65) + "px Inter, sans-serif";
        ctx.fillText(String(s.total), arco.x, arco.y, arco.innerRadius * 1.65);
        ctx.restore();
      }
    }],
    data: {
      labels: distribuicao,
      datasets: [{
        data: [s.por_prioridade.baixa, s.por_prioridade.media, s.por_prioridade.alta, s.por_prioridade.urgente],
        backgroundColor: ["#14976d", "#e0a110", "#e86420", "#c8294a"],
        borderColor: cor.fundo, borderWidth: 2,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: "72%",
      plugins: { legend: { position: "bottom", labels: { color: cor.texto, padding: 14, font: fonte } } },
    },
  });

  // --- Barras por categoria ---
  const cvC = document.getElementById("chartCategoria");
  if (chartCategoria) chartCategoria.destroy();
  const grupos = getUsuario().perfil === "gestor" ?
    { "Pendente": s.por_status.pendente, "Em Análise": s.por_status.em_analise, "Resolvido": s.por_status.resolvido } : s.por_categoria;
  cvC.parentElement.style.height = Math.max(240, Object.keys(grupos).length * 35 + 36) + "px";
  const labels = Object.keys(grupos);
  cvC.setAttribute("aria-label", labels.map(k => t(k) + " (" + grupos[k] + ")").join(", ") || t("Sem dados"));
  chartCategoria = new Chart(cvC, {
    type: "bar",
    data: {
      labels: labels.length ? labels.map(k => t(k)) : [t("Sem dados")],
      datasets: [{
        label: t("Quantidade"),
        data: labels.length ? Object.values(grupos) : [0],
        backgroundColor: getUsuario().perfil === "gestor" ? ["#ce8415","#3071dd","#14976d"] : labels.map((_, i) => cor.paleta[(i + 4) % cor.paleta.length]),
        borderRadius: 6, maxBarThickness: 38,
      }],
    },
    options: {
      indexAxis: "y",
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { display: false }, ticks: { autoSkip: false, color: cor.texto, font: fonte } },
        x: { beginAtZero: true, ticks: { precision: 0, color: cor.texto, font: fonte }, grid: { color: cor.grade } },
      },
    },
  });
}

async function exportarRelatorio() {
  const formato = obterPreferencias().formato_exportacao;
  if (formato === "pdf") { window.print(); return; }
  const botao = document.getElementById("btn-exportar");
  botao.disabled = true;
  try {
    const chamados = await apiFetch("/api/chamados");
    const agora = new Date();
    const planilha = formato !== "csv-simples";
    const extensao = planilha ? "xlsx" : "csv";
    const arquivo = planilha ? await Exportacao.excel(chamados, agora) : Exportacao.csv(chamados);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(arquivo);
    link.download = `schoolfix-${I18n.idioma === "en-US" ? "reports" : "chamados"}-${agora.toISOString().slice(0, 10)}.${extensao}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    const mensagem = chamados.length === 1 ? "1 chamado exportado em {formato}." : "{n} chamados exportados em {formato}.";
    toast(t(mensagem, {n: chamados.length, formato: extensao.toUpperCase()}), "sucesso");
  } catch (e) {
    toast(e.message || t("Não foi possível gerar a planilha. Tente novamente."), "erro");
  } finally {
    botao.disabled = false;
  }
}
