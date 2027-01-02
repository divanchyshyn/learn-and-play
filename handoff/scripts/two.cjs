// opens the two newest games from the list in the finished trial page
const { chromium } = require('playwright');
const S='/tmp/claude-0/s/974011928353/scratchpad/trial';
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const bad=[];
  await Promise.all(['Fergeklokka','Platene'].map(async(name)=>{
    const c=await b.newContext({viewport:{width:375,height:812},locale:'nb-NO',hasTouch:true});
    const p=await c.newPage();
    p.on('pageerror',e=>bad.push(name+' error '+e.message)); p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))bad.push('request '+r.url())});
    await p.goto('file://'+S+'/site/index.html'); await p.waitForTimeout(6000);
    await p.evaluate(()=>{localStorage.setItem('learnAndPlay:progress',JSON.stringify({app:'learn-and-play',version:1,progress:{kroner:20,shifts:{jobs:0}}}));}); console.log(await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('learnAndPlay:progress')).progress).join())); await p.reload(); await p.waitForTimeout(6000);
    const all=await p.locator('a,button').evaluateAll(a=>a.map(x=>(x.getAttribute('aria-label')||x.textContent||'').trim()));
    console.log(name, all.join(' | ').slice(0,700));
    const l=p.getByRole('link',{name:new RegExp(name)}).first(); const n=await l.count();
    console.log(name,'link',n, n?await l.getAttribute('aria-disabled'):'');
    if(n){await l.evaluate(x=>x.click()); await p.waitForTimeout(9000); await p.screenshot({path:`${S}/new-${name}.png`}); console.log(name,(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,200));}
  }));
  console.log('problems',bad); await b.close();
})();
