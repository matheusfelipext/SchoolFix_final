/* Exportações de Relatórios. A biblioteca do Excel é local e só carrega ao exportar XLSX. */
const Exportacao = (() => {
  const cabecalhos = ["Protocolo", "Título", "Categoria", "Área", "Prioridade", "Status", "Autor", "Criado em"];
  const larguras = [17, 47, 20, 20, 17, 19, 24, 23];
  const estilos = {
    baixa: ["E1F4EF", "135B4E"], media: ["FFF1C7", "795300"],
    alta: ["FFE3D4", "913C14"], urgente: ["FFE0E4", "8C2137"],
    pendente: ["FFF1C7", "795300"], em_analise: ["DDEBFF", "174778"], resolvido: ["DDF3E6", "155637"],
  };

  function valores(c) {
    return [c.protocolo, c.titulo, t(c.categoria), t(c.area), t(ROTULO_PRIORIDADE[c.prioridade] || c.prioridade),
      t(ROTULO_STATUS[c.status] || c.status), c.anonimo ? t("Anônimo") : c.autor_nome].map(v => String(v ?? ""));
  }

  function csv(chamados) {
    const linhas = [cabecalhos.map(k => t(k)), ...chamados.map(c => [...valores(c), formatarData(c.criado_em, true)])];
    function celula(valor) {
      const seguro = /^[\s]*[=+@-]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
      return '"' + seguro.replace(/"/g, '""') + '"';
    }
    return new Blob(["\uFEFF", linhas.map(l => l.map(celula).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  }

  function preenchimento(cor) {
    return { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + cor } };
  }

  // Excel guarda datas sem fuso. Convertemos o instante para a hora civil da escola.
  function dataExcel(valor, formatador) {
    if (!valor) return null;
    const instante = new Date(valor);
    if (Number.isNaN(instante.getTime())) return null;
    const partes = Object.fromEntries(formatador.formatToParts(instante).map(p => [p.type, p.value]));
    return new Date(Date.UTC(+partes.year, partes.month - 1, +partes.day, +partes.hour, +partes.minute, +partes.second));
  }

  function faixa(folha, linha, texto, fundo, cor, tamanho, altura) {
    folha.mergeCells(linha, 1, linha, cabecalhos.length);
    const celula = folha.getCell(linha, 1);
    celula.value = texto;
    celula.fill = preenchimento(fundo);
    celula.font = { name: "Calibri", size: tamanho, bold: linha === 1, color: { argb: "FF" + cor } };
    celula.alignment = { vertical: "middle", indent: 1 };
    folha.getRow(linha).height = altura;
  }

  function adicionarResumo(folha, chamados) {
    const fim = Math.max(5, folha.rowCount);
    const protocolos = `A5:A${fim}`;
    const status = `F5:F${fim}`;
    const linha = folha.getRow(3);
    linha.height = 33;
    const indicadores = [
      ["pendente", "Pendentes"], ["em_analise", "Em Análise"], ["resolvido", "Resolvidos"],
    ];
    for (const [i, [chave, titulo]] of indicadores.entries()) {
      const rotulo = t(ROTULO_STATUS[chave]);
      linha.getCell(i * 2 + 1).value = t(titulo);
      linha.getCell(i * 2 + 2).value = {
        formula: `COUNTIFS(${protocolos},"<>",${status},"${rotulo}")`,
        result: chamados.filter(c => c.protocolo && c.status === chave).length,
      };
    }
    const total = chamados.filter(c => c.protocolo).length;
    linha.getCell(7).value = t("Taxa de Resolução");
    linha.getCell(8).value = {
      formula: `IFERROR(F3/COUNTA(${protocolos}),"n.a.")`,
      result: total ? linha.getCell(6).result / total : "n.a.",
    };
    linha.getCell(8).numFmt = "0.0%";
    const cores = [...indicadores.map(([chave]) => estilos[chave]), ["E6EDF5", "182B50"]];
    linha.eachCell((celula, coluna) => {
      const [fundo, cor] = cores[Math.floor((coluna - 1) / 2)];
      celula.fill = preenchimento(fundo);
      celula.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF" + cor } };
      celula.alignment = { vertical: "middle", horizontal: coluna % 2 ? "right" : "left", indent: 1 };
    });
  }

  function configurarOpcoes(folha, coluna, rotulos) {
    const intervalo = coluna + "5:" + coluna + folha.rowCount;
    const opcoes = Object.values(rotulos).map(rotulo => t(rotulo));
    folha.dataValidations.add(intervalo, {
      type: "list", formulae: ['"' + opcoes.join(",") + '"'], showErrorMessage: true,
      error: t("Escolha uma opção da lista."),
    });
    const regras = Object.entries(rotulos).map(([chave, rotulo]) => {
      const [fundo, cor] = estilos[chave];
      return {
        type: "expression", formulae: [`${coluna}5="${t(rotulo)}"`],
        style: { font: { bold: true, color: { argb: "FF" + cor } },
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FF" + fundo }, fgColor: { argb: "FF" + fundo } } },
      };
    });
    folha.addConditionalFormatting({ ref: intervalo, rules: regras });
  }

  async function excel(chamados, agora) {
    if (!window.ExcelJS) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "../recursos/bibliotecas/exceljs-4.4.0.min.js";
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new Error(t("Não foi possível gerar a planilha. Tente novamente.")));
        };
        document.head.appendChild(script);
      });
    }
    const livro = new window.ExcelJS.Workbook();
    const prefs = obterPreferencias();
    const dataLocal = new Intl.DateTimeFormat("en-US", {
      timeZone: prefs.fuso_horario, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
    livro.creator = "SchoolFix";
    livro.created = agora;
    const folha = livro.addWorksheet(t("Ocorrências"), {
      views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
      pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:4" },
    });
    folha.columns = larguras.map(width => ({ width }));
    faixa(folha, 1, "SchoolFix  |  " + t("Relatório de ocorrências"), "182B50", "FFFFFF", 18, 36);
    const resumo = chamados.length === 1 ? "1 registro · Gerado em {data} · Fuso: {fuso}" : "{n} registros · Gerado em {data} · Fuso: {fuso}";
    faixa(folha, 2, t(resumo, {
      n: chamados.length, data: formatarData(agora, true), fuso: prefs.fuso_horario,
    }), "DFEBF4", "223C59", 11, 24);
    const topo = folha.getRow(4);
    topo.values = cabecalhos.map(k => t(k));
    topo.height = 26;
    topo.eachCell(c => {
      c.font = { name: "Calibri", bold: true, size: 11, color: { argb: "FFFFFFFF" } };
      c.fill = preenchimento("116256");
      c.alignment = { vertical: "middle", indent: 1 };
    });

    for (const chamado of chamados) {
      const textos = valores(chamado);
      // Estes campos são texto inclusive se o usuário começar um título com "=".
      if (textos.some(v => v.length > 32767)) throw new Error(t("Um campo excede o limite do Excel. Exporte em CSV."));
      const linha = folha.addRow([...textos, dataExcel(chamado.criado_em, dataLocal)]);
      const linhasTexto = textos.map((v, i) => v.split(/\r?\n/).reduce((n, s) => n + Math.max(1, Math.ceil(s.length / (larguras[i] - 4))), 0));
      linha.height = Math.min(409, Math.max(26, Math.max(...linhasTexto) * 16 + 10));
      for (let i = 1; i <= cabecalhos.length; i++) {
        const celula = linha.getCell(i);
        const destaque = i === 5 || i === 6;
        celula.fill = preenchimento(linha.number % 2 ? "FFFFFF" : "F1F6F8");
        celula.font = { name: "Calibri", size: 11, bold: destaque, color: { argb: "FF20364A" } };
        celula.alignment = { vertical: "middle", horizontal: destaque ? "center" : "left", wrapText: true, indent: destaque ? 0 : 1 };
      }
      linha.getCell(8).numFmt = prefs.idioma === "en-US" ? "mm/dd/yyyy hh:mm" : "dd/mm/yyyy hh:mm";
    }
    folha.autoFilter = 'A4:H' + Math.max(4, folha.rowCount);
    adicionarResumo(folha, chamados);
    if (chamados.length) {
      configurarOpcoes(folha, "E", ROTULO_PRIORIDADE);
      configurarOpcoes(folha, "F", ROTULO_STATUS);
    }
    return new Blob([await livro.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  return { csv, excel };
})();
