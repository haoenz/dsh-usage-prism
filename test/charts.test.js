import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activityLevels, activityGrid } from '../src/client/charts.js'

test('annual color levels rank positive days, unaffected by gaps or peak magnitude', () => {
  const values = [0, 0.25, 2, 3, 0, 4, 5, 6, 7, 8];
  const expected = [0, 1, 1, 2, 0, 2, 3, 3, 4, 4];
  assert.deepEqual(activityLevels(values), expected);
  assert.deepEqual(activityLevels([...values.slice(0, -1), 2e12]), expected);
  assert.deepEqual(activityLevels([...values].reverse()), [...expected].reverse());
  assert.deepEqual(activityLevels([0, null, NaN, -1, Infinity]), [0, 0, 0, 0, 0]);
});

test('ties crossing quartiles stay together, and sparse years still have color', () => {
  // The five tied days occupy ranks 2–6 of 8; their midpoint is at 7/16.
  assert.deepEqual(activityLevels([1, 2, 2, 2, 2, 2, 3, 4]), [1, 2, 2, 2, 2, 2, 4, 4]);
  assert.deepEqual(activityLevels([0, 1, 1, 1]), [0, 3, 3, 3]);
  assert.deepEqual(activityLevels([0, 1]), [0, 3]);
  assert.deepEqual(activityLevels([]), []);
});

test('heatmap fills wide cards with square cells and allows scroll on small ones', () => {
  for (const [year, days, weeks] of [[2026,365,53], [2024,366,53], [2012,366,54]]) {
    const g = activityGrid(year);
    assert.equal(g.totalDays, days);
    assert.equal(g.weeks, weeks);
    const lastCol = Math.floor((g.yearDay + days - 1) / 7);
    assert.equal(g.LEFT + lastCol * g.STEP + g.CELL + 2, g.W);
    assert.equal(g.svg.style.width, '100%');
    assert.equal(g.svg.style.height, 'auto');
    assert.equal(g.svg.style.minWidth, g.W);
    assert.deepEqual(g.svg.viewBox.split(' ').map(Number), [0, 0, g.W, g.TOP + g.gridH + 17]);
  }
});
