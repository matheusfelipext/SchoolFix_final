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
    const pendentes = lista.filter(c => c.status === "pendente");
    document.getElementById("kpi-total").textContent = lista.length;
    document.getElementById("kpi-pendentes").textContent = pendentes.length;
    document.getElementById("kpi-analise").textContent = lista.filter(c => c.status === "em_analise").length;
    document.getElementById("kpi-resolvidas").textContent = lista.filter(c => c.status === "resolvido").length;
    const prioridade = { urgente: 0, alta: 1, media: 2, baixa: 3 };
    const fila = pessoal ? lista : pendentes.sort((a, b) => prioridade[a.prioridade] - prioridade[b.prioridade]);
    const url = document.querySelector(".painel-lista a").getAttribute("href");
    const itens = fila.slice(0, 5).map(c => {
      const destino = url + (url.includes("?") ? "&" : "?") + "id=" + encodeURIComponent(c.id);
      return `<li><a class="postagem-recente" href="${escapeHtml(destino)}">
        <span class="postagem-dados"><strong>${escapeHtml(c.titulo)}</strong>
          <small>${t(c.tipo === "sugestao" ? "Sugestão" : "Reclamação")} · ${escapeHtml(t(c.categoria))} · ${formatarData(c.criado_em)}</small>
        </span>
        ${pessoal ? badgeStatus(c.status) : badgePrioridade(c.prioridade)}
        <i class="ti ti-chevron-right" aria-hidden="true"></i>
      </a></li>`;
    });
    recentes.innerHTML = itens.join("") || `<li class="td-vazio">${t(pessoal ? "Você ainda não publicou no mural." : "Nenhuma postagem pendente.")}</li>`;
    if (!pessoal) renderizarCategorias(lista);
  } catch (erro) {
    recentes.textContent = t("Erro ao carregar dados.");
    toast(erro.message, "erro");
  }
}

function renderizarCategorias(lista) {
  const categorias = new Map();
  for (const c of lista) categorias.set(c.categoria, (categorias.get(c.categoria) || 0) + 1);
  const ordenadas = [...categorias].sort((a,b) => b[1] - a[1]);
  document.getElementById("mapa-categorias").innerHTML = ordenadas.map(([nome, n]) =>
    `<div class="bar-row">
      <div class="bar-label-row"><span>${escapeHtml(t(nome))}</span><span class="count">${n}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${n / lista.length * 100}%;background:var(--primary)"></div></div>
    </div>`
  ).join("") || t("Sem dados.");
}
