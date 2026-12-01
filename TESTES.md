# Testes do SchoolFix

**1º de dezembro de 2026 · Branch `fix/postagens-compartilhadas`**

## O problema reproduzido

Na versão `240a0b4` da `main`, um aluno publicou uma reclamação e uma sugestão com PNG. O aluno abriu as duas fotos. Um diretor autenticado em outro navegador recebeu zero dessas postagens. Ao trocar para diretor no mesmo navegador do aluno, os dois textos apareceram, mas o painel da direção não tinha o elemento para exibir a imagem. O gestor de infraestrutura também viu só o texto. Outro aluno e o professor não encontraram as postagens no próprio portal.

A verificação de layout também identificou conteúdo mais largo que a tela em páginas de postagens, chat, mensagens, relatórios e gestão de usuários. Em 320 px, o chat da gestão reservava 340 px só para a lista de canais, deixando o campo de conversa fora da área útil.

## Resultado depois da correção

| Verificação | Chromium 143 | Firefox 153 | WebKit 26.5 |
| --- | ---: | ---: | ---: |
| Fluxos completos pela interface | 15/15 | 15/15 | 15/15 |
| Páginas × tamanhos de tela | 442/442 | 442/442 | 442/442 |
| Páginas com letras ampliadas em 320 px | 34/34 | 34/34 | 34/34 |
| Menus dos portais com acesso ao mural em 320 px | 33/33 | 33/33 | 33/33 |

Cada motor abriu os **34 arquivos HTML** em 13 tamanhos. As dimensões em pixels foram 320×568, 360×800, 390×844, 430×932, 568×320, 768×1024, 769×700, 820×1180, 1024×768, 1280×720, 1366×768, 1440×900 e 1920×1080. A suíte conferiu a largura do documento e do conteúdo principal, a abertura dos menus, os destinos dos links internos, as respostas HTTP da aplicação e as exceções JavaScript. Tabelas largas de dados podem rolar dentro do seu próprio cartão. As postagens passam a cartões individuais no celular.

### Postagem com imagem

| Conta leitora | Reclamação com foto | Sugestão com foto | Resposta oficial no caso testado |
| --- | --- | --- | --- |
| Aluno autor | Visível | Visível | Somente leitura |
| Outra aluna | Visível | Visível | Somente leitura |
| Professor | Visível | Visível | Somente leitura |
| Gestor de infraestrutura | Visível | Visível | Habilitada para sua área |
| Gestora de limpeza | Visível | Visível | Somente leitura |
| Gestor de TI | Visível | Visível | Somente leitura |
| Coordenador | Visível | Visível | Habilitada |
| Diretor | Visível | Visível | Habilitada |

As duas postagens de teste eram de **Infraestrutura**. Cada conta usou sua própria sessão. O teste abriu o detalhe pela busca e pelo botão **Ver**, confirmou a decodificação da imagem e comparou os bytes com o PNG enviado. A reclamação foi anônima e a sugestão identificada. O teste da gestão também criou postagens sem foto.

### Outros fluxos exercitados

- Login por e-mail e matrícula, senha inválida, saída da conta, expiração por encerramento da sessão e duas contas em abas diferentes.
- Mural, filtros por tipo e status, busca sem resultados, paginação, postagens pessoais, fila da área, resposta oficial, notificação e mudança de status.
- Canal geral entre dois perfis, preferência de avisos, conversa privada com a direção, resposta e marcação de leitura.
- Cadastro, edição e desativação de gestor, duplicidade de cadastro, troca de senha, dados de contato em outra sessão, configurações e modo escuro.
- Gráficos de relatório, conteúdo do arquivo CSV, acionamento de impressão na opção PDF, grade horária, contraste e tamanho da fonte.
- Demonstração local separada do servidor e persistência dos dados ao recarregar a página.

### Servidor

Os **17 testes de integração** passaram com Node.js 22.13.0 e 24.22.3. Entre os casos exercitados estão 16 publicações simultâneas, reenvio do mesmo formulário, formatos PNG/JPEG/WebP, recusa de anexo inválido ou acima do limite, privacidade dos registros antigos e recuperação da foto e da resposta após reiniciar o servidor. A inicialização de uma escola com uma única conta de direção também foi verificada.

## Condições do teste

As execuções usaram bancos temporários, navegadores automatizados em Linux e tamanhos de tela emulados. Não houve teste em aparelho físico, rede Wi-Fi da faculdade ou hospedagem pública. A opção PDF foi testada até o acionamento da impressão. O serviço externo VLibras e a qualidade do áudio da leitura em voz alta ficaram fora da execução. A grade acadêmica desta versão continua baseada no conteúdo estático do projeto.

Os comandos de execução e o teste em dois aparelhos estão no [README](README.md).
