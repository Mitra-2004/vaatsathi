import test from 'node:test';
import assert from 'node:assert/strict';
import { readCrowd } from '../feeds.mjs';
const now = Date.parse('2026-12-05T03:00:00Z');
const at = ms => new Date(now+ms).toISOString();
const sample = {station:'pcmc',source:'fixture',level:'medium',observedAt:at(-1000)};
test('latest valid snapshot wins and explicit forecast is bounded', () => {
  const latest = {...sample,level:'low',observedAt:at(0),forecast:{level:'high',at:at(3600000)}};
  assert.deepEqual(readCrowd([sample, latest],'pcmc',now).forecast, latest.forecast);
  for (const forecast of [{level:'high',at:at(3600001)},{level:'high',at:at(0)},{level:'unknown',at:at(1000)}]) {
    assert.equal(readCrowd([{...latest,forecast}],'pcmc',now).forecast,null);
  }
  assert.equal(readCrowd([{...latest,observedAt:at(30001)}],'pcmc',now),null);
});
