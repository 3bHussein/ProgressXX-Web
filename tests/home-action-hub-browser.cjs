const assert=require('node:assert/strict');const {browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const b=await browserType.launch({headless:true});try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:8765/index.html');await p.evaluate(()=>{window.__pxActiveStore={getItem:k=>localStorage.getItem('qa-home:'+k),setItem:(k,v)=>localStorage.setItem('qa-home:'+k,String(v)),removeItem:k=>localStorage.removeItem('qa-home:'+k)};data=[];foodLog=[{date:localDateKey(),calories:400},{date:'2000-01-01',calories:900}];nutritionTargets.calories=2000;dailyReminders=[];scheduleCloudProfileSync=()=>{};scheduleDailyStateSync=()=>{};syncNutritionFromSheet=async()=>{};syncRemindersFromSheet=async()=>{};syncWeightCheckinsFromSheet=async()=>{};$('pxCommercialGate').hidden=true;wire();rebuild();go('home')});
assert.equal(await p.locator('#pxHomeHub article').count(),4);assert.match(await p.locator('#pxHomeHub').textContent(),/Logged 400 kcal Target 2000 kcal/);assert.match(await p.locator('#pxHomeHub').textContent(),/1600 kcal/);assert.equal(await p.locator('#pxHomeMore').getAttribute('open'),null);
for(const lang of ['en','ar']){
 await p.evaluate(value=>pxSetUILanguage(value),lang);
 for(const width of [320,360,390,430]){
  await p.setViewportSize({width,height:844});
  await p.waitForFunction(w=>innerWidth===w,width);
  const detail=p.locator('[data-home-card="food"]>p');
  assert.deepEqual(await detail.locator('span').allTextContents(),lang==='ar'?['المسجّل 400 kcal','الهدف 2000 kcal']:['Logged 400 kcal','Target 2000 kcal']);
  assert.equal(await p.locator('[data-home-card="food"] bdi[dir="ltr"]').count(),3);
  const layout=await p.locator('#pxHomeHub').evaluate(hub=>{
   const cards=[...hub.querySelectorAll('article')];
   const boxes=cards.map(card=>card.getBoundingClientRect());
   return [boxes[0].width>boxes[2].width,boxes[1].width>boxes[3].width,boxes[2].top===boxes[3].top,
    cards.every(card=>card.scrollWidth<=card.clientWidth),
    cards.every(card=>card.querySelector('button').getBoundingClientRect().height>=44)];
  });
  assert(layout.every(Boolean),lang+' '+width+' dashboard layout: '+layout);
 }
}
await p.evaluate(()=>pxSetUILanguage('en'));
await p.setViewportSize({width:390,height:844});
const oldPlan=await p.evaluate(()=>{
  $('mealPlannerDate').value=shiftDateKey(localDateKey(),-1);
  return [PXStore.getItem(MEAL_PLANNER_KEY),JSON.stringify(foodLog)];
});
await p.getByRole('button',{name:'Today’s meal plan',exact:true}).click();
await p.waitForFunction(()=>document.activeElement===$('pxMealPlanner').querySelector('summary'));
assert(await p.locator('#pxMealPlanner').evaluate(el=>el.open));
assert.equal(await p.locator('#mealPlannerDate').inputValue(),await p.evaluate(()=>localDateKey()));
assert.deepEqual(await p.evaluate(()=>[PXStore.getItem(MEAL_PLANNER_KEY),JSON.stringify(foodLog)]),oldPlan);
await p.evaluate(()=>go('home'));
await p.getByRole('button',{name:'Add food',exact:true}).click();assert.equal(await p.locator('#nutrition').isVisible(),true);await p.evaluate(()=>go('home'));await p.getByRole('button',{name:'Update water',exact:true}).click();await p.waitForFunction(()=>document.activeElement.id==='waterCurrentInput');await p.locator('#waterCurrentInput').fill('1.25');await p.locator('#waterCurrentInput').press('Tab');await p.evaluate(()=>go('home'));assert.match(await p.locator('#pxHomeHub').textContent(),/1.25/);
const quickWater=p.locator('#pxHomeAddWater');
await quickWater.focus();await quickWater.press('Enter');
assert.match(await p.locator('[data-home-card="water"]').textContent(),/1.5/);
assert.equal(await quickWater.evaluate(el=>el===document.activeElement),true);
assert.match(await p.locator('#pxHomeWaterStatus').textContent(),/1.5/);
const savedTraining=await p.evaluate(()=>{
 data=[{id:'qa-scheduled',day:'Push',exercise:'Bench press',week:1,date:shiftDateKey(localDateKey(),-1),status:'Completed',performance:'40*8'}];
 PXStore.setItem(WORKOUT_SCHEDULE_KEY,JSON.stringify({[weekdayKey()]:'Push'}));
 nutritionTargets.protein=120;
 renderHome();
 return JSON.stringify(data);
});
const mainAction=p.locator('#pxHomeHub .pxHomeTodayAction');
assert.equal(await mainAction.count(),1);
assert.match(await p.locator('[data-home-card="training"]').innerText(),/Bench press/);
assert.match(await p.locator('.pxHomeProteinProgress').innerText(),/0 \/ 120 g/);
assert.equal(await p.locator('#pxHomeHub article').first().getAttribute('data-home-card'),'food');
await mainAction.click();
assert(await p.locator('#sessionBody').isVisible());
assert.equal(await p.locator('#sessionExerciseName').textContent(),'Bench press');
await p.evaluate(()=>closeWorkoutSession());
assert.match(await mainAction.textContent(),/Resume session/);
await mainAction.click();
assert(await p.locator('#sessionBody').isVisible());
assert.equal(await p.evaluate(()=>JSON.stringify(data)),savedTraining);
await p.evaluate(()=>{closeWorkoutSession();PXStore.removeItem(WORKOUT_SESSION_KEY);workoutSession=null;renderHome()});
await p.evaluate(()=>{PXStore.setItem(WORKOUT_SCHEDULE_KEY,JSON.stringify({[weekdayKey()]:'Push'}));renderHome();toggleRestDay()});assert.equal(await p.locator('#todayPlanAction').textContent(),'Set workout schedule');assert.match(await p.locator('#pxHomeHub').textContent(),/Rest day/);
assert.equal(await mainAction.count(),1);
assert.equal(await mainAction.textContent(),'Log food');
assert.equal(await p.locator('#pxHomeHub article').first().getAttribute('data-home-card'),'food');
await p.evaluate(()=>$('nutritionDate').value=shiftDateKey(localDateKey(),-1));
await mainAction.click();
assert.equal(await p.locator('#nutritionDate').inputValue(),await p.evaluate(()=>localDateKey()));
await p.evaluate(()=>go('home'));
assert.equal(await p.evaluate(()=>{const original=openWorkoutSession;let called=0;openWorkoutSession=()=>called++;launchScheduledWorkout();openWorkoutSession=original;return called}),0);await p.getByRole('button',{name:'View workouts',exact:true}).click();assert.equal(await p.locator('#log').isVisible(),true);
for(const lang of ['en','ar']){await p.evaluate(l=>{pxSetUILanguage(l);renderHome()},lang);assert.equal(await p.locator('#home .hero h2').textContent(),lang==='ar'?'يومك':'Your day');for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:844});await p.evaluate(()=>go('home'));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+lang+' '+width);if(width<=768){const layout=await p.locator('#pxHomeHub').evaluate(hub=>{const bounds=selector=>hub.querySelector(selector).getBoundingClientRect();return {food:bounds('[data-home-card="food"]').width,grid:bounds('.pxHomeHubGrid').width,add:bounds('[data-home-card="food"] button').height,training:bounds('.pxHomeCardActions button').height}});assert(layout.food>=layout.grid-1&&layout.add>=44&&layout.training>=44,'Mobile Home focus and touch targets '+lang+' '+width)}}}
await p.evaluate(()=>{pxSetUILanguage('en');go('home');nutritionTargets.calories=0;renderHome();renderNutritionHome()});assert.match(await p.locator('#pxHomeHub').textContent(),/Set a calorie target/);assert.equal(await p.locator('#homeCaloriesLeft').textContent(),'—');assert.match(await p.locator('#homeCalories').textContent(),/Target not set/);await p.evaluate(()=>{nutritionTargets.calories=300;renderHome();renderNutritionHome()});const calories=p.locator('[data-home-card="food"]');assert.equal(await calories.locator('h4').textContent(),'Above calorie target');assert.equal(await calories.locator('b').textContent(),'100 kcal');assert.deepEqual(await calories.locator('p span').allTextContents(),['Logged 400 kcal','Target 300 kcal']);
await p.evaluate(()=>{nutritionTargets.calories=400;renderNutritionHome()});
assert.equal(await calories.locator('h4').textContent(),'Calorie target reached');
assert.equal(await calories.locator('b').textContent(),'400 kcal');
assert.equal(await calories.locator(':scope > progress').getAttribute('value'),'400');
await p.evaluate(()=>pxSetUILanguage('ar'));
assert.equal(await calories.locator('h4').textContent(),'وصلت لهدف السعرات');
await p.evaluate(()=>pxSetUILanguage('en'));

