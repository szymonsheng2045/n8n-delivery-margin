const fs = require('node:fs');
const audit = require('./audit.cjs');
const data = JSON.parse(
  fs.readFileSync(process.argv[2] || 'examples/input.json', 'utf8'),
);
console.log(JSON.stringify(audit(data), null, 2));
