const assert=require('node:assert/strict'),{browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const browser=await browserType.launch({headless:true});try{const ctx=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block',reducedMotion:'reduce'});let external=0;await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():(external++,r.abort()));const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:8765/index.html');await p.locator('#pxEmail').waitFor();
await p.evaluate(()=>{window.qaAccount='A';window.qaStores=new Map();window.qaFail=false;window.__pxActiveStore={getItem:k=>qaStores.get(qaAccount+':'+k)??null,setItem:(k,v)=>{if(qaFail&&k===DAILY_REMINDERS_KEY)throw Error('simulated storage rejection');qaStores.set(qaAccount+':'+k,String(v))},removeItem:k=>qaStores.delete(qaAccount+':'+k)};window.__pxSaveState=()=>({scope:qaAccount,ready:false});scheduleReminderConfigSync=()=>{};scheduleDailyStateSync=()=>{};scheduleCloudProfileSync=()=>{};scheduleAutoBackup=()=>{};processWorkoutQueue=()=>{};syncNutritionFromSheet=async()=>{};syncWeightCheckinsFromSheet=async()=>{};syncRemindersFromSheet=async()=>{};apiCall=async()=>{throw Error('Unexpected remote write')};dailyReminders=[{id:'a',name:'Vitamin <literal>',amount:'OneServingWithAnUnbrokenMeasurementLabel'.repeat(3),time:'09:15',enabled:true},{id:'b',name:'Creatine',amount:'3 g',enabled:true},{id:'c',name:'Optional',amount:'OneServingWithAnUnbrokenMeasurementLabel'.repeat(3),enabled:false}];PXStore.setItem(DAILY_REMINDERS_KEY,JSON.stringify(dailyReminders));data=[{id:'old',exercise:'Bench (2x8)',day:'Upper',week:21,date:'2026-10-17',status:'Completed',performance:'60*8,60*8'},{id:'now',exercise:'Bench (2x8)',day:'Upper',week:22,date:'2026-10-24',status:'Completed',performance:'62.5*8,62.5*8'}];foodProducts=[];foodLog=[];saveProgressPhotos([{id:'first',date:'2026-10-20',weight:82,createdAt:'2026-10-20T08:00:00Z'},{id:'prev',date:'2026-10-23',weight:81,createdAt:'2026-10-23T08:00:00Z'},{id:'last',date:'2026-10-23',weight:80.5,createdAt:'2026-10-23T09:00:00Z'},{id:'future',date:'2099-01-01',weight:99}]);$('pxCommercialGate').hidden=true;wire();rebuild();go('daily');qaSource=JSON.stringify({data,weights:progressPhotos(),foodLog});});
assert.equal(await p.locator('#daily #notifyBanner').count(),0);assert.equal(await p.locator('#daily .pxReminderEdit').count(),0);assert.equal(await p.locator('#daily [onclick="testDailyNotification()"]').count(),0);assert.equal(await p.locator('#dailyReminderGrid literal').count(),0);assert.equal(await p.locator('#pxDailyManagement').isVisible(),false);
const historyDate='2020-03-10';
await p.evaluate(date=>{
 PXStore.setItem(DAILY_HISTORY_KEY,JSON.stringify({[date]:{
  date,done:1,total:2,waterCurrent:1.25,waterTarget:2.5,
  doneNames:['<long-name>'+ 'SupplementWithoutSpaces'.repeat(8)]
 }}));
 renderDailyHistory();
 document.querySelector('#daily .dailyOrderHistory').open=true;
 $('dailyHistoryDate').value=date;
 $('dailyHistoryDate').dispatchEvent(new Event('change'));
},historyDate);
for(const [lang,label] of [['en','Supplements completed'],['ar','المكملات المسجّلة']]){
 await p.evaluate(language=>pxSetUILanguage(language),lang);
 const metrics=p.locator('.dailyHistoryMetrics');
 assert.match(await metrics.textContent(),new RegExp(label));
 assert.match(await metrics.textContent(),/1.25 \/ 2.5 L/);
 assert.equal(await p.locator('#dailyHistoryDate').inputValue(),historyDate);
 assert.equal(await p.locator('#dailyHistoryList long-name').count(),0);
 for(const width of [320,360,390,430,768,1280]){
  await p.setViewportSize({width,height:900});
  await p.waitForFunction(w=>innerWidth===w,width);
  assert(await p.locator('.dailyHistoryCard').evaluate(card=>card.clientWidth>0 &&
   card.scrollWidth<=card.clientWidth && document.documentElement.scrollWidth<=innerWidth),lang+' '+width+' history card overflow');
 }
}
const announcement=p.locator('#dailyHistoryAnnouncement');
assert.equal(await announcement.getAttribute('role'),'status');
assert.equal(await p.locator('label[for="dailyHistoryDate"]').textContent(),'التاريخ');
assert.equal(await announcement.textContent(),'');
const older=p.locator('#dailyHistoryOlder');
const newer=p.locator('#dailyHistoryNewer');
const current=p.locator('#dailyHistoryToday');
await p.setViewportSize({width:320,height:900});
assert.equal(await older.textContent(),'الأقدم');
assert.equal(await older.getAttribute('aria-disabled'),'true');
await newer.focus();
await p.keyboard.press('Enter');
assert.equal(await newer.getAttribute('aria-disabled'),'true');
assert.equal(await current.getAttribute('aria-disabled'),'true');
assert.equal(await newer.evaluate(button=>button===document.activeElement),true);
await older.focus();
await p.keyboard.press('Space');
assert.match(await announcement.textContent(),/2020-03-10.*المكملات المسجّلة 1 من 2.*المياه 1.25 من 2.5 لتر/);
assert.equal(await p.locator('#dailyHistoryDate').inputValue(),historyDate);
assert.equal(await older.getAttribute('aria-disabled'),'true');
await p.keyboard.press('Enter');
assert.equal(await p.locator('#dailyHistoryDate').inputValue(),historyDate);
await current.click();
assert.equal(await current.getAttribute('aria-disabled'),'true');
await p.evaluate(()=>{document.querySelector('#daily .dailyOrderHistory').open=false;pxSetUILanguage('en')});
const supplement=p.locator('#dailyReminderGrid [data-daily-id="a"]');
for(const lang of ['en','ar']){
 await p.evaluate(language=>pxSetUILanguage(language),lang);
 for(const width of [320,360,390,430]){
  await p.setViewportSize({width,height:900});
  await p.waitForFunction(w=>innerWidth===w,width);
  const fits=await supplement.evaluate(card=>{
   const row=card.querySelector('.reminderTop');
   const button=row.querySelector('button');
   return row.clientWidth>0 && row.scrollWidth<=row.clientWidth &&
    button.getBoundingClientRect().height>=44 && document.documentElement.scrollWidth<=innerWidth;
  });
  assert(fits,lang+' '+width+' supplement row overflow or small action');
 }
 const complete=supplement.locator('.reminderTop button');
 assert.equal(await supplement.locator('.reminderTime').getAttribute('dir'),'ltr');
 await complete.focus();
 await p.keyboard.press('Enter');
 assert.equal(await complete.getAttribute('aria-pressed'),'true');
 assert(await supplement.evaluate(card=>card.classList.contains('done')));
 assert.equal(await complete.evaluate(button=>button===document.activeElement),true);
 await p.keyboard.press('Space');
 assert.equal(await complete.getAttribute('aria-pressed'),'false');
}
assert.equal(await p.locator('.dailyOrderWater #waterNow').count(),1);
assert.equal(await p.locator('.dailyOrderReminders #dailyDone').count(),1);
const waterAdjust=p.locator('#pxWaterAdjust');
for(const [lang,label] of [['en','Adjust water'],['ar','تعديل المياه']]){
 await p.evaluate(language=>pxSetUILanguage(language),lang);
 for(const width of [320,360,390,430]){
  await p.setViewportSize({width,height:900});
  await waterAdjust.waitFor({state:'visible'});
  assert.equal(await waterAdjust.textContent(),label);
  assert.equal(await p.locator('#waterTargetInput').isVisible(),false);
  assert.equal(await p.locator('.dailyOrderWater button[onclick="resetWater()"]').isVisible(),false);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await waterAdjust.focus();
 await p.keyboard.press('Enter');
 assert.equal(await waterAdjust.getAttribute('aria-expanded'),'true');
 assert.equal(await p.locator('#waterTargetInput').isVisible(),true);
 await p.keyboard.press('Tab');
 assert.equal(await p.locator('#waterTargetInput').evaluate(input=>input===document.activeElement),true);
 await waterAdjust.click();
}
await p.evaluate(()=>pxSetUILanguage('en'));
await p.locator('.pxWaterQuickAdd').first().click();
assert.match(await p.locator('#waterNow').textContent(),/0.25 L/);
await p.setViewportSize({width:1280,height:900});
await p.locator('#waterTargetInput').waitFor({state:'visible'});
assert.equal(await waterAdjust.isVisible(),false);
await p.setViewportSize({width:390,height:900});
await p.locator('#pxDailyArrange').click();await p.locator('#dailyReminderGrid [data-daily-id="b"] [data-move="-1"]').click();assert.deepEqual(await p.evaluate(()=>loadDailyReminders().map(r=>r.id)),['b','a','c']);assert.equal(await p.locator('#dailyReminderGrid > :first-child').getAttribute('data-daily-id'),'b');assert.equal(await p.locator('[data-daily-id="b"] [data-move="-1"]').isDisabled(),true);assert.equal(await p.locator('[data-daily-id="b"] [data-move="1"]').evaluate(e=>e===document.activeElement),true);
await p.locator('#pxDailyArrange').click();await p.locator('#dailyReminderGrid [data-daily-id="b"] .reminderTop button').click();assert.equal(await p.evaluate(()=>dailyIsDone('b')),true);assert.equal(await p.locator('.pxDailyProgress').getAttribute('aria-valuenow'),'50');
const remaining=p.locator('#pxSupplementsRemaining');
await remaining.click();
assert.equal(await remaining.getAttribute('aria-pressed'),'true');
assert.equal(await supplement.isVisible(),true);
assert.equal(await p.locator('#dailyReminderGrid [data-daily-id="b"]').isVisible(),false);
assert.equal(await p.locator('#dailyReminderGrid [data-daily-id="c"]').isVisible(),false);
await supplement.locator('.reminderTop button').press('Enter');
assert.equal(await p.locator('#pxSupplementEmpty').isVisible(),true);
assert(await remaining.evaluate(el=>el===document.activeElement),'Focus returns to the filter when no item remains');
await p.locator('#pxSupplementsAll').click();
assert.equal(await p.locator('#dailyReminderGrid [data-daily-id]:visible').count(),3);
await supplement.locator('.reminderTop button').click();
assert.equal(await p.evaluate(()=>dailyIsDone('a')),false);

await p.evaluate(()=>{qaFail=true;pxMoveDaily('a',-1);qaFail=false});assert.deepEqual(await p.evaluate(()=>dailyReminders.map(r=>r.id)),['b','a','c']);assert.match(await p.locator('#pxDailyOrderStatus').textContent(),/could not be saved/);
const guide=p.locator('#daily .pxSupplementGuide');
await guide.locator('summary').click();
assert.equal(await guide.locator('article').count(),1);
assert.match(await guide.locator('article').textContent(),/Creatine monohydrate/);
assert.match(await guide.locator('article a').getAttribute('href'),/^https:\/\/ods\.od\.nih\.gov\//);
await p.locator('#pxDailyManageButton').click();assert.equal(await p.locator('#settings').isVisible(),true);assert.equal(await p.locator('#pxDailyManagement').evaluate(d=>d.open),true);assert(await p.locator('#pxSupplementSettingsAdd').isVisible());assert(await p.locator('#pxSupplementAlertStatus').isVisible());assert.equal(await p.locator('#pxDailyManagement').evaluate(root=>Boolean(root.querySelector('#pxDailyManageList').compareDocumentPosition(root.querySelector('#notifyBanner')) & Node.DOCUMENT_POSITION_FOLLOWING)),true);assert.equal(await p.locator('#pxDailyManageList .pxSupplementIdentity').count(),3);await p.locator('#pxDailyManageList .pxReminderEdit summary').first().click();assert.equal(await p.locator('#pxDailyManageList input').first().isVisible(),true);await p.evaluate(()=>pxSetUILanguage('ar'));assert.equal(await p.locator('#pxDailyManageList .pxReminderEdit').count(),3);assert.equal(await p.locator('#pxDailyManageList .pxReminderEdit summary').first().textContent(),'تعديل التذكير');await p.evaluate(()=>{go('analytics');renderProgressPhotos()});assert.match(await p.locator('#pxLatestWeight').textContent(),/81 kg/);assert.match(await p.locator('#pxLatestWeight').textContent(),/80.5 kg/);assert.doesNotMatch(await p.locator('#pxLatestWeight').textContent(),/99 kg/);assert.match(await p.locator('#pxLatestWeight').textContent(),/-0.5 kg/);assert.equal(await p.locator('#pxProgressExtras').evaluate(d=>d.open),false);await p.locator('#pxProgressMoreJump').click();assert.equal(await p.locator('#bodyMeasureDate').isVisible(),true);await p.locator('#pxProgressExtras > summary').click();await p.locator('#pxProgressWeightJump').click();assert.equal(await p.locator('#progressPhotoWeight').evaluate(e=>e===document.activeElement&&e.inputMode==='decimal'),true);
await p.evaluate(()=>go('intelligence'));assert.equal(await p.locator('[data-insight-card]:visible').count(),1);assert.equal(await p.locator('[data-insight-card="training"]').isVisible(),true);assert.match(await p.locator('.pxInsightTrainingList').textContent(),/60\*8,60\*8/);assert.match(await p.locator('.pxInsightTrainingList').textContent(),/62.5\*8,62.5\*8/);await p.locator('[data-insight-question="food"]').click();assert.equal(await p.locator('[data-insight-card="food"]').isVisible(),true);assert.equal(await p.locator('.pxInsightLead').isVisible(),false);await p.locator('[data-insight-question="food"]').focus();await p.evaluate(()=>pxRenderInsightSummary());assert.equal(await p.locator('[data-insight-question="food"]').evaluate(e=>e===document.activeElement),true);
for(const lang of ['en','ar']){await p.evaluate(l=>pxSetUILanguage(l),lang);for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:900});for(const page of ['daily','analytics','intelligence']){await p.evaluate(id=>go(id),page);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+' '+width+' '+page)}for(const key of ['training','food','daily']){await p.locator('[data-insight-question="'+key+'"]').click();assert.equal(await p.locator('[data-insight-card]:visible').count(),1);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}}}
for(const lang of ['en','ar']){
 await p.evaluate(l=>{pxSetUILanguage(l);go('analytics')},lang);
 for(const width of [320,360,390,430]){
  await p.setViewportSize({width,height:900});
  // Resizing can return before the new viewport-dependent styles have painted.
  await p.waitForFunction(expectedWidth=>{
   const [previous,latest]=document.querySelectorAll('#pxLatestWeight article');
   return innerWidth===expectedWidth && previous && latest &&
    latest.getBoundingClientRect().width>previous.getBoundingClientRect().width &&
    parseFloat(getComputedStyle(latest.querySelector('strong')).fontSize)>
     parseFloat(getComputedStyle(previous.querySelector('strong')).fontSize);
  },width,{timeout:3000});
  const readings=await p.locator('#pxLatestWeight article').evaluateAll(cards=>cards.map(card=>({
   width:card.getBoundingClientRect().width,
   top:card.getBoundingClientRect().top,
   valueSize:parseFloat(getComputedStyle(card.querySelector('strong')).fontSize),
   fits:card.clientHeight>0 && card.scrollWidth<=card.clientWidth
  })));
  assert.equal(readings.length,2);
  assert.equal(readings[0].top,readings[1].top);
  assert(readings[1].width>readings[0].width && readings[1].valueSize>readings[0].valueSize,lang+' '+width+' latest reading prominence');
  assert(readings.every(card=>card.fits),lang+' '+width+' weight card overflow');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
}
assert.equal(await p.evaluate(()=>JSON.stringify({data,weights:progressPhotos(),foodLog})===qaSource),true);await p.evaluate(()=>{qaAccount='B';dailyReminders=[{id:'other',name:'B only',enabled:true}];data=[];foodLog=[];go('daily');renderDaily()});assert.doesNotMatch(await p.locator('#dailyReminderGrid').textContent(),/Creatine|Vitamin/);await p.evaluate(()=>{go('intelligence');pxRenderInsightSummary()});assert.equal(await p.locator('[data-insight-question="training"]').getAttribute('aria-pressed'),'true');assert.doesNotMatch(await p.locator('#pxInsightOverview').textContent(),/Bench/);assert.equal(external,0);assert.deepEqual(errors,[]);console.log('PASS '+engine+': persisted Daily reordering/storage rollback/completion/settings, previous/latest dated body weights, exact workout pairs, one-question Insights/focus/account reset, EN/AR 320–1280, immutable history and no remote writes');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
