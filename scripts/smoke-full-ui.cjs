const {chromium}=require('playwright');
const {createLogoutDialogHandler}=require('../tests/helpers/logout-dialog.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 let savedCloudPayload={},cloudWrites=0,legacyGoogleCalls=0,productWrites=[],foodEntryWrites=[];
 let holdLogoutSnapshot=false,releaseLogoutSnapshot,notifyLogoutSnapshot,ackLogoutSnapshot;
 const logoutSnapshotStarted=new Promise(resolve=>notifyLogoutSnapshot=resolve);
 const logoutSnapshotFulfilled=new Promise(resolve=>ackLogoutSnapshot=resolve);
 page.on('request',req=>{if(/script\.google\.com|docs\.google\.com/.test(req.url()))legacyGoogleCalls++});
 page.on('pageerror',error=>errors.push(error.stack||error.message));
 await page.route('**/auth/v1/**',async route=>{
  const url=route.request().url();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({access_token:'mock-auth-token',refresh_token:'mock-refresh-token',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'qa@example.test'}})});
 });
 await page.route('**/rest/v1/**',async route=>{
  const req=route.request(),isPost=req.method()==='POST',product=req.url().includes('/food_products');
  if(req.url().includes('/food_entries')&&req.method()==='GET'){
   if(req.url().includes('select=id%2Cclient_id')||req.url().includes('select=id,client_id')){
    const record={id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',client_id:'pxlegacy:cloud-qa-food',logged_at:'2026-10-11T10:53:00+00:00',food_name:'[Snack] Cloud QA Oats',calories:389,protein_g:16.9,carbs_g:66.3,fat_g:6.9};
    const saved=foodEntryWrites.map((row,i)=>({id:'eeeeeeee-eeee-4eee-8eee-'+String(i+1).padStart(12,'0'),...row}));
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([record,...saved])});return;
   }
   const clientFilter=new URL(req.url()).searchParams.get('client_id');
   const matching=clientFilter?.startsWith('eq.')?foodEntryWrites.filter(x=>x.client_id===clientFilter.slice(3)):foodEntryWrites;
   const rows=matching.map((x,i)=>({id:'cccccccc-cccc-4ccc-8ccc-'+String(i+1).padStart(12,'0'),...x}));
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(rows)});return;
  }
  if(req.url().includes('/food_entries')&&req.method()==='DELETE'){
   const clientId=new URL(req.url()).searchParams.get('client_id')?.replace(/^eq\./,'');
   foodEntryWrites=foodEntryWrites.filter(x=>x.client_id!==clientId);
   await route.fulfill({status:204,body:''});return;
  }
  if(isPost&&req.url().includes('/food_entries')){
   const row=req.postDataJSON();foodEntryWrites.push(row);
   await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify([{id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',...row}])});
   return;
  }
  if(product&&req.method()==='GET'){
   const filter=new URL(req.url()).searchParams.get('source_id');
   const found=filter?.startsWith('eq.')?productWrites.filter(x=>x.source_id===filter.slice(3)):productWrites;
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(found.map(x=>({id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',...x})))});return;
  }
  if(product&&req.method()==='DELETE'){
   const filter=new URL(req.url()).searchParams.get('source_id');
   productWrites=productWrites.filter(x=>x.source_id!==filter?.slice(3));
   await route.fulfill({status:204,body:''});return;
  }
  if(isPost&&product){
   const row=req.postDataJSON();productWrites.push(row);
   await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify([{id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',...row}])});
   return;
  }
  if(isPost&&req.url().includes('/user_app_snapshots')){
   const body=req.postDataJSON();
   if(holdLogoutSnapshot&&JSON.stringify(body?.payload||{}).includes('qa-workout-relogin')){
    holdLogoutSnapshot=false;
    const release=new Promise(resolve=>releaseLogoutSnapshot=resolve);notifyLogoutSnapshot();
    await release;
    savedCloudPayload=body.payload;cloudWrites++;
    try{await route.fulfill({status:200,contentType:'application/json',body:'[{}]'})}finally{ackLogoutSnapshot()}
    return;
   }
   if(body?.payload&&typeof body.payload==='object'){savedCloudPayload=body.payload;cloudWrites++}
  }
  await route.fulfill({status:200,contentType:'application/json',body:req.method()==='GET'?JSON.stringify(Object.keys(savedCloudPayload||{}).length?[{payload:savedCloudPayload}]:[]):'[{}]'});
 });
 await page.route('https://unpkg.com/**',route=>route.abort());
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
 await page.fill('#pxEmail','qa@example.test');
 await page.fill('#pxPassword','demo-password');
 await page.click('#pxSignin');
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 // Explicitly await normalized Food hydration; a hidden tab's DOM may not render immediately.
 await page.evaluate(()=>window.__pxRefreshNutrition(true));
 await page.waitForFunction(()=>{
  try{return JSON.parse(PXStore.getItem('progressx-food-log')||'[]').some(x=>x.id==='cloud-qa-food')}catch{return false}
 },null,{timeout:15000});
 const readback=await page.evaluate(()=>({rows:JSON.parse(PXStore.getItem('progressx-food-log')||'[]'),shown:document.querySelector('#foodDiaryList')?.textContent}));
 if(!readback.rows.some(x=>x.id==='cloud-qa-food'&&x.date==='2026-10-11'&&x.time==='13:53'))throw Error('Cloud Food Diary row missing after load or timezone conversion wrong');
 if(errors.length)throw Error('Browser errors: '+errors.slice(0,5).join(' ; '));
 for(const id of ['home','log','analytics','nutrition','daily','calculators','settings','intelligence']){
  if(await page.locator('#'+id).count()!==1)throw Error('Missing original section '+id);
 }
 await page.evaluate(()=>PXStore.setItem('qa-sentinel','abc123'));
 const value=await page.evaluate(()=>PXStore.getItem('qa-sentinel'));
 if(value!=='abc123')throw Error('Scoped storage failed');
 const unscoped=await page.evaluate(()=>window.localStorage.getItem('qa-sentinel'));
 if(unscoped!==null)throw Error('Unscoped personal data leak');
 await page.waitForFunction(()=>document.querySelector('#pxSyncPill')?.textContent.includes('Synced to Supabase'),{timeout:10000});
 await page.waitForTimeout(2000);
 if(cloudWrites<1||savedCloudPayload['qa-sentinel']!=='abc123')throw Error('Snapshot was not persisted to the cloud endpoint');
 await page.reload({waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:10000})}catch(error){console.error('Reload failure diagnostics:',await page.evaluate(()=>({status:document.querySelector('#pxLoginMessage')?.textContent,gateHidden:document.querySelector('#pxCommercialGate')?.hidden,session:sessionStorage.getItem('pxx_commercial_auth_preview_v1')?.slice(0,160),sync:document.querySelector('#pxSyncPill')?.textContent})),errors.slice(-8));throw error}
 if(await page.evaluate(()=>PXStore.getItem('qa-sentinel'))!=='abc123')throw Error('Cloud reload lost the record');
 // Simulate an interrupted debounce before cloud save, then recover from local pending data.
 await page.evaluate(()=>PXStore.setItem('offline-sentinel','survive-reload'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 if(await page.evaluate(()=>PXStore.getItem('offline-sentinel'))!=='survive-reload')throw Error('Offline queued edit lost after reload');
 await page.waitForFunction(()=>document.querySelector('#pxSyncPill')?.textContent.includes('Synced to Supabase'),null,{timeout:15000});
 await page.waitForTimeout(2000);
 if(savedCloudPayload['offline-sentinel']!=='survive-reload')throw Error('Offline edit did not reconcile to cloud');
 // Legacy Food API must no longer try the disabled Google Sheets transport.
 // Explicit offline->online retry for Food Library and Food Diary: no phantom success/writes offline.
 const productPostsBeforeOffline=productWrites.length;
 const foodPostsBeforeOffline=foodEntryWrites.length;
 await page.context().setOffline(true);
 const offlineReplies=await page.evaluate(async()=>({
   product:await apiCall('food_product_upsert',{name:'QA only',id:'qa-test-record'}),
   food:await apiCall('food_log_upsert',{name:'QA only',id:'qa-log-record'})
 }));
 if(offlineReplies.product?.ok||offlineReplies.food?.ok)throw Error('Offline Food writes falsely reported success');
 if(productWrites.length!==productPostsBeforeOffline||foodEntryWrites.length!==foodPostsBeforeOffline)throw Error('Offline Food write unexpectedly reached cloud');
 await page.context().setOffline(false);
 const productReply=await page.evaluate(async()=>apiCall('food_product_upsert',{name:'QA only',id:'qa-test-record'}));
 if(!productReply?.ok)throw Error('Food product Supabase bridge failed: '+JSON.stringify(productReply));
 if(!productWrites.length||productWrites.at(-1).name!=='QA only'||productWrites.at(-1).source_id!=='qa-test-record')throw Error('No real food_products table upsert request');
 const library=await page.evaluate(async()=>apiCall('food_products_list'));
 if(!library.ok||!library.products.some(x=>x.id==='qa-test-record'))throw Error('Food library not fetched from database');
 const deleted=await page.evaluate(async()=>apiCall('food_product_delete',{id:'qa-test-record'}));
 if(!deleted.ok||productWrites.some(x=>x.source_id==='qa-test-record'))throw Error('Food product not deleted in database');
 const again=await page.evaluate(async()=>apiCall('food_products_list'));
 if(again.products.some(x=>x.id==='qa-test-record'))throw Error('Deleted product was resurrected');
 // A stale cached item must never be uploaded again merely by signing in.
 await page.evaluate(()=>{
   PXStore.setItem('progressx-food-products',JSON.stringify([{id:'qa-test-record',name:'QA only',servingQty:100,servingUnit:'g',calories:100}]));
   PXStore.setItem('progressx-food-offline-outbox-v1','[]');
 });
 const postsBefore=productWrites.length;
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:12000});
 await page.evaluate(()=>window.__pxRefreshNutrition());
 const afterReload=await page.evaluate(()=>({products:foodProducts.map(x=>x.id),foodCount:document.querySelector('#foodEntryCount')?.textContent}));
 if(afterReload.products.includes('qa-test-record'))throw Error('Stale local product appeared after refresh');
 if(productWrites.length!==postsBefore)throw Error('Stale cached products were re-uploaded to database');

 // Offline outbox conflict checks: tombstoned products must never be resurrected.
 const queueProbe=await page.evaluate(async()=>{
   const dead='qa-outbox-deleted',alive='qa-outbox-active';
   foodProducts.push({id:dead,name:'Removed while offline',servingQty:1,servingUnit:'serving',calories:10});
   foodProducts.push({id:alive,name:'Queued fresh food',servingQty:1,servingUnit:'serving',calories:20});
   PXStore.setItem('pxx-food-deleted-ids',JSON.stringify([dead]));
   pxFoodQueue('product',dead);
   pxFoodQueue('product',alive);
   pxFoodQueue('product',alive);
   const before=pxFoodOutbox().length;
   await pxFlushFoodOutbox();
   return {before,after:pxFoodOutbox(),dead,alive};
 });
 if(queueProbe.before!==2||queueProbe.after.length)throw Error('Food outbox did not deduplicate and drain after reconnect');
 if(productWrites.some(x=>x.source_id===queueProbe.dead))throw Error('Tombstoned Food product was resurrected by outbox');
 if(productWrites.filter(x=>x.source_id===queueProbe.alive).length!==1)throw Error('Outbox retry failed to save active product exactly once');
 // Simulate a transient server rejection: pending Food write remains queued for retry.
 await page.route('**/rest/v1/food_products?**',async route=>{
   if(route.request().method()==='POST'){
     return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'temporary outage'})});
   }
   return route.fallback();
 });
 const retry=await page.evaluate(async()=>{
   const id='qa-outbox-retry';
   foodProducts.push({id,name:'Retry food',servingQty:1,servingUnit:'serving',calories:11});
   PXStore.setItem(FOOD_PRODUCTS_KEY,JSON.stringify(foodProducts));
   pxFoodQueue('product',id);
   await pxFlushFoodOutbox();
   const pendingAfterFailure=pxFoodOutbox().some(x=>x.id===id&&x.type==='product');
   return {pendingAfterFailure};
 });
 if(!retry.pendingAfterFailure)throw Error('Food outbox lost operation after temporary server failure');
 // Simulate app restart between failure and retry: both queued operation and local row must survive.
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 const pendingAfterRestart=await page.evaluate(()=>({
   queued:pxFoodOutbox().some(x=>x.id==='qa-outbox-retry'&&x.type==='product'),
   local:foodProducts.some(x=>x.id==='qa-outbox-retry'),
   storedProduct:(JSON.parse(PXStore.getItem('progressx-food-products')||'[]')).some(x=>x.id==='qa-outbox-retry'),
   pending: pxFoodOutbox().map(x=>({type:x.type,id:x.id})),
   nutritionSync:document.querySelector('#nutritionSyncState')?.textContent
 }));
 if(!pendingAfterRestart.queued||!pendingAfterRestart.local)throw Error('Food offline queue or local product lost across app restart: '+JSON.stringify(pendingAfterRestart));
 await page.unroute('**/rest/v1/food_products?**');
 await page.evaluate(()=>pxFlushFoodOutbox());
 const pendingAfterSuccess=await page.evaluate(()=>pxFoodOutbox().some(x=>x.id==='qa-outbox-retry'&&x.type==='product'));
 if(pendingAfterSuccess)throw Error('Food outbox failed to retry after app restart');
 if(productWrites.filter(x=>x.source_id==='qa-outbox-retry').length!==1)throw Error('Food outbox retry duplicated or lost product');
 // Recover an unsynced Food Diary entry after app restart.
 await page.route('**/rest/v1/food_entries?**',route=>route.request().method()==='POST'
   ?route.fulfill({status:503,contentType:'application/json',body:'{"message":"temporary outage"}'})
   :route.fallback());
 const queuedDiary=await page.evaluate(async()=>{
   const id='qa-offline-diary';
   foodLog.push({id,name:'Queued QA meal',meal:'Dinner',date:'2026-10-11',time:'19:30',calories:320,protein:22,carbs:30,fat:11});
   PXStore.setItem(FOOD_LOG_KEY,JSON.stringify(foodLog));
   pxFoodQueue('log',id);
   await pxFlushFoodOutbox();
   return pxFoodOutbox().some(x=>x.id===id&&x.type==='log');
 });
 if(!queuedDiary)throw Error('Food Diary queue disappeared during 503 outage');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 const diaryState=await page.evaluate(()=>({
   queued:pxFoodOutbox().some(x=>x.id==='qa-offline-diary'&&x.type==='log'),
   loaded:foodLog.some(x=>x.id==='qa-offline-diary'),
   stored:loadLocalArray(FOOD_LOG_KEY,[]).some(x=>x.id==='qa-offline-diary')
 }));
 if(!diaryState.queued||!diaryState.loaded||!diaryState.stored)throw Error('Food Diary restart recovery failed: '+JSON.stringify(diaryState));
 // A cached workspace can paint before its reconnect reload finishes.
 await page.waitForFunction(()=>{
   const workspace=window.__pxSaveState?.();
   return workspace?.ready && !workspace.localWorkspace && document.querySelector('#pxCommercialGate')?.hidden===true;
 },null,{timeout:15000});
 await page.unroute('**/rest/v1/food_entries?**');
 // The reconnect can replace the document while the pending entry is being retried.
 // Poll the actual queue across navigations and keep the exactly-once assertion below.
 await page.waitForFunction(async()=>{
   const workspace=window.__pxSaveState?.();
   if(!workspace?.ready||workspace.localWorkspace||!document.querySelector('#pxCommercialGate')?.hidden)return false;
   const queued=()=>pxFoodOutbox().some(x=>x.id==='qa-offline-diary'&&x.type==='log');
   if(queued())await pxFlushFoodOutbox();
   return !queued();
 },null,{timeout:15000,polling:250});
 if(foodEntryWrites.filter(x=>x.client_id==='pxlegacy:qa-offline-diary').length!==1)
   throw Error('Food Diary recovery duplicated or lost entry');
 const logReply=await page.evaluate(async()=>apiCall('food_log_upsert',{name:'QA only',id:'qa-log-record'}));
 if(!logReply?.ok)throw Error('Food log Supabase bridge failed: '+JSON.stringify(logReply));
 if(!foodEntryWrites.some(x=>x.client_id==='pxlegacy:qa-log-record'&&x.food_name==='[Snack] QA only'))throw Error('No real food_entries database upsert');
 if(productWrites.filter(x=>x.source_id==='qa-test-record').length!==0)throw Error('Deleted Food Library item reappeared after offline-to-online retry');
 if(foodEntryWrites.filter(x=>x.client_id==='pxlegacy:qa-log-record').length!==1)throw Error('Food Diary retry created duplicate');
 // Deletion must reach Supabase and remain deleted after a second page load.
 const removed=await page.evaluate(async()=>apiCall('food_log_delete',{id:'qa-log-record'}));
 if(!removed?.ok)throw Error('Food Diary delete not confirmed: '+JSON.stringify(removed));
 if(foodEntryWrites.some(x=>x.client_id==='pxlegacy:qa-log-record'))throw Error('Deleted Food Diary entry remained in cloud fixture');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 if(foodEntryWrites.some(x=>x.client_id==='pxlegacy:qa-log-record'))throw Error('Deleted Food Diary entry resurrected after account refresh');

 const readReply=await page.evaluate(async()=>apiCall('food_products_list'));
 if(!readReply?.ok)throw Error('Food products read bridge failed');
 // Core feature smoke: schedule, weight goal and workout log operate in the real index.html.
 const feature=await page.evaluate(()=>{
   const saved=JSON.stringify({sun:'REST',mon:'REST'});
   PXStore.setItem('progressx-workout-schedule-v1',saved);
   renderWorkoutSchedule();
   if(document.querySelector('#schedule_sun')?.value!=='REST')throw Error('Schedule UI failed to read saved data');
   const first=document.querySelector('#schedule_tue');
   if(!first)throw Error('Weekly schedule selector missing');
   first.value='REST';saveWorkoutSchedule();
   if(workoutSchedule().tue!=='REST')throw Error('Schedule failed to save');
   const goal=document.querySelector('#weightGoalInput');
   if(!goal)throw Error('Weight goal input missing');
   goal.value='80';saveWeightGoal();renderWeightTrend();
   if(Number(PXStore.getItem('progressx-weight-goal-v1'))!==80)throw Error('Weight goal failed to persist');
   renderLog();
   if(!document.querySelector('#logList'))throw Error('Workout Log missing');
   return {schedule:workoutSchedule(),goal:PXStore.getItem('progressx-weight-goal-v1')};
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 const afterFeatureReload=await page.evaluate(()=>({schedule:workoutSchedule(),goal:PXStore.getItem('progressx-weight-goal-v1')}));
 if(afterFeatureReload.schedule.tue!=='REST'||Number(afterFeatureReload.goal)!==80)throw Error('Core feature data lost after reload');
 // Daily history roundtrip: synthetic dated check-in in scoped snapshot storage.
 await page.evaluate(()=>{
   const history=dailyHistoryMap();
   history['2026-10-09']={...(history['2026-10-09']||{}),qa_daily_relogin_marker:'daily-survives-account-roundtrip'};
   PXStore.setItem(DAILY_HISTORY_KEY,JSON.stringify(history));
 });
 // Synthetic Daily reminders, checkmarks and water must survive mock account re-login.
 await page.evaluate(()=>{
   const reminders=Array.isArray(dailyReminders)?dailyReminders:[];
   PXStore.setItem(DAILY_REMINDERS_KEY,JSON.stringify([...reminders,{id:'qa-daily-roundtrip',name:'QA reminder',enabled:true,time:'08:15'}]));
   PXStore.setItem(DAILY_DONE_KEY,JSON.stringify({...dailyDoneMap(),'qa-daily-roundtrip':true}));
   PXStore.setItem(DAILY_WATER_KEY,JSON.stringify({date:localDateKey(),current:1.25,target:2.75}));
 });
 // Preserve a synthetic Weight Check-in across an account roundtrip.
 await page.evaluate(()=>{
   saveProgressPhotos([...progressPhotos().filter(x=>x.id!=='qa-weight-relogin'),{
     id:'qa-weight-relogin',date:'2026-10-09',weight:78.4,note:'QA roundtrip',createdAt:'2026-10-09T08:00:00.000Z',_pending:false
   }]);
 });
 // Hold this final synthetic snapshot to deterministically exercise the pending-sync confirm.
 holdLogoutSnapshot=true;
 // Synthetic Workout Log record must persist through the account snapshot.
 await page.evaluate(()=>{
   data=data.filter(x=>x.id!=='qa-workout-relogin');
   data.push({id:'qa-workout-relogin',week:20,day:'Monday',exercise:'QA dumbbell row',sets:3,reps:12,weight:18,notes:'QA roundtrip'});
   save();
 });
 // Account logout/login regression: retain account-scoped Workout Schedule and Weight Goal.
 // Use mock Supabase credentials and data only; do not touch production accounts.
 // Pending-sync confirmation is expected in this mock roundtrip; choose sign out explicitly.
 // Never silently accept an unrelated alert/confirmation. Existing record assertions remain below.
 let logoutStartTimeout;
 await Promise.race([logoutSnapshotStarted,new Promise((_,reject)=>{logoutStartTimeout=setTimeout(()=>reject(Error('Mock pending snapshot did not start')),10000)})]).finally(()=>clearTimeout(logoutStartTimeout));
 const logoutDialogs=createLogoutDialogHandler(page,{beforeAccept:async()=>{releaseLogoutSnapshot();await logoutSnapshotFulfilled}});
 try{
   await page.locator('#pxLogout').click();
   await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===false,null,{timeout:15000});
   logoutDialogs.assertValid();
 }catch(error){logoutDialogs.assertValid();throw error}
 finally{releaseLogoutSnapshot?.();logoutDialogs.dispose()}
 if(logoutDialogs.confirmations!==1)throw Error('Expected one deterministic pending-sync confirmation');
 console.log('Mock logout pending-sync confirmations accepted: '+logoutDialogs.confirmations);
 await page.fill('#pxEmail','qa@example.test');
 await page.fill('#pxPassword','demo-password');
 await page.click('#pxSignin');
 await page.waitForFunction(()=>document.querySelector('#pxCommercialGate')?.hidden===true,null,{timeout:15000});
 const afterRelogin=await page.evaluate(()=>({
   schedule:workoutSchedule(),
   goal:PXStore.getItem('progressx-weight-goal-v1'),
   foodProducts:foodProducts.length,
   foodLog:foodLog.length,
   queuedFoodProducts:pxFoodOutbox().filter(x=>x.type==='product').length,
   queuedFoodDiary:pxFoodOutbox().filter(x=>x.type==='log').length
 }));
 if(!Array.isArray(foodEntryWrites)||!Array.isArray(productWrites))
   throw Error('Food mock table state was lost during account roundtrip');
 // Refresh normalized Supabase Food tables before assessing account re-login.
 // Login triggers this asynchronously after a delay; the test must await completion.
 await page.evaluate(()=>window.__pxRefreshNutrition(true));
 // Real record assertions, not counts: Food Library and Diary must survive sign-out/sign-in.
 const foodRoundtrip=await page.evaluate(()=>({
   product:foodProducts.find(x=>String(x.id)==='qa-outbox-retry'),
   entry:foodLog.find(x=>String(x.id)==='qa-offline-diary'),
   queued:pxFoodOutbox().filter(x=>x.id==='qa-outbox-retry'||x.id==='qa-offline-diary')
 }));
 if(!foodRoundtrip.product||Number(foodRoundtrip.product.calories)!==11)
   throw Error('Food Library product missing or changed after sign-in: '+JSON.stringify(foodRoundtrip));
 if(!foodRoundtrip.entry||foodRoundtrip.entry.name!=='Queued QA meal')
   throw Error('Food Diary record missing or changed after sign-in: '+JSON.stringify(foodRoundtrip));
 if(foodRoundtrip.queued.length)throw Error('Already synced Food items unexpectedly pending after sign-in');
 const dailyRoundtrip=await page.evaluate(()=>dailyHistoryMap()?.['2026-10-09']?.qa_daily_relogin_marker);
 if(dailyRoundtrip!=='daily-survives-account-roundtrip')
   throw Error('Daily history entry lost after account logout/login: '+JSON.stringify(dailyRoundtrip));
 const dailyCheck=await page.evaluate(()=>({
   reminders:JSON.parse(PXStore.getItem(DAILY_REMINDERS_KEY)||'[]'),
   renderedReminders:dailyReminders.map(x=>x.id),
   done:dailyDoneMap(),
   water:getWaterState()
 }));
 if(!dailyCheck.reminders.some(x=>x.id==='qa-daily-roundtrip'&&x.name==='QA reminder')||
    !dailyCheck.renderedReminders.includes('qa-daily-roundtrip')||
    dailyCheck.done['qa-daily-roundtrip']!==true||
    dailyCheck.water.current!==1.25||dailyCheck.water.target!==2.75)
   throw Error('Daily reminders or water lost after account relogin: '+JSON.stringify(dailyCheck));
 const weightRow=await page.evaluate(()=>progressPhotos().find(x=>x.id==='qa-weight-relogin'));
 if(!weightRow||Number(weightRow.weight)!==78.4||weightRow.note!=='QA roundtrip')
   throw Error('Weight check-in lost or changed on account relogin: '+JSON.stringify(weightRow));
 const workoutRow=await page.evaluate(()=>data.find(x=>x.id==='qa-workout-relogin'));
 if(!workoutRow||workoutRow.exercise!=='QA dumbbell row'||Number(workoutRow.week)!==20||workoutRow.notes!=='QA roundtrip')
   throw Error('Workout Log record lost on account re-login: '+JSON.stringify(workoutRow));
 if(afterRelogin.schedule.tue!=='REST'||Number(afterRelogin.goal)!==80)
   throw Error('Schedule or Weight Goal lost on account logout/login: '+JSON.stringify(afterRelogin));
 // Mobile touch layout regression for the signed-in account and Insights/Settings.
 for(const section of ['settings','intelligence']){
   await page.evaluate(name=>{go(name);if(name==='intelligence')document.getElementById('pxInsightGroup3').open=true;if(name==='settings')pxShowSettingsCategory('pxSettingsAccount','Account & sync')},section);
   const layout=await page.evaluate(name=>{
     const sectionEl=document.getElementById(name);
     const viewport=document.documentElement.clientWidth;
     const ids=name==='settings'?['pxSettingsSync','pxSettingsSignOut']:['pxAnatomyLang'];
     const controls=ids.map(id=>{
       const el=document.getElementById(id),r=el?.getBoundingClientRect();
       return {id,visible:!!r&&r.width>0&&r.height>0,left:r?.left,right:r?.right,width:r?.width,height:r?.height};
     });
     return {viewport,sectionWidth:sectionEl?.getBoundingClientRect().width,controls};
   },section);
   if(layout.controls.some(x=>!x.visible||x.left< -2||x.right>layout.viewport+2||x.height<35))throw Error('Mobile '+section+' control overflow: '+JSON.stringify(layout));
 }
 // Narrow-phone regression: controls stay usable at 320px.
 await page.setViewportSize({width:320,height:700});
 for(const section of ['settings','intelligence']){
   await page.evaluate(name=>{go(name);if(name==='intelligence')document.getElementById('pxInsightGroup3').open=true;if(name==='settings')pxShowSettingsCategory('pxSettingsAccount','Account & sync')},section);
   const bounds=await page.evaluate(name=>(name==='settings'?['pxSettingsSync','pxSettingsSignOut']:['pxAnatomyLang']).map(id=>{
     const r=document.getElementById(id)?.getBoundingClientRect();
     return {id,left:r?.left,right:r?.right,height:r?.height,width:document.documentElement.clientWidth};
   }),section);
   if(bounds.some(x=>!x.height||x.height<35||x.left< -2||x.right>x.width+2))throw Error('320px control overflow: '+JSON.stringify(bounds));
 }
 await page.setViewportSize({width:390,height:844});
 // Guard against full-screen-height mobile tabs observed on real devices.
 for(const width of [320,390]){
   await page.setViewportSize({width,height:780});
   for(const name of ['settings','intelligence']){
     await page.evaluate(section=>{go(section);if(section==='intelligence')document.getElementById('pxInsightGroup3').open=true;if(section==='settings')pxShowSettingsHome(false)},name);
     const metrics=await page.evaluate(section=>{
       const selector=section==='settings'?'#settings .pxSettingsDirectory':'#intelligence .pxAnatomyMobileTabs';
       const row=document.querySelector(selector);
       return {section,rowHeight:row?.getBoundingClientRect().height,
         buttonHeights:[...row.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)};
     },name);
     if(!metrics.rowHeight||(name!=='settings'&&metrics.rowHeight>85)||metrics.buttonHeights.some(h=>h<40||(name!=='settings'&&h>55)))
       throw Error('Oversized mobile navigation tabs: '+JSON.stringify(metrics));
   }
 }
 await page.setViewportSize({width:390,height:844});
 // Exercise real mobile anatomy tab clicks at narrow and standard phone sizes.
 for(const width of [320,390]){
   await page.setViewportSize({width,height:780});
   await page.evaluate(()=>{go('intelligence');document.getElementById('pxInsightGroup3').open=true});
   await page.evaluate(()=>{if(document.getElementById('alarmOverlay')?.classList.contains('show'))dismissActiveAlarm()});
   if(await page.locator('#alarmOverlay.show').count())throw Error('Daily alarm not dismissed before anatomy tests');
   for(const [id,expected] of [['pxAnatomyTabCoverage','coverage'],['pxAnatomyTabAtlas','atlas']]){
     await page.locator('#'+id).click({timeout:6000});
     const state=await page.evaluate(buttonId=>({
       active:document.querySelector('.pxAnatomyPanel')?.dataset.mobileTab,
       pressed:document.getElementById(buttonId)?.getAttribute('aria-pressed')
     }),id);
     if(state.active!==expected||state.pressed!=='true')
       throw Error('Mobile anatomy tab click did not select '+expected+' at '+width+'px: '+JSON.stringify(state));
   }
 }
 await page.setViewportSize({width:390,height:844});
 // Mobile Settings uses category tiles; old quick-nav buttons are intentionally hidden.
 await page.evaluate(()=>{go('settings');pxShowSettingsHome(false)});
 for(const id of ['pxSettingsAccount','pxSettingsActivity','pxSettingsBackup','pxSettingsHub','pxSettingsSchedule']){
   const target=page.locator('#'+id);
   if(await target.count()!==1)throw Error('Missing Settings category destination '+id);
   await page.evaluate(()=>pxShowSettingsHome(false));
   const tile=page.locator('#settings .pxSettingsDirectory .pxSettingsTile[aria-controls="'+id+'"]');
   await tile.click({timeout:6000});
   await page.waitForFunction(targetId=>{
     const section=document.getElementById('settings'),el=document.getElementById(targetId);
     return section?.classList.contains('pxSettingsDetailMode')&&el?.classList.contains('pxSettingsSelected')&&el.getBoundingClientRect().height>0;
   },id,{timeout:6000});
 }
 await page.evaluate(()=>go('home'));
 if(legacyGoogleCalls)throw Error('Called personal Google Sheets endpoint');
 if(errors.length)throw Error('Browser errors after reload: '+errors.slice(0,5).join(' ; '));
 console.log('PASS: full UI boot, auth gate, 8 tabs, isolated storage, Supabase save and reload, no personal Google requests');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
