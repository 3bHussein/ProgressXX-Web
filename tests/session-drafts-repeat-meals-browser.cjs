const assert=require('node:assert/strict');const {browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const b=await browserType.launch({headless:true});try{
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});let backend=0;await c.route('**/*',r=>{if(new URL(r.request().url()).hostname==='127.0.0.1')return r.continue();if(/supabase/.test(r.request().url()))backend++;return r.abort()});
 await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
  if(location.hostname!=='127.0.0.1')return;
  window.qaPrefix='qa-convenience:';window.qaStore={getItem:k=>localStorage.getItem(qaPrefix+k),setItem:(k,v)=>localStorage.setItem(qaPrefix+k,String(v)),removeItem:k=>localStorage.removeItem(qaPrefix+k)};window.__pxActiveStore=qaStore;
  Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>!window.qaOffline});window.qaOffline=true;
  processWorkoutQueue=()=>{};scheduleAutoBackup=()=>{};scheduleCloudProfileSync=()=>{};scheduleDailyStateSync=()=>{};scheduleReminderConfigSync=()=>{};syncNutritionFromSheet=async()=>{};syncRemindersFromSheet=async()=>{};syncWeightCheckinsFromSheet=async()=>{};
  data=loadLocalArray(KEY,[]);foodLog=loadLocalArray(FOOD_LOG_KEY,[]);foodProducts=[];dailyReminders=[];
  window.qaCalls=[];window.qaFail=false;apiCall=async(action,x)=>{qaCalls.push({action,...x});if(qaFail)throw Error('Synthetic network failure');return {ok:true,id:'server-'+x.id}};
  $('pxCommercialGate').hidden=true;wire();rebuild();window.qaReady=true;
 }));
 const p=await c.newPage(),errors=[],dialogs=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss()});await p.goto('http://127.0.0.1:8765/index.html');await p.waitForFunction(()=>qaReady);
 await p.evaluate(()=>{data=[{id:'old1',day:'Push',exercise:'Bench (2x8)',week:21,date:shiftDateKey(localDateKey(),-7),performance:'30*8,30*8',status:'Completed'},{id:'old2',day:'Push',exercise:'Plank',week:21,date:shiftDateKey(localDateKey(),-7),performance:'Completed',status:'Completed'}];PXStore.setItem(KEY,JSON.stringify(data));rebuild();openWorkoutSession();$('sessionDaySelect').value='Push';$('sessionWeekSelect').value='22';startWorkoutSession();window.qaOriginal=JSON.stringify(data)});
 await p.locator('[data-set-weight="0"]').fill('35');await p.locator('#pxSessionAddSet').click();await p.locator('[data-set-weight="2"]').fill('45');await p.locator('#sessionNotes').fill('Draft grip note');await p.locator('#sessionTime').fill('18:25');await p.locator('[data-set-weight="2"]').focus();await p.evaluate(()=>closeWorkoutSession());assert.equal(await p.locator('#pxHomeHub').getByRole('button',{name:'Resume session',exact:true}).isVisible(),true);
 assert.equal(await p.evaluate(()=>JSON.stringify(data)===qaOriginal),true,'Draft must not create workout entries');
 await p.reload();await p.waitForFunction(()=>qaReady);await p.evaluate(()=>openWorkoutSession());await p.locator('#sessionResumePrompt').getByRole('button',{name:'Resume session',exact:true}).click();
 await p.waitForFunction(()=>document.activeElement.getAttribute('data-set-weight')==='2');assert.equal(await p.locator('[data-set-weight="0"]').inputValue(),'35');assert.equal(await p.locator('[data-set-weight="2"]').inputValue(),'45');assert.equal(await p.locator('[data-set-reps="2"]').inputValue(),'');assert.equal(await p.locator('#sessionNotes').inputValue(),'Draft grip note');assert.equal(await p.locator('#sessionTime').inputValue(),'18:25');
 await p.locator('#sessionExerciseSelect').selectOption('1');await p.locator('#sessionNotes').fill('Plank draft');await p.locator('#sessionExerciseSelect').selectOption('0');assert.equal(await p.locator('#sessionNotes').inputValue(),'Draft grip note');await p.locator('[data-set-reps="2"]').fill('6');await p.locator('[onclick="sessionSaveNext()"]').click();
 assert.equal(await p.evaluate(()=>data.find(x=>x.week===22&&x.exercise.startsWith('Bench')).performance),'35*8,30*8,45*6');assert.equal(await p.evaluate(()=>Object.hasOwn(workoutSession.drafts,'Bench (2x8)')),false);assert.equal(await p.locator('#sessionNotes').inputValue(),'Plank draft');
 await p.locator('[onclick="sessionSaveNext()"]').click();await p.evaluate(()=>{closeWorkoutSession();openWorkoutSession()});assert.equal(await p.locator('#sessionSummary').isVisible(),false);await p.locator('#sessionResumePrompt').getByRole('button',{name:'Resume session',exact:true}).click();assert.equal(await p.locator('#sessionSummary').isVisible(),true);await p.evaluate(()=>finishWorkoutSession());assert.equal(await p.evaluate(()=>PXStore.getItem(WORKOUT_SESSION_KEY)),null);assert.equal(await p.evaluate(()=>data.filter(x=>x.week===21).map(x=>x.performance).join('|')),'30*8,30*8|Completed');
 await p.evaluate(()=>{openWorkoutSession();$('sessionDaySelect').value='Push';$('sessionWeekSelect').value='22';startWorkoutSession();window.qaPersistedDraft=PXStore.getItem(WORKOUT_SESSION_KEY);window.qaOriginalSet=qaStore.setItem;qaStore.setItem=(k,v)=>{if(k!==WORKOUT_SESSION_KEY)qaOriginalSet(k,v)}});await p.locator('#sessionNotes').fill('Cannot persist silently');assert.match(await p.locator('#pxSessionDraftNotice').textContent(),/Could not save the draft/);assert.equal(await p.evaluate(()=>PXStore.getItem(WORKOUT_SESSION_KEY)===qaPersistedDraft),true);await p.evaluate(()=>{qaStore.setItem=qaOriginalSet;pxCaptureSessionDraft();restartWorkoutSession()});assert.match(dialogs.pop(),/Discard unsaved/);assert.equal(await p.evaluate(()=>Boolean(workoutSession)),true);await p.evaluate(()=>finishWorkoutSession());
 const openRepeatMeal=async()=>{
  const add=p.locator('#pxMobileFoodAction');
  await add.waitFor({state:'visible'});
  if(await add.getAttribute('aria-expanded')==='false')await add.click();
  await p.locator('#pxRepeatMeals>summary').click();
 };
 // Manual product calories are calculated per serving and can be overridden.
 await p.evaluate(()=>{go('nutrition');toggleFoodProductForm(true)});
 await p.locator('#foodName').fill('Macro example');
 await p.locator('#foodProtein').fill('4');
 await p.locator('#foodCarbs').fill('16');
 await p.locator('#foodFat').fill('2.5');
 assert.equal(await p.locator('#foodCalories').inputValue(),'102.5');
 await p.locator('#pxFoodAutoCalories').uncheck();
 await p.locator('#foodCalories').fill('100');
 await p.locator('#foodFat').fill('3');
 assert.equal(await p.locator('#foodCalories').inputValue(),'100');
 await p.locator('#pxFoodAutoCalories').check();
 assert.equal(await p.locator('#foodCalories').inputValue(),'107');
 await p.evaluate(()=>toggleFoodProductForm(false));
 // Repeat the original meal snapshot without needing a current food-library item.
 await p.evaluate(()=>{foodLog=[{id:'source1',date:shiftDateKey(localDateKey(),-2),meal:'Lunch',name:'Food <one>',amount:150,servingQty:100,servingUnit:'g',calories:300,protein:15,carbs:30,fat:8},{id:'source2',date:shiftDateKey(localDateKey(),-2),meal:'Lunch',name:'Milk',amount:250,servingQty:100,servingUnit:'ml',calories:125,protein:8,carbs:12,fat:5}];PXStore.setItem(FOOD_LOG_KEY,JSON.stringify(foodLog));window.qaSource=JSON.stringify(foodLog);go('nutrition')});
 await openRepeatMeal();assert.match(await p.locator('#pxRepeatMealPreview').textContent(),/150 g/);assert.match(await p.locator('#pxRepeatMealPreview').textContent(),/250 ml/);assert.match(await p.locator('#pxRepeatMealPreview').textContent(),/425 kcal/);assert.equal(await p.locator('#pxRepeatMealPreview one').count(),0);
 await p.locator('#pxRepeatMealAdd').click();assert.equal(await p.evaluate(()=>foodLog.length),4);assert.equal(await p.evaluate(()=>pxFoodOutbox().length),2);assert.equal(await p.evaluate(()=>nutritionTotals(localDateKey()).calories),425);
 await p.locator('#pxRepeatMealAdd').click();assert.match(dialogs.pop(),/already has items/);assert.equal(await p.evaluate(()=>foodLog.length),4,'Declined duplicate must not write');
 await p.reload();await p.waitForFunction(()=>qaReady);await p.evaluate(()=>go('nutrition'));assert.equal(await p.evaluate(()=>foodLog.length),4);assert.equal(await p.evaluate(()=>pxFoodOutbox().length),2);assert.equal(await p.evaluate(()=>foodLog[2].amount),150);
 await p.evaluate(async()=>{qaOffline=false;qaFail=true;await pxFlushFoodOutbox()});assert.equal(await p.evaluate(()=>pxFoodOutbox().length),2);await p.evaluate(async()=>{qaFail=false;await pxFlushFoodOutbox()});assert.equal(await p.evaluate(()=>pxFoodOutbox().length),0);assert.equal(await p.evaluate(()=>foodPendingIds().length),0);assert.equal(await p.evaluate(()=>foodLog.length),4);assert.equal(await p.evaluate(()=>foodLog[0].id),'source1');assert.equal(await p.evaluate(()=>foodLog[2].calories),300);
 // A failed local batch rolls back both diary and queue.
 await p.evaluate(()=>{qaOffline=true;$('nutritionDate').value=shiftDateKey(localDateKey(),1);renderNutrition();window.qaBeforeFailure=JSON.stringify(foodLog);window.qaSetItem=qaStore.setItem;qaStore.setItem=(k,v)=>{if(k===PX_FOOD_OUTBOX_KEY)throw Error('Synthetic quota');qaSetItem(k,v)}});await openRepeatMeal();await p.locator('#pxRepeatMealAdd').click();assert.match(await p.locator('#pxRepeatMealStatus').textContent(),/Check the diary/);assert.equal(await p.evaluate(()=>JSON.stringify(foodLog)===qaBeforeFailure),true);await p.evaluate(()=>qaStore.setItem=qaSetItem);
 for(const lang of ['ar','en']){await p.evaluate(l=>{pxSetUILanguage(l);renderNutrition()},lang);for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:844});if(process.env.PX_CONVENIENCE_SCREENSHOTS&&width===390)await p.locator('#pxRepeatMeals').screenshot({path:'/tmp/px-repeat-'+lang+'.png'});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+lang+' '+width)}}
 assert.equal(await p.evaluate(()=>pxRepeatMealValid({rows:[{name:'Incomplete',amount:100,calories:null,protein:0,carbs:0,fat:0}]})),false);await p.evaluate(()=>{qaPrefix='qa-convenience-other:';data=[];foodLog=[];workoutSession=null;go('home');openWorkoutSession()});assert.equal(await p.locator('#sessionResumePrompt').isVisible(),false);assert.equal(await p.evaluate(()=>PXStore.getItem(WORKOUT_SESSION_KEY)),null);assert.equal(await p.evaluate(()=>pxRepeatMealGroups().length),0);
 assert.deepEqual(errors,[]);assert.equal(backend,0);console.log('PASS '+engine+': partial/text session drafts survive reload/navigation, explicit save and cleanup; meal snapshot quantities/units/macros, duplicate guard, offline reload/retry, storage rollback and AR/EN layouts');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
