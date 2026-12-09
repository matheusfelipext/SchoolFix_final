/* grade.js — Grade de horários (aluno) / Grade de aulas (professor).
   A tabela vem pronta no HTML; aqui só destacamos o dia de hoje (coluna) e,
   se estiver dentro de um horário de aula, a faixa em andamento (linha). */

document.addEventListener("DOMContentLoaded", () => {
  const tabela = document.querySelector("table");
  if (!tabela) return;
  const agora = new Date();
  const dia = agora.getDay();                       // 0 = domingo ... 6 = sábado
  const aviso = document.getElementById("grade-hoje");
  const nomeDia = agora.toLocaleDateString(I18n.idioma, {weekday: "long"});

  if (dia < 1 || dia > 5) {
    if (aviso) aviso.textContent = t("Hoje é {dia} — sem aulas na grade.", {dia: nomeDia});
    return;
  }
  // coluna 0 = horário; segunda = coluna 1 ... sexta = coluna 5
  tabela.querySelectorAll("tr").forEach((tr) => {
    const cel = tr.children[dia];
    if (cel) cel.classList.add("col-hoje");
  });
  if (aviso) aviso.textContent = t("Hoje é {dia} — a coluna destacada é o seu dia.", {dia: nomeDia});

  // "19h00 – 20h40" → minutos desde 00:00
  const minutos = (h, m) => Number(h) * 60 + Number(m);
  const agoraMin = minutos(agora.getHours(), agora.getMinutes());
  tabela.querySelectorAll("tbody tr").forEach((tr) => {
    const horario = tr.querySelector("th");
    const m = (horario?.dataset.i18n || horario?.textContent || "").match(/(\d{1,2})h(\d{2}).*?(\d{1,2})h(\d{2})/);
    if (!m) return;
    if (agoraMin >= minutos(m[1], m[2]) && agoraMin <= minutos(m[3], m[4])) {
      tr.classList.add("faixa-agora");
      if (aviso) aviso.textContent += " " + t("Aula em andamento agora.");
    }
  });
});

// A tabela semanal continua sendo a única fonte da agenda por dia.
document.addEventListener("DOMContentLoaded", () => {
  const semana = document.querySelector(".grade-semana table");
  const select = document.getElementById("grade-dia");
  if (!semana || !select) return;
  const dias = Array.from(semana.tHead.rows[0].cells).slice(1);
  const hoje = new Date().getDay();
  function desenhar() {
    const indice = Number(select.value);
    const agenda = document.getElementById("grade-agenda");
    agenda.replaceChildren(...Array.from(semana.tBodies[0].rows, linha => {
      const li = document.createElement("li"), hora = document.createElement("small"), aula = document.createElement("strong");
      hora.textContent = t(linha.cells[0].dataset.i18n || linha.cells[0].textContent);
      const valor = linha.cells[indice].dataset.i18n || linha.cells[indice].textContent.trim();
      aula.textContent = t(valor === "—" ? "Sem aula neste horário." : valor);
      li.append(hora,aula);
      return li;
    }));
  }
  function carregar(indice) {
    select.replaceChildren(...dias.map((dia,i) => new Option(t(dia.dataset.i18n || dia.textContent), i+1)));
    select.value = String(indice);
    desenhar();
  }
  carregar(hoje >= 1 && hoje <= 5 ? hoje : 1);
  select.closest(".grade-mobile").classList.add("pronta");
  select.addEventListener("change", desenhar);
  document.addEventListener("idiomaAlterado", () => carregar(Number(select.value)));
});
