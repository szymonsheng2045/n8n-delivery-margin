# Check profit per accepted lead in n8n

A batch can cost less than your daily budget and still lose money. This workflow compares what a client accepted with what the entire batch cost, including rejected work. It returns one review item per flagged date.

**[Download the n8n workflow](https://github.com/szymonsheng2045/n8n-delivery-margin/releases/download/v1.0.0/workflow.json)** · [Replay the same 14 days in your browser](https://a2a-crucible.xyz/monitor/#gh-margin-readme) · [Input CSV](examples/14-day-example.csv) · [Expected JSON](examples/expected.json)

[Run the six boundary tests](https://szymonsheng2045.github.io/n8n-delivery-margin/) to compare zero, missing, break-even and 66 vs. 67 accepted leads without installing n8n.

## Run it

1. Import `workflow.json` with [Import from File](https://docs.n8n.io/workflows/export-import/) and click **Execute workflow**. No credentials, packages or AI calls are needed in n8n.
2. Open **Check dates and margins** to see the complete summary. **One item per review date** receives nine items in this example. Dates can have multiple issues. The other branch keeps a clean report intact.
3. Edit **Daily costs and accepted counts** to replace the [sample object](examples/input.json). Use one client, rate and currency per report. Pass the entire period as one item with a rows array.

## What a budget alarm misses

Synthetic example, December 1–14, 2026 UTC. The client pays $0.50 per accepted lead. The target is 40% margin and the budget is $30 per day. These are example terms, not market data.

| What happened | December dates |
|---|---|
| Revenue fell short of cost | 2, 5, 6 |
| Below target despite staying inside budget | 2, 3, 6 |
| Cost exceeded budget | 4, 5, 12 |
| A field is missing | 8, 9 |
| No input row | 10 |

Both of the first two rows cover **three days**, but only two dates overlap. On Dec 3, 60 accepted leads earned $30 on $20 spent. The batch made $10, yet its 33.33% margin missed the target. On Dec 5 the loss also breached the budget. The day 12 cost is deliberately one hundred-millionth of a dollar above the budget.

Across 11 complete days, 735 accepted leads earned $367.50 against $225.00000001 in recorded costs. The remaining $142.49999999 includes $37.50 of losses. Missing amounts never become zero. This is contribution after entered costs, not proof of profit after taxes or payment.

For a $20 batch, break-even takes 40 leads. The margin target requires at least **67** because each acceptance allows $0.50 × (1 − 0.40) = $0.30 of cost. The calculation compares integer amounts before rounding.

## Use your own numbers

- Set inclusive `start` and `end` dates (1–366 days in 2000–2099). Dates represent work days in UTC. Wait for final acceptance counts.
- Use a positive `price_usd`, nonnegative `budget_usd` and a numeric whole `target_pct` from 0 through 99. Budget zero means zero tolerated spend.
- Each row needs a unique `date`, `cost_usd` and whole `accepted` count up to 1,000,000. Use plain quoted amounts up to 7 whole and 8 decimal digits. Aggregate multiple runs yourself. Duplicate dates and invalid inputs stop the run.
- Leave an unknown value blank or null. A missing row is flagged even at the edge of the window. Use zero cost and zero accepted only for confirmed idle days. Cost with zero accepted is a loss.
- The workflow makes no outgoing requests, sends no alerts and changes no bills. Repeating a run repeats its output. Your host may retain execution data. Keep customer identifiers out and check logging before replacing sample data.

## Reproduce locally

Use Node.js 22 or newer in this directory. No package install is required.

```sh
node run.cjs
node --test test.cjs
node run.cjs examples/input.json
```

`node build.cjs` regenerates the JSON files from the CSV and the same audit function used by the CLI. The CSV reader in the build script is only for the included three-column fixture. The CLI takes JSON.

Tested locally with n8n 2.50.20 and Node.js 24.22.1. Imported the published workflow into an isolated instance and ran it twice. Both runs matched the expected JSON. Separate fixtures exercised a healthy day, an empty array and a duplicate day. Hosted n8n and notification delivery have not been tested.

Maintained by [A2A Crucible](https://a2a-crucible.xyz/monitor/#gh-margin-readme). Developed with AI assistance. The website is optional. The workflow and CLI do not report usage to us.
