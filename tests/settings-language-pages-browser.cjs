const assert=require('node:assert/strict'),{browserType,engine}=require('./helpers/browser-engine.cjs');
(async()=>{const browser=await browserType.launch({headless:true});let backend=0;try{
const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(u.hostname.endsWith('supabase.co'))backend++;return r.abort()});await p.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});await p.locator('#pxEmail').waitFor({state:'visible'});
await p.evaluate(()=>{const m=new Map();window.__pxActiveStore={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};window.qaStore=m;data=[];foodLog=[];dailyReminders=[];foodProducts=[{id:'qa-protein',name:'Protein',servingQty:100,servingUnit:'g',calories:200,protein:10,carbs:20,fat:8}];syncNutritionFromSheet=async()=>{};syncRemindersFromSheet=async()=>{};syncWeightCheckinsFromSheet=async()=>{};scheduleAutoBackup=()=>{};scheduleCloudProfileSync=()=>{};apiCall=async(action,x)=>{if(action!=='food_log_upsert')throw Error('Unexpected mock '+action);window.qaFoodPayload=x;return {ok:true,id:x.id}};document.querySelector('#pxCommercialGate').hidden=true;for(const id of ['home','log','analytics','nutrition','daily','calculators','intelligence','settings'])go(id);go('settings')});
assert.equal(await p.locator('html').getAttribute('dir'),'ltr');assert.equal(await p.locator('#settings .pxSettingsDirectory .pxSettingsTile').count(),7);await p.evaluate(()=>pxShowSettingsCategory('pxLanguagePanel','Language'));await p.locator('#pxUILanguage').selectOption('ar');assert.equal(await p.locator('html').getAttribute('lang'),'ar');assert.equal(await p.locator('html').getAttribute('dir'),'rtl');assert.equal(await p.evaluate(()=>localStorage.getItem(PX_UI_LANGUAGE_KEY)),'ar');assert.match(await p.locator('#pxLanguageStatus').textContent(),/[\u0600-\u06ff]/);
for(const lang of ['en','ar']){
 await p.evaluate(language=>{pxSetUILanguage(language);go('settings')},lang);
 for(const width of [320,360,390,430]){
  await p.setViewportSize({width,height:900});
  await p.waitForFunction(w=>innerWidth===w,width);
  const cards=await p.locator('.pxSettingsTile').evaluateAll(tiles=>tiles.map(tile=>({
   height:tile.getBoundingClientRect().height,
   left:tile.getBoundingClientRect().left,
   fits:tile.scrollWidth<=tile.clientWidth,
   arrow:getComputedStyle(tile.querySelector('.pxMobileChevron')).transform,
   icon:tile.querySelector('.pxSettingsTileIcon .pxMobileIcon use')?.getAttribute('href')
  })));
  assert.equal(cards.length,7);
  assert(await p.locator('.pxSettingsTile[aria-controls="pxSettingsWeather"]').isVisible());
  assert(await p.locator('.pxSettingsTile[aria-controls="pxSettingsActivity"]').isVisible());
  assert(cards.every(card=>card.fits&&card.left===cards[0].left&&card.height>=44&&card.height<88),lang+' '+width+' Settings tiles');
  assert(cards.every(card=>card.icon?.startsWith('#px-lucide-')&&(lang==='ar'?card.arrow!=='none':card.arrow==='none')));
  const navIcons = await p.locator('.bottomNav .navbtn[data-page] > span:first-child').evaluateAll(icons => icons.map(icon => ({
   legacy: getComputedStyle(icon.querySelector('.pxIconOriginal')).display,
   mobile: getComputedStyle(icon.querySelector('.pxMobileIcon')).display
  })));
  assert(navIcons.length && navIcons.every(icon => icon.legacy === 'none' && icon.mobile === 'block'), JSON.stringify(navIcons));
  const updates=p.locator('.pxSettingsTile[aria-controls="pxSettingsUpdates"]');
  await updates.click();
  assert(await p.locator('#pxSettingsUpdates').isVisible());
  assert.match(await p.locator('#pxSettingsDetailTitle').textContent(),lang==='ar'?/المساعدة والتحديثات/:/Help & updates/);
  await p.locator('.pxSettingsDetailBar button').click();
  assert(await updates.evaluate(el=>document.activeElement===el));
  const tile=p.locator('.pxSettingsTile[aria-controls="pxSettingsHub"]');
  await tile.focus();
  await p.keyboard.press('Enter');
  const language=p.locator('.pxSettingsChildLink[aria-controls="pxLanguagePanel"]');
  await language.click();
  const heading=p.locator('#pxSettingsDetailTitle');
  assert.equal(await heading.evaluate(el=>el===document.activeElement),true);
  assert.equal(await p.locator('#pxUILanguage').isVisible(),true);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('.pxSettingsDetailBar button').click();
  assert(await language.evaluate(el=>document.activeElement===el));
  const back=p.getByRole('button',{name:lang==='ar'?'كل الإعدادات':'All settings',exact:true});
  const arrow=back.locator('.pxSettingsBackArrow');
  assert.equal(await arrow.getAttribute('aria-hidden'),'true');
  assert.equal(await arrow.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a>0),lang==='en');
  await back.focus();
  await p.keyboard.press('Space');
  assert.equal(await tile.evaluate(el=>el===document.activeElement),true);
 }
}
const ids=['home','log','analytics','nutrition','daily','calculators','intelligence','settings'];for(const width of [320,390,768,1280]){await p.setViewportSize({width,height:900});for(const id of ids){await p.evaluate(id=>go(id),id);await p.waitForTimeout(20);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,id+' RTL overflow '+width);assert.match(await p.locator('nav [data-page="'+id+'"]').textContent(),/[\u0600-\u06ff]/,id+' translated navigation')}}
await p.evaluate(()=>{go('nutrition');$('nutritionDate').value='2026-10-14';renderNutrition();$('foodQuickProduct').value='qa-protein';$('foodQuickAmount').value='150';$('foodQuickAmount').dataset.changed='1';$('foodQuickMeal').value='Lunch'});await p.waitForTimeout(30);assert.equal(await p.locator('#foodQuickMeal').inputValue(),'Lunch');assert.equal(await p.locator('#foodQuickProduct option:checked').textContent(),'Protein');assert.equal(await p.evaluate(()=>$('fStatus').querySelector('option').value),'Completed');await p.evaluate(()=>addFoodToDiary());await p.waitForFunction(()=>window.qaFoodPayload&&pxFoodOutbox().length===0&&!pxFoodFlushing);assert.equal(await p.evaluate(()=>qaFoodPayload.meal),'Lunch');assert.equal(await p.evaluate(()=>foodLog[0].name),'Protein');assert.equal(await p.evaluate(()=>foodLog[0].calories),300);assert.match(await p.locator('#nCalories').textContent(),/300/);
await p.setViewportSize({width:320,height:820});
await p.evaluate(()=>{go('settings');pxOpenSettings('pxSettingsHub');$('pxAccountTools').hidden=false});
const rows=p.locator('#pxSettingsHub .pxPreferenceRow');
assert.equal(await rows.count(),4);
assert(await rows.evaluateAll(items=>items.every(item=>item.getBoundingClientRect().height>=44&&item.scrollWidth<=item.clientWidth&&item.querySelectorAll('svg').length===2)));
const notifications=p.locator('#pxNotificationsLink');
await notifications.press('Enter');
assert(await p.locator('#pxNotifyEnabled').isVisible());
assert(await p.locator('#pxQuietStart').isVisible());
await p.locator('.pxSettingsDetailBar button').press('Space');
assert(await notifications.evaluate(row=>row===document.activeElement));
await p.locator('#pxSupplementsLink').press('Enter');
assert(await p.locator('#pxDailyManagement').evaluate(details=>details.open));
await p.locator('#pxSupplementNotificationsLink').press('Enter');
assert(await p.locator('#pxNotifyEnabled').isVisible());
await p.locator('.pxSettingsDetailBar button').press('Space');
assert(await p.locator('#pxSupplementNotificationsLink').evaluate(row=>row===document.activeElement));
await p.locator('.pxSettingsDetailBar button').press('Space');
assert(await p.locator('#pxSupplementsLink').evaluate(row=>row===document.activeElement));
const accountColors=await p.evaluate(async()=>{
 const html=document.documentElement,initial=html.dataset.theme;
 const colors=async theme=>{
  html.dataset.theme=theme;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const styles=id=>getComputedStyle($(id));
  return ['pxAccountTools','pxSyncNow','pxLogout'].map(id=>[styles(id).backgroundColor,styles(id).color]);
 };
 const light=await colors('light'),dark=await colors('dark');html.dataset.theme=initial;
 $('pxAccountTools').hidden=true;
 return {light,dark};
});
for(let i=0;i<3;i++){assert.notEqual(accountColors.light[i][0],accountColors.dark[i][0]);assert.notEqual(accountColors.light[i][1],accountColors.dark[i][1]);}

