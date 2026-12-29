const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),start=html.indexOf('function pxProtectionCountDrops('),end=html.indexOf('async function pxInspectProtectionSnapshot',start);
assert(start>=0&&end>start);
const detect=vm.runInNewContext(html.slice(start,end)+'\npxProtectionCountDrops');
const old={workouts:[1,2],food_log:[1],reminders:[1,2]};
assert.equal(JSON.stringify(detect({workouts:[1,2],food_log:[1],reminders:[1]},old)),JSON.stringify([{field:'reminders',before:2,after:1}]));
assert.equal(detect(old,old).length,0);
assert.equal(detect({},old).length,0);
console.log('PASS snapshot count decreases');
