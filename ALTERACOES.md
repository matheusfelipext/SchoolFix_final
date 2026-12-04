# SchoolFix · Revisão de navegação de 4 de dezembro de 2026

Esta é a cópia de demonstração da branch `codex/schoolfix-front-preview-20261201`. Os caminhos a seguir ficam em `SchoolFix_3(1)/SchoolFix/`.

| Arquivos | O que mudou |
|---|---|
| `index.html`, `js/login.js`, `css/login.css` | Cinco contas de exemplo em uma seção recolhível. A escolha preenche os campos e a pessoa confirma em Entrar. |
| 33 páginas internas em `aluno/`, `professor/`, `gestor/` e `diretor/`, `css/layout.css`, `js/app.js` | Menu agrupado por tarefa, página atual marcada, acesso à grade para aluno e professor, botão de fechar e tecla Esc no menu móvel. O menu mantém as permissões de cada perfil. |
| `index.html` dos quatro portais e `js/inicio.js` | Aluno e professor acompanham as próprias postagens. A primeira tela do gestor resume a área dele. Direção e coordenação acompanham a escola. Os cartões abrem os mesmos recortes no mural e a fila de gestão prioriza urgências. |
| `js/dados.js` e `tests/api-mode.test.js` | Identificação das próprias postagens antes de ocultar o nome. O teste confere a foto, a autoria e a ocultação do identificador no retorno da demonstração. |
| `minhas-reclamacoes.html` e `reclamacoes.html` nos respectivos portais, `js/reclamacoes.js` | Mural com busca sem acentos, filtros combinados, histórico e retorno aos resultados. Detalhes em tela própria, com resposta oficial e status conforme as permissões. |
| `nova-reclamacao.html` e `nova-ocorrencia.html` nos respectivos portais, `js/nova-ocorrencia.js` | Indicação do público da postagem, acesso a conversa privada, orientação de preenchimento e remoção da imagem antes do envio. |
| `configuracao.html` e `configuracoes.html` nos respectivos portais | Atalhos de idioma e tema, notificações, senha e seções adicionais de gestão. |
| `css/style.css` e `css/inicio.css` | Importação e regras compartilhadas para início, mural, filtros, atalhos, formulário e telas estreitas. |
| `js/i18n.js` | Rótulos e instruções em português e inglês para os novos fluxos. |

## Como demonstrar

Entre como aluno e abra Nova postagem. Publique uma sugestão com foto. Na mesma janela, abra outra aba com o endereço inicial da mesma versão e entre como gestor de Infraestrutura. Escolha uma ocorrência dessa área para responder e atualizar o status. Recarregue a postagem na aba do aluno para ver a resposta.

Os dados de exemplo ficam no navegador e no endereço em uso. Dispositivos distintos não compartilham essa base. Ocultar o nome é um recurso de exibição do mural. Use dados fictícios nos testes.

## Histórico das revisões anteriores

# Revisão do SchoolFix · 2 de dezembro de 2026

A revisão parte do commit `7797fe8` da branch `codex/schoolfix-front-preview-20261201`. Em **Configurações → Idioma**, escolha português ou inglês. O navegador guarda a escolha para as próximas páginas. As publicações, os nomes das pessoas e as respostas oficiais conservam o texto digitado.

## Atualização de 3 de dezembro

- Nas 34 páginas, o botão azul do VLibras é carregado automaticamente. O menu de acessibilidade oferece uma nova tentativa em caso de falha. O código comum fica em `js/acessibilidade.js`. A marcação antiga e o posicionamento de `css/base.css` e `css/responsivo.css` foram removidos.
- A escolha de idioma fica somente nas quatro páginas de configurações. O login respeita a preferência salva. O teste em `tests/idioma.test.js` verifica a posição dos seletores e a integração única de acessibilidade.
- `diretor/relatorios.html` e `gestor/relatorios.html` usam `js/exportacao.js` e `js/relatorios.js` para baixar a planilha formatada. `recursos/bibliotecas/exceljs-4.4.0.min.js` e `exceljs-LICENSE.txt` fornecem a biblioteca local e sua licença. Ela só é carregada ao exportar Excel.
- Em `diretor/configuracoes.html` e `gestor/configuracoes.html`, estão disponíveis Excel, CSV e impressão em PDF. `js/app.js` e `js/dados.js` usam Excel como padrão, inclusive para a opção anterior “CSV (planilha)”. A opção PDF e novas escolhas de CSV são respeitadas. `js/i18n.js` reúne os textos em português e inglês.

