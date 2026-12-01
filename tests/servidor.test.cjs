const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { criarServidor } = require("../servidor/index.cjs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "schoolfix-test-"));
const arquivo = path.join(pasta, "demo.sqlite");
const foto = "data:image/png;base64," + fs.readFileSync(path.resolve(__dirname, "../SchoolFix_3(1)/SchoolFix/imagens/logo.png")).toString("base64");
let server, base, protocolo;
const sessao = {};
const modelo = { tipo: "reclamacao", titulo: "Reparo no laboratório", descricao: "Solicitamos uma vistoria na sala.", categoria: "Infraestrutura", prioridade: "urgente" };
async function iniciar() {
  server = criarServidor(arquivo,true).listen(0, "127.0.0.1");
  await once(server,"listening");
  base = "http://127.0.0.1:" + server.address().port;
}
async function parar() { await new Promise(resolve => server.close(resolve)); }
async function api(rota, conta, metodo="GET", body, status=200) {
  const res = await fetch(base + "/api/" + rota, {method:metodo,headers:{"Content-Type":"application/json", ...(conta ? {Authorization:"Bearer "+sessao[conta]} : {})},body:body === undefined ? undefined : JSON.stringify(body)});
  const dados = res.status === 204 ? null : await res.json();
  assert.equal(res.status,status,metodo+" "+rota+" "+JSON.stringify(dados?.erro)); return dados;
}
async function entrar(conta, email=conta+"@schoolfix.com", senha="123456") {
  const resposta = await api("auth/login",null,"POST",{email,senha});
  assert.ok(resposta.access_token);
  assert.equal(resposta.usuario.senha,undefined);
  sessao[conta]=resposta.access_token;
}
before(async () => {await iniciar(); for (const conta of ["aluno","mariana","professor","diretor","coordenador","gestor.infra","gestor.limpeza","gestor.ti"]) await entrar(conta);});
after(async () => {await parar();fs.rmSync(pasta,{recursive:true,force:true});});

test("Sessões independentes, RA, login inválido e leitura autenticada", async () => {
  await entrar("mesmoAluno","20200123");
  assert.notEqual(sessao.aluno,sessao.mesmoAluno);
  await api("auth/login", null, "POST",{email:"20200123",senha:"incorreta"},401);
  await api("chamados?escopo=escola",null,"GET",undefined,401);
  assert.equal((await api("auth/me","mesmoAluno")).perfil,"aluno");
});
for(const tipo of ["reclamacao","sugestao"]) {
  test(tipo+" com foto, anônima e legível pelas oito contas", async () => {
    const novo=await api("chamados","aluno","POST",{...modelo,tipo,imagem:foto,anonimo:true});
    protocolo=novo.id;
    for (const conta of Object.keys(sessao)) {
      const lista=await api("chamados?escopo=escola",conta);
      const item=lista.find(x=>x.id===novo.id);
      assert.ok(item);assert.equal(item.tipo,tipo);assert.equal(item.tem_imagem,true);
      assert.equal(item.imagem,undefined);assert.equal(item.autor_id,null);assert.equal(item.autor_nome,"Anônimo");
      const d=await api("chamados/"+item.id,conta);
      assert.equal(d.imagem,foto);assert.equal(d.pode_gerenciar,["diretor","coordenador","gestor.infra"].includes(conta));
    }
  });
}
test("Postagem sem foto, autor identificado, filtro pessoal e fila da área", async () => {
  const novo=await api("chamados","gestor.ti","POST",{...modelo,imagem:null});
  assert.equal((await api("chamados/"+novo.id,"aluno")).autor_nome,"Roberto Nunes");
  assert.equal((await api("chamados/"+novo.id,"aluno")).imagem,null);
  assert.ok((await api("chamados?escopo=minhas","gestor.ti")).some(c=>c.id===novo.id));
  assert.ok(!(await api("chamados?escopo=minhas","mariana")).some(c=>c.id===novo.id));
  assert.ok(!(await api("chamados","gestor.ti")).some(c=>c.id===novo.id));
});
test("Registros antigos conservam a audiência original e o tipo padrão",async()=>{
  assert.equal((await api("chamados/c-5","mariana")).tipo,"reclamacao");
  assert.equal((await api("chamados/c-5","diretor")).autor_nome,"Anônimo");
  assert.ok(!(await api("chamados?escopo=escola","aluno")).some(c=>c.id==="c-5"));
});
test("Resposta oficial, mudança de status e notificações do autor",async()=>{
  await api("chamados/"+protocolo+"/status","gestor.infra","PUT",{status:"em_analise"});
  await api("chamados/"+protocolo+"/respostas","diretor","POST",{texto:"Equipe a caminho."});
  for(const conta of ["aluno","professor","gestor.ti"]){
    await api("chamados/"+protocolo+"/respostas",conta,"POST",{texto:"Teste funcional"},403);
    await api("chamados/"+protocolo+"/status",conta,"PUT",{status:"resolvido"},403);
  }
  const d=await api("chamados/"+protocolo,"professor");
  assert.equal(d.status,"em_analise");assert.equal(d.respostas.at(-1).texto,"Equipe a caminho.");
  assert.ok((await api("notificacoes","aluno")).filter(n=>n.chamado_id===protocolo).length>=2);
  await api("notificacoes/ler-todas","aluno","PUT");
  assert.equal((await api("notificacoes/nao-lidas","aluno")).total,0);
});
test("Falhas de validação não deixam postagem nem notificação parcial",async()=>{
  const antes=await api("chamados/estatisticas","diretor");
  const avisos=await api("notificacoes/nao-lidas","gestor.infra");
  for (const invalido of [{titulo:"X"},{descricao:"curta"},{tipo:"outro"},{prioridade:"outro"},{imagem:"data:text/plain;base64,QQ=="},{imagem:"data:image/png;base64,QQ=="}])
    await api("chamados","aluno","POST",{...modelo,...invalido},400);
  await api("chamados","aluno","POST",{...modelo,imagem:"data:image/png;base64,"+Buffer.alloc(2097153).toString("base64")},413);
  assert.deepEqual(await api("chamados/estatisticas","diretor"),antes);
  assert.deepEqual(await api("notificacoes/nao-lidas","gestor.infra"),avisos);
});
test("Envios simultâneos permanecem distintos e aparecem no relatório",async()=>{
  const antes=await api("chamados/estatisticas","diretor");
  const criados=await Promise.all(Array.from({length:16},(_,i)=>api("chamados",i%2?"aluno":"professor","POST",{...modelo,titulo:"Concorrência "+i})));
  assert.equal(new Set(criados.map(c=>c.id)).size,16);
  assert.equal((await api("chamados/estatisticas","diretor")).total,antes.total+16);
});
test("Conversa 1:1, confirmação de leitura e histórico restrito aos participantes",async()=>{
  const conv=await api("conversas","aluno","POST",{destinatario_id:"u-dir"});
  const msg=await api("conversas/"+conv.id+"/mensagens","aluno","POST",{texto:"Conversa privada de teste."});
  assert.ok((await api("conversas","diretor")).find(c=>c.id===conv.id).nao_lidas>0);
  assert.equal((await api("conversas/"+conv.id+"/mensagens","diretor")).at(-1).id,msg.id);
  assert.equal((await api("conversas","diretor")).find(c=>c.id===conv.id).nao_lidas,0);
  assert.ok(!(await api("conversas","professor")).some(c=>c.id===conv.id));
});
test("Canal geral, preferência de avisos e canal reservado à gestão",async()=>{
  await api("auth/me/preferencias","mariana","PUT",{notificacoes:{avisos_chat:true}});
  const msg=await api("canais/k-geral/mensagens","aluno","POST",{texto:"Aviso de teste."});
  assert.equal((await api("canais/k-geral/mensagens","mariana")).at(-1).id,msg.id);
  assert.ok((await api("notificacoes","mariana")).some(n=>n.tipo==="aviso_chat"));
  assert.ok(!(await api("canais","aluno")).some(c=>c.privado));
  assert.ok((await api("canais","diretor")).some(c=>c.privado));
});
test("Cadastro, edição, duplicidade, senha, desativação e preservação de histórico",async()=>{
  const usuario={nome:"Conta de teste",email:"teste@example.invalid",perfil:"gestor",area_id:"a-infra",matricula:"99999",senha:"senha-teste"};
  const u=await api("usuarios","diretor","POST",usuario);
  await api("usuarios","diretor","POST",usuario,409);
  await entrar("novo","99999",usuario.senha);
  await api("auth/me/contato","novo","PUT",{social:"QA",telefone:"11999990000"});
  await api("auth/me/senha","novo","PUT",{senha_atual:usuario.senha,nova_senha:"outra-senha"});
  await entrar("novaSessao","99999","outra-senha");
  assert.equal((await api("auth/me/contato","novaSessao")).social,"QA");
  await api("usuarios/"+u.id,"diretor","PUT",{nome:"Conta atualizada"});
  const novo=await api("chamados","novo","POST",modelo);
  await api("usuarios/"+u.id,"diretor","DELETE",undefined,204);
  await api("auth/me","novo","GET",undefined,401);
  await api("auth/login",null,"POST",{email:"99999",senha:"outra-senha"},403);
  assert.equal((await api("chamados/"+novo.id,"diretor")).autor_nome,"Conta atualizada");
});
test("Configuração da escola e preferências individuais persistem",async()=>{
  await api("configuracoes","diretor","PUT",{nome_escola:"Escola de teste"});
  assert.equal((await api("configuracoes","professor")).nome_escola,"Escola de teste");
  await api("auth/me/preferencias","professor","PUT",{tema:"escuro",formato_exportacao:"pdf"});
  assert.equal((await api("auth/me/preferencias","professor")).formato_exportacao,"pdf");
  assert.notEqual((await api("auth/me/preferencias","aluno")).tema,"escuro");
});
test("Reinício do servidor preserva sessão, postagem, anexo e resposta",async()=>{
  await parar();await iniciar();
  const d=await api("chamados/"+protocolo,"professor");
  assert.equal(d.imagem,foto);assert.equal(d.respostas.at(-1).texto,"Equipe a caminho.");
});
test("Sair encerra apenas a sessão usada",async()=>{
  await api("auth/logout","mesmoAluno","POST",undefined,204);
  await api("auth/me","mesmoAluno","GET",undefined,401);
  assert.equal((await api("auth/me","aluno")).perfil,"aluno");
});

test("Repetir o envio após falha de rede mantém um protocolo e uma notificação",async()=>{
  const antes=await api("notificacoes/nao-lidas","gestor.infra");
  const body={...modelo,imagem:foto,requisicao_id:"reenvio-do-mesmo-formulario"};
  const envios=await Promise.all([api("chamados","aluno","POST",body),api("chamados","aluno","POST",body)]);
  assert.equal(envios[0].id,envios[1].id);
  assert.equal((await api("notificacoes/nao-lidas","gestor.infra")).total,antes.total+1);
});
test("Operação fora da demonstração inicia com uma única conta e sem chamados",async()=>{
  const emailAnterior=process.env.SCHOOLFIX_ADMIN_EMAIL, senhaAnterior=process.env.SCHOOLFIX_ADMIN_SENHA;
  process.env.SCHOOLFIX_ADMIN_EMAIL="direcao@example.invalid";
  process.env.SCHOOLFIX_ADMIN_SENHA="senha-inicial-de-teste";
  const producao=criarServidor(path.join(pasta,"escola.sqlite")).listen(0,"127.0.0.1");
  const demoBase=base;
  try {
    await once(producao,"listening");base="http://127.0.0.1:"+producao.address().port;
    assert.equal((await api("health")).demonstracao,false);
    await api("auth/login",null,"POST",{email:"diretor@schoolfix.com",senha:"123456"},401);
    await entrar("admin","direcao@example.invalid","senha-inicial-de-teste");
    assert.equal((await api("usuarios","admin")).length,1);
    assert.equal((await api("chamados/estatisticas","admin")).total,0);
  } finally {
    base=demoBase;await new Promise(resolve=>producao.close(resolve));
    if(emailAnterior===undefined) delete process.env.SCHOOLFIX_ADMIN_EMAIL;else process.env.SCHOOLFIX_ADMIN_EMAIL=emailAnterior;
    if(senhaAnterior===undefined) delete process.env.SCHOOLFIX_ADMIN_SENHA;else process.env.SCHOOLFIX_ADMIN_SENHA=senhaAnterior;
  }
});

test("Fotografias JPEG e WebP mantêm os bytes e o tipo ao abrir em outra conta",async()=>{
  const arquivos = [
    "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDi6KKK+ZP3E//Z",
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=",
  ];
  for(const imagem of arquivos){
    const c=await api("chamados","aluno","POST",{...modelo,imagem});
    assert.equal((await api("chamados/"+c.id,"professor")).imagem,imagem);
  }
});
