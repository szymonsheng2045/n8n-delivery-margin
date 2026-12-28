const fs = require('node:fs');
const audit = require('./audit.cjs');
const rows = fs
  .readFileSync('examples/14-day-example.csv', 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [date, cost_usd, accepted] = line.split(',');
    return { date, cost_usd, accepted };
  });
const sample = {
  start: '2026-12-01',
  end: '2026-12-14',
  price_usd: '0.50',
  target_pct: 40,
  budget_usd: '30',
  rows,
};
const file = (name, obj) =>
  fs.writeFileSync(name, JSON.stringify(obj, null, 2) + '\n');
file('examples/input.json', sample);
file('examples/expected.json', audit(sample));
const nodes = [],
  connections = {};
function node(name, type, typeVersion, x, y, parameters) {
  nodes.push({
    id: 'batch-' + (nodes.length + 1),
    name,
    type: 'n8n-nodes-base.' + type,
    typeVersion,
    position: [x, y],
    parameters,
  });
}
node('Run example', 'manualTrigger', 1, 0, 140, {});
node('Daily costs and accepted counts', 'set', 3.4, 230, 140, {
  mode: 'raw',
  jsonOutput: JSON.stringify(sample, null, 2),
  options: {},
});
node('Check dates and margins', 'code', 2, 525, 140, {
  jsCode:
    audit.toString() +
    '\nconst items=$input.all();\nif(items.length!==1) throw Error("Pass one report object with a rows array.");\nreturn [{json:audit(items[0].json)}];',
});
node('Any exceptions', 'if', 2.2, 770, 140, {
  conditions: {
    options: {
      caseSensitive: true,
      leftValue: '',
      typeValidation: 'strict',
      version: 2,
    },
    conditions: [
      {
        id: 'exception',
        leftValue: '={{ $json.flags.length > 0 }}',
        rightValue: '',
        operator: { type: 'boolean', operation: 'true', singleValue: true },
      },
    ],
    combinator: 'and',
  },
  options: {},
});
node('One item per review date', 'splitOut', 1, 1060, 10, {
  fieldToSplitOut: 'flags',
  options: {},
});
node('No exceptions', 'noOp', 1, 1060, 280, {});
const edge = (n) => [{ node: nodes[n].name, type: 'main', index: 0 }];
for (let i = 0; i < 4; i++)
  connections[nodes[i].name] = {
    main: i === 3 ? [edge(4), edge(5)] : [edge(i + 1)],
  };
function note(name, x, y, width, height, color, content) {
  node(name, 'stickyNote', 1, x, y, { width, height, color, content });
}
note(
  'Read first',
  -600,
  -220,
  520,
  880,
  1,
  [
    '### How it works',
    'If a client pays per accepted lead, a cheap batch can still lose money. Run this workflow manually to compare daily costs with accepted revenue. The example covers 14 UTC dates, one batch per day. No messages are sent.',
    '',
    '### Setup',
    '1. Click Execute workflow. No account connections, keys or packages are required.',
    '2. Open Check dates and margins. Eleven complete dates leave about $142.50. Three loss dates and three dates below target inside budget overlap on only two dates. Open One item per review date for all exceptions.',
    '3. Edit the JSON in Daily costs and accepted counts. Set start and end dates, a fixed USD price, whole target percentage and daily budget. Replace the sample rows. Use quoted decimal costs, including rework. Leave unknown counts blank. Zero means confirmed zero.',
    '',
    '### Customization',
    'Replace the sample with one report object from your own source. Duplicate dates or malformed amounts stop execution. Missing days are flagged and excluded. A no-activity day needs explicit zeroes. Repeated runs repeat the output. Check host logging before using private data.',
    '',
    '[Reproduce this example in a browser](https://a2a-crucible.xyz/monitor/#n8n-margin-template)',
  ].join('\n'),
);
note(
  'Daily totals',
  -70,
  -100,
  520,
  530,
  7,
  '## Set the reporting window\nUse one client, one rate and one row per UTC work date.',
);
note(
  'Check profitability',
  475,
  -100,
  490,
  530,
  7,
  '## Compare cost with accepted revenue\nReview losses, target misses, overruns and gaps separately.',
);
note(
  'Review results',
  985,
  -200,
  390,
  720,
  7,
  '## Route exceptions\nTrue gives one item per flagged day. False keeps the complete report.',
);
file('workflow.json', {
  name: 'Check daily profit per accepted lead and flag missed margins',
  active: false,
  nodes,
  connections,
  settings: { executionOrder: 'v1', timezone: 'UTC' },
});
