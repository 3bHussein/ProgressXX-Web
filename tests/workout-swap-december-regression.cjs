const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
function source(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name);
  const end = html.indexOf('\nfunction ', start);
  const section = html.slice(start, end);
  return section.slice(0, section.lastIndexOf('\n}') + 2);
}

const original = Object.freeze({
  id: 'dec-10', day: 'Posterior', week: 31, date: '2026-12-10',
  exercise: 'Row', performance: '40 kg × 10'
});
const session = {
  day: 'Posterior', week: 31, date: '2026-12-11', exercises: ['Row']
};
const fields = {
  sessionPerformance: { value: '45 kg × 8', dataset: {} },
  sessionNotes: { value: '' },
  sessionTime: { value: '20:00' }
};
const queue = [];
const context = vm.createContext({
  data: [original], workoutSession: session, KEY: 'history',
  $: id => fields[id],
  normWorkoutText: value => String(value ?? '').trim().toLowerCase(),
  pxSessionReadSets() {}, currentTimeHHMM() { return '20:00'; },
  PXStore: { setItem() {} }, saveWorkoutSessionState() {},
  clone: structuredClone, encodeWorkoutNotes: notes => notes,
  queueWorkoutOperation: operation => queue.push(operation),
  workoutPRInfo: () => ({}), rebuild() {}, processWorkoutQueue() {}
});

vm.runInContext([
  html.match(/^function workoutKey.*$/m)[0],
  ...['workoutDateKey', 'currentSessionExercise', 'currentWeekExerciseRow',
    'pxApplyWorkoutWeekSwaps', 'persistSessionExercise'].map(source)
].join('\n'), context);

context.pxWorkoutWeekSwaps = () => [
  { week: 31, day: 'Posterior', from: 'Pulldown', to: 'Row' },
  { week: 31, day: 'Anterior', from: 'Row', to: 'Pulldown' }
];
session.exercises = context.pxApplyWorkoutWeekSwaps(['Pulldown'], session.day, session.week);
assert.equal(session.exercises[0], 'Row');
assert.equal(context.currentWeekExerciseRow(session.day, 'Row', 31, session.date), null);
const recorded = context.persistSessionExercise();
assert.equal(context.data.length, 2);
assert.deepEqual(context.data[0], original);
assert.equal(recorded.date, '2026-12-11');
assert.notEqual(recorded.id, original.id);
assert.notEqual(context.workoutKey(recorded), context.workoutKey(original));
assert.equal(queue[0].payload.id, '');
fields.sessionPerformance.value = '47 kg × 8';
assert.equal(context.persistSessionExercise().id, recorded.id);
assert.equal(context.data.length, 2);
assert.deepEqual(context.data[0], original);
console.log('PASS: December 10 history survives a same-week substituted exercise saved on December 11.');