const settingsRoutes = [
 ['pxSettingsAccount','pxSettingsAccount'],
 ['pxSettingsSchedule','pxSettingsSchedule'],
 ['pxSettingsHub','pxSettingsHub'],
 ['pxLanguagePanel','pxLanguagePanel'],
 ['pxSettingsAppearance','pxSettingsAppearance'],
 ['pxSettingsNotifications','pxSettingsNotifications'],
 ['pxSettingsSupplements','pxSettingsSupplements'],
 ['pxSettingsActivity','pxSettingsActivity'],
 ['pxSettingsBackup','pxSettingsBackup'],
 ['pxSettingsBackup','pxSettingsSnapshots'],
 ['pxSettingsUpdates','pxSettingsUpdates'],
 ['pxSettingsAdvanced','pxSettingsAdvanced'],
 ['pxSettingsAdvanced','pxSettingsHealth'],
 ['pxSettingsAdvanced','pxSettingsRepair'],
 ['pwaInstallPanel','pwaInstallPanel'],
];
for (const [width,lang,theme] of [[320,'en','light'],[320,'ar','dark'],[390,'en','dark'],[390,'ar','light']]) {
 await p.setViewportSize({width,height:860});
 await p.evaluate(([lang,theme])=>{pxSetUILanguage(lang);document.documentElement.dataset.theme=theme;go('settings')},[lang,theme]);
 for (const [route,id] of settingsRoutes) {
  await p.evaluate(route=>pxShowSettingsCategory(route,'Settings'),route);
  const panel=p.locator('#'+id);
  assert(await panel.isVisible(),id+' visible');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' '+lang+' '+width+' overflow');
  assert(await panel.locator('button.btn, a.btn, select').evaluateAll(controls=>controls.every(control=>!control.getBoundingClientRect().height||control.getBoundingClientRect().height>=44)),id+' touch targets');
 }
}
await p.evaluate(()=>go('settings'));
await p.locator('.pxSettingsTile[aria-controls="pxSettingsUpdates"]').press('Enter');
await p.locator('.pxSettingsChildLink[aria-controls="pwaInstallPanel"]').press('Enter');
assert(await p.locator('#pwaInstallPanel').isVisible());
await p.locator('.pxSettingsDetailBar>button').press('Space');
assert(await p.locator('.pxSettingsChildLink[aria-controls="pwaInstallPanel"]').evaluate(button=>button===document.activeElement));
await p.setViewportSize({width:1280,height:900});
const desktopNavIcons = await p.locator('.bottomNav .navbtn[data-page] > span:first-child').evaluateAll(icons => icons.map(icon => ({
 legacy: getComputedStyle(icon.querySelector('.pxIconOriginal')).display,
 mobile: getComputedStyle(icon.querySelector('.pxMobileIcon')).display
})));
assert(desktopNavIcons.length && desktopNavIcons.every(icon => icon.legacy !== 'none' && icon.mobile === 'none'));
await p.evaluate(()=>{go('settings');pxShowSettingsCategory('pxLanguagePanel','Language')});await p.locator('#pxUILanguage').selectOption('en');assert.equal(await p.locator('html').getAttribute('dir'),'ltr');assert.equal(await p.locator('#pxLanguagePanel h3').textContent(),'Language & direction');assert.equal(await p.locator('#foodQuickMeal').inputValue(),'Lunch');await p.evaluate(()=>pxSetUILanguage('ar'));await p.reload({waitUntil:'domcontentloaded'});await p.locator('#pxEmail').waitFor({state:'visible'});assert.equal(await p.locator('html').getAttribute('dir'),'rtl');assert.equal(await p.locator('#pxUILanguage').inputValue(),'ar');
await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('Synthetic storage unavailable')};pxSetUILanguage('en');Storage.prototype.setItem=original});assert.equal(await p.locator('html').getAttribute('dir'),'ltr');assert.match(await p.locator('#pxLanguageStatus').textContent(),/will not survive reload/);assert.deepEqual(errors,[]);assert.equal(backend,0);console.log('PASS ['+engine+']: eight pages RTL at320/390/768/1280, reversible and persisted language, native keyboard Settings categories, stable protocol/user values, Arabic Food add=300kcal, denied preference storage, zero backend calls');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
