/* Abre cada página com uma sessão válida e mede o documento e o conteúdo principal. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { criarServidor } = require("../servidor/index.cjs");
const playwright = require("playwright");
const raiz = path.resolve(__dirname, "../SchoolFix_3(1)/SchoolFix");
const tamanhos = [[320,568],[360,800],[390,844],[430,932],[568,320],[768,1024],[769,700],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080]];

async function medir(pagina) {
  return pagina.evaluate(() => {
    const documento = document.documentElement;
    const conteudo = document.querySelector("main");
    return Math.max(documento.scrollWidth-documento.clientWidth, conteudo.scrollWidth-conteudo.clientWidth);
  });
}
async function esperarLayout(pagina) {
  await pagina.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  // O Chart.js redimensiona os gráficos depois do evento de resize.
  await pagina.waitForTimeout(160);
}
async function executar() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"schoolfix-layout-"));
  const servidor = criarServidor(path.join(dir,"teste.sqlite"),true).listen(0,"127.0.0.1");
  await once(servidor,"listening");
  const origem = "http://127.0.0.1:"+servidor.address().port;
  const motor = process.env.ENGINE || "chromium";
  const navegador = await playwright[motor].launch({executablePath:process.env.BROWSER_PATH || undefined});
  const falhas = [];
  let telas=0, combinacoes=0, menus=0, ampliadas=0;
  try {
    await Promise.all(["","aluno","professor","gestor","diretor"].map(async portal => {
      const contexto = await navegador.newContext();
      await contexto.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===origem?r.continue():r.abort());
      const p = await contexto.newPage();
      p.on("pageerror",e=>falhas.push([p.url(),e.message]));
      p.on("response",r=>{if (r.url().startsWith(origem) && r.status()>=400) falhas.push([r.url(),r.status()]);});
      if(portal) {
        await p.goto(origem);
        await p.locator("#email").fill((portal==="gestor"?"gestor.infra":portal)+"@schoolfix.com");
        await p.locator("#senha").fill("123456");await p.locator("#login-form button").click();
        await p.waitForURL(origem+"/"+portal+"/index.html");
      }
      const arquivos = portal ? fs.readdirSync(path.join(raiz,portal)).filter(n=>n.endsWith(".html")) : ["index.html"];
      for(const arquivo of arquivos) {
        const nome=[portal,arquivo].filter(Boolean).join("/");
        await p.goto(origem+"/"+nome);await p.evaluate(()=>document.fonts.ready);
        await p.locator("main").waitFor();telas++;
        const links=await p.locator("a[href]").evaluateAll(as=>as.map(a=>a.getAttribute("href")).filter(h=>h&&!h.startsWith("#")&&!h.includes(":")));
        for(const link of links) if(!fs.existsSync(path.resolve(raiz,portal,link.split(/[?#]/)[0]))) falhas.push([nome,"Link ausente",link]);
        for(const [width,height] of tamanhos) {
          await p.setViewportSize({width,height});await esperarLayout(p);
          const excesso=await medir(p);if(excesso>1) falhas.push([nome,width,height,excesso]);combinacoes++;
        }
        await p.setViewportSize({width:320,height:640});
        await p.locator(".acess-menu summary").click();await p.locator('label[for="acess-fonte"]').click();
        await p.locator(".acess-menu summary").click();await esperarLayout(p);
        if(await medir(p)>1) falhas.push([nome,"Letras maiores",await medir(p)]);ampliadas++;
        if(portal) {
          await p.locator(".menu-toggle").click();await p.waitForTimeout(280);
          const link=p.getByRole("navigation",{name:/Menu principal/}).getByRole("link",{name:"Mural de postagens"});
          const visivel=await link.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
          if(!visivel) falhas.push([nome,"Mural inacessível na gaveta"]);menus++;
        }
      }
      await contexto.close();
    }));
    console.log({motor,versao:navegador.version(),telas,combinacoes,menus,ampliadas,falhas});
    assert.deepEqual(falhas,[]);
  } finally {await navegador.close();await new Promise(resolve=>servidor.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
}
executar().catch(e=>{console.error(e);process.exitCode=1;});
