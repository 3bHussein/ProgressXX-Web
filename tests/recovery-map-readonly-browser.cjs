const assert=require('node:assert/strict');
const {browserType}=require('./helpers/browser-engine.cjs');
(async()=>{const browser=await browserType.launch({headless:true});try{
for(const width of [320,390,768]){
 const p=await browser.newPage({viewport:{width,height:844}});let backend=0;
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(u.hostname.endsWith('supabase.co'))backend++;return r.abort()});
 await p.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
 await p.evaluate(()=>{document.querySelector('#pxCommercialGate').hidden=true;data=[{exercise:'Bench press',status:'Completed',date:'2020-01-01',sets:3},{exercise:'Biceps curl',status:'Completed',date:''}];foodLog=[];window.qaBefore=JSON.stringify({data,foodLog});go('intelligence');document.querySelectorAll('.pxInsightGroup').forEach(x=>x.open=true);renderV2RecoveryMap()});
 assert.equal(await p.locator('#pxRecoveryBody svg').count(),2);
 await p.locator('#pxRecoveryBody [aria-label="Chest"]').first().click();
 assert.match(await p.locator('#pxRecoverySelection').innerText(),/Chest.*hours/);
 await p.locator('#pxRecoveryBody [aria-label="Biceps"]').first().focus();await p.keyboard.press('Enter');
 assert.match(await p.locator('#pxRecoverySelection').innerText(),/Timing unavailable/);
 assert.equal(await p.evaluate(()=>JSON.stringify({data,foodLog})===qaBefore),true);
 assert.equal(backend,0);await p.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
