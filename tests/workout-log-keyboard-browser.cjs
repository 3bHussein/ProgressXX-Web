const assert=require('node:assert/strict'),{browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const b=await browserType.launch({headless:true});let backend=0;try{const p=await b.newPage({viewport:{width:390,height:844}});
await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(u.hostname.endsWith('supabase.co'))backend++;return r.abort()});
await p.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});await p.locator('#pxEmail').waitFor({state:'visible'});
await p.evaluate(()=>{$('pxCommercialGate').hidden=true;document.querySelectorAll('.section').forEach(s=>s.classList.toggle('active',s.id==='log'));bindLogFilters();data=Array.from({length:60},(_,i)=>({id:'keyboard-'+i,week:1,day:'Push',exercise:'Bench '+i,status:'Completed'}));window.qaOriginal=JSON.stringify(data);renderLog(true)});
assert.equal(await p.locator('#weekFilter').isVisible(),false);
await p.locator('#pxLogFiltersToggle').click();
assert.equal(await p.locator('#pxLogFiltersToggle').getAttribute('aria-expanded'),'true');
for(const [role,name] of [['combobox','Filter workouts by week'],['combobox','Filter workouts by status'],['combobox','Sort workout log']])assert.equal(await p.getByRole(role,{name,exact:true}).count(),1);
assert(await p.locator('#pxLogFilterSheet').isVisible());
await p.locator('#pxLogSheetDone').click();
assert.equal(await p.getByRole('textbox',{name:'Search workout log',exact:true}).count(),1);
assert.equal(await p.locator('#resultCount').getAttribute('role'),'status');
assert.equal(await p.locator('#pxV3LogSummary').getAttribute('aria-live'),'polite','Mobile log summary should announce changes accessibly');
assert.match(await p.locator('#pxV3LogSummary').textContent(),/Showing 24 of 60 entries · 60 completed/,'Initial mobile log summary must match pagination and completion counts');
assert.equal(await p.locator('#pxV3LogSummary').evaluate(el=>el.getBoundingClientRect().width<=window.innerWidth),true,'Summary must fit within mobile viewport');
await p.setViewportSize({width:320,height:844});
for(const lang of ['en','ar']){
 await p.evaluate(lang=>pxSetUILanguage(lang),lang);
 for(const hideTemplates of [false,true]){
  const aligned=await p.evaluate(hide=>{
   const templates=$('log').querySelector('.pxLogToolbar [data-px-visibility]');
   const original=templates.style.display;
   if(hide)templates.style.display='none';
   const row=selector=>[...document.querySelectorAll(selector)].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());
   const sameRow=boxes=>boxes.every(box=>Math.abs(box.top-boxes[0].top)<2&&box.left>=0&&box.right<=innerWidth+1);
   const result=sameRow(row('#log .pxLogToolbar .actions .btn'))&&sameRow(row('#log .pxLogSearchRow>.logSearchInputWrap,#pxLogFiltersToggle'));
   templates.style.display=original;
   return result;
  },hideTemplates);
  assert(aligned,'Actions, search and filter should align at 320px '+lang+' templates hidden='+hideTemplates);
 }
 const row=p.locator('#logList .compactLogRow').first();
 const layout=await row.evaluate(el=>{
  const title=el.querySelector('.compactLogTitle').getBoundingClientRect();
  const detail=el.querySelector('.compactLogDetail').getBoundingClientRect();
  const footer=el.querySelector('.compactLogRight').getBoundingClientRect();
  const edit=el.querySelector('button').getBoundingClientRect();
  return {titleBottom:title.bottom,detailTop:detail.top,detailBottom:detail.bottom,footerTop:footer.top,left:footer.left,right:footer.right,editHeight:edit.height};
 });
 assert(layout.titleBottom<=layout.detailTop,'Workout details follow the title at 320px '+lang);
 assert(layout.left>=0&&layout.right<=320&&layout.editHeight>=44,'Workout controls fit with a touch-sized Edit button '+lang);
}
await p.evaluate(()=>pxSetUILanguage('en'));
await p.setViewportSize({width:390,height:844});
await p.locator('#logLoadMore').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('#logList .compactLogRow').count(),48);assert.equal(await p.locator('#logLoadMore').evaluate(e=>e===document.activeElement),true);
await p.keyboard.press('Space');assert.equal(await p.locator('#logList .compactLogRow').count(),60);assert.equal(await p.locator('#logLoadMore').count(),0);
assert.equal(await p.locator('#logList .compactLogRow').nth(48).locator('button').evaluate(e=>e===document.activeElement),true);
assert.equal(await p.locator('#logList .compactLogRow').nth(48).locator('button').getAttribute('aria-label'),'Edit Bench 48, week 1');
await p.getByRole('textbox',{name:'Search workout log',exact:true}).fill('Bench 59');await p.waitForFunction(()=>$('resultCount').textContent==='1 match • showing 1');assert.equal(await p.locator('#logList .compactLogRow').count(),1);
assert.match(await p.locator('#pxV3LogSummary').textContent(),/Showing 1 of 1 entries · 1 completed/,'Filtered mobile summary must update with search');
await p.getByRole('textbox',{name:'Search workout log',exact:true}).fill('nonexistent-workout');await p.waitForFunction(()=>$('resultCount').textContent==='0 matches');
assert.match(await p.locator('#pxV3LogSummary').textContent(),/No workouts match your filters/,'Mobile empty state must explain how to recover');
assert.equal(await p.evaluate(()=>JSON.stringify(data)===qaOriginal),true);
await p.evaluate(()=>{
 data=[
  {id:'latest',week:4,day:'Push',exercise:'Bench latest',date:'08/12/2026',time:'9:30',status:'Completed'},
  {id:'older',week:4,day:'Push',exercise:'Bench older',date:'2026-12-08T08:00:00',status:'Completed'},
  {id:'other',week:5,day:'Pull',exercise:'Bench other',date:'2026-12-07',status:'Completed'}
 ];
 window.qaFilteredOriginal=JSON.stringify(data);
 clearFilters();
});
await p.setViewportSize({width:320,height:844});
await p.locator('#pxLogFiltersToggle').click();
await p.locator('#weekFilter').selectOption('4');
await p.locator('#pxLogSheetDone').click();
await p.locator('#dayTabs [data-log-day="Push"]').press('Enter');
assert.equal(await p.locator('#weekFilter').inputValue(),'4');
assert.equal(await p.locator('#dayTabs [data-log-day="Push"]').getAttribute('aria-pressed'),'true');
assert.equal(await p.locator('#dayTabs [data-log-day="Push"]').evaluate(el=>el===document.activeElement),true);
await p.locator('#search').fill('Bench 2026-12-08');
await p.waitForFunction(()=>$('resultCount').textContent==='2 matches • showing 2');
assert.deepEqual(await p.locator('.compactLogTitle').allTextContents(),['Bench latest','Bench older']);
await p.evaluate(()=>rebuild());
assert.equal(await p.locator('#weekFilter').inputValue(),'4');
assert.equal(await p.locator('#search').inputValue(),'Bench 2026-12-08');
assert.equal(await p.locator('#weekFilter').isVisible(),false);
assert.equal(await p.locator('#weekFilter').inputValue(),'4');
assert.match(await p.locator('#pxLogFiltersToggle').textContent(),/Filters · 2/);
assert.deepEqual(await p.locator('.compactLogTitle').allTextContents(),['Bench latest','Bench older']);
assert.equal(await p.locator('#logList .pxLogDateHeading').count(),1);
await p.locator('#pxLogFiltersToggle').click();
assert(await p.locator('#weekFilter').isVisible());
await p.keyboard.press('Escape');
assert.equal(await p.locator('#pxLogFilterSheet').isVisible(),false);
for(const selector of ['#search','#pxLogFiltersToggle','#dayTabs'])assert(await p.locator(selector).isVisible(),selector+' should stay visible');
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
assert.equal(await p.evaluate(()=>JSON.stringify(data)===qaFilteredOriginal),true);

