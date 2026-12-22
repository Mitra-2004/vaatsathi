import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdAt } from '../public/commute-core.mjs';
const now = Date.parse('2026-12-05T03:00:00Z');
test('private local-only readings are labeled and future reports excluded', () => {
  const reports = [{station:'pcmc',level:'light',at:now,status:'local'},
    {station:'pcmc',level:'packed',at:now+1},{station:'ramwadi',level:'packed',at:now}];
  const current = crowdAt('pcmc',510,{now,reports});
  assert.equal(current.score,20);
  assert.equal(current.source,'On this device');
  assert.equal(current.count,1);
  assert.equal(crowdAt('pcmc',556,{now,reports,lead:46}).source,'Unavailable');
});
