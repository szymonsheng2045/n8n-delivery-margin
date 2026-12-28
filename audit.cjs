'use strict';
// One daily batch per UTC date. Blank is unknown, zero is a measured value.
function audit(input) {
  const { start, end, rows, price_usd, target_pct, budget_usd } = input;
  const day = 86400000;
  function dateMs(date) {
    if (
      typeof date !== 'string' ||
      !/^20\d\d-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw Error(
        'Use real UTC dates from 2000 to 2099, formatted YYYY-MM-DD.',
      );
    return Date.parse(date);
  }
  function digits(x, field) {
    if (typeof x !== 'number' && typeof x !== 'string')
      throw Error('Invalid ' + field);
    return String(x);
  }
  function usd(x) {
    const s = digits(x, 'USD');
    if (!/^(0|[1-9]\d{0,6})(\.\d{1,8})?$/.test(s))
      throw Error(
        'Use plain nonnegative USD up to 7 whole and 8 decimal digits. Quote precise amounts.',
      );
    const [a, b = ''] = s.split('.');
    return BigInt(a + b.padEnd(8, '0'));
  }
  function fmt(x) {
    const s = (x < 0n ? -x : x).toString().padStart(9, '0');
    return (
      (x < 0n ? '-' : '') +
      s.slice(0, -8) +
      '.' +
      s.slice(-8).replace(/0+$/, '').padEnd(2, '0')
    );
  }
  const first = dateMs(start),
    last = dateMs(end);
  if (first > last || last - first >= 366 * day)
    throw Error('Select 1 to 366 days in order.');
  if (!Array.isArray(rows) || rows.length > 366)
    throw Error('Supply a rows array of up to 366 daily totals.');
  const price = usd(price_usd),
    budget = usd(budget_usd);
  if (
    price === 0n ||
    !Number.isInteger(target_pct) ||
    target_pct < 0 ||
    target_pct > 99
  )
    throw Error('Use a positive price and an integer target from 0 to 99.');
  const daily = new Map(),
    blank = (x) => x === null || x === undefined || x === '';
  for (const r of rows) {
    const at = dateMs(r?.date);
    if (at < first || at > last) throw Error('Batch outside report window.');
    if (daily.has(r.date))
      throw Error(
        'Duplicate day ' + r.date + '. Aggregate to one batch first.',
      );
    if (
      !blank(r.accepted) &&
      !/^(0|[1-9]\d{0,5}|1000000)$/.test(digits(r.accepted, 'accepted'))
    )
      throw Error('Use 0 to 1000000 whole accepted items.');
    if (!blank(r.cost_usd)) usd(r.cost_usd);
    daily.set(r.date, r);
  }
  const flags = [],
    loss = [],
    missedInside = [],
    over = [],
    pending = [],
    absent = [];
  let accepted = 0,
    complete = 0,
    costs = 0n,
    losses = 0n;
  const allowed = price * BigInt(100 - target_pct);
  for (let at = first; at <= last; at += day) {
    const date = new Date(at).toISOString().slice(0, 10),
      r = daily.get(date);
    if (!r || blank(r.cost_usd) || blank(r.accepted)) {
      (r ? pending : absent).push(date);
      flags.push({
        date,
        status: r ? 'Incomplete' : 'Absent',
        action: 'Reconcile daily totals before quoting.',
      });
      continue;
    }
    const n = BigInt(r.accepted),
      cost = usd(r.cost_usd),
      net = n * price - cost;
    accepted += Number(n);
    complete++;
    costs += cost;
    const below = 100n * cost > n * allowed;
    if (net < 0n) {
      loss.push(date);
      losses -= net;
    }
    if (cost > budget) over.push(date);
    else if (below) missedInside.push(date);
    if (below || cost > budget)
      flags.push({
        date,
        status:
          n === 0n
            ? 'No delivery'
            : net < 0n
              ? 'Loss'
              : below
                ? 'Below target'
                : 'Over budget',
        over_budget: cost > budget,
        below_target: below,
        remaining_usd: fmt(net),
        required_at_same_cost: String((100n * cost + allowed - 1n) / allowed),
        action:
          n === 0n
            ? 'Check rejected work and retries.'
            : below
              ? 'Review acceptance counts, pricing and rework.'
              : 'Check run frequency and volume.',
      });
  }
  const revenue = BigInt(accepted) * price;
  return {
    summary: {
      start,
      end,
      complete,
      accepted: complete ? accepted : null,
      revenue_usd: complete ? fmt(revenue) : null,
      cost_usd: complete ? fmt(costs) : null,
      remaining_usd: complete ? fmt(revenue - costs) : null,
      loss_usd: complete ? fmt(losses) : null,
      loss_dates: loss,
      within_budget_below_target: missedInside,
      over_budget: over,
      incomplete: pending,
      absent,
    },
    flags,
  };
}
module.exports = audit;