const unusualId="record's <old> \"id\"";
await p.evaluate(id=>{
 data.push({id,week:6,day:'Archived Push',exercise:'Historical Press',date:'2026-12-04',status:'Completed'});
 const store=new Map([[KEY,JSON.stringify(data)],['progressxx-archived-training-days-v1',JSON.stringify(['Archived Push'])]]);
 window.__pxActiveStore={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
 clearFilters();
},unusualId);
await p.getByRole('button',{name:'Edit Historical Press, week 6',exact:true}).click();
assert.equal(await p.evaluate(()=>editingId),unusualId);
assert.equal(await p.locator('#fDay').inputValue(),'Archived Push');
assert.equal(await p.locator('#pxEditorTools').evaluate(el=>el.open),false);
await p.locator('#pxEditorToolsTitle').click();
assert(await p.getByRole('button',{name:'Delete everywhere',exact:true}).isVisible());
await p.locator('#pxEditorToolsTitle').click();
assert(await p.locator('#editorWrap .pxEditorMobileSave').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1));
const deletion=await p.evaluate(async()=>{
 const before=JSON.stringify(data),saved=PXStore.getItem(KEY);
 const originals={confirm:window.confirm,alert:window.alert,set:window.__pxActiveStore.setItem};
 let notice='';
 try{
  window.confirm=()=>false;
  await deleteEntry();
  const cancelled=JSON.stringify(data)===before&&PXStore.getItem(KEY)===saved;
  window.confirm=()=>true;window.alert=message=>{notice=message};
  window.__pxActiveStore.setItem=(key,value)=>{
   if(key===WORKOUT_QUEUE_KEY)throw Error('synthetic storage failure');
   return originals.set(key,value);
  };
  await deleteEntry();
  return {cancelled,rolledBack:JSON.stringify(data)===before&&PXStore.getItem(KEY)===saved,notice,editorOpen:$('editorWrap').classList.contains('open')};
 }finally{window.confirm=originals.confirm;window.alert=originals.alert;window.__pxActiveStore.setItem=originals.set}
});
assert(deletion.cancelled&&deletion.rolledBack&&deletion.editorOpen);
assert.match(deletion.notice,/still in your log/);
assert.equal(backend,0);console.log('PASS ['+engine+']: named search/filters/edit controls, live result status, Enter/Space pagination focus through final batch, immutable fixture and zero backend calls');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
