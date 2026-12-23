'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = app.indexOf(' async function flush(){');
const end = app.indexOf(' window.__pxRestoreLegacySettings=', start);
assert.ok(start >= 0 && end > start, 'Locate the production snapshot flush');

const digest = value => JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
const reminders = JSON.stringify([{ id: 'mock-supplement', name: 'Test supplement' }]);
const baseline = { 'progressx-reminders': '[]', 'progressx-data-v19': '[{"id":"workout"}]' };
const withFood = { ...baseline, 'food-test': '[{"id":"food"}]' };

function client(expected, local, server, failOnce = false) {
  const context = vm.createContext({
    ready: true, localWorkspace: false, uploading: false, syncConflictHold: false,
    navigator: { onLine: true }, revision: 1, savedRevision: 0, account: 'test-owner',
    snapshotBaseline: digest(expected), snapshotDigest: digest, values: local,
    lastSnapshotAck: 0, lastSnapshotOwner: null, syncRetryFailures: 0,
    markPending() {}, clearPending() {}, tell() {}, rememberDeviceSession() {},
    scheduleCloudSync() {}, async mirrorWorkoutScheduleToTable() {},
    async cloud(route, method, payload) {
      assert.equal(route, 'rpc/progressxx_compare_and_save_snapshot');
      assert.equal(method, 'POST');
      assert.equal(payload.p_owner, 'test-owner');
      if (digest(server.value) === digest(payload.p_expected)) {
        server.value = JSON.parse(JSON.stringify(payload.p_next));
        server.writes++;
      }
      if (failOnce) {
        failOnce = false;
        throw new Error('Response lost after commit');
      }
      return digest(server.value) === digest(payload.p_next) ? 'applied' : 'conflict';
    }
  });
  vm.runInContext(app.slice(start, end), context);
  return context;
}

test('stale laptop food cannot replace a mobile supplement or workout data', async () => {
  const server = { value: baseline, writes: 0 };
  const withSupplement = { ...baseline, 'progressx-reminders': reminders };
  const mobile = client(baseline, withSupplement, server);
  const laptop = client(baseline, withFood, server);
  await Promise.all([mobile.flush(), laptop.flush()]);
  assert.deepEqual(server.value, withSupplement);
  assert.equal(server.writes, 1);
  assert.equal(laptop.syncConflictHold, true);
  assert.equal(laptop.values['food-test'], withFood['food-test']);
});

test('repeating an upload after a lost response does not write twice', async () => {
  const server = { value: baseline, writes: 0 };
  const laptop = client(baseline, withFood, server, true);
  await laptop.flush();
  assert.equal(laptop.savedRevision, 0);
  await laptop.flush();
  assert.equal(laptop.savedRevision, 1);
  assert.equal(server.writes, 1);
  assert.deepEqual(server.value, withFood);
});

test('an old browser with an empty baseline cannot replace an existing snapshot', async () => {
  const server = { value: baseline, writes: 0 };
  const old = client({}, { 'food-test': '[]' }, server);
  await old.flush();
  assert.equal(old.syncConflictHold, true);
  assert.equal(server.writes, 0);
  assert.deepEqual(server.value, baseline);
});
