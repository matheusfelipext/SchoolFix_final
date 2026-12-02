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
      labels: ["Baixa", "Média", "Alta", "Urgente"].map(k => t(k)),
      datasets: [{
        data: [s.por_prioridade.baixa, s.por_prioridade.media, s.por_prioridade.alta, s.por_prioridade.urgente],
        backgroundColor: [cor.paleta[0], cor.paleta[1], cor.paleta[2], cor.paleta[3]],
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
  cvC.parentElement.style.height = Math.max(240, Object.keys(s.por_categoria).length * 35 + 36) + "px";
  const labels = Object.keys(s.por_categoria);
  chartCategoria = new Chart(cvC, {
    type: "bar",
    data: {
      labels: labels.length ? labels.map(k => t(k)) : [t("Sem dados")],
      datasets: [{
        label: t("Quantidade"),
        data: labels.length ? Object.values(s.por_categoria) : [0],
        backgroundColor: labels.map((_, i) => cor.paleta[(i + 4) % cor.paleta.length]),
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

// Exportar: usa o "Formato de exportação" de Configurações (csv = baixa planilha; pdf = imprimir)
async function exportarRelatorio() {
  if (obterPreferencias().formato_exportacao === "pdf") { window.print(); return; }
  try {
    const chamados = await apiFetch("/api/chamados");
    const cols = ["protocolo", "titulo", "categoria", "area", "prioridade", "status", "autor_nome", "criado_em"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cabecalhos = ["Protocolo", "Título", "Categoria", "Área", "Prioridade", "Status", "Autor", "Criado em"];
    const formatadores = {
      criado_em: c => formatarData(c.criado_em, true),
      status: c => t(ROTULO_STATUS[c.status]),
      prioridade: c => t(ROTULO_PRIORIDADE[c.prioridade]),
      categoria: c => t(c.categoria),
      area: c => t(c.area),
      autor_nome: c => c.anonimo ? t("Anônimo") : c.autor_nome,
    };
    const linhas = [cabecalhos.map(k => esc(t(k))).join(";")];
    for (const chamado of chamados) {
      const valores = cols.map(k => esc(formatadores[k] ? formatadores[k](chamado) : chamado[k]));
      linhas.push(valores.join(";"));
    }
    const arquivo = new Blob(["\ufeff" + linhas.join("\r\n")], {type: "text/csv;charset=utf-8"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(arquivo);
    link.download = `schoolfix-${I18n.idioma === "en-US" ? "reports" : "chamados"}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast(t("{n} chamados exportados em CSV.", {n: chamados.length}), "sucesso");
  } catch (e) { toast(e.message, "erro"); }
}
