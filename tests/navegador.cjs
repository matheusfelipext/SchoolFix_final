/* Teste de ponta a ponta. Requer Playwright e o navegador indicado por ENGINE. */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { criarServidor } = require("../servidor/index.cjs");
const playwright = require("playwright");

async function executar() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "schoolfix-e2e-"));
  const srv = criarServidor(path.join(dir, "qa.sqlite"), true).listen(0, "127.0.0.1");
  await once(srv, "listening");
  const origem = "http://127.0.0.1:" + srv.address().port;
  const motor = process.env.ENGINE || "chromium";
  const browser = await playwright[motor].launch({executablePath:process.env.BROWSER_PATH || undefined});
  const contas = {}, erros = [], cenarios = [];
  const imagem = fs.readFileSync(path.join(__dirname, "../SchoolFix_3(1)/SchoolFix/imagens/logo.png"));
  const anexo = {name:"teste.png", mimeType:"image/png", buffer:imagem};
  async function cenario(nome, testar) {await testar(); cenarios.push(nome);console.log("OK",nome);}
  async function entrar(nome, portal, largura, credencial) {
    const ctx = await browser.newContext({viewport:{width:largura,height:820},hasTouch:largura < 700});
    await ctx.route(/^https?:\/\//, r => new URL(r.request().url()).origin === origem ? r.continue() : r.abort());
    const p = await ctx.newPage();p.setDefaultTimeout(7000);
    p.on("pageerror",e=>erros.push(e.message));await p.goto(origem);
    await p.locator("#email").fill(credencial || nome+"@schoolfix.com");await p.locator("#senha").fill("123456");
    await p.locator("#login-form button").click();await p.waitForURL(origem+"/"+portal+"/index.html");
    return {p,portal,base:origem+"/"+portal+"/",gestao:["gestor","diretor"].includes(portal)};
  }
  async function mural(conta) {
    await conta.p.goto(conta.base+(conta.gestao?"reclamacoes":"minhas-reclamacoes")+".html");
    await conta.p.waitForFunction(()=>!document.querySelector("#tabela-reclamacoes").innerText.includes("Carregando"));
  }
  function igualTexto(p,id,valor) {return p.waitForFunction(([id,v])=>document.querySelector(id)?.innerText.includes(v),[id,valor]);}
  async function publicar(conta,tipo,titulo,arquivo,anonimo=false) {
    const {p}=conta;await p.goto(conta.base+(conta.gestao?"nova-ocorrencia":"nova-reclamacao")+".html");
    await p.locator("#oc-tipo").selectOption(tipo);await p.locator("#oc-titulo").fill(titulo);
    await p.locator("#oc-descricao").fill("Descrição da postagem de teste na biblioteca.");
    await p.locator("#categoria").selectOption("Infraestrutura");
    if(anonimo) await p.locator("#oc-anonimo").check();
    if(arquivo) {await p.locator("#oc-imagem").setInputFiles(arquivo);await p.waitForFunction(()=>document.querySelector("#img-preview").naturalWidth>0);}
    await p.locator("#form-nova-ocorrencia button[type=submit]").click();await p.waitForURL(/\?id=/);
    await igualTexto(p,"#detalhe-titulo",titulo);return new URL(p.url()).searchParams.get("id");
  }
  const titulos=["Luz da biblioteca","Mais tomadas no laboratório"];
  try {
    await cenario("Oito contas entram por e-mail ou matrícula em oito sessões independentes",async()=>{
      for(const [n,portal,w,ra] of [["aluno","aluno",360,"20200123"],["mariana","aluno",390],["professor","professor",768,"10045"],["gestor.infra","gestor",390],["gestor.limpeza","gestor",820],["gestor.ti","gestor",1280],["coordenador","diretor",1024],["diretor","diretor",1440,"10001"]]) contas[n]=await entrar(n,portal,w,ra);
    });
    const aluno=contas.aluno, dir=contas.diretor, prof=contas.professor, gestor=contas["gestor.infra"];
    await cenario("Formulário bloqueia vazio, foto acima de 2 MiB e remove prévia antiga",async()=>{
      const p=aluno.p;await p.goto(aluno.base+"nova-reclamacao.html");
      await p.locator("#form-nova-ocorrencia button[type=submit]").click();assert.ok(await p.locator("#oc-tipo:invalid").count());
      await p.locator("#oc-imagem").setInputFiles(anexo);await p.locator("#img-preview").waitFor();
      await p.locator("#oc-imagem").setInputFiles({...anexo,buffer:Buffer.alloc(2097153)});await igualTexto(p,"#toast-area","2 MB");
      assert.equal(await p.locator("#img-preview").isVisible(),false);assert.equal(await p.locator("#oc-imagem").inputValue(),"");
    });
    await cenario("Aluno envia reclamação anônima e professor envia sugestão identificada com foto",async()=>{
      await publicar(aluno,"reclamacao",titulos[0],anexo,true);await publicar(prof,"sugestao",titulos[1],anexo);
    });
    await cenario("Oito contas consultam ambos os tipos e recebem os bytes originais da foto",async()=>{
      for (const [nome,conta] of Object.entries(contas)) {
        const {p}=conta;await mural(conta);
        for(const [i,titulo] of titulos.entries()){
          await p.locator('[data-tipo="'+(i?"sugestao":"reclamacao")+'"]').click();
          await p.locator("#busca-reclamacoes").fill(titulo);
          await p.locator("#tabela-reclamacoes tr").filter({hasText:titulo}).getByRole("button",{name:/Ver/}).click();
          await igualTexto(p,"#detalhe-titulo",titulo);
          await p.waitForFunction(()=>document.querySelector("#detalhe-imagem").naturalWidth>0);
          assert.equal(await p.locator("#detalhe-imagem").getAttribute("src"),"data:image/png;base64,"+imagem.toString("base64"));
          assert.equal(await p.locator("#btn-atualizar-status").isVisible(),["diretor","coordenador","gestor.infra"].includes(nome));
          if(!i&&conta.gestao)assert.match(await p.locator("#detalhe-meta").innerText(),/Anônimo/);
          const tamanho=await p.locator("#detalhe-imagem").boundingBox();assert.ok(tamanho.width<=p.viewportSize().width);
        }
      }
    });
    await cenario("Gestor muda o status e responde; o aluno vê retorno e notificação",async()=>{
      const p=gestor.p;await mural(gestor);await p.getByRole("row").filter({hasText:titulos[0]}).getByRole("button").click();
      await p.locator("#detalhe-status").selectOption("resolvido");await p.locator("#btn-atualizar-status").click();await igualTexto(p,"#detalhe-badge-status","Resolvido");
      await p.locator("#texto-resposta").fill("Lâmpada substituída.");await p.locator("#btn-enviar-resposta").click();await igualTexto(p,"#lista-respostas","Lâmpada substituída.");
      await mural(aluno);await aluno.p.locator("#escopo-postagens").selectOption("minhas");await aluno.p.locator('[data-status="resolvido"]').click();
      await aluno.p.getByRole("row").filter({hasText:titulos[0]}).getByRole("button").click();await igualTexto(aluno.p,"#lista-respostas","Lâmpada substituída.");
      await aluno.p.locator("#notif-btn").click();await igualTexto(aluno.p,"#notif-painel",titulos[0]);await aluno.p.locator("#notif-ler-todas").click();
      await aluno.p.waitForFunction(()=>!document.querySelector("#notif-painel .nao-lida"));
    });
    await cenario("Gestão publica sugestão e reclamação sem anexo, com detalhe sem foto residual",async()=>{
      await publicar(dir,"sugestao","Cobertura no pátio",null);await publicar(gestor,"reclamacao","Vidro quebrado",null);
      assert.equal(await gestor.p.locator("#detalhe-imagem").isVisible(),false);
    });
    await cenario("Dois perfis trocam mensagem no canal geral",async()=>{
      const texto="Teste do canal da escola";const p=aluno.p;await p.goto(aluno.base+"chat.html");await prof.p.goto(prof.base+"chat.html");
      await p.locator("#chat-input").fill(texto);await p.locator("#chat-input").press("Enter");await igualTexto(prof.p,"#chat-mensagens",texto);
      assert.equal(await p.locator('[data-id="k-gestao"]').count(),0);
    });
    await cenario("Fale com a Direção entrega e recebe mensagem privada",async()=>{
      const p=aluno.p, d=dir.p;await p.goto(aluno.base+"fale-direcao.html");await p.locator("#fd-input").fill("Mensagem privada da apresentação");await p.locator("#fd-enviar").click();await igualTexto(p,"#fd-mensagens","Mensagem privada da apresentação");
      await d.goto(dir.base+"mensagens.html");await d.locator('.conv-item').filter({hasText:"Lucas Andrade"}).click();
      await igualTexto(d,"#conversa-mensagens","Mensagem privada da apresentação");await d.locator("#conversa-input").fill("Recebemos sua mensagem.");await d.locator("#conversa-enviar").click();await igualTexto(p,"#fd-mensagens","Recebemos sua mensagem.");
    });
    await cenario("Perfil salva contato e uma nova sessão da mesma conta recupera o valor",async()=>{
      const p=aluno.p;await p.goto(aluno.base+"perfil-editar.html");await p.waitForFunction(()=>document.querySelector("#nome").value==="Lucas Andrade");
      await p.locator("#social").fill("Lucas QA");await p.locator("#form-perfil button[type=submit]").click();await p.waitForURL(/\/perfil.html/);
      const novo=await entrar("aluno","aluno",390);await novo.p.goto(novo.base+"perfil.html");await igualTexto(novo.p,'[data-extra="social"]',"Lucas QA");await novo.p.context().close();
    });
    await cenario("Diretor cadastra, edita e desativa um gestor mantendo o registro",async()=>{
      const p=dir.p;await p.goto(dir.base+"usuarios.html");await p.locator("#btn-novo-usuario").click();await p.locator("#usuario-nome").fill("Gestor de teste");await p.locator("#usuario-email").fill("gestor-test@example.invalid");await p.locator("#usuario-senha").fill("senha-teste");await p.locator("#usuario-perfil").selectOption("gestor");await p.locator("#usuario-area").selectOption("a-ti");await p.locator("#btn-salvar-usuario").click();await igualTexto(p,"#tabela-usuarios","Gestor de teste");
      await p.locator("#busca-usuarios").fill("gestor-test@");await p.getByRole("button",{name:/Editar/}).click();assert.equal(await p.locator("#usuario-area").inputValue(),"a-ti");
      await p.locator("#usuario-nome").fill("Gestor revisado");await p.locator("#btn-salvar-usuario").click();await igualTexto(p,"#tabela-usuarios","Gestor revisado");p.once("dialog",d=>d.accept());await p.getByRole("button",{name:/Desativar/}).click();await igualTexto(p,"#tabela-usuarios","Inativo");
    });
    await cenario("Tema, gráficos, exportação CSV e opção de impressão",async()=>{
      const p=dir.p;await p.goto(dir.base+"configuracoes.html");await p.locator('label:has(#chk-tema)').click();await p.waitForFunction(()=>document.documentElement.classList.contains("dark-theme"));
      await p.goto(dir.base+"relatorios.html");await p.waitForFunction(()=>window.Chart?.getChart(document.querySelector("#chartCategoria")));
      const down=p.waitForEvent("download");await p.locator("#btn-exportar").click();const item=await down;const csv=fs.readFileSync(await item.path(),"utf8");assert.ok(csv.includes(titulos[0])&&csv.includes(titulos[1]));
      await p.goto(dir.base+"configuracoes.html");await p.locator("#pref-exportacao").selectOption("pdf");await igualTexto(p,"#toast-area","Preferência salva");
      await p.goto(dir.base+"relatorios.html");await p.evaluate(()=>{window.print=()=>{document.body.dataset.impressao="sim";};});await p.locator("#btn-exportar").click();assert.equal(await p.locator("body").getAttribute("data-impressao"),"sim");
    });
    await cenario("Duas contas em abas do mesmo navegador mantêm identidades diferentes",async()=>{
      const p=aluno.p, outra=await p.context().newPage();
      await outra.goto(origem+"/index.html");await outra.locator("#email").fill("professor@schoolfix.com");await outra.locator("#senha").fill("123456");await outra.locator("#login-form button").click();
      await outra.waitForURL(origem+"/professor/index.html");
      await p.reload();await igualTexto(p,"#user-nome","Lucas Andrade");
      await igualTexto(outra,"#user-nome","Alberto Silva");await outra.close();
    });
    await cenario("Paginação, busca sem resultados e volta à primeira página",async()=>{
      const p=dir.p;
      for(let i=0;i<12;i++) {
        const res=await p.request.post(origem+"/api/chamados",{headers:{Authorization:"Bearer "+await p.evaluate(()=>getToken())},data:{titulo:"Teste de paginação "+i,descricao:"Descrição de teste da paginação.",tipo:"sugestao",categoria:"TI"}});
        assert.ok(res.ok());
      }
      await mural(dir);await p.locator("[data-tipo=sugestao]").click();await p.locator("#busca-reclamacoes").fill("Teste de paginação");
      await igualTexto(p,"#contagem-reclamacoes","1-10 de 12");await p.locator("#paginacao-reclamacoes").getByRole("button",{name:"2",exact:true}).click();
      await igualTexto(p,"#contagem-reclamacoes","11-12 de 12");await p.locator("#busca-reclamacoes").fill("resultado inexistente");
      await igualTexto(p,"#tabela-reclamacoes","Nenhuma postagem");await p.locator("#busca-reclamacoes").fill("Teste de paginação");await igualTexto(p,"#contagem-reclamacoes","1-10 de 12");
    });
    await cenario("A demonstração local funciona e preserva seus dados ao recarregar",async()=>{
      const ctx=await browser.newContext();await ctx.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===origem?r.continue():r.abort());
      const p=await ctx.newPage();await p.goto(origem+"/index.html?demo=1");await p.locator("#modo-local").waitFor();
      await p.locator("#email").fill("aluno@schoolfix.com");await p.locator("#senha").fill("123456");await p.locator("#login-form button").click();await p.waitForURL(origem+"/aluno/index.html");
      await publicar({p,base:aluno.base,gestao:false},"sugestao","Exemplo só deste navegador",anexo);
      await p.reload();await igualTexto(p,"#detalhe-titulo","Exemplo só deste navegador");await ctx.close();
      await mural(dir);await dir.p.locator("#busca-reclamacoes").fill("Exemplo só deste navegador");
      await dir.p.locator("#tabela-reclamacoes .td-vazio").waitFor();
    });
    await cenario("Menu móvel, acessibilidade visual, grade e sair da conta",async()=>{
      const p=aluno.p;await p.goto(aluno.base+"index.html");await p.locator(".menu-toggle").click();
      await p.getByRole("link",{name:"Mural de postagens"}).click();await p.waitForURL(/minhas-reclamacoes/);
      await p.locator(".acess-menu summary").click();await p.locator('label[for="acess-contraste"]').click();assert.ok(await p.locator("#acess-contraste").isChecked());
      await p.goto(aluno.base+"grade.html");assert.ok((await p.locator("#grade-hoje").innerText()).length>0);
      p.once("dialog",d=>d.accept());await p.locator('button[title="Sair"]').click();await p.waitForURL(origem+"/index.html");
      await p.goto(aluno.base+"index.html");await p.waitForURL(origem+"/index.html");
    });
    assert.deepEqual(erros,[]);console.log(motor,browser.version(),cenarios.length,"cenários aprovados.");
  } finally {
    await browser.close();
    await new Promise(resolve=>srv.close(resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
executar().catch(e=>{console.error(e);process.exitCode=1;});
