const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('function pxWorkoutTimestamp('),end=html.indexOf('function filtered()',start);
assert(start>=0&&end>start,'Workout chronology functions missing');
const ctx={workoutDisplayTime:r=>r.time||'',console};
const dateStart=html.indexOf('function workoutDateKey('),dateEnd=html.indexOf('function todayScoreData(',dateStart);
vm.runInNewContext(html.slice(dateStart,dateEnd)+html.slice(start,end)+';globalThis.sorter=pxWorkoutChronological;',ctx);
const logs=[{date:'2026-10-15',time:'09:00',week:25},{date:'2026-10-16',time:'08:00',week:26},{date:'2026-10-16',time:'21:00',week:26}];
logs.sort(ctx.sorter);
assert.deepEqual(logs.map(r=>r.time),['21:00','08:00','09:00'],'Newest actual timestamp must win');
const mixedDates=[{date:'2026-12-08T08:00:00',week:3},{date:'08/12/2026',time:'9:30',week:2},{date:'2026-12-08',time:'08:30',week:3},{date:'bad',week:50}];
mixedDates.sort(ctx.sorter);
assert.deepEqual(mixedDates.map(r=>r.time||r.date),['9:30','08:30','2026-12-08T08:00:00','bad']);

const undated=Array.from({length:60},(_,i)=>({week:1,id:'keyboard-'+i,exercise:'Bench '+i}));
undated.sort(ctx.sorter);
assert.equal(undated[48].exercise,'Bench 48','Undated same-week rows must retain stable keyboard pagination order');
const dstart=html.indexOf('function pxDeloadAdvice('),dend=html.indexOf('function prefillLastPerformance()',dstart);
assert(dstart>=0&&dend>dstart,'Deload functions missing');
const scope={data:[{week:25,exercise:'Bench',status:'Completed',performance:'37*8'}],normWorkoutText:x=>String(x).toLowerCase(),pxWorkoutChronological:ctx.sorter};
vm.runInNewContext(html.slice(html.indexOf('function parsePerformanceSets(raw){'),html.indexOf('function renderPerformanceSets(raw){'))+html.slice(dstart,dend)+';globalThis.advice=pxDeloadAdvice;',scope);
for(const week of [26,27,28,29,30]){const v=scope.advice('Bench',week);assert(v&&v.base===37&&v.start===26&&v.end===30,'Expected fixed W26-30 guidance');}
assert.equal(scope.advice('Bench',25),null);
assert.equal(scope.advice('Bench',31),null);
assert.equal(scope.advice('Bench',35),null);
scope.data=[{week:35,exercise:'Bench',status:'Completed',performance:'45*6'}];
for(const week of [36,37,38,39,40]){const v=scope.advice('Bench',week);assert(v&&v.base===45&&v.start===36&&v.end===40,'Expected recurring W36-40 guidance');}
assert.equal(scope.advice('Bench',41),null);
assert.equal(scope.advice('Squat',36),null,'Do not reuse Bench load for another exercise');
scope.data=[{week:35,exercise:'Bench',status:'Skipped',performance:'45*6'}];
assert.equal(scope.advice('Bench',36),null,'Skipped exercise cannot be a load baseline');
scope.data=[{week:45,exercise:'Bench',status:'Completed',performance:'50*5'}];
for(const week of [46,47,48,49,50]){const v=scope.advice('Bench',week);assert(v&&v.base===50&&v.start===46&&v.end===50,'Expected recurring W46-50 guidance');}
assert.equal(scope.advice('Bench',51),null,'Hint must disappear immediately after deload');
scope.data=[{week:45,exercise:'Bench',status:'Completed',performance:'bodyweight'}];
assert.equal(scope.advice('Bench',46),null,'Missing positive numeric working load must not generate a weight recommendation');
scope.data=[
 {week:34,date:'2026-10-07',time:'18:00',exercise:'Bench',status:'Completed',performance:'60*5'},
 {week:35,date:'2026-10-09',time:'18:00',exercise:'Bench',status:'Completed',performance:'42*8'},
 {week:35,date:'2026-10-10',time:'19:00',exercise:'Bench',status:'Completed',performance:'40*8'}
];
const latest=scope.advice('Bench',36);
assert(latest&&latest.base===40,'Use most recent valid workout load, not highest historical weight');
assert(latest.lower===22.5&&latest.upper===27.5,'Deload range should follow current 55%-70% rounded to 2.5 kg');
scope.data=[{week:35,exercise:'Bench',status:'Completed',performance:'0*8'}];
assert.equal(scope.advice('Bench',36),null,'Zero working load cannot generate a suggestion');
assert(html.includes('id="pxSessionDeloadCard"'),'Workout Session needs the Deload guidance card');
assert(html.includes("deloadCard.hidden=!guidance"),'Card must disappear when no deload advice exists');
assert(html.includes("const guidance=pxDeloadAdvice(exercise,workoutSession.week)"),'Card must use exercise-specific advice for the active week');
assert(html.includes("deloadCard.setAttribute('dir',arabic?'rtl':'ltr')"),'Deload card must follow active AR/EN reading direction');
assert(html.includes("$('sessionPerformance').value=deloadNote?'':(previous?.performance||'')"),'Deload session must not prefill the previous heavy load');
assert(html.includes("$('sessionPerformance').value=existing.performance||''"),'Previously saved current-week performance must remain available');

scope.data=[{week:25,exercise:'Raise',performance:'1*12',status:'Completed'}];const small=scope.advice('Raise',26);assert(small&&small.lower>0&&small.upper<1,'Light dumbbell guidance must stay below working load');
scope.data=[{week:25,exercise:'Bench',performance:'37 lb x 8'}];assert.equal(scope.advice('Bench',26),null,'Never guess kilograms from unsupported annotations');
console.log('PASS: date/time order, undated keyboard stability, per-exercise W26-W30/W36-W40/W46-W50 deload boundaries and latest-valid-load safety');
