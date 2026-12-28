const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const run = require('./audit.cjs');
const input = require('./examples/input.json'),
  expected = require('./examples/expected.json');
const wf = require('./workflow.json');
const sample = wf.nodes[1].parameters.jsonOutput;
const when = '2026-12-01';
const one = (cost_usd, accepted) => ({
  ...input,
  end: when,
  rows: [{ date: when, cost_usd, accepted }],
});
test('workflow contains the tested source, example and no active connections', () => {
  assert.deepEqual(JSON.parse(sample), input);
  assert.equal(
    wf.nodes[2].parameters.jsCode.split('\nconst items=')[0],
    run.toString(),
  );
  assert.equal(wf.active, false);
  assert.ok(
    wf.nodes.every(
      (n) =>
        !n.credentials &&
        [
          'stickyNote',
          'manualTrigger',
          'code',
          'set',
          'if',
          'splitOut',
          'noOp',
        ].includes(n.type.split('.')[1]),
    ),
  );
  assert.equal(wf.pinData, undefined);
});
test('14 days include three gaps and nine review dates', () => {
  assert.deepEqual(run(input), expected);
  const { summary: s, flags } = expected;
  assert.equal(s.complete, 11);
  assert.equal(s.accepted, 735);
  assert.equal(s.remaining_usd, '142.49999999');
  assert.equal(s.loss_usd, '37.50');
  assert.deepEqual(
    s.loss_dates.map((x) => x.slice(-2)),
    ['02', '05', '06'],
  );
  assert.deepEqual(
    s.within_budget_below_target.map((x) => x.slice(-2)),
    ['02', '03', '06'],
  );
  assert.deepEqual(
    s.over_budget.map((x) => x.slice(-2)),
    ['04', '05', '12'],
  );
  assert.equal(flags.length, 9);
  assert.deepEqual(run({ ...input, rows: input.rows.toReversed() }), expected);
});
test('budget and margin boundaries use unrounded costs', () => {
  assert.equal(run(one(30, 100)).flags.length, 0);
  assert.equal(run(one('30.00000001', 100)).flags[0].over_budget, true);
  assert.equal(run(one(20, 66)).flags[0].required_at_same_cost, '67');
  assert.equal(run(one(20, 67)).flags.length, 0);
  assert.equal(run(one(20, 40)).summary.loss_dates.length, 0);
  assert.equal(run(one(31, 200)).flags[0].below_target, false);
});
test('unknown, absent, idle and no delivery are distinct', () => {
  assert.equal(run(one(5, '')).summary.cost_usd, null);
  assert.equal(run(one(null, 3)).flags[0].status, 'Incomplete');
  assert.equal(run(one(0, 0)).flags.length, 0);
  assert.equal(run(one(5, 0)).flags[0].status, 'No delivery');
  assert.equal(run({ ...input, rows: [] }).flags.length, 14);
});
test('reject ambiguous totals, invalid dates and unsupported inputs', () => {
  for (const x of [
    one(-1, 0),
    one(false, 2),
    one(0, 1.5),
    one(5, -1),
    one('0.123456789', 1),
    { ...input, start: '2026-02-30' },
    { ...input, start: '2026-12-02' },
    { ...input, end: '2028-12-01' },
    { ...input, rows: input.rows.concat(input.rows[1]) },
    { ...input, price_usd: 0 },
    { ...input, target_pct: 100 },
  ])
    assert.throws(() => run(x));
});
test('check every integer-cent cost up to $40 for one batch against integer arithmetic', () => {
  for (let cents = 0; cents <= 4000; cents++) {
    const n = (cents * 11) % 151;
    const { summary: s } = run(one((cents / 100).toFixed(2), n));
    assert.equal(s.loss_dates.length, Number(cents > 50 * n));
    assert.equal(
      s.within_budget_below_target.length,
      Number(cents <= 3000 && cents > 30 * n),
    );
  }
});
test('browser example includes the same audited function', () => {
  assert.equal(fs.readFileSync('docs/audit.js','utf8').split('\n').slice(1).join('\n').trim(),run.toString());
});