assert.equal(await p.locator('#pxHomeNutrition').isVisible(),false);
assert.equal(await p.locator('#pxHomeMore').isVisible(),false);
await c.setOffline(true);
await p.locator('#pxHomeWeightInput').fill('91.7');
await p.locator('#pxHomeWeightSave').click();
assert.match(await p.locator('#pxHomeWeightLatest').textContent(),/91\.7 kg/);
assert.match(await p.locator('#pxHomeWeightStatus').textContent(),/waiting to sync/);
assert.deepEqual(await p.evaluate(()=>progressPhotos().map(x=>[x.date,x.weight,x._pending])),[[await p.evaluate(()=>localDateKey()),91.7,true]]);
await c.setOffline(false);
await p.evaluate(()=>{go('settings');pxShowSettingsCategory('pxSettingsHub','Preferences');$('pxAppearanceLink').click()});
assert(await p.locator('#pxSettingsAppearance').isVisible());
await p.getByRole('switch',{name:'Calories & macro details'}).check();
await p.getByRole('switch',{name:'Weekly progress and activity'}).check();
await p.locator('#pxVisibilityOptions details').filter({has:p.getByText(/^Food ·/)}).locator('summary').click();
const librarySwitch=p.getByRole('switch',{name:'Food library',exact:true});
await librarySwitch.press('Space');
assert.equal(await librarySwitch.isChecked(),false);
await p.evaluate(()=>go('nutrition'));
assert.equal(await p.locator('.nutritionOrderLibrary').isVisible(),false);
await p.evaluate(()=>{go('home');pxApplyVisibility()});
assert(await p.locator('#pxHomeNutrition').isVisible());
await p.locator('#pxHomeNutrition>summary').click();await p.evaluate(()=>renderHomeScore());assert.equal(await p.locator('#pxHomeNutrition').evaluate(el=>el.open),true);await p.locator('#pxHomeMore>summary').scrollIntoViewIfNeeded();await p.locator('#pxHomeMore>summary').press('Enter');await p.locator('#pxHomeMore[open]').waitFor({state:'attached',timeout:4000});await p.locator('#pxHomeMore #homeScoreRing').waitFor({state:'visible'});assert.match(await p.locator('#homeScoreValue').textContent(),/^\d+%$/);await p.evaluate(()=>{data=[{id:'qa-quote',day:"Coach's \"Push\"",exercise:'Bench',week:1,date:localDateKey(),status:'Completed',performance:'20*8'}];rebuild();go('log')});await p.locator('#dayTabs button').filter({hasText:"Coach's"}).click();assert.equal(await p.evaluate(()=>activeDay),"Coach's \"Push\"");await p.evaluate(()=>go('home'));await p.evaluate(()=>{
 data=[
  {day:'Anterior',week:31,exercise:'Press',status:'Completed',date:localDateKey()},
  {day:'Posterior',week:31,exercise:'Row',status:'Skipped',date:localDateKey()},
  {day:'Legs',week:30,exercise:'Squat',status:'Completed',date:localDateKey()}
 ];
 rebuild();go('home');
});
const weekCard=p.locator('#pxHomeWorkoutWeek');
assert.match(await weekCard.textContent(),/W31 · 2\/3/);
assert.equal(await weekCard.locator('[data-status="completed"]').count(),1);
assert.equal(await weekCard.locator('[data-status="skipped"]').count(),1);
await weekCard.getByRole('button',{name:'Legs Pending'}).click();
assert.equal(await p.locator('#weekFilter').inputValue(),'31');
assert.equal(await p.evaluate(()=>activeDay),'Legs');
await p.evaluate(()=>{
 PXStore.setItem('progressxx-archived-training-days-v1','[]');
 data=['Anterior','Posterior','Anterior 2','Posterior 2','شسيشسي'].map((day,index)=>({
  day,week:index===4?30:31,exercise:'Exercise '+index,status:'Completed',date:localDateKey()
 }));
 rebuild();go('home');
});
assert.match(await weekCard.textContent(),/W31 · 4\/5/);
assert.equal(await p.locator('#pxHomeNextWeek').count(),0);
await p.evaluate(()=>{PXStore.removeItem('progressxx-archived-training-days-v1');rebuild()});
assert.match(await weekCard.textContent(),/W31 · 4\/4/);
await p.evaluate(()=>pxSetTrainingDayArchived('شسيشسي',true));
assert.match(await weekCard.textContent(),/W31 · 4\/4/);
assert.equal(await p.evaluate(()=>data.some(row=>row.day==='شسيشسي')),true);
await p.locator('#pxHomeNextWeek').click();
assert.match(await weekCard.textContent(),/W32 · 0\/4/);
assert.equal(await p.locator('#pxHomeNextWeek').count(),0);
await p.evaluate(()=>go('home'));
assert.deepEqual(errors,[]);await p.screenshot({path:'/tmp/px-home-desktop.png'});await p.setViewportSize({width:390,height:844});await p.locator('#pxHomeMore>summary').click();await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.screenshot({path:'/tmp/px-home-mobile.png',fullPage:true});console.log('PASS '+engine+': Home actions, today-only totals, water edit, rest consistency, disclosures, EN/AR layouts');}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
