import test from 'node:test';
import assert from 'node:assert/strict';
import { planCommute } from '../public/commute-core.mjs';
test('exact limits remain feasible while lower limits are flagged', () => {
  const input = {from:'vanaz',to:'ramwadi',nowMinute:600,first:5,last:7,extraCost:12};
  const fastest = planCommute(input).plans[0];
  const exact = planCommute({...input,budget:fastest.fare,deadline:fastest.arrival});
  assert.equal(exact.budgetMiss,false);
  assert.equal(exact.deadlineMiss,false);
  assert.ok(exact.plans[0].meetsConstraints);
  const short = planCommute({...input,budget:fastest.fare-1,deadline:fastest.arrival-1});
  assert.equal(short.budgetMiss,true);
  assert.equal(short.deadlineMiss,true);
  assert.ok(short.plans.every(plan=>!plan.meetsConstraints));
});
