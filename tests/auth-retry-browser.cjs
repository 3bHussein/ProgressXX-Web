const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
  let page=await context.newPage();
  let weakConnection=false,remoteSnapshot={};
  const errors=[];let attempts=0;let writes=0;let refreshAttempts=0;let failRefresh=false;
  page.on('pageerror',error=>errors.push(error.stack||error.message));
  await context.route('**/auth/v1/**',async route=>{
   if(route.request().url().includes('token?grant_type=refresh_token')){
    refreshAttempts++;
    if(failRefresh)return route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error_description:'Refresh token expired'})});
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({access_token:'mock-renewed-token',refresh_token:'mock-renewed-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'retry@example.test'}})});
   }
   if(!route.request().url().includes('token?grant_type=password'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});
   attempts++;
   if(attempts===1)return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'invalid_grant',error_description:'Invalid login credentials',msg:'Invalid login credentials'})});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({access_token:'mock-retry-token',refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'retry@example.test'}})});
  });
  await context.route('**/rest/v1/**',async route=>{
   const req=route.request();
   if(weakConnection)return route.abort('timedout');
   const snapshot=req.url().includes('/user_app_snapshots?');
   if(req.method()!=='GET'){
    writes++;
    if(snapshot)remoteSnapshot=req.postDataJSON().payload;
   }
   const rows=snapshot&&req.method()==='GET'?[{payload:remoteSnapshot}]:req.method()==='GET'?[]:[{}];
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(rows)});
  });
  await context.route('https://unpkg.com/**',route=>route.abort());
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
  await page.fill('#pxEmail','retry@example.test');
  await page.fill('#pxPassword','mock-only-password');
  await page.click('#pxSignin');
  await page.waitForFunction(()=>/Invalid login credentials/i.test(document.querySelector('#pxLoginMessage')?.textContent||''),null,{timeout:15000});
  assert.equal(await page.locator('#pxCommercialGate').isVisible(),true,'First invalid login must keep auth gate visible');
  assert.equal(await page.evaluate(()=>window.__pxCommercialReady?.()),false,'Failed login must not activate app');
  assert.equal(writes,0,'Failed auth unexpectedly wrote to database');
  await page.click('#pxSignin');
  await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:20000});
  assert.equal(attempts,2,'Expected exactly failed then successful mock sign-in');
  assert.equal(await page.evaluate(()=>window.__pxCommercialReady?.()),true,'Retry did not activate workspace');
  assert.deepEqual(errors,[],'Unhandled browser errors on auth retry');
  // A reload in this browser context must restore the same synthetic account.
  const originalAccount=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('pxx_commercial_auth_preview_v1')||'null')?.user?.id);
  assert.equal(originalAccount,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Expected account session before reload');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true&&window.__pxCommercialReady?.()===true,null,{timeout:20000});
  const restoredAccount=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('pxx_commercial_auth_preview_v1')||'null')?.user?.id);
  assert.equal(restoredAccount,originalAccount,'Reload must not change account identity');
  assert.equal(attempts,2,'Reload should not silently re-submit password credentials');
  assert.deepEqual(errors,[],'Unhandled browser errors during session restore');
  // An expired session must renew using its refresh token before loading account data.
  await page.evaluate(()=>{
   const key='pxx_commercial_auth_preview_v1:device';
   const record=JSON.parse(localStorage.getItem(key));
   record.session.expires_at=Math.floor(Date.now()/1000)-120;
   localStorage.setItem(key,JSON.stringify(record));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true&&window.__pxCommercialReady?.()===true,null,{timeout:20000});
  assert.equal(refreshAttempts,1,'Expired cached session must renew exactly once');
  assert.equal(attempts,2,'Refresh must not resubmit password');
  assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('pxx_commercial_auth_preview_v1'))?.user?.id),originalAccount,'Refresh must preserve account identity');
  // A new tab has no sessionStorage. A weak network still permits recent
  // same-device use, and its edits sync only after connectivity is verified.
  weakConnection=true;
  await page.close();
  page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.stack||error.message));
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__pxSaveState?.().localWorkspace&&document.querySelector('#pxCommercialGate').hidden);
  assert.equal(await page.evaluate(()=>window.__pxSaveState().scope),originalAccount);
  const offlineWrites=writes;
  await page.evaluate(()=>window.__pxActiveStore.setItem('qa-offline-reopen','preserved'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__pxSaveState?.().localWorkspace);
  assert.equal(await page.evaluate(()=>window.__pxActiveStore.getItem('qa-offline-reopen')),'preserved');
  assert.equal(writes,offlineWrites);
  weakConnection=false;
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>window.__pxSaveState?.().ready&&!window.__pxSaveState().localWorkspace);
  await page.waitForFunction(()=>!window.__pxSaveState?.().dirty);
  assert.equal(remoteSnapshot['qa-offline-reopen'],'preserved');

  // When refresh fails, the private workspace stays locked without erasing stored user data.
  failRefresh=true;
  await page.evaluate(()=>{
   const key='pxx_commercial_auth_preview_v1:device';
   const record=JSON.parse(localStorage.getItem(key));
   record.session.expires_at=Math.floor(Date.now()/1000)-120;
   localStorage.setItem(key,JSON.stringify(record));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>/Session expired/i.test(document.querySelector('#pxLoginMessage')?.textContent||''),null,{timeout:15000});
  assert.equal(await page.locator('#pxCommercialGate').isVisible(),true,'Failed refresh must leave auth gate visible');
  assert.equal(await page.evaluate(()=>window.__pxCommercialReady?.()),false,'Failed refresh must not unlock workspace');
  assert.equal(refreshAttempts,2,'Failed renewal must have one request');
  assert.equal(await page.evaluate(()=>localStorage.getItem('pxx_commercial_auth_preview_v1:device')),null);
  assert.equal(attempts,2,'Failed renewal must not submit password');
  assert.deepEqual(errors,[],'Unhandled browser errors during session renewal/rejection');
  console.log('PASS: mock rejected login, retry, same-account reload, valid renewal and failed renewal rejection');
  await page.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
