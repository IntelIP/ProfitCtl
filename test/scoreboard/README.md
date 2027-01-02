# ProfitCtl's accuracy scoreboard

Cases whose right answer is known. The scorer asks ProfitCtl and counts.

```sh
go run ./scripts/scoreboard --cases test/scoreboard                              # the public half
go run ./scripts/scoreboard --cases test/scoreboard --cases <private folder>     # both halves
```

Add `--json` for JSON. It needs `git` and access to GitHub, and calls no provider.

| Number | What it counts |
| --- | --- |
| Stack found | Services a repository really uses that `profitctl system inspect` names |
| &nbsp;&nbsp;invented | Names in its list that the repository doesn't use |
| Math | Cost questions answered right to the cent. A question with several parts needs all of them |
| Prices, forecast against the real bill, first answer | Not measured yet |

Half of the cases are not in this repository, so that nobody can tune ProfitCtl to them. Of those the scorer prints
only totals. A case is hidden unless it says `"public": true`. Never copy a hidden case here.

## Cases

- `questions/`: what a price page says, the usage, and the answer worked out by hand, with the page's address and the day
  it was read. `scripts/scoreboard/questions.go` turns that into a `profitctl.system/v1` file. When this version of
  ProfitCtl has no field for a term, the term is left out and the output names it.
- `stacks/`: a repository at one commit and the services it uses, found by reading its deploy configuration and code.
  One provider is one service: Workers, D1 and R2 are all `cloudflare`. `optional` lists what the code can call but this
  deployment doesn't, or what needs no account. Those count neither way.

## Baseline and floor

- `baseline.json` is the public half on January 2, 2027, before any fix. It stays as it is.
- `floor.json` is what the public half must reach. `scripts/ci/check.sh go` fails below it. When a change makes the score
  better, raise the floor in the same pull request. `stack_invented` is the most that may be invented. It starts at 0.2,
  not at the baseline's 0, because the baseline names only one service in both repositories.
