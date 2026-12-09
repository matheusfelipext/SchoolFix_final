/* Cada painel usa o mesmo recorte de postagens que seus links no mural. */
document.addEventListener("DOMContentLoaded", carregarDashboard);

async function carregarDashboard() {
  const usuario = getUsuario();
  if (!usuario) return;
  const pessoal = ["aluno", "professor"].includes(usuario.perfil);
  const escopo = pessoal ? "minhas" : usuario.perfil === "gestor" ? "area" : "";
  const recentes = document.getElementById("tabela-recentes");
  try {
    const lista = filtrarEscopo(await apiFetch("/api/chamados"), escopo);
    if (escopo === "area" && usuario.area_nome) {
      I18n.marcar(document.getElementById("escopo-inicio"), "Minha área: {area}", {area: t(usuario.area_nome)});
    }
    acompanharPrazos(lista, carregarDashboard);
    const pendentes = lista.filter(c => c.status === "pendente");
    document.getElementById("kpi-total").textContent = lista.length;
    document.getElementById("kpi-pendentes").textContent = pendentes.length;
    document.getElementById("kpi-analise").textContent = lista.filter(c => c.status === "em_analise").length;
    document.getElementById("kpi-resolvidas").textContent = lista.filter(c => c.status === "resolvido").length;
    const fila = pessoal ? lista : lista.filter(c => c.status !== "resolvido").sort(ordenarAtendimento);
    const atalho = document.querySelector(".painel-lista a");
    const url = atalho.dataset.listaOrigem || atalho.getAttribute("href");
    const itens = fila.slice(0, 5).map(c => {
      const destino = url + (url.includes("?") ? "&" : "?") + "id=" + encodeURIComponent(c.id);
      return `<li><a class="postagem-recente" href="${escapeHtml(destino)}">
        <span class="postagem-dados"><strong>${escapeHtml(c.titulo)}</strong>
          <small>${t(c.tipo === "sugestao" ? "Sugestão" : "Reclamação")} · ${escapeHtml(t(c.categoria))} · ${tempoAberto(c) || formatarData(c.criado_em)}</small>
        </span>
        ${pessoal ? badgeStatus(c.status) : `<span class="fila-etiquetas">${badgeStatus(c.status)}${badgePrioridade(c.prioridade)}</span>`}
        <i class="ti ti-chevron-right" aria-hidden="true"></i>
      </a></li>`;
    });
    recentes.innerHTML = itens.join("") || `<li class="td-vazio">${t(pessoal ? "Você ainda não publicou no mural." : "Nenhuma postagem em aberto.")}</li>`;

  } catch (erro) {
    recentes.textContent = t("Erro ao carregar dados.");
    toast(erro.message, "erro");
  }
}
