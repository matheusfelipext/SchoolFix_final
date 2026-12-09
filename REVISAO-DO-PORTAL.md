# Revisão do portal SchoolFix

A demonstração continua em HTML, CSS e JavaScript. Para testar, acesse a prévia da branch e selecione uma conta de demonstração no login.

| Antes | Agora | Arquivos principais |
|---|---|---|
| O início repetia links e dava o mesmo peso a ações diferentes. | O aluno e o professor encontram Nova postagem. A gestão entra na fila do setor com Atender chamados. O histórico também mostra os resolvidos. | index.html de cada portal, js/inicio.js |
| A tela de entrada pouco explicava o produto. | A entrada apresenta a finalidade do SchoolFix, o formulário e as contas de demonstração. A navegação visual é compartilhada pelos portais. | index.html, css/style.css, css/portal.css |
| Recarregar uma publicação apagava o texto. | Texto e opções são recuperados por conta, na mesma aba. A foto é selecionada novamente. Publicar ou sair encerra o rascunho. | */nova-reclamacao.html, */nova-ocorrencia.html, js/nova-ocorrencia.js, js/app.js |
| No celular, os filtros ocupavam espaço antes da lista. | Busca sempre disponível e filtros adicionais recolhíveis. O detalhe explica a situação em linguagem simples. | */minhas-reclamacoes.html, */reclamacoes.html, js/reclamacoes.js |
| O aluno só via uma conversa fixa com a direção. | Mensagens de gestores também podem ser lidas e respondidas. O aviso de uma mensagem nova identifica a conversa. A direção continua como contato inicial. | */fale-direcao.html, */mensagens.html, js/fale-direcao.js, js/mensagens.js, js/dados.js, js/app.js |
| Canais e mensagens disputavam espaço na tela do celular. | O seletor de canal abre espaço para a conversa e o botão Enviar tem texto. A gestão alterna lista e conversa no celular. | */chat.html, js/chat.js, css/portal.css |
| O perfil repetia dados pessoais e exibia documentos e vínculos acadêmicos fixos. | O perfil usa os dados da conta e separa os contatos editáveis. Informações já salvas foram preservadas. | */perfil.html, */perfil-editar.html, js/perfil.js |
| A grade exigia consultar uma tabela larga no celular. | A agenda por dia e a tabela semanal usam as mesmas disciplinas e horários. | */grade.html, js/grade.js |
| As configurações exibiam várias seções simultaneamente. | Os links abrem um assunto por vez. A URL permite retornar à mesma seção. | */configuracao.html, */configuracoes.html, js/configuracoes.js |
| Gráficos precediam os totais do relatório. Alguns campos de cadastro não tinham rótulos associados. | Indicadores antes dos gráficos e associação dos rótulos aos campos da direção. A exportação existente foi preservada. | */relatorios.html, diretor/usuarios.html |
| Novos recursos precisam funcionar nos dois idiomas. | Textos PT/EN no dicionário central e teste de regressão para a notificação e a resposta privada. | js/i18n.js, tests/api-mode.test.js |

Os caminhos são relativos a SchoolFix_3(1)/SchoolFix. O asterisco indica os portais que têm aquela tela.

## Conferência prática

1. Entre como aluno. Crie uma postagem com título e descrição, recarregue a tela, selecione uma foto e publique. Confira o status, a imagem e a orientação no detalhe.
2. Em outra aba do mesmo endereço, entre como gestor de Infraestrutura. Em Mensagens diretas, inicie uma conversa com o aluno. Na aba do aluno, abra o sino, leia e responda. O gestor deve receber a resposta na mesma conversa.
3. Em Configurações, alterne entre idioma, tema e notificações. Em uma tela estreita consulte a grade por dia e abra os filtros do mural.
4. Para executar os testes da camada de dados e idioma, abra a pasta do site e rode `node --test tests/*.js`.

A prévia continua usando o armazenamento do navegador. O teste entre perfis usa abas do mesmo navegador, perfil e endereço. Não use dados pessoais reais nessa demonstração. Os testes automatizados não substituem validação com alunos e funcionários.