## Verificação anterior

A verificação percorreu 34 páginas em 13 tamanhos (320 a 1920 px), nos dois idiomas, com Chromium, Firefox e WebKit. Nas 2.652 combinações, o documento e o conteúdo principal couberam na largura disponível. A varredura verificou links locais, recursos carregados e exceções JavaScript. Em cada motor também foram testados login, erros de formulário, envio e consulta de foto, notificações, resposta oficial, status, cadastro de gestor, tema escuro, gráficos e CSV.

A demonstração desta branch guarda as postagens no navegador. Aluno e direção podem usar abas diferentes do mesmo navegador e do mesmo endereço. Em aparelhos diferentes, cada um tem a sua base de demonstração. Os tamanhos móveis foram simulados; o tradutor externo VLibras depende da rede.

## Arquivos

Os caminhos da tabela são relativos a `SchoolFix_3(1)/SchoolFix/`. Nas 34 páginas, textos estáticos e atributos acessíveis receberam marcação de idioma. Os 33 portais internos usam o mesmo cabeçalho, com um sino de notificações, um avatar e um botão de saída.

| Arquivo | Alteração |
|---|---|
| `ACESSIBILIDADE.md` | Atualiza a descrição dos idiomas da leitura em voz alta e o acionamento de VLibras. |
| `aluno/chat.html` | Traduz controles, instruções e estados do chat. |
| `aluno/configuracao.html` | Permite escolher o idioma da interface e traduz as preferências. |
| `aluno/fale-direcao.html` | Traduz a navegação do canal privado e os controles de envio. |
| `aluno/grade.html` | Traduz dias, horários e disciplinas da grade. |
| `aluno/index.html` | Traduz atalhos, indicadores, títulos e a tabela de postagens recentes. |
| `aluno/minhas-reclamacoes.html` | Traduz filtros, cabeçalhos, instruções e detalhes do mural. |
| `aluno/nova-reclamacao.html` | Usa o formulário compartilhado, botão padrão e prévia única para o anexo. |
| `aluno/perfil-editar.html` | Traduz o formulário e remove nomes e contatos de outra pessoa dos valores iniciais. |
| `aluno/perfil.html` | Traduz o perfil e retira documentos, contatos e datas pessoais fixas. |
| `css/formularios.css` | Centraliza largura, título, botão de envio e área de seleção de foto dos quatro formulários. |
| `css/relatorios.css` | Usa colunas que se ajustam ao espaço e remove o posicionamento duplicado do total do gráfico. |
| `css/responsivo.css` | Permite quebra do nome da escola, reorganiza relatórios, cartões de postagem e chats e contém a rolagem das tabelas. |
| `diretor/chat.html` | Traduz controles, instruções e estados do chat. Remove as larguras fixas que impediam a adaptação ao celular. |
| `diretor/configuracoes.html` | Integra a escolha do idioma da interface às configurações institucionais. |
| `diretor/index.html` | Traduz atalhos, indicadores, títulos e a tabela de postagens recentes. |
| `diretor/mensagens.html` | Reutiliza o layout responsivo do chat e traduz os controles de mensagens diretas. |
| `diretor/nova-ocorrencia.html` | Reutiliza a estrutura e o CSS das telas de postagem, com tipo, anexo opcional e prévia única. |
| `diretor/reclamacoes.html` | Traduz o mural, os filtros de tipo e status e os controles de resposta oficial. |
| `diretor/relatorios.html` | Remove o sino duplicado, elimina a sobreposição do total e identifica os gráficos para leitores de tela. |
| `diretor/usuarios.html` | Habilita a seleção da área no cadastro de gestor e traduz os campos e a tabela. |
| `gestor/chat.html` | Traduz controles, instruções e estados do chat. Remove as larguras fixas que impediam a adaptação ao celular. |
| `gestor/configuracoes.html` | Integra a escolha do idioma da interface às configurações institucionais. |
| `gestor/index.html` | Traduz atalhos, indicadores, títulos e a tabela de postagens recentes. |
| `gestor/mensagens.html` | Reutiliza o layout responsivo do chat e traduz os controles de mensagens diretas. |
| `gestor/nova-ocorrencia.html` | Reutiliza a estrutura e o CSS das telas de postagem, com tipo, anexo opcional e prévia única. |
| `gestor/reclamacoes.html` | Traduz o mural, os filtros de tipo e status e os controles de resposta oficial. |
| `gestor/relatorios.html` | Remove o sino duplicado, elimina a sobreposição do total e identifica os gráficos para leitores de tela. |
| `index.html` | Aplica o idioma salvo, sem seletor no login, e traduz campos, placeholders, ajuda e mensagens. |
| `js/acessibilidade.js` | Persiste ajustes de leitura, seleciona voz pelo idioma, protege o valor da senha na leitura e carrega automaticamente o botão oficial do VLibras. |
| `js/app.js` | Isola sessões por aba, redireciona ao portal da conta e localiza datas, papéis, notificações, status e mensagens. |
| `js/chat.js` | Traduz nomes e descrições dos canais padrão, estados de carregamento, erros e lista vazia. |
| `js/configuracoes.js` | Atualiza o papel exibido e a preferência de idioma e permite usar os demais controles enquanto os dados da escola carregam. |
| `js/dados.js` | Lê o estado atual antes de cada operação, serializa acesso entre abas quando Web Locks está disponível e trata o limite de armazenamento. |
| `js/fale-direcao.js` | Localiza a apresentação do canal, o texto de boas-vindas e o estado da conversa. |
| `js/grade.js` | Formata o dia atual e os avisos no idioma selecionado e mantém a identificação da aula em andamento. |
| `js/i18n.js` | Contém o dicionário PT/EN, interpolação de mensagens, aplicação dos atributos, persistência do idioma e mensagens de validação. |
| `js/inicio.js` | Traduz a saudação contextual do painel, totais, categorias e contagens de registros. |
| `js/login.js` | Traduz erros e o botão durante o login e encerra a sessão da aba ao trocar de conta. |
| `js/mensagens.js` | Localiza estados da lista e da conversa e conserva mensagens e nomes enviados pelos usuários. |
| `js/nova-ocorrencia.js` | Exibe uma única prévia do arquivo atual e traduz o rótulo do anexo e a confirmação com protocolo. |
| `js/perfil.js` | Exibe os contatos específicos da conta e trata campos sem valor. |
| `js/reclamacoes.js` | Traduz tipos, metadados e legendas, identifica campos no móvel e atualiza a ficha após a mudança de status. |
| `js/relatorios.js` | Traduz categorias, prioridades e CSV, centraliza o total na rosca e usa barras horizontais para preservar a leitura dos rótulos. |
| `js/usuarios.js` | Habilita a área do gestor, valida a seleção e traduz perfis, situação, confirmações e cadastro. |
| `professor/chat.html` | Traduz controles, instruções e estados do chat. |
| `professor/configuracao.html` | Permite escolher o idioma da interface e traduz as preferências. |
| `professor/fale-direcao.html` | Traduz a navegação do canal privado e os controles de envio. |
| `professor/grade.html` | Traduz dias, horários e disciplinas da grade. |
| `professor/index.html` | Traduz atalhos, indicadores, títulos e a tabela de postagens recentes. |
| `professor/minhas-reclamacoes.html` | Traduz filtros, cabeçalhos, instruções e detalhes do mural. |
| `professor/nova-reclamacao.html` | Usa o formulário compartilhado, botão padrão e prévia única para o anexo. |
| `professor/perfil-editar.html` | Traduz o formulário e remove nomes e contatos de outra pessoa dos valores iniciais. |
| `professor/perfil.html` | Traduz o perfil e retira documentos, contatos e datas pessoais fixas. |
| `tests/api-mode.test.js` | Confere a visibilidade da prévia pelo atributo hidden usado no formulário atualizado. |
| `tests/idioma.test.js` | Testa persistência e fallback do idioma, interpolação e carregamento do catálogo e do cabeçalho. |

O arquivo `ALTERACOES.md`, na raiz do repositório, reúne esta relação e os resultados dos testes.
