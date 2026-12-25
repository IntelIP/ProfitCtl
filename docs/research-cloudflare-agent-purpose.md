# ProfitCtl on the Cloudflare Agents SDK: purpose, skills, and tools

**Issue:** [INT-633](https://linear.app/intelip/issue/INT-633/research-profitctl-agent-on-cloudflare-agents-sdk-purpose-skills-and)
**Question:** What is a self-hosted ProfitCtl agent for, which surfaces on `main` become Cloudflare Agents SDK skills and tools, which Cloudflare resources that purpose needs, and how the INT-634 price source attaches as one tool?
**Decision informed:** [INT-636](https://linear.app/intelip/issue/INT-636/design-profitctl-frontend-look-and-ux) designs the interaction. [INT-627](https://linear.app/intelip/issue/INT-627/migration-path-to-cloudflare-agents-sdk-typescript) then writes the TypeScript migration. This memo authorizes neither a build nor a deploy.
**Tree:** `origin/main` `8677811f839a86ba96fb545853a30f5a944d08f2` (2026-12-06, INT-558). External docs retrieved 2026-12-07.

## Acceptance map

| INT-633 criterion | Section |
| --- | --- |
| Purpose, then four to six user stories. Self-host is in scope. Multi-tenant hosting is out of scope. | [Purpose](#purpose) |
| Map the Go CLI, MCP tools, `profitctl diff`, the cost-aware skill, and the design-hook paths to Agents SDK skills and tools. Name the Python capabilities to port. | [Skills and tools](#skills-and-tools) |
| Cloudflare resources the purpose needs, and what stays local for self-host. | [Resources](#resources) |
| How INT-634 pricing data plugs in as a tool, without repeating that research. | [Price tool](#price-tool) |
| Open questions, then INT-636 and INT-627, not a build. | [Open questions](#open-questions) |

## Purpose

A self-hosted ProfitCtl agent is the durable place where one operator decides whether a product change, an architecture, or a price is worth shipping. The operator names the workload, the period, and one viable alternative. The agent follows the procedure in `skills/profitctl-cost-aware/SKILL.md`, calls the Go calculator on `main` for every figure, and keeps the case so a later invoice can sit beside the forecast. A public list price is cited with its URL and capture time, or that cost stays unknown. The conversation, the follow-up, and the artifact pointers live on one Durable Object for that operator's workspace. The public site draws the same line for the preview: one operator and a local workspace, with shared team workspaces only after v1.0.0 (`website/src/pages/_agent.astro`).

### User stories

1. **Rank two ways to ship a feature.** An engineering manager has two pricing or deployment scenarios and a monthly volume. They want revenue, operating margin, cost per user, the covenant result, and the assumption that would reverse the ranking. `profitctl compare` already returns that from YAML. The agent loads the cost-aware skill and calls the same comparison.

2. **Walk into a launch review with the gaps named.** They hold a `profitctl.system/v1` model of the production system. `system evaluate` returns known spend, and a gap for each missing quantity with a question, a source, and an owner. Total cost and margin stay null while any cost is unknown (`docs/design/system-economics-v1.md`). The agent leads with those gaps.

3. **Change one driver and see what else moves.** They raise calls per assessment, or a unit price. `system compare` takes two full models for the same period and currency and reports changed inputs and per-service results from the declared edges.

4. **Price an accepted result, including the failures.** A finance partner compares cohorts. `system outcomes`, and `profitctl_compare_outcomes` when decision tools are on, report cost per accepted outcome and the acceptance rate that breaks even. Retries and failed attempts stay inside the cost, as the skill already requires.

5. **Cite the meter before the meeting.** They name a provider, a service, and a meter. The agent calls the read-only price tool specified by INT-634, keeps the capture, and leaves the line unknown when the fetch is not `ok`. `provider_catalog/ai_saas_defaults.yml` labels itself `seed_defaults_not_pricing_truth` at `catalog_version: 2026-05-29`. The agent does not substitute that file.

6. **Reopen the case when the invoice arrives.** They saved a decision. A later session reads that revision, then `diff` and `explain` compare the forecast with an actual observation. A write sends the revision just read, so a second client cannot overwrite it. The skill's save-and-revise steps and `internal/mcpserver/decisions.go` already define that handshake.

Stories 1 through 4 and 6 use commands on this `main`. Story 5 uses a tool INT-634 specified and did not implement.

## Skills and tools

An Agent Skill is a `SKILL.md` directory. The model sees the name and description first, then the body, then the references that body names. Skills load from code, R2, or a Computer Workspace ([Agent Skills](https://developers.cloudflare.com/agents/concepts/agent-skills/), retrieved 2026-12-07). A tool is a callable interface in the Worker or on an MCP server ([Tools](https://developers.cloudflare.com/agents/concepts/tools/)). The Go binary remains the calculator.

| On `origin/main` `8677811` | Agents SDK surface | What a result is allowed to mean |
| --- | --- | --- |
| `validate`, `simulate`, `compare`, `calibrate` (`cmd/commands.go`) | Tools that invoke the same CLI, or the MCP tools in the next row | Scenario math and calibration shape. `simulate` records its seed (`docs/HOW_IT_WORKS.md`). |
| MCP `profitctl_validate_scenario`, `profitctl_simulate_scenario`, `profitctl_compare_scenarios`, `profitctl_judge_standards` (`internal/mcpserver/server.go`) | Those tools, connected with the SDK MCP client | Read-only scenario checks. The judge checks provenance and arithmetic. It does not check a price against a vendor. |
| MCP `profitctl_create_decision`, `profitctl_read_decision`, `profitctl_list_decisions`, `profitctl_revise_decision`, and `profitctl_compare_outcomes`, only with `mcp --decisions` | The same tools. A write waits for the operator | The workspace directory is the store. `internal/decision/store.go` writes through `os.OpenRoot`. |
| `diff` and `explain` (`cmd/cost_diff.go`, `cmd/cost_explain.go`) | Tools | Forecast versus actual, including the unexplained remainder. Neither command calls a provider (`docs/cost-variance.md`). |
| `system inspect`, `evaluate`, `compare`, `receipts`, `outcomes` (`cmd/system.go`) | Tools | `inspect` lists local paths, hashes, and provider signals. It is bounded to 2,048 files, 1 MiB each, and 32 MiB, and it does not use the network (`examples/system/README.md`, `internal/systemmodel/inspect.go`). |
| `skills/profitctl-cost-aware/SKILL.md` and `references/templates/` | One Agent Skill. Templates are resources the skill body tells the agent to open | When to compare, and how to mark a figure `assumed`, `modeled`, `observed`, or `unknown`. |
| `ledger` and `upstash reconcile` | Remain local CLI commands | They load fixtures into a local ledger. They are outside the decision workflow. |
| `detect` and `assess` | Off the default tool list | `assess` calls OpenRouter and Exa (`cmd/assess.go`). `detect` calls OpenRouter (`docs/HOW_IT_WORKS.md`). A provider call waits for a scope and a budget the operator grants. The skill already says that. |

`profitctl mcp` speaks stdio. `profitctl mcp serve` accepts only a loopback address and defaults to `127.0.0.1:8173` (`cmd/mcp.go`). The SDK can attach an MCP server that the Worker can reach. This server is on the operator's machine. How those two meet is an open question in the last section.

### Design hook

The brief names design-hook code at `internal/systemmodel/design*.go` and under `cmd/system*.go`. On this `main`, `cmd/system.go` registers `inspect`, `evaluate`, `compare`, `receipts`, and `outcomes`. The tree has no `design*.go` file. Commit `4a1a560a814a24d1f9a38b606987585e08b0ea24` (2026-12-06, "INT-619: Land the standalone agent and design reviews together") is not an ancestor of `origin/main`. A path listing of that commit includes `internal/systemmodel/design.go`, `design_curve.go`, `design_test.go`, and `cmd/system_design_test.go`. This memo did not read those files. Until that command is on `main`, an architecture comparison runs `system compare` on two complete models, and the agent names the command it ran.

`website/src/pages/_agent.astro` links `docs/design-reviews.md`, which is not in this tree, and describes the preview as LangChain Deep Agents with a LangGraph checkpoint. The TypeScript agent uses the Cloudflare Agents SDK only. LangChain, LangGraph, deepagents, and LangSmith are not the target.

### Python capabilities to port

On `4a1a560`, `agent/src/profitctl_agent/` contains `economics.py`, `entitlement.py`, `subscription.py`, and `investigator.py`. Those four names are the port list for the separate TypeScript issue. This slice did not read the Python, so their behavior is not stated here. Entitlement and subscription are port names, not a plan for hosting many customers.

## Resources

The purpose needs four Cloudflare products.

**Workers.** The Worker is the HTTP entry. `routeAgentRequest` sends `/agents/:agent/:instance` to one Durable Object ([Agent class](https://developers.cloudflare.com/agents/agent-class/), retrieved 2026-12-07). For self-host, the instance name is the operator's workspace.

**Durable Objects with SQLite.** Each Agent instance is a Durable Object with embedded SQLite through `this.sql`, plus a small state value synced to connected clients. SQL holds the case id, the revision, the run id, and the keys of artifacts. The Lifecycle job queue on that object wakes a follow-up, such as the date the invoice should be compared. That queue belongs to the Durable Object. Cloudflare Queues is a separate product and is not required here.

**R2.** One operator can ship the cost-aware skill inside the Worker. R2 holds the immutable bytes: each INT-634 price capture, and each sanitized receipt export. The receipt summary identifies its input by SHA-256 and does not echo nested metadata (`docs/design/system-economics-v1.md`). SQLite stores the pointer and the hash.

**AI Gateway.** Which model to call is a later decision. The gateway is the control point in front of that choice: request and token analytics, logging, caching, rate limiting, retries, and model fallback ([AI Gateway](https://developers.cloudflare.com/ai-gateway/), retrieved 2026-12-07). Agents SDK model helpers can call gateway catalog models. This memo does not select a model and does not enable Workers AI.

D1, KV, Cloudflare Queues, and Workflows wait: the object's SQLite and job queue already hold one case, and a Workflow needs an investigator behavior this slice did not read. Containers and a Computer Workspace would exist only to run the Go binary beside the agent, and sizing plus cold start are named follow-ups. Browser, voice, email, payments, web search, and AI Search are unused. Arbitrary page fetch would rebuild the scraping path `docs/cost-intelligence-system-design.md` keeps off the trust path.

### What stays on the operator's machine

The Go calculator, `system inspect`, and decision snapshots stay on the machine: the first is the numeric authority, inspect reads the repository, and `internal/decision` writes the workspace the operator chose. `profitctl mcp serve` stays on loopback. Cloud account keys stay off the Worker, because the price tool's default mode uses no credentials. The Durable Object holds the conversation and the pointers.

## Price tool

[INT-634](https://linear.app/intelip/issue/INT-634/research-pricing-data-sources-and-cost-modeling-for-system-design) is commit `f6502b4d037bd7f0681a7756a8ab30949fca7a0e` (2026-12-06) on local branch `int-634-research-pricing-data-sources-and-cost-m`, in `docs/research-pricing-data-and-cost-modeling.md`. That file is not on this `main`. What follows is the tool contract from that memo. The vendor survey and the worked curve stay there.

The tool is `profitctl_fetch_list_price`. It is read-only. It does not create calculator estimates, billing exports, or cloud resources. Default `auth` is `none`. The other value that memo allows is `refused`, for APIs that need a key or a signature.

The input is provider, service, meter, currency, region when the source is regional, and auth. The output is one JSON object, schema `profitctl.price-source/v1`. `status` is `ok`, `missing`, `auth_required`, `ambiguous_unit`, `conflict`, or `stale`. An `ok` body carries tiers, included quantity, monthly minimum, rounding, the source URL, `captured_at`, and confidence of `low` or `medium`. An `ok` row may become `profitctl.cost/v1` unit-price evidence with `source.type` `provider_catalog`. Quantity stays a workload fact. The total stays a local calculation or a later invoice. Catalog evidence is not allowed to own the total, which `pkg/contracts/cost/v1` already enforces.

On the Agents SDK this is one tool, attached the same way as the other ProfitCtl tools. The skill step, in the order INT-634 fixed, runs after the workload is named and before `system evaluate`:

1. List the meters the design uses. Omitting the database on one side is a different cost scope, and the answer says so.
2. Call the tool once per meter. Write each JSON object to R2 and store the key on the case.
3. Build one `profitctl.system/v1` graph per design. Each price assumption cites that capture's URL and time.
4. When any fetch is not `ok`, evaluate the known lines and leave the design total null. Name the smallest measurement that would close the gap.
5. Hand the series to the operator. `diff` remains the command that later sets an invoice beside that forecast.

A single `usd_per_unit` cannot represent an included allotment or a monthly minimum. INT-634 keeps that curve step separate from the fetch. The agent calls the fetch. It does not flatten a tier into one rate, and it does not recompute the INT-634 growth table. `profitctl.system/v1` on this `main` prices one month.

`assess` is a different path. It searches with Exa and calls OpenRouter. It is not this tool, and it is not the fallback when a fetch returns `missing`.

## Open questions

1. **How the Durable Object reaches loopback MCP and the repository.** Inspect, decision writes, and the Go CLI all run on the operator's machine. A Worker cannot dial `127.0.0.1:8173`. The bridge belongs to INT-627. This memo does not choose a tunnel, a sync job, or a remote MCP port.
2. **Which command reviews an architecture before the design hook is on `main`.** The command on this tree is `system compare`. The Go files on `4a1a560` are the unread candidate, and they are not this tree.
3. **What `economics`, `entitlement`, `subscription`, and `investigator` do.** The names come from a path listing. INT-627 reads the package. That reading must keep entitlement and subscription from turning into multi-tenant hosting.
4. **Which harness and which model.** The docs demonstrate several harnesses, and the quick start uses Workers AI. That pick is the model-provider follow-up. AI Gateway is where it plugs in.
5. **Whether the skill's Python helper runs in a Workspace.** Skill scripts need a Computer Workspace, which is the container follow-up. This purpose calls the Go CLI.
6. **What the agent itself costs.** Durable Object time, R2, gateway logs, and model tokens were not measured.

Container sizing, cold start, model-provider choice, multi-tenant design, and implementation are follow-ups.

### Next step

[INT-636](https://linear.app/intelip/issue/INT-636/design-profitctl-frontend-look-and-ux) designs the look and the interaction for this one-operator agent: the case, the gap list, the price-capture status, and the revision the operator reads before a write. [INT-627](https://linear.app/intelip/issue/INT-627/migration-path-to-cloudflare-agents-sdk-typescript) then writes the migration path to TypeScript on the Agents SDK, including the port of the four named Python capabilities. The next artifact is a design, then a migration path.

## Evidence labels

**Confirmed.** The CLI, MCP, loopback bind, seed-file status, system subcommand list, missing `design*.go` and `docs/design-reviews.md`, and the website's one-operator and LangChain sentences are on this tree. SHAs come from `git rev-parse` and `git log`. Cloudflare docs retrieved 2026-12-07: an Agent is a Durable Object with `this.sql`; skills are `SKILL.md` folders from code, R2, or a Workspace; tools are in-Worker or MCP; AI Gateway logs, caches, rate-limits, retries, and can fall back across models.

**Inference.** SQLite holds the case pointer, R2 holds capture and receipt bytes, and the Durable Object is named for the operator's workspace. That is one-workspace scope, not a measured limit.

**Conflicts.** The brief places design-hook Go files on `main`. This `main` lacks them; the paths are on unmerged `4a1a560`. The website describes a Python preview and a design-review doc this tree lacks. The INT-634 memo is on `f6502b4`, not on this `main`, and the in-repo skill has no price-fetch step.

## Sources

- This tree, `8677811f839a86ba96fb545853a30f5a944d08f2`: `cmd/commands.go`, `cmd/system.go`, `cmd/mcp.go`, `cmd/cost_diff.go`, `cmd/cost_explain.go`, `cmd/assess.go`, `internal/mcpserver/server.go`, `internal/mcpserver/decisions.go`, `internal/systemmodel/inspect.go`, `internal/decision/store.go`, `skills/profitctl-cost-aware/SKILL.md`, `docs/design/system-economics-v1.md`, `docs/cost-variance.md`, `docs/HOW_IT_WORKS.md`, `docs/cost-intelligence-system-design.md`, `provider_catalog/ai_saas_defaults.yml`, `website/src/pages/_agent.astro`, `examples/system/README.md`.
- Path listing only, not an ancestor of `main`: `4a1a560a814a24d1f9a38b606987585e08b0ea24`.
- INT-634 contract, not on this `main`: `f6502b4d037bd7f0681a7756a8ab30949fca7a0e`, `docs/research-pricing-data-and-cost-modeling.md`.
- Cloudflare, retrieved 2026-12-07: [Build Agents on Cloudflare](https://developers.cloudflare.com/agents/), [Agent class](https://developers.cloudflare.com/agents/agent-class/), [Agent Skills](https://developers.cloudflare.com/agents/concepts/agent-skills/), [Tools](https://developers.cloudflare.com/agents/concepts/tools/), [AI Gateway](https://developers.cloudflare.com/ai-gateway/).
