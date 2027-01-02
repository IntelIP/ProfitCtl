# ProfitCtl roadmap

Updated: January 2, 2027. This page replaces the earlier stage plan and sprint plan. Dates and day-to-day status are tracked in Linear.

ProfitCtl shows what your tech stack will cost as you grow, and whether the product still makes money. It runs on your own computer, through the command line, Claude Code or Codex.

## What comes next

1. **Right math.** Included usage, price tiers, minimums and rounding are counted. Expired prices are refused.
2. **Find the stack.** Point it at a repository and it lists the services the code really uses.
3. **Real prices.** Each price has a source and a date, and works offline.
4. **One answer.** Claude Code or Codex reads the code, you confirm the services, and ProfitCtl returns the monthly cost or the list of missing inputs.
5. **Growth.** Cost and margin at 1, 10 and 100 times today's usage.
6. **Better choices.** Compare another host, model or caching setup, and see the biggest savings.

AWS, Azure and Google Cloud prices follow after version 1.0.

## What version 1.0 means

Version 1.0 is released when all of these are true. The date doesn't decide it.

| Measure | Needed |
| --- | --- |
| Services found in the test repositories | 90%, with under 10% invented |
| Cost questions answered to the cent | 20 of 20 |
| Providers with prices checked in the last seven days | 10, with none wrong in a 20-price spot check |
| Forecast against a real bill | Within 30% |
| New people who get an answer about their own stack in five minutes | 3 of 3 |

## What stays true

- The command line tool is free and MIT licensed.
- A missing input stays missing. ProfitCtl never fills it with a guess.
- Every number has a source, and estimates are never shown as bills.
- Agents gather evidence and explain. ProfitCtl does the arithmetic.
- People decide on prices, risk and changes to production.
