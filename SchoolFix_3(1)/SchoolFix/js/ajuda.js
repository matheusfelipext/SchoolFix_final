/* Conteúdo comum aos portais. Os perfis determinam as perguntas e os destinos. */
(() => {
  const assuntos = [
    {
      "id": "publicar",
      "grupo": "Postagens e conversas",
      "perfis": "todos",
      "pergunta": "Como envio uma reclamação ou sugestão com foto?",
      "resposta": "Em Nova postagem, escolha Reclamação ou Sugestão. Escreva o título e a descrição. Depois, escolha a categoria e a prioridade. Selecione uma foto de até 2 MB, confira a prévia e escolha Publicar.",
      "acao": "Criar uma postagem",
      "destino": "criar"
    },
    {
      "id": "acompanhar",
      "grupo": "Postagens e conversas",
      "perfis": "todos",
      "pergunta": "Onde vejo se a escola respondeu à minha postagem?",
      "resposta": "Abra suas postagens, selecione o título que deseja acompanhar. O status mostra o andamento. Em Histórico de Respostas você pode ler o retorno da escola.",
      "acao": "Ver minhas postagens",
      "destino": "minhas"
    },
    {
      "id": "mensagem-privada",
      "grupo": "Postagens e conversas",
      "perfis": "todos",
      "pergunta": "Quero falar com a direção sem publicar. Como faço?",
      "resposta": "Abra Mensagens privadas. A conversa com a direção já estará selecionada. Confira o destinatário antes de enviar. A mensagem fica na conversa e não aparece no mural.",
      "acao": "Abrir mensagens privadas",
      "destino": "privado",
      "gestao": {
        "pergunta": "Como envio uma mensagem sem publicar no mural?",
        "resposta": "Abra Mensagens privadas e escolha uma conversa existente ou use Nova conversa para selecionar o destinatário. A mensagem fica na conversa e não aparece no mural."
      }
    },
    {
      "id": "meu-setor",
      "grupo": "Atendimento e relatórios",
      "perfis": [
        "gestor"
      ],
      "pergunta": "Por que só vejo chamados da minha área?",
      "resposta": "O mural, a fila e o relatório do gestor usam a área vinculada ao seu perfil. Se você cuida de Infraestrutura, é ali que aparecem os chamados que pode atender. A coordenação e a direção acompanham todas as áreas.",
      "acao": "Abrir o mural da minha área",
      "destino": "area"
    },
    {
      "id": "responder",
      "grupo": "Atendimento e relatórios",
      "perfis": [
        "gestor",
        "coordenador",
        "diretor"
      ],
      "pergunta": "Como respondo a um chamado e altero o status?",
      "resposta": "No mural, selecione o título da postagem. Escreva em Resposta oficial e use Enviar Resposta. Para mudar o andamento, selecione o novo status e confirme em Atualizar Status. São duas ações independentes.",
      "acao": "Abrir chamados em andamento",
      "destino": "abertos"
    },
    {
      "id": "prioridade",
      "grupo": "Atendimento e relatórios",
      "perfis": [
        "gestor",
        "coordenador",
        "diretor"
      ],
      "pergunta": "Por que a prioridade aumentou com o tempo?",
      "resposta": "Enquanto o chamado está aberto, a prioridade mínima passa a média após 2 dias completos, alta após 4 e urgente após 7. Uma prioridade maior já escolhida é mantida. Ao resolver, a contagem para.",
      "acao": "Ver prioridades dos chamados abertos",
      "destino": "abertos"
    },
    {
      "id": "fila",
      "grupo": "Atendimento e relatórios",
      "perfis": [
        "coordenador",
        "diretor"
      ],
      "pergunta": "Quais chamados devo atender primeiro?",
      "resposta": "No Início, a fila reúne os chamados abertos de todas as áreas. Comece pelo primeiro. O SchoolFix ordena pela prioridade atual e, em caso de empate, pelo mais antigo. Abra o título para ver o histórico antes de responder.",
      "acao": "Ver a fila de atendimento",
      "destino": "fila"
    },
    {
      "id": "exportar",
      "grupo": "Atendimento e relatórios",
      "perfis": [
        "gestor",
        "coordenador",
        "diretor"
      ],
      "pergunta": "Como exporto o relatório de ocorrências?",
      "resposta": "Em Relatórios, escolha Exportar. Para mudar o formato, abra Configurações e escolha Excel, CSV ou PDF. O relatório inclui as áreas que seu perfil pode consultar.",
      "acao": "Ir para a exportação",
      "destino": "exportar"
    }
  ];

  function montarAjuda() {
    const usuario = getUsuario();
    const lista = document.getElementById("perguntas-ajuda");
    if (!usuario || !lista) return;
    const pessoal = ["aluno", "professor"].includes(usuario.perfil);
    const mural = paginaReclamacoes();
    const destinos = {
      criar: pessoal ? "nova-reclamacao.html" : "nova-ocorrencia.html",
      minhas: mural + "?escopo=minhas",
      privado: pessoal ? "fale-direcao.html" : "mensagens.html",
      area: mural,
      abertos: mural + "?status=aberto",
      fila: "index.html#tabela-recentes",
      exportar: "relatorios.html#btn-exportar"
    };

    function traduzido(tag, chave) {
      const el = document.createElement(tag);
      I18n.marcar(el, chave);
      return el;
    }
    const grupos = new Map();
    for (const assunto of assuntos) {
      if (assunto.perfis !== "todos" && !assunto.perfis.includes(usuario.perfil)) continue;
      let grupo = grupos.get(assunto.grupo);
      if (!grupo) {
        grupo = document.createElement("section");
        grupo.append(traduzido("h2", assunto.grupo));
        grupos.set(assunto.grupo, grupo);
      }
      const conteudo = !pessoal && assunto.gestao ? assunto.gestao : assunto;
      const item = document.createElement("details");
      item.className = "ajuda-pergunta";
      item.id = assunto.id;
      const link = traduzido("a", assunto.acao);
      link.className = "link-action";
      link.href = destinos[assunto.destino];
      item.append(traduzido("summary", conteudo.pergunta), traduzido("p", conteudo.resposta), link);
      grupo.append(item);
    }
    lista.replaceChildren(...grupos.values());
  }
  document.addEventListener("DOMContentLoaded", montarAjuda);
})();
