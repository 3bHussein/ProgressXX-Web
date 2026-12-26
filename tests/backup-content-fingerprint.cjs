const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('function autoBackupSignature('),end=html.indexOf('async function createAutoBackup',start);
assert(start>=0&&end>start);
const signature=vm.runInNewContext(html.slice(start,end)+'\nautoBackupSignature');
const base={exported_at:'2026-01-01',workouts:[{weight:80,notes:'old'}],food_log:[{grams:100}],reminders:[{name:'Glutamine'}]};
assert.equal(signature(base),signature({...base,exported_at:'2026-01-02'}));
for(const changed of [{...base,workouts:[{weight:90,notes:'old'}]},{...base,workouts:[{weight:80,notes:'new'}]},{...base,food_log:[{grams:120}]},{...base,reminders:[{name:'Hair vitamins'}]}])assert.notEqual(signature(base),signature(changed));
console.log('PASS backup content fingerprint');
