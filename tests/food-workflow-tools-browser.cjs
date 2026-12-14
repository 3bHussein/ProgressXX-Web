const assert=require('node:assert/strict'),{browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const browser=await browserType.launch({headless:true});try{const c=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block',reducedMotion:'reduce'});let external=0;await c.route('**/*',r=>{if(new URL(r.request().url()).hostname==='127.0.0.1')return r.continue();external++;return r.abort()});await c.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;const D=Date;window.Date=class extends D{constructor(...a){super(...(a.length?a:['2026-10-25T12:00:00Z']))}static now(){return new D('2026-10-25T12:00:00Z').getTime()}}});
await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{if(location.hostname!=='127.0.0.1')return;window.qaAccount='A';window.__pxActiveStore={getItem:k=>localStorage.getItem('qa-workflow:'+qaAccount+':'+k),setItem:(k,v)=>localStorage.setItem('qa-workflow:'+qaAccount+':'+k,String(v)),removeItem:k=>localStorage.removeItem('qa-workflow:'+qaAccount+':'+k)};window.qaConflict=false;window.__pxSaveState=()=>({scope:qaAccount,ready:false,busy:false,conflict:qaConflict,dirty:false,confirmedAt:0});scheduleAutoBackup=()=>{};scheduleCloudProfileSync=()=>{};scheduleDailyStateSync=()=>{};syncNutritionFromSheet=async()=>{};syncRemindersFromSheet=async()=>{};syncWeightCheckinsFromSheet=async()=>{};processWorkoutQueue=()=>{};window.qaApi=[];apiCall=async(action,p)=>{qaApi.push({action,p});return {ok:true,id:p.id}};data=[];dailyReminders=[];foodProducts=loadLocalArray(FOOD_PRODUCTS_KEY,[]);foodLog=loadLocalArray(FOOD_LOG_KEY,[]);$('pxCommercialGate').hidden=true;wire();rebuild();go('nutrition');window.qaReady=true}));
// A visible anatomy image can be requested during locale changes in some engines.
await c.route('https://commons.wikimedia.org/wiki/Special:FilePath/Pectoralis-major.png',r=>r.abort());
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://127.0.0.1:8765/index.html');await p.waitForFunction(()=>qaReady);
await p.evaluate(()=>{foodProducts=[{id:'oats',name:'Oats <literal>',servingQty:100,servingUnit:'g',calories:400,protein:12,carbs:60,fat:8},{id:'duplicate',name:'Oats <literal>',servingQty:50,servingUnit:'g',calories:200,protein:6,carbs:30,fat:4},{id:'b',name:'Rice',servingQty:100,servingUnit:'g',calories:100,protein:2,carbs:20,fat:1}];foodLog=[{id:'one',productId:'oats',name:'Oats <literal>',date:'2026-10-25',meal:'Breakfast',time:'08:00',amount:100,servingQty:100,servingUnit:'g',calories:400,protein:12,carbs:60,fat:8},{id:'two',productId:'b',name:'Rice',date:'2026-10-25',meal:'Lunch',time:'12:00',amount:200,servingQty:100,servingUnit:'g',calories:200,protein:4,carbs:40,fat:2}];PXStore.setItem(FOOD_PRODUCTS_KEY,JSON.stringify(foodProducts));PXStore.setItem(FOOD_LOG_KEY,JSON.stringify(foodLog));$('nutritionDate').value='2026-10-25';renderNutrition();$('foodQuickProduct').value='oats';updateFoodQuickPreview();window.qaSource=JSON.stringify(foodLog)});
await p.evaluate(()=>{go('nutrition');pxShowAllPageSections('nutrition');pxRevealNavigationTarget($('foodQuickPreview'))});
await p.evaluate(()=>{pxFocusFoodSearch();$('pxEgyptianFoods').closest('details').open=true});
const egypt=p.locator('#pxEgyptianFoods');
await egypt.click();
const bread=p.locator('.onlineFoodCard').filter({hasText:'Egyptian baladi bread'});
assert.match(await bread.innerText(),/254 kcal \/ 100g/);
assert.match(await bread.innerText(),/Egypt NNI/);
const fava=p.locator('.onlineFoodCard').filter({hasText:'Fava beans, boiled plain without oil'});
assert.match(await fava.innerText(),/110 kcal \/ 100g/);
assert.match(await fava.innerText(),/USDA FoodData Central 173753/);
assert.deepEqual(await p.evaluate(()=>searchCommonFoods('عيش بلدي').slice(0,1).map(x=>x.calories)),[254]);
assert.deepEqual(await p.evaluate(()=>searchCommonFoods('فول مدمس').slice(0,1).map(x=>x.calories)),[110]);
assert(await p.evaluate(()=>foodProducts.length===3&&JSON.stringify(foodLog)===qaSource&&qaApi.length===0));
await p.evaluate(()=>pxRevealNavigationTarget($('foodQuickPreview')));

assert.equal(await p.evaluate(()=>pxSaveFoodPortion('oats','piece <literal>',35)),true);assert.equal(await p.evaluate(()=>PXStore.getItem(PX_FOOD_WORKFLOW_KEY)),null,'Device preferences never enter the account cloud snapshot store');assert.equal(await p.evaluate(()=>pxSaveFoodPortion('oats','bad',Infinity)),false);assert.equal(await p.evaluate(()=>pxApplyFoodPortion('oats',0,1e308)),false);assert.equal(await p.evaluate(()=>pxApplyFoodPortion('wrong-id',0,2)),false);assert.equal(await p.evaluate(()=>pxApplyFoodPortion('oats',0,2.5)),true);assert.equal(await p.locator('#foodQuickAmount').inputValue(),'87.5');await p.locator('#foodQuickPreview').waitFor({state:'visible'});assert.equal(await p.locator('#foodQuickPreview').isVisible(),true);assert.match(await p.locator('#foodQuickPreview').textContent(),/350 kcal/);assert.equal(await p.evaluate(()=>JSON.stringify(foodLog)===qaSource&&qaApi.length===0),true);
await p.locator('#pxPortionTools > summary').click();await p.locator('#pxQuickPortionCount').fill('3');await p.locator('#pxPortionTools button').click();assert.equal(await p.locator('#foodQuickAmount').inputValue(),'105');assert.equal(await p.evaluate(()=>{foodProducts[0].servingUnit='piece';const valid=pxFoodPortions(foodProducts[0]).length;foodProducts[0].servingUnit='g';return valid}),0);
await p.reload();await p.waitForFunction(()=>qaReady);assert.equal(await p.evaluate(()=>pxFoodPortions(foodProducts[0])[0].amount),35);assert.equal(await p.evaluate(()=>pxDuplicateFoodGroups().length),1);
assert.equal(await p.evaluate(()=>pxSetFoodArchive('oats',true)),true);assert.equal(await p.locator('#foodQuickProduct option[value="oats"]').count(),0);assert.equal(await p.evaluate(()=>foodLog.length),2);await p.evaluate(()=>{$('pxFoodLibraryDetails').open=true;$('pxPortionManager').open=true;$('foodSearch').value='Oats';renderFoodLibrary()});await p.locator('#pxShowArchivedFoods').check();assert.equal(await p.locator('[data-food-product-id="oats"]').count(),1);assert.equal(await p.locator('[data-food-product-id="oats"] .pxLibraryArchiveButton').count(),1);await p.locator('[data-food-product-id="oats"] .pxLibraryArchiveButton').click();assert.equal(await p.locator('#foodQuickProduct option[value="oats"]').count(),1);
const batch=await p.evaluate(()=>{qaBefore=JSON.stringify(foodLog);const invalid=pxCommitFoodBatch(['one'],'2026-02-31','Lunch');qaConflict=true;const conflict=pxCommitFoodBatch(['one'],'2026-10-24','Dinner');qaConflict=false;pxFoodFlushing=true;const busy=pxCommitFoodBatch(['one'],'2026-10-24','Dinner');pxFoodFlushing=false;const missing=pxCommitFoodBatch(['absent'],'2026-10-24','Dinner');const before=JSON.stringify(foodLog)===qaBefore;const moved=pxCommitFoodBatch(['one','two'],'2026-10-24','Dinner');return {invalid,conflict,busy,missing,before,moved,rows:foodLog.map(x=>[x.id,x.date,x.meal,x.amount,x.calories,x.time]),queue:pxFoodOutbox().length,pending:foodPendingIds().length}});assert.equal(batch.invalid.ok,false);assert.equal(batch.conflict.ok,false);assert.equal(batch.busy.ok,false);assert.equal(batch.missing.ok,false);assert(batch.before);assert.deepEqual(batch.moved,{ok:true,count:2});assert.deepEqual(batch.rows,[['one','2026-10-24','Dinner',100,400,'08:00'],['two','2026-10-24','Dinner',200,200,'12:00']]);assert.equal(batch.queue,2);assert.equal(batch.pending,2);
await p.reload();await p.waitForFunction(()=>qaReady);assert.equal(await p.evaluate(()=>foodLog[0].date),'2026-10-24');assert.equal(await p.evaluate(()=>{ $('nutritionDate').value='2026-10-24';return pxCommitFoodBatch(['one'],'2026-10-23','Lunch').reason}),'pending');await p.evaluate(async()=>{await pxFlushFoodOutbox();renderNutrition()});assert.equal(await p.evaluate(()=>pxFoodOutbox().length),0);assert.equal(await p.evaluate(()=>qaApi.length),2);
const rollback=await p.evaluate(()=>{const original=__pxActiveStore.setItem,before=JSON.stringify(foodLog),stored=PXStore.getItem(FOOD_LOG_KEY);let failed=false;__pxActiveStore.setItem=(k,v)=>{if(k===PX_FOOD_OUTBOX_KEY&&!failed){failed=true;throw Error('fixture storage failure')}original(k,v)};const result=pxCommitFoodBatch(['one'],'2026-10-23','Lunch');__pxActiveStore.setItem=original;return {ok:result.ok,same:JSON.stringify(foodLog)===before&&PXStore.getItem(FOOD_LOG_KEY)===stored,queue:pxFoodOutbox().length}});assert.deepEqual(rollback,{ok:false,same:true,queue:0});
await p.evaluate(()=>{go('nutrition');$('pxFoodBatch').open=true;pxRenderFoodBatch()});await p.locator('[data-food-entry-id="one"] .pxBatchChoice input').check();await p.locator('#pxBatchMeal').selectOption('Snack');await p.locator('#pxBatchActions button').last().click();assert.equal(await p.evaluate(()=>foodLog.find(x=>x.id==='one').meal),'Snack');assert.equal(await p.evaluate(()=>foodLog.find(x=>x.id==='two').meal),'Dinner');await p.evaluate(async()=>pxFlushFoodOutbox());
await p.evaluate(()=>{go('settings');pxShowSettingsCategory('pxSettingsAppearance','Appearance');$('pxOptionalSections').open=true});await p.locator('[data-optional-section="library"]').uncheck();await p.evaluate(()=>go('nutrition'));assert.equal(await p.locator('#pxFoodLibraryDetails').isVisible(),false);await p.evaluate(()=>pxFocusFoodSearch());assert.equal(await p.locator('#foodSearch').isVisible(),true);
await p.evaluate(()=>{const prefs=clone(pxWorkflowPrefs());prefs.hidden.push('insights2');pxWriteWorkflowPrefs(prefs);pxRenderOptionalSections();go('intelligence')});assert.equal(await p.locator('#pxInsightGroup2').isVisible(),false);await p.locator('[data-insight-question="daily"]').click();await p.locator('[data-insight-card="daily"]').getByRole('button',{name:'Review check-in',exact:true}).click();assert.equal(await p.locator('#pxInsightGroup2').isVisible(),true);assert.equal(await p.locator('#v2Sleep').evaluate(el=>el===document.activeElement),true);
// Weekly planning tools read legacy plans and saved products without scheduling writes.
await p.evaluate(()=>{
  go('nutrition');
  const mockStore=__pxActiveStore;
  PXStore.setItem(MEAL_PLANNER_KEY,JSON.stringify([
    {id:'p1',date:'2026-10-19',templateId:'m'}, {id:'p2',date:'2026-10-25',templateId:'m'},
    {id:'p3',date:'2026-10-26',templateId:'m'}, {id:'p4',date:'2026-10-25',templateId:'missing'}
  ]));
  mealTemplates=[{id:'m',items:[
    {productId:'b',name:'Rice, cooked',amount:100,servingUnit:'g'},
    {productId:'b',name:'Rice, dry',amount:40,servingUnit:'g'},
    {productId:'b',name:'Rice, cooked',amount:1,servingUnit:'cup'}
  ]}];
  renderMealPlanner();
  pxRevealNavigationTarget($('pxWeeklyGroceries'));
  $('pxFoodSwap').open=true;
  pxRenderFoodSwapOptions();
  window.qaPlanningSnapshot=[PXStore.getItem(MEAL_PLANNER_KEY),JSON.stringify(mealTemplates),JSON.stringify(foodLog),JSON.stringify(foodProducts),qaApi.length];
  window.qaPlanningWrites=0;
  const set=mockStore.setItem;
  mockStore.setItem=(...args)=>{qaPlanningWrites++;return set(...args)};
  window.qaRestorePlanningStore=()=>{mockStore.setItem=set};
});
assert.deepEqual(await p.locator('#pxWeeklyGroceriesBody li').evaluateAll(rows=>rows.map(row=>[row.querySelector('span').textContent,row.querySelector('bdi').textContent])),[['Rice, cooked','200 g'],['Rice, cooked','2 cup'],['Rice, dry','80 g']]);
assert.match(await p.locator('#pxWeeklyGroceriesBody').innerText(),/without ingredients: 1/);
const swapIds=await p.evaluate(()=>[searchCommonFoods('فول مدمس')[0],searchCommonFoods('برغل')[0]].map(f=>'catalog:'+f.id));
await p.locator('#pxSwapFrom').selectOption(swapIds[0]);
await p.locator('#pxSwapTo').selectOption(swapIds[1]);
assert.equal(await p.locator('#pxFoodSwapResult .pxSwapCard').last().locator('strong').innerText(),'132.53 g');
assert.match(await p.locator('#pxFoodSwapResult .pxSwapCard').last().innerText(),/110 kcal/);
await p.locator('#pxSwapBasis').selectOption('protein');
assert.equal(await p.locator('#pxFoodSwapResult .pxSwapCard').last().locator('strong').innerText(),'246.75 g');
assert.match(await p.locator('#pxFoodSwapResult .pxSwapCard').last().innerText(),/7\.6 g protein/);
for(const lang of ['ar','en']){
  await p.evaluate(l=>pxSetUILanguage(l,false),lang);
  await p.setViewportSize({width:320,height:900});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const layout=await p.evaluate(()=>{
    const width=innerWidth, scrollWidth=document.documentElement.scrollWidth;
    const overflowing=scrollWidth>width?[...document.querySelectorAll('#nutrition *')].filter(el=>{
      const rect=el.getBoundingClientRect();
      return rect.width>0&&(rect.left< -0.5||rect.right>width+0.5);
    }).slice(0,12).map(el=>el.id||el.className||el.tagName):[];
    return {width,scrollWidth,overflowing};
  });
  assert(layout.scrollWidth<=layout.width,'Planning tools overflow '+lang+' '+JSON.stringify(layout));
  const selected=await p.locator('#pxSwapTo option:checked').textContent();
  assert.equal(selected,lang==='ar'?'برغل مطبوخ':'Bulgur, cooked');
  assert.equal(await p.locator('#pxFoodSwapResult .pxSwapCard').last().locator('small').last().innerText(),'USDA SR Legacy 20013');
}
assert.deepEqual(await p.evaluate(()=>{
  qaRestorePlanningStore();
  const now=[PXStore.getItem(MEAL_PLANNER_KEY),JSON.stringify(mealTemplates),JSON.stringify(foodLog),JSON.stringify(foodProducts),qaApi.length];
  return [JSON.stringify(now)===JSON.stringify(qaPlanningSnapshot),qaPlanningWrites];
}),[true,0]);
const report=await p.evaluate(()=>{data=[{id:'w1',date:'24/10/2026',day:'ANTERIOR 1',exercise:'Incline chest press',week:22,performance:'35*8,35*7',notes:'Grip <wide>\nSeat 4\n[[PXTIME:18:30]]',status:'Completed'},{id:'w2',date:'2026-10-24',day:'ANTERIOR 1',exercise:'Triceps',week:22,status:'Completed'},{id:'future',date:'2026-10-26',exercise:'Outside week',status:'Completed'}];saveProgressPhotos([{id:'x',date:'2026-10-23',weight:80}]);const r=pxWeeklyReportModel('2026-10-25');return {trainingDays:r.trainingDays,workouts:r.workouts,foodDays:r.foodDays,cal:r.averageCalories,protein:r.averageProtein,weight:r.weight.mean,invalid:pxWeeklyReportModel('2026-10-26'),empty:pxWeeklyReportModel('2026-09-01').averageCalories}});assert.deepEqual(report,{trainingDays:1,workouts:2,foodDays:1,cal:600,protein:16,weight:80,invalid:null,empty:null});
await p.evaluate(()=>go('home'));
const homeReport=p.locator('#home').getByRole('button',{name:'Weekly workout report'});
await homeReport.click();
await p.locator('#pxWeeklyReportActions button').last().click();
assert(await homeReport.evaluate(el=>el===document.activeElement));
await p.evaluate(()=>go('analytics'));
assert.equal(await p.locator('#pxProgressExtras').evaluate(el=>el.open),false);
await p.locator('#pxWeeklyReportButton').click();assert.equal(await p.locator('#pxWeeklyReportDialog').evaluate(e=>e.open),true);assert.match(await p.locator('#pxWeeklyReportBody').innerText(),/Missing days are unknown/);
assert.equal(await p.locator('.pxReportMetrics .pxReportMetric').count(),4);
assert.match(await p.locator('.pxReportDates').textContent(),/19 Oct 2026.*25 Oct 2026/);
await p.locator('#pxReportPrevWeek').click();
assert.match(await p.locator('.pxReportDates').textContent(),/12 Oct 2026.*18 Oct 2026/);
await p.locator('#pxReportNextWeek').click();
const workout=p.locator('.pxReportExercise').filter({hasText:'Incline chest press'});
assert.equal(await workout.locator('h4').textContent(),'Incline chest press');
assert.deepEqual(await workout.locator('.pxReportSets bdi').allTextContents(),['35 kg × 8','35 kg × 7']);
assert.equal(await workout.locator('.pxReportNotes p').textContent(),'Grip <wide>\nSeat 4');
assert.doesNotMatch(await workout.textContent(),/PXTIME/);
const htmlDownload=p.waitForEvent('download');
await p.getByRole('button',{name:'Download HTML',exact:true}).click();
const htmlFile=await htmlDownload;
assert.equal(htmlFile.suggestedFilename(),'ProgressXX-week-2026-10-19.html');
const html=require('node:fs').readFileSync(await htmlFile.path(),'utf8');
assert.match(html,/Grip &lt;wide&gt;/);
assert.match(html,/ANTERIOR 1/);
assert.match(html,/class="pxReportMetrics"/);
assert.match(html,/class="pxReportExportTools"/);
assert.doesNotMatch(html,/Outside week|PXTIME/);
const exportPage=await c.newPage();
try{
 await exportPage.setViewportSize({width:320,height:680});
 await exportPage.setContent(html);
 assert.equal(await exportPage.locator('.pxExportIndex a[href="#session-1"]').count(),1);
 assert.equal(await exportPage.locator('#session-1 .pxExportEntryStatus').first().textContent(),'Completed');
 assert(await exportPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await exportPage.locator('.pxExportIndex a[href="#nutrition-weight"]').click();
 assert.equal(await exportPage.evaluate(()=>location.hash),'#nutrition-weight');
 await exportPage.emulateMedia({media:'print'});
 assert.equal(await exportPage.locator('.pxExportIndex').isVisible(),false);
 assert.equal(await exportPage.locator('.pxReportExportTools').isVisible(),false);
 assert(await exportPage.locator('#session-1').isVisible());
}finally{await exportPage.close()}

const download=p.waitForEvent('download');await p.evaluate(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});pxShareWeeklyReport()});assert.equal((await download).suggestedFilename(),'ProgressXX-week-2026-10-19.txt');await p.evaluate(()=>{window.qaPrinted=false;window.print=()=>qaPrinted=true});await p.getByRole('button',{name:'Print / save PDF',exact:true}).click();assert.equal(await p.evaluate(()=>qaPrinted&&!document.body.classList.contains('pxPrintingReport')),true);if(engine==='chromium'){await p.evaluate(()=>document.body.classList.add('pxPrintingReport'));await p.pdf({path:'/tmp/px-weekly-report-acceptance.pdf',format:'A4'});await p.evaluate(()=>document.body.classList.remove('pxPrintingReport'))}
for(const lang of ['ar','en']){await p.evaluate(l=>{pxSetUILanguage(l);pxRenderWeeklyReport()},lang);assert.deepEqual(await p.locator('#pxBatchMeal option').evaluateAll(es=>es.map(e=>e.value)),['','Breakfast','Lunch','Dinner','Snack'],'Meal values survive translated labels');for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:900});await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Report overflow '+lang+' '+width)}await p.evaluate(()=>$('pxWeeklyReportDialog').close());for(const page of ['nutrition','settings']){await p.evaluate(id=>{go(id);if(id==='settings')pxShowSettingsCategory('pxSettingsHub','Preferences & tools');else{$('pxFoodLibraryDetails').classList.remove('pxOptionalHidden');$('pxFoodLibraryDetails').open=true;$('pxPortionManager').open=true;$('pxFoodBatch').open=true}},page);for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:900});await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Tools overflow '+page+' '+lang+' '+width)}}await p.evaluate(()=>pxOpenWeeklyReport())}
await p.evaluate(()=>{qaAccount='B';renderNutrition()});assert.equal(await p.evaluate(()=>pxFoodProfile('oats').archived||pxFoodPortions(foodProducts[0]).length),0);assert.equal(await p.locator('#pxWeeklyReportDialog').evaluate(e=>e.open),false);assert.equal(await p.locator('#pxWeeklyReportBody').innerText(),'');await p.evaluate(()=>{qaAccount='A';renderNutrition()});assert.equal(await p.evaluate(()=>pxFoodPortions(foodProducts[0]).length),1);const invalid=await p.evaluate(()=>{foodLog.push({id:'bad',date:'2026-10-24',calories:null,protein:5,carbs:2,fat:1});return pxWeeklyReportModel('2026-10-25').excludedFoods});assert.equal(invalid,1);assert.deepEqual(errors,[]);assert.equal(external,0);console.log('PASS '+engine+': exact-unit portions/preview/reload, archive/restore/duplicates/history, atomic batch/date/meal/queue/rollback/pending guards, account-local visibility, truthful weekly report/share/print, scope cleanup and EN/AR mobile layouts');}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
