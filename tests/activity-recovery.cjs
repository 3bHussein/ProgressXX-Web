const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('function pxActivityAccount()');
const end = html.indexOf('function pxRenderActivity()', start);
const values = new Map();
const journal = new Map();
const store = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key)
};
let account = 'owner';
const key = 'progressx-reminder-done';
const day = '2026-12-11';
const scope = {
  window: { __pxSaveState: () => ({scope: account}), __pxActiveStore: store },
  localStorage: { setItem: (key, value) => journal.set(key, value), removeItem: key => journal.delete(key) },
  crypto: require('node:crypto').webcrypto,
  dailyReminders: [{id:'vitamin', name:'Vitamin'}, {id:'creatine',name:'Creatine'}],
  DAILY_DONE_KEY:key, PXStore:store, dailyDoneMap:()=>JSON.parse(store.getItem(key)),
  snapshotDailyHistory(){}, renderDaily(){}, scheduleDailyStateSync(){}
};
vm.createContext(scope);
vm.runInContext(html.slice(start,end),scope);
scope.PXStore = {...store,setItem:scope.pxActivityWrite};
store.setItem(key,JSON.stringify({[day]:{vitamin:true,creatine:true}}));
scope.pxActivityWrite(key,JSON.stringify({[day]:{creatine:true}}));
assert.equal(journal.size,1);
const change=JSON.parse([...journal.values()][0]).changes[0];
assert.equal(change.prior.done,true);
assert.equal(change.next,null);
account='different';
assert.equal(scope.pxRestoreActivity(change,'px-activity-v1:owner:'),false);
account='owner';
assert.equal(scope.pxRestoreActivity(change,'px-activity-v1:owner:'),true);
assert.deepEqual(JSON.parse(store.getItem(key)),{[day]:{creatine:true,vitamin:true}});
assert.equal(scope.pxRestoreActivity(change,'px-activity-v1:owner:'),false);
scope.localStorage.setItem=()=>{throw Error('full')};
assert.throws(()=>scope.pxActivityWrite(key,'{}'),/storage is full/);
assert.deepEqual(JSON.parse(store.getItem(key)),{[day]:{creatine:true,vitamin:true}});
assert.match(html,/all\[today\]\?\?=\{\}/);
assert.match(html,/doneTimes\[today\]\?\?=\{\}/);
console.log('PASS: recover one missing supplement, preserve other marks, isolate accounts and block unjournaled writes.');
