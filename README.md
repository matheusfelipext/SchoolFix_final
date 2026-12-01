# SchoolFix

Portal escolar para registrar reclamações e sugestões com foto. O servidor JavaScript atende o front-end existente e guarda os dados e anexos em SQLite.

## Apresentação em dois aparelhos

1. Instale o Node.js 22.13 ou superior e abra um terminal na raiz deste repositório, onde está o arquivo `package.json`.
2. Execute `npm run demo`. A aplicação usa os módulos incluídos no Node.
3. No computador que iniciou o servidor, abra `http://localhost:3000`. Para usar outro aparelho na mesma rede, abra o endereço IPv4 desse computador na porta 3000. Por exemplo, se o IPv4 for `192.168.1.20`, o endereço no celular será `http://192.168.1.20:3000`. No Windows, `ipconfig` mostra o IPv4 do adaptador Wi-Fi ou Ethernet. A rede precisa permitir conexão entre os aparelhos nessa porta.
4. Entre como `aluno@schoolfix.com` no celular e `diretor@schoolfix.com` no computador. A senha das contas de apresentação é `123456`. Publique uma sugestão com foto e abra **Mural de postagens → Sugestões → Ver** no outro aparelho. O mural também atualiza ao voltar à aba e a cada 15 segundos enquanto estiver visível.

A demonstração compartilhada guarda os dados em `var/demo.sqlite` e os recupera ao reiniciar. Use dados fictícios nesse modo. Para uma instância com dados da escola, configure `SCHOOLFIX_ADMIN_EMAIL` e `SCHOOLFIX_ADMIN_SENHA` no ambiente do primeiro início e execute `npm start`. O banco começa com uma conta de direção. A direção cadastra as demais em **Gestão de usuários**. Em hospedagem, use Node, HTTPS e um volume persistente para `var/`. A variável `SCHOOLFIX_DB` aceita um caminho alternativo. A porta vem de `PORT` (padrão 3000).

## Quem vê cada postagem

| Tela ou ação | Regra |
| --- | --- |
| Mural de postagens | Pessoas autenticadas podem consultar novas reclamações e sugestões da escola, com a foto e as respostas. |
| Minhas postagens | Cada pessoa consulta seus registros, inclusive os publicados como anônimos. O mural omite o nome e o identificador do autor anônimo. |
| Fila da minha área | O gestor acompanha as ocorrências do seu setor. |
| Status e resposta oficial | O gestor atua na própria área. Direção e coordenação atuam em todas. |
| Fale com a Direção | Conversa privada entre os participantes. |

Os anexos aceitos são PNG, JPEG e WebP de até 2 MiB. No celular, os detalhes e o botão **Ver** aparecem em cartões. Os registros de exemplo anteriores ao mural mantêm as regras originais de visibilidade.

## Demonstração local anterior

Abrir o HTML pelo arquivo ou iniciar o portal com `?demo=1` ativa o modo local naquele navegador. Para voltar ao servidor use `?demo=0` no login. As postagens que já estavam em um navegador continuam no armazenamento local da origem em que foram criadas. Para compartilhar uma delas, entre no modo servidor e publique-a novamente. Os dois modos têm dados e sessões independentes.

## Verificações

- `npm test` executa os testes de integração da API com um banco temporário.
- Para testar a interface automaticamente, instale a dependência de desenvolvimento com `npm install --no-save --package-lock=false playwright`, execute `npx playwright install chromium` e rode `node tests/navegador.cjs`. O script também aceita `ENGINE=firefox` e `ENGINE=webkit` quando esses navegadores estão instalados.
- Os testes usam contas fictícias, iniciam um servidor isolado e removem o banco temporário ao terminar.
- Para repetir a matriz de telas, execute `node tests/responsividade.cjs` com o mesmo navegador. Consulte os resultados por perfil e as condições da execução em [TESTES.md](TESTES.md).
