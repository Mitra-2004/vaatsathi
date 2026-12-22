import test from 'node:test';
import assert from 'node:assert/strict';
import { lines, stations, isBoardable, metroJourney } from '../public/network.mjs';
test('every boardable pair has continuous legs on valid corridors', () => {
  const ids = [...stations.keys()].filter(isBoardable);
  for (const from of ids) for (const to of ids) {
    if (from === to) continue;
    const legs = metroJourney(from, to);
    assert.ok(legs.length >= 1 && legs.length <= 2);
    assert.equal(legs[0].from, from);
    assert.equal(legs.at(-1).to, to);
    for (const [index, leg] of legs.entries()) {
      const corridor = lines[leg.line].stations.map(s => s[0]);
      assert.ok(corridor.includes(leg.from) && corridor.includes(leg.to));
      if (index) assert.equal(legs[index - 1].to, leg.from);
    }
    assert.deepEqual(metroJourney(to, from), [...legs].reverse().map(leg => ({
      line: leg.line, from: leg.to, to: leg.from
    })));
  }
});
