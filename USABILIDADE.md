# SchoolFix • Revisão de usabilidade do atendimento

## O que mudou

A tela de Infraestrutura somava oito registros da escola, incluindo ocorrências de TI e Limpeza. Com os dados iniciais, a conta de Carlos agora vê três chamados, dois pendentes e um resolvido. O gráfico por categoria deu lugar ao gráfico por status. A maior espera ocupa o espaço antes usado pela categoria mais frequente.

O gestor consulta e publica apenas na área dele. Direção e coordenação mantêm a visão de toda a escola. Alunos e professores continuam com o mural escolar, com a autoria ocultada quando a pessoa escolhe essa opção. O chat geral continua coletivo.

## Como interpretar a fila

1. A fila mostra pendentes e itens em análise. Um chamado resolvido sai dela, mas permanece no histórico.
2. O nível inicial é o mínimo. Depois de 48 horas a prioridade mínima é média. Com 96 horas passa a alta e com 168 horas passa a urgente. O tempo é corrido, inclusive em finais de semana. Em um empate, o registro aberto há mais tempo vem primeiro.
3. Uma ocorrência marcada como urgente na criação continua urgente. Passar para análise não reinicia a espera. Resolver preserva o nível no encerramento. Reabrir começa uma nova contagem com a prioridade de origem.
4. O autor, os gestores da área, a direção e a coordenação recebem avisos no sino. A consulta ocorre na entrada, ao abrir o sino e a cada 30 segundos com o site ativo. Se a pessoa voltar depois de vários marcos, recebe somente o mais recente. Avisos antigos de prazo são marcados como lidos quando há um novo marco ou uma resolução. A preferência fica em Configurações → Notificações → Tempo em aberto.

Essas faixas são uma proposta de operação para demonstração. Devem ser validadas com a escola. A cópia usa armazenamento local. A separação por área é aplicada na camada de dados da demonstração. Para lidar com dados reais, a autorização precisa ser aplicada por um servidor. Não há envio externo de alertas com o navegador fechado.

## Avaliação pelas dez heurísticas de Nielsen

A revisão é uma inspeção das telas e dos fluxos acompanhada de testes automatizados. Ainda falta observar pessoas da escola usando a interface sem orientação.

| Princípio | Evidência e decisão |
|---|---|
| 1. Visibilidade do estado | O gestor via o total da escola sem perceber o alcance. O nome da área aparece no relatório. A fila informa o status, a prioridade atual e a espera em dias. |
| 2. Correspondência com o mundo real | O gestor trabalha por setor. Mural da área, Fila de atendimento e Maior espera descrevem a rotina de quem atende. |
| 3. Controle e liberdade | A pessoa pode limpar filtros, voltar à lista, fechar o sino com Esc e desativar lembretes de prazo sem alterar outras notificações. |
| 4. Consistência | O mesmo conjunto de chamados alimenta a lista, o detalhe, o relatório e a exportação. O cálculo de prioridade é compartilhado. |
| 5. Prevenção de erros | O formulário do gestor limita a categoria à área atribuída. A camada de dados também confere a área. |
| 6. Reconhecimento | Ver detalhes e Abrir fila identificam ações. A explicação da prioridade está ao lado da lista, sem exigir que o usuário memorize as faixas. |
| 7. Flexibilidade e eficiência | Cartões abrem listas filtradas. O sino permite acessar o chamado com o teclado. O filtro Em aberto reúne pendentes e itens em análise. |
| 8. Design minimalista | Saíram atalhos repetidos, textos genéricos e a distribuição por categoria da tela inicial da gestão. Os relatórios concentram a análise. |
| 9. Recuperação de erros | Um chamado indisponível devolve a pessoa à lista com uma mensagem. A busca vazia sugere ajustar o termo ou limpar filtros. |
| 10. Ajuda e documentação | Como funciona a prioridade? explica os limites. Os detalhes mostram o nível original se o tempo elevou a prioridade. |

## Outros critérios

- Acessibilidade. Os rótulos dos gráficos incluem valores ou descrições para leitura assistiva. As ações principais têm foco visível, texto e área de toque ampliada. Cores complementam os nomes de prioridade e status. Isso não representa certificação WCAG.
- Carga de atenção. A fila inicial apresenta até cinco itens. O acesso à fila completa permanece disponível e o sino evita repetir o mesmo marco.
- Validação sugerida. Pedir a um gestor que encontre o chamado aberto mais antigo entre os urgentes, responda e confira o relatório. Registrar tempo, erros e pedidos de ajuda. Verificar se o aluno identifica o que mudou após receber o alerta.

## Arquivos desta revisão

Os caminhos abaixo ficam em `SchoolFix_3(1)/SchoolFix`.

- `js/dados.js` calcula prazos, delimita as consultas, conserva a prioridade no encerramento e registra os avisos.
- `js/app.js` reúne ordenação, tempo em aberto, identificação da área e navegação pelo sino.
- `js/inicio.js`, `js/reclamacoes.js`, `js/relatorios.js` e `js/nova-ocorrencia.js` tratam respectivamente do painel, da lista e detalhes, das métricas e das categorias permitidas.
- `js/i18n.js` e `css/inicio.css` reúnem os textos PT/EN e o destaque visual dos controles.
- Os quatro arquivos de início, mural e configurações receberam a fila ou atividade recente, o filtro Em aberto e a preferência de prazo. Os relatórios dos dois portais de gestão receberam ajustes nos gráficos e na exportação. As páginas do gestor usam Mural da área no menu.
- `tests/api-mode.test.js` verifica escopo por perfil, fotos, notificações, limites de tempo, preferência, fechamento e reabertura.

## Referências

- [Nielsen Norman Group — 10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/)
- [W3C — Uso de cor](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [W3C — Tamanho mínimo dos alvos](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
