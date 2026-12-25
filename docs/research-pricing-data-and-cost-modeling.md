# Research: pricing data sources and cost modeling for system design choices

**Issue:** [INT-634](https://linear.app/intelip/issue/INT-634/research-pricing-data-sources-and-cost-modeling-for-system-design)
**Retrieved:** 2026-12-07 (UTC). Prices below are published list rates captured that day. They are planning inputs, not invoices.

## Question

When a design changes hosting or shape, which public pricing sources can ProfitCtl cite, how should those rates be normalized, and how does monthly cost move as usage grows?

## Decision informed

This memo feeds [INT-356](https://linear.app/intelip/issue/INT-356) (compare hosting and scaling choices). It specifies the data and the later tool contract. It does not implement that tool, and it does not change product code.

## Conclusion

Keep the existing calculator. `profitctl diff`, `profitctl.cost/v1`, and `profitctl.system/v1` already separate a published rate from a billed amount and refuse unknown JSON. They do not fetch vendor prices, and they cannot express an included monthly allotment or a multi-month curve.

Build a later read-only price-source step on that evidence model:

- AWS list rates can be read, without an account, from the public offer index at `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json`. On 2026-12-07 that file returned `publicationDate` `2026-12-05T01:37:16Z` and included `AWSLambda` and `AmazonS3`. The Query API, the Bulk API, and the in-console bill-estimate API are different surfaces and all require AWS credentials.
- The public AWS Pricing Calculator at `https://calculator.aws/` is a web app. Its user guide says it has no API. A separate in-console Pricing Calculator does have a bill-estimate API and requires an AWS account. This pass did not call it.
- Azure Retail Prices at `https://prices.azure.com/api/retail/prices` is an unauthenticated retail catalog. A filtered GET on 2026-12-07 returned USD retail meters.
- Cloudflare and Vercel publish rates on documentation pages. Their account billing APIs return that account's usage and invoices, not a public price list. This pass did not call them.
- GCP Cloud Billing Catalog is the programmatic public SKU list, and Google documents that it requires an API key on a project where the Cloud Billing API is enabled. This pass did not call it.
- Seed files under `provider_catalog/` and `skills/profitctl-cost-aware/references/templates/` are labeled planning seeds. They are not a catalog of current vendor prices.

The worked curve in [Normalized model and growth curve](#normalized-model-and-growth-curve) is a memo calculation under stated assumptions. It is not a `profitctl` run. Where a stack is missing a database or object-storage rate, the total is incomplete on purpose.

## Acceptance map

| Acceptance criterion | Section |
| --- | --- |
| Inventory existing cost and pricing code, and say what to reuse | [Existing ProfitCtl surface](#existing-profitctl-surface) |
| Distinguish AWS Price List Query and Bulk from the Pricing Calculator, including any programmatic estimate API and what a no-credential pass can know | [AWS](#aws) |
| Cloudflare, Vercel, GCP, and Azure sources, programmatic access, cadence, and gaps | [Cloudflare, Vercel, GCP, and Azure](#cloudflare-vercel-gcp-and-azure) |
| Normalized model and one growth-curve comparison grounded in public prices | [Normalized model and growth curve](#normalized-model-and-growth-curve) |
| Tool or skill contract, specified and not implemented | [Later tool and skill contract](#later-tool-and-skill-contract) |
| Research doc only; no paid calls and no cloud-account use | This file is the only intended change. No credentialed call was made. |

## Existing ProfitCtl surface

### What to reuse

| Surface | Where | What it already does |
| --- | --- | --- |
| Forecast versus actual | `cmd/cost_diff.go`, `cmd/cost_explain.go`, `pkg/variance/v1` | Root commands `diff` and `explain`. `diff` accepts `--input` or both `--forecast` and `--actual`, decodes with `DisallowUnknownFields`, and rejects a second JSON value. There is no `cost` parent command in `cmd/commands.go`. The issue name `profitctl cost diff` is this `diff` command. |
| Unknown-field rejection | `cmd/cost_variance_test.go` `TestCostDiffRejectsUnknownFields` | Proves `diff` exits 2 when `input`, `forecast`, or `actual` contains an unknown field. That is the in-repo evidence for [INT-570](https://linear.app/intelip/issue/INT-570). |
| Cost contract | `pkg/contracts/cost/v1`, `schemas/cost-contract/v1/`, `docs/contracts/cost-contract-v1.md` | `profitctl.cost/v1`. A driver has its own quantity evidence and unit-price evidence. An observation adds total-cost evidence. `provider_catalog` may support a unit price. It may not support quantity or total cost (`validate.go` `validateClaimAuthority`). Catalog evidence requires `refresh_owner`, `refresh_cadence`, and `stale_after`, and cannot be `high` confidence. A catalog that is stale before `window.start` fails validation. |
| One-month system graph | `internal/systemmodel/model.go`, `cmd/system.go`, `docs/design/system-economics-v1.md` | `profitctl.system/v1`. Drivers form a DAG. Each cost line is USD per driver unit. Unknowns carry `question`, `source`, and `owner`. `system inspect`, `evaluate`, `compare`, `receipts`, and `outcomes` do not use the network. `Evaluate` returns one month. This tree has no `system design` subcommand and no curve type. |
| Standards judge | `scripts/judge_cost_standards.go`, `docs/cost-model-standards.md` | Checks provenance and arithmetic. The judge does not check that a price matches the vendor. |
| Cost-aware skill | `skills/profitctl-cost-aware/SKILL.md` | Tells an agent to label assumptions, compare a viable alternative, and keep a provider lookup inside an authorized scope. Templates: `references/templates/cloudflare-workers-ai-saas.yml`, `vercel-ai-saas.yml`, `cloud-run-ai-saas.yml`. |
| Claim authority policy | `docs/decisions/PCTL-3-PCTL-14-decision-packet.md` | A published rate is `provider_catalog` at medium confidence. An invoice owns the billed amount. The same note sets a product refresh policy: official pricing every 30 days, recheck within 7 days of a decision-grade claim. That is ProfitCtl policy, not a vendor SLA. |
| Named future sources | `docs/ROADMAP.md` | Already points at the AWS Price List Query API and Azure Retail Prices for planning rates, and says contracts and bills stay separate. No parser for either source is in this tree. |
| Upstash reconciliation | `pkg/upstash/v1`, `docs/contracts/upstash-reconciliation-v1.md`, `test/fixtures/upstash/v1/` | Shows how a vendor export becomes observations. Fixture prices are synthetic declared rates. |

`docs/cost-intelligence-system-design.md` already says catalog refresh should use official pages or APIs, billing exports, telemetry, and runtime ledgers, and that scraped pages are not the trust path. Cache any looked-up value with URL, capture time, and confidence.

### What is a seed, not a price

`provider_catalog/ai_saas_defaults.yml` says `status: seed_defaults_not_pricing_truth` and `catalog_version: 2026-05-29`. Every entry has `source.type: template`. Relevant seeds:

| ID | Seed USD | Unit in the file |
| --- | --- | --- |
| `cloudflare_workers_paid_baseline` | 5 | `fixed_monthly_baseline` |
| `vercel_pro_team_baseline` | 20 | `fixed_monthly_baseline` |
| `neon_managed_postgres_baseline` | 30 | `fixed_monthly_baseline` |
| `cloud_run_service_baseline` | 70 | `fixed_monthly_baseline` |

The Workers and Vercel numbers happen to match two published minimums captured on 2026-12-07 (Workers Paid minimum $5, Vercel Pro platform fee $20). The file still marks them as templates. The Neon seed of $30 does not match Neon's published Launch plan, which has no monthly minimum. Do not copy these amounts into a design comparison as current prices.

`test/fixtures/provider_catalog_valid.yml` is a schema fixture (`catalog_version: test-v1`), not a vendor extract. Scenario fixtures under `test/fixtures/*pricing*` exercise ProfitCtl's own plan math (free, starter, pro shares), not cloud list prices.

### What is missing

- No parser for an AWS offer file, a `GetProducts` payload, an Azure retail page, or a docs-page rate table.
- No included-quantity, tier, minimum, or rounding rule on `profitctl.system/v1` cost lines. A single `usd_per_unit` cannot represent "10 million requests included, then $0.30 per million."
- No multi-month growth series. `system compare` diffs two one-month graphs.
- No committed-discount or tax field. Currency on the system model is USD.
- The cost contract rejects the ambiguous unit strings `gb`, `mb`, and `kb`. Vendor "GB-month" must stay attached to the vendor unit until a conversion is sourced.

## AWS

AWS publishes three different pricing surfaces. They answer different questions.

### Price List Query API

Source: [Finding services and products using AWS Price List Query API](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-price-list-query-api.html), [Calling AWS services and prices using the AWS Price List](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/price-changes.html), [GetProducts](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_pricing_GetProducts.html).

Use it to find one service's products and SKU rates with filters. Operations: `DescribeServices`, `GetAttributeValues`, `GetProducts`. Filters are AND-only, type `TERM_MATCH`, at most 50. `GetProducts` returns at most 100 products per page. The documented response shape is `FormatVersion`, `NextToken`, and `PriceList` (a list of JSON strings, each a product plus `terms`). Format version in the examples is `aws_v1`.

The Query API does not return Savings Plan prices (`price-changes.html`).

Endpoints, which select the API region and do not select the product region ([AWS Billing endpoints](https://docs.aws.amazon.com/general/latest/gr/billing.html)):

- `https://api.pricing.us-east-1.amazonaws.com`
- `https://api.pricing.eu-central-1.amazonaws.com`
- `https://api.pricing.ap-south-1.amazonaws.com`

Authentication: AWS Signature Version 4. The `GetProducts` sample request includes an `Authorization: AWS4-HMAC-SHA256` header. IAM actions are `pricing:DescribeServices`, `pricing:GetAttributeValues`, and `pricing:GetProducts` ([service authorization reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_pricing.html), [example policy](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/billing-example-policies.html)). A bad signature is `AccessDeniedException`. This pass did not call the API.

### Price List Bulk API

Source: [Getting price list files using the AWS Price List Bulk API](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api.html).

Use it when the caller needs a whole service file rather than a filtered page. Same `DescribeServices` operation, then `ListPriceLists` (`ServiceCode`, `CurrencyCode`, `EffectiveDate`, optional `RegionCode`) and `GetPriceListFileUrl` (`PriceListArn`, file format `json` or `csv`). `ListPriceLists` returns the files the caller has permission to view. Savings Plan service codes are not returned by `DescribeServices`; the bulk page lists `ComputeSavingsPlans`, `MachineLearningSavingsPlans`, and `DatabaseSavingsPlans` separately.

`GetPriceListFileUrl` returns a URL on `pricing.us-east-1.amazonaws.com`. IAM adds `pricing:ListPriceLists` and `pricing:GetPriceListFileUrl`. This pass did not call the Bulk API.

### Offer files a no-credential pass can read

Source: [Getting price list files manually](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api-fetching-price-list-files-manually.html), [Reading the price list files](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/bulk-api-reading-price-list-files.html).

The manual path is a public index, not the signed API:

1. `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json`
2. Per service, `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<serviceCode>/index.json` and `.../<serviceCode>/current/region_index.json`
3. A region file such as `.../<serviceCode>/<version>/<region>/index.json`

On 2026-12-07 an unauthenticated range request for the service index returned HTTP 206, `Content-Range: bytes 0-0/91918`, `Last-Modified: Sat, 05 Dec 2026 01:38:13 GMT`, and `Cache-Control: max-age=30`. The first bytes were `formatVersion` `v1.0`, disclaimer text, and `publicationDate` `2026-12-05T01:37:16Z`. A full unauthenticated GET of that 91,918-byte index contained offer records for `AWSLambda` (`currentVersionUrl` `/offers/v1.0/aws/AWSLambda/current/index.json`) and `AmazonS3`. This pass stopped at the index. It did not download a region price file, because those files are large and the Lambda rates used later are taken from the public pricing page instead.

AWS states that price-list details are informational. If a price-list file and a service pricing page disagree, AWS charges the price on the service pricing page (`price-changes.html`).

### Public Pricing Calculator

Source: [Getting started](https://docs.aws.amazon.com/pricing-calculator/latest/userguide/getting-started.html), [Sharing your estimate](https://docs.aws.amazon.com/pricing-calculator/latest/userguide/save-share-estimate.html).

`https://calculator.aws/` is a free web calculator. No AWS account is required to build an estimate. The getting-started page says: "Currently, there are no APIs available." Estimates can be exported to CSV or PDF, or saved as a public link. Links created on or after 31 May 2023 stay valid for one year. The calculator user guide (PDF edition of the same guide) says calculator prices come from the Price List API, and that a disagreement with a marketing page is resolved in favor of the marketing page. Creating a share link stores the estimate on AWS public servers. This pass did not create one.

### In-console bill estimate API

Source: [Generating estimates with Pricing Calculator](https://docs.aws.amazon.com/cost-management/latest/userguide/pricing-calculator.html), [CreateBillEstimate](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_AWSBCMPricingCalculator_CreateBillEstimate.html), [CreateWorkloadEstimate](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_AWSBCMPricingCalculator_CreateWorkloadEstimate.html).

This is a second product. The cost-management guide says the public calculator needs no account, and the in-console calculator is a Billing and Cost Management feature with its own APIs, so it requires an AWS account. The API can model usage changes, Savings Plans, and Reserved Instances, and can price with public on-demand rates or with the account's discounts. `CreateBillEstimate` builds a pre-tax estimate for a consolidated billing family from a bill scenario plus the latest completed anniversary bill. `CreateWorkloadEstimate` accepts `rateType` `BEFORE_DISCOUNTS`, `AFTER_DISCOUNTS`, or `AFTER_DISCOUNTS_AND_COMMITMENTS`. The documented endpoint host is `bcm-pricing-calculator.us-east-1.api.aws`.

That API can produce an account-specific bill estimate. It cannot be called in a no-credential research pass. It also cannot price a green-field design that has no anniversary bill, unless the caller uses a workload estimate at `BEFORE_DISCOUNTS`, which still requires credentials. This pass did not call it.

### What this no-credential pass can already assert

| Fact | Basis |
| --- | --- |
| The offer index is anonymously readable and was published `2026-12-05T01:37:16Z` | Unauthenticated GET of the index URL |
| `AWSLambda` and `AmazonS3` are offer codes in that index | Same file |
| Query and Bulk operations exist and need IAM `pricing:*` plus SigV4 | Official API docs. Not called |
| The public calculator has no API | Pricing Calculator getting-started page |
| An account-scoped bill-estimate API exists and was not used | BCM Pricing Calculator API reference |

Lambda's own public rates, used in the curve, come from the pricing page in the next section, not from an offer-file parse.

## Cloudflare, Vercel, GCP, and Azure

### Cloudflare

| Product | Source | What is public | Programmatic list price |
| --- | --- | --- | --- |
| Workers Paid and the Standard usage model | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) | $5 minimum per month. 10 million requests included, then $0.30 per million. Duration is not charged. 30 million CPU-milliseconds included, then $0.02 per million CPU-milliseconds. No egress charge. | None found. |
| D1 on Workers Paid | Same page, and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) | 25 billion rows read included, then $0.001 per million. 50 million rows written included, then $1.00 per million. 5 GB included, then $0.75 per GB-month. | None found. |
| R2 Standard | [R2 pricing](https://developers.cloudflare.com/r2/pricing/) | $0.015 per GB-month. Class A $4.50 per million. Class B $0.36 per million. Egress free. Free tier: 10 GB-month, 1 million Class A, 10 million Class B. Cloudflare rounds usage up to the next billing unit (1,000,001 operations bill as 2 million). | None found. |

Workers Enterprise is "billed based on the usage model specified in their contract." That price is not on the public page.

Account APIs are not a price list. [Cloudflare billing](https://developers.cloudflare.com/api/resources/billing/) documents `GET /accounts/{account_id}/billing/profile`, billing history, and `GET /accounts/{account_id}/billable-usage`. Those routes take an account id and return that account's profile, invoices, or metered usage (`ListUnitPrice` can appear on a usage row). `GET /billing/rate_plans/{public_key}` is documented without an account id. Its authentication requirement is not stated on that page, so this pass did not call it. [Usage-based billing](https://developers.cloudflare.com/billing/understand/usage-based-billing/) says rates may change and that the product pricing pages are the current source. There is no publication timestamp on those pages. Cadence for a ProfitCtl catalog entry is the existing 30-day product policy, with an immediate refresh when the page changes.

### Vercel

| Item | Source | Published rate captured 2026-12-07 |
| --- | --- | --- |
| Pro platform fee | [Pro plan](https://vercel.com/docs/plans/pro-plan) | $20 per month, which includes one deploying seat and $20 of usage credit. Extra deploying seats are $20 each. The credit expires at month end. |
| Fluid Active CPU, Washington, D.C. (`iad1`) | [Fluid compute pricing](https://vercel.com/docs/functions/usage-and-pricing) | $0.128 per CPU-hour. Billed only while code executes, not while it waits on I/O. |
| Fluid provisioned memory, `iad1` | Same page | $0.0106 per GB-hour, for the whole time the instance is alive, including I/O waits. |
| Invocations | Same page, worked example | $0.60 per million requests on Pro, against the monthly credit. |

The same page prints a regional table. `iad1`, Cleveland (`cle1`), and Portland (`pdx1`) are $0.128 / $0.0106. São Paulo (`gru1`) is $0.221 / $0.0183. A comparison that omits the region is not comparable.

Vercel does not publish a first-party Postgres meter. The honest Postgres leg is Neon, which Vercel customers often attach and which ProfitCtl already names in the seed catalog. [Neon plans](https://neon.com/docs/introduction/plans), last updated 1 Dec 2026: Launch compute is $0.106 per CU-hour, storage is $0.35 per GB-month, and there is no monthly minimum. Public network transfer includes 500 GB per project, then $0.09 per GB. A CU is about 4 GB of RAM. Scale-to-zero after 5 minutes means CU-hours depend on how long compute stays awake. That duration is a workload fact, not a price.

No public Vercel price-list index was found. The pricing docs are unauthenticated. Project and billing routes in Vercel's REST API require a token. This pass did not call them. Enterprise is custom. CDN Fast Data Transfer, build machines, and seats beyond the one included seat are outside the curve.

### Google Cloud

Source: [Get pricing with the Cloud Billing Catalog API](https://docs.cloud.google.com/billing/v1/how-tos/catalog-api), [services.skus.list](https://docs.cloud.google.com/billing/docs/reference/rest/v1/services.skus/list).

`GET https://cloudbilling.googleapis.com/v1/services/{SERVICE_ID}/skus` lists public SKUs: service, SKU id, regions, and `pricingInfo` with `effectiveTime` and tiered rates. Google's how-to says the caller must enable the Cloud Billing API on a project and send an API key. The REST reference also lists OAuth scopes `cloud-billing` and `cloud-billing.readonly`. If `startTime` and `endTime` are omitted, the response is the latest pricing, "up to 12 hours old at most." A historical window must sit inside one America/Los_Angeles calendar month.

A second API, named on that how-to as the Pricing API, returns prices for a Cloud Billing account that has a contract. It needs the billing account. The BigQuery billing export also needs a billing account.

This pass did not call either API, because both need a Google credential or an enabled project. The gap is real: unlike Azure and the AWS offer index, a no-credential pass cannot retrieve a GCP SKU price. Cloud Run, the closest serverless analog already named by `cloud-run-ai-saas.yml`, stays a seed ($70 in `ai_saas_defaults.yml`) until a keyed catalog read is authorized.

### Azure

Source: [Azure Retail Prices REST API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices).

`https://prices.azure.com/api/retail/prices` is unauthenticated. Microsoft says it returns retail rates for all Azure services, that USD is the currency used to price services, and that non-USD amounts are for reference. The preview `api-version=2023-01-01-preview` adds savings-plan rates and makes `$filter` values case-sensitive. Responses page with `NextPageLink`. Meters include `retailPrice`, `unitOfMeasure`, `tierMinimumUnits`, `armRegionName`, `meterName`, `skuId`, `type`, `effectiveStartDate`, and `isPrimaryMeterRegion`.

On 2026-12-07 an unauthenticated filtered GET (`serviceName eq 'Functions'`, `armRegionName eq 'eastus'`, `priceType eq 'Consumption'`, meter name containing `Execution`) returned `BillingCurrency` `USD`, `CustomerEntityType` `Retail`, `Count` 10, and `NextPageLink` null. Two primary-region meters in that body:

| Meter | sku | Unit | Tier | retailPrice | effectiveStartDate |
| --- | --- | --- | --- | --- | --- |
| Flex Consumption, On Demand Execution Time | `DZH318Z0DW2R/0081` | 1 GB Second | from 0 units | 0 | 2024-12-01 |
| Same meter | same | 1 GB Second | from 100,000 | 0.000026 | 2024-12-01 |
| Flex Consumption, Always Ready Execution Time | `DZH318Z0DW2R/0080` | 1 GB Second | from 0 | 0.000016 | 2024-12-01 |

The same response also included Standard Execution Time at 0.000016 per GB-second after 400,000 units, with `isPrimaryMeterRegion` false. A later catalog step should keep primary and non-primary meters apart. The overview page does not state a refresh SLA. Each meter carries `effectiveStartDate`. Savings-plan prices require the preview version. Account-specific prices (Enterprise Agreement, Microsoft Customer Agreement discounts) are not in this retail feed. The Azure Pricing Calculator in the portal is a separate UI and was not used.

Azure Functions are not the curve's third stack. The sample only shows that the retail API is readable without an account and that meters are tiered.

### Cadence and gaps

| Provider | How to fetch list price | Account required | Cadence evidence | Gap |
| --- | --- | --- | --- | --- |
| AWS offer index | HTTPS GET, no signature | No | `publicationDate` on the file. Observed 2026-12-05. Cache header `max-age=30` | Region files are large. Marketing page wins if it disagrees. Savings Plans are a separate index. |
| AWS Query, Bulk, BCM estimate | Signed API | Yes | Live when called | Not available to this pass. BCM after-discount rates are account-specific. |
| Cloudflare | Docs pages | No, for the pages | Page text. No feed timestamp | No public bulk file. Enterprise contracts. Rounding rules change a bill at the boundary. |
| Vercel | Docs pages | No, for the pages | Page text | Regional rates. No first-party Postgres. No public SKU feed. |
| Neon (Postgres leg) | Docs page, updated 2026-12-01 | No | "Last updated" on the plans page | CU-hours need a duty-cycle measurement. |
| GCP Catalog | REST plus API key | Yes (key and a project) | Docs: latest price, at most 12 hours old | This pass has no GCP number. |
| Azure Retail | HTTPS GET | No | `effectiveStartDate` per meter | Retail only. Primary versus non-primary meters. Case-sensitive filters on the preview version. |

## Normalized model and growth curve

### Units

Compare designs in a shared workload, then price each vendor meter separately. Do not convert every vendor onto one synthetic "request" price. The existing contract already requires the unit on both the quantity and the price, and it rejects `gb` as ambiguous. A catalog row should carry both:

- `unit`: a ProfitCtl canonical unit (`request`, `cpu_millisecond`, `gibibyte_month`, `hour`, or a new registered unit such as `row_written` or `cu_hour`)
- `vendor_unit`: the string the source used (`1 GB Second`, `million CPU milliseconds`, `CU-hour`)

A conversion factor is itself an assumption with evidence. Decimal GB and `gibibyte` stay unconverted until that factor is sourced.

Dimensions already on `profitctl.cost/v1` cover the split that changes a rate: `provider`, `service`, `region`, `tier`, `workload`. Add, in the later price-source record rather than by overloading `usd_per_unit`:

- included quantity per period, and the period
- marginal tiers (`tier_minimum` in vendor units, price per vendor unit)
- a monthly minimum
- a rounding rule (Cloudflare R2 rounds up to the next billing unit)
- currency (USD for this comparison)

Out of this comparison: tax, support plans, extra human seats, egress except where the cited page says egress is free (Workers, D1, R2), CDN transfer, builds, observability, LLM tokens, and any committed-use discount that is not on a public page. Vercel is modeled as one included deploying seat. AWS free-tier allowances for Lambda Event Functions are not applied to Lambda Web Functions, because the Web Functions examples say they exclude the free tier.

### Curve shape

`profitctl.system/v1` prices one declared month as quantity times a sourced USD-per-unit, with unknown times anything staying unknown. Included allotments make the marginal price depend on the month's volume, so a growth curve is a series of months, each evaluated with the same rates and a larger quantity.

Let monthly requests in month `t` be `1,000,000 * 2^(t-1)` (doubling). The table uses months 1, 4, 5, 6, and 7, plus a 100 million-request point that is not on that doubling path. Rates are held constant at the 2026-12-07 capture. That is an assumption about the vendors, not a forecast.

### Workload assumptions

These quantities are declared so the arithmetic can be checked. They are not measurements.

| Driver | Assumed value | Why it is declared |
| --- | --- | --- |
| Active CPU per request | 5 ms, 1 vCPU | Shared across Workers CPU time, Vercel Active CPU, and Lambda Web Functions active vCPU. |
| Vercel and Lambda memory | Charged only during those 5 ms. Vercel 1 GB. Lambda 0.5 GB. | This is a lower bound. Both vendors can bill memory for the whole time an instance stays up, which needs a concurrency measurement this memo does not have. |
| D1 | 20 rows read and 1 row written per request. Storage held at 1 GB. | D1 is SQLite-compatible storage on Cloudflare. It is not Postgres. |
| R2 | 10 GB-month, 0.01 Class A and 0.1 Class B per request | Lands inside, or exactly on, the free tier at every point below. |
| Neon | 0.25 CU always on for 730 hours, plus 1 GB storage | 730 hours and "always on" are assumptions. Scale-to-zero would bill fewer CU-hours. The active-hour measurement is missing. |
| Region | Vercel `iad1`. Lambda examples: US East (N. Virginia), Arm. Cloudflare list rates as published, which are not region-split on the cited pages. | |

### Rates used

| Meter | Rate | Source |
| --- | --- | --- |
| Workers Paid minimum | $5 / month | Workers pricing |
| Workers requests | 10 million included, then $0.30 / million | Workers pricing |
| Workers CPU | 30 million CPU-ms included, then $0.02 / million CPU-ms | Workers pricing |
| D1 rows written | 50 million included, then $1.00 / million | D1 pricing |
| D1 rows read and storage | Inside the included 25 billion reads and 5 GB at every point below | D1 pricing |
| R2 | $0 under the assumptions above, including the exact free-tier boundary at 100 million requests | R2 pricing. One extra Class A operation would round up to another million at $4.50. |
| Vercel Pro | $20 platform fee including $20 usage credit, one seat | Pro plan |
| Vercel Active CPU `iad1` | $0.128 / CPU-hour | Fluid compute pricing |
| Vercel memory `iad1` | $0.0106 / GB-hour | Fluid compute pricing |
| Vercel invocations | $0.60 / million | Fluid compute pricing example |
| Neon Launch compute | $0.106 / CU-hour | Neon plans, updated 2026-12-01 |
| Neon Launch storage | $0.35 / GB-month | Neon plans |
| Lambda Web Functions active vCPU | $0.0000276944 / vCPU-second | [Lambda pricing](https://aws.amazon.com/lambda/pricing/), Web Functions examples, US East (N. Virginia), Arm |
| Lambda Web Functions memory | $0.0000036667 / GB-second | Same examples |
| Lambda Web Functions requests | $0.30 / million | Same examples, which say they exclude the free tier |

The Lambda pricing page also documents Event Functions at $0.20 per million requests and $0.0000166667 per GB-second (x86), with a free tier of 1 million requests and 400,000 GB-seconds. Those are a different meter (memory times wall-clock duration). They are not mixed into the table. The Web Functions rate grid on that page did not come through as a separate table in the fetch; the three Web Functions rates are the ones the official examples state in prose. Treat them as page-backed and re-check against a parsed `AWSLambda` offer file before a decision-grade claim.

Neon at 0.25 CU for 730 hours is `0.25 * 730 * 0.106 + 0.35 = $19.695` per month, constant across the curve.

Vercel usage dollars for `r` requests, under the 5 ms and 1 GB lower bound:

```text
cpu_hours = r * 0.005 / 3600
usage = cpu_hours * 0.128 + r / 1e6 * 0.60 + cpu_hours * 0.0106
bill = 20 + max(0, usage - 20)
```

The $20 credit covers usage until about 25.2 million requests (`20 / 0.792499` million, using the 1-million-request usage of $0.792499). After that, the platform fee and the credit cancel, and the Vercel bill equals usage. The Neon $19.695 is added on top because it is not Vercel usage.

Lambda Web Functions lower bound:

```text
vcpu_seconds = r * 0.005
cost = vcpu_seconds * 0.0000276944 + (0.5 * vcpu_seconds) * 0.0000036667 + r / 1e6 * 0.30
```

Workers:

```text
cpu_ms = r * 5
workers = 5 + max(0, r - 1e7) / 1e6 * 0.30 + max(0, cpu_ms - 3e7) / 1e6 * 0.02
d1 = max(0, r - 5e7) / 1e6 * 1.00
```

Reads stay under 25 billion even at 100 million requests (`100e6 * 20 = 2e9`).

### Results

USD per month. Arithmetic checked with `bc` at `scale=6` for the Vercel, Neon, and Lambda expressions. Cloudflare figures are exact at cent precision from the formulas above.

| Monthly requests | Month on the doubling path | Cloudflare Workers + D1 + R2 | Vercel Pro (`iad1`) + Neon Launch | AWS Lambda Web Functions, compute only |
| --- | ---: | ---: | ---: | ---: |
| 1,000,000 | 1 | 5.00 | 39.70 | 0.45 |
| 8,000,000 | 4 | 5.20 | 39.70 | 3.58 |
| 16,000,000 | 5 | 7.80 | 39.70 | 7.16 |
| 32,000,000 | 6 | 14.20 | 45.06 | 14.32 |
| 64,000,000 | 7 | 41.00 | 70.42 | 28.65 |
| 100,000,000 | — | 91.40 | 98.95 | 44.76 |

Component check at 100 million requests: Workers $41.40 (minimum $5 + $27.00 requests + $9.40 CPU) + D1 writes $50.00. Vercel usage $79.250 + Neon $19.695. Lambda $44.764.

### How to read the curve

Under these assumptions, the stacks do not keep a single ranking.

- From 1 million through 16 million requests, the Cloudflare column is the Workers $5 minimum plus a few cents of CPU overage. D1 and R2 are still inside their included amounts. Vercel plus Neon sits on two floors: the $20 platform fee, because usage is still inside the credit, and $19.695 of assumed always-on Neon.
- Lambda's compute-only column is lower than both at the small end and grows smoothly, because the Web Functions examples used here have no included allotment. That column omits a relational database and omits object storage. It is a lower bound, not a full stack. `AmazonS3` is in the public offer index and was not priced in this table.
- The Vercel credit is exhausted a little above 25 million requests. By 32 million, Vercel usage is on the margin and the column starts to climb.
- At 64 million requests, D1 has crossed 50 million row writes. The extra 14 million writes cost $14, which is why Cloudflare jumps from $14.20 to $41.00 between 32 and 64 million. At 100 million, D1 writes are $50 of the $91.40. The request meter is no longer the expensive Cloudflare term.
- At 100 million, Cloudflare ($91.40) and Vercel plus Neon ($98.95) are close. Lambda compute ($44.76) is still lower and still incomplete.

What would reverse the reading:

- Fewer writes per request. At zero writes, Cloudflare at 100 million is $41.40.
- Neon scale-to-zero. Dropping the always-on compute removes $19.345 and leaves $0.35 of storage, if the missing active-hour measurement is small.
- Instance lifetime. The Lambda page's own Web Functions example bills about 0.49 GB for an environment that stays up all month (`2,592,000` seconds) when traffic is continuous. That memory model is much larger than 5 ms per request. Applying it would raise the Lambda column. The same gap exists for Vercel provisioned memory.
- A sourced AWS database and S3 rate, added only to the Lambda column.
- A region other than `iad1`, or a Workers Enterprise contract, or a GCP Cloud Run price once a keyed catalog read exists.

No recommendation follows from the incomplete Lambda column. The decision-grade output of the later tool is the curve plus the missing inputs, which is the same rule `profitctl.system/v1` already uses when any cost is unknown: show the known part, and leave the total unset.

## Later tool and skill contract

This is a specification. Nothing in this section is implemented.

### Tool

Name the later tool `profitctl_fetch_list_price`. It is read-only. It does not create calculator estimates, billing exports, or cloud resources. It does not read credentials unless a future brief grants a named secret and a spend ceiling. The default mode is the no-credential mode used here.

Input:

| Field | Required | Meaning |
| --- | --- | --- |
| `provider` | yes | `aws`, `azure`, `cloudflare`, `vercel`, `gcp`, `neon` |
| `service` | yes | Offer code or product name (`AWSLambda`, `Functions`, `workers`, `d1`, `r2`) |
| `region` | when the source is regional | `us-east-1`, `eastus`, `iad1` |
| `meter` | yes | The vendor meter the caller wants, in the vendor's words |
| `currency` | yes | `USD` unless the source's USD rule is documented |
| `auth` | yes | `none` or `refused`. `refused` is the only allowed value for Query, Bulk, BCM, GCP Catalog, and account usage APIs until a later brief says otherwise |

Output, one JSON object, `schema_version` `profitctl.price-source/v1`:

| Field | Meaning |
| --- | --- |
| `status` | `ok`, `missing`, `auth_required`, `ambiguous_unit`, `conflict`, or `stale` |
| `meter` | Echo of the request, plus the vendor unit string |
| `currency` | ISO code actually returned |
| `tiers` | `{ "from_unit": number, "usd_per_vendor_unit": number }` |
| `included` | Quantity and period, or null |
| `monthly_minimum_usd` | Number or null |
| `rounding` | Vendor rule in words, or null |
| `source` | Absolute URL, `captured_at`, `publication` or `effective_start` when the source has one, `refresh_owner`, `refresh_cadence`, `stale_after` |
| `confidence` | `low` or `medium` only. Never `high` for a list price |
| `missing` | `{ "question", "source", "owner" }` when `status` is not `ok` |
| `notes` | Exclusions: tax, credits, free tier not applied, primary-meter flag |

Map an `ok` row onto a `profitctl.cost/v1` unit-price `Evidence` with `source.type` `provider_catalog`, `kind` `predicted`, `measurement` `declared`. Leave quantity evidence to telemetry or a user-supplied workload. Leave total-cost evidence to `profitctl_derived` after a local calculation, or to an invoice after the fact. `provider_catalog` is not allowed to own the total.

### Failure

The tool returns a record in every case. It does not substitute `provider_catalog/ai_saas_defaults.yml`.

| Condition | `status` | What the caller does |
| --- | --- | --- |
| HTTP or parse failure on a public URL | `missing` | Keep the cost line unknown. Name the URL as `missing.source`. |
| Provider needs a key or SigV4 and `auth` is `none` | `auth_required` | Same as missing. Do not prompt for a key inside the tool. |
| Two public sources disagree (AWS offer file versus the service pricing page) | `conflict` | Prefer the source the vendor says is charged. For AWS that is the service pricing page. Keep both URLs in `notes`. |
| Unit is `GB` and no conversion is on the row | `ambiguous_unit` | Do not emit `gibibyte`. |
| `stale_after` is before the comparison window | `stale` | `profitctl.cost/v1` already rejects this on a catalog unit price. Surface it before evaluate. |
| Included tier or rounding depends on monthly volume | `ok`, with `tiers` and `included` filled | The curve step, not this tool, applies the tier. A single `usd_per_unit` is the wrong output. |

### Skill step

Add a step to the cost-aware skill, after the agent has named the workload and before `system evaluate`:

1. List the meters the design actually uses. A Workers-versus-Lambda comparison that drops D1 or drops the database is reported as a different cost scope, not as a cheaper design.
2. Call `profitctl_fetch_list_price` once per meter. Persist the JSON beside the scenario.
3. Build one `profitctl.system/v1` graph per design per month of the curve, or a later curve document if the graph cannot hold tiers. Each price assumption cites the fetch record's URL and `captured_at`.
4. If any fetch is not `ok`, evaluate the known lines and leave the design total null. State the smallest measurement that would close it (for this memo: Neon active CU-hours, Vercel and Lambda instance concurrency, and an AWS database plus S3 offer-file extract).
5. Hand the series to a human as a decision. `diff` remains the tool that later compares that forecast with an invoice observation. It does not fetch prices.

Freshness for the skill follows the existing decision-packet rule: refresh official rates every 30 days, and again within 7 days before a decision-grade claim. The AWS index can be refreshed more often because it carries `publicationDate`. GCP's documented bound, once a keyed read exists, is 12 hours. A Cloudflare or Vercel docs capture has no vendor timestamp, so `captured_at` is the fetch time and `stale_after` is the policy date.

### What not to build in that tool

- A call to `CreateBillEstimate` or `CreateWorkloadEstimate` on the agent's own authority.
- A scraper that treats an arbitrary blog or calculator screenshot as `provider_catalog`.
- Silent replacement of a missing price with the 2026-05-29 seeds.
- A claim that D1, Neon, and a future AWS database are the same product. The curve compares mapped workloads and labels the products.

## Confirmed facts

- `profitctl diff` is a root command. It rejects unknown JSON fields (`cmd/cost_diff.go`, `TestCostDiffRejectsUnknownFields`).
- `profitctl.system/v1` evaluates one monthly DAG locally and has no price fetch (`internal/systemmodel/model.go`, `cmd/system.go`).
- The AI SaaS catalog file labels itself as not pricing truth (`provider_catalog/ai_saas_defaults.yml`).
- The AWS service offer index is anonymously readable. Observed publication `2026-12-05T01:37:16Z`, with `AWSLambda` and `AmazonS3` present.
- AWS Query and Bulk APIs require SigV4 and IAM `pricing:*` actions. The public Pricing Calculator documents no API. The BCM Pricing Calculator documents `CreateBillEstimate` and `CreateWorkloadEstimate` and requires an account.
- Azure Retail Prices returned a retail JSON body with no credentials.
- Cloudflare Workers, D1, and R2 rates, Vercel Pro and Fluid rates, and Neon Launch rates cited above were read from the linked official pages on 2026-12-07.
- GCP documents an API key requirement for the Catalog API. No GCP price was fetched.

## Inference

- The Workers $5 seed and the Vercel $20 seed match two published minimums, and the Neon $30 seed does not match Launch. The match is not a reason to trust the seed file. Inference from reading both the file header and the current pages.
- A useful growth model is "re-price the same meters at a larger monthly quantity," because included tiers change the slope. Inference from the allotments on the Cloudflare and Vercel pages plus the one-month limit in `profitctl.system/v1`.
- Lambda Web Functions are the closer public meter to Workers CPU time and Vercel Active CPU than Lambda Event Functions are. Inference from how each page defines the meter. The table uses that choice and states it.

## Conflicts and unknowns

- AWS will charge the service pricing page when it disagrees with a price-list file. This memo uses the Lambda pricing-page examples for that reason, and did not parse the offer file to check them.
- The public calculator has no API. The in-console calculator does. Both statements are in current AWS docs and refer to different products.
- Lambda's pricing page now splits Event Functions, MicroVMs, and Web Functions. Comparing "Lambda" without naming the meter mixes GB-seconds with active vCPU.
- Vercel provisioned memory and Lambda Web Functions memory depend on instance lifetime. The curve's 5 ms memory bound is an assumption, and the Lambda page's always-on example is a different assumption. The true concurrency is unknown.
- Neon CU-hours under scale-to-zero are unknown. The curve uses an always-on 0.25 CU assumption and labels it.
- GCP list prices are unknown in this pass.
- AWS database and S3 prices are unknown in the curve, even though `AmazonS3` is in the index.
- Cloudflare enterprise, Vercel enterprise, AWS committed discounts, and Azure account discounts are unknown from public list rates.
- `GET /billing/rate_plans/{public_key}` might be a machine-readable Cloudflare rate. Its auth rule was not established, so it stays unknown.
- The Azure sample's Standard Functions meters were marked non-primary. Using them as "the" eastus price would be a mistake. They are not in the curve.

## Implications

- Implement price fetch as a source of `provider_catalog` evidence, then let the current evaluator do the arithmetic. Do not add a second cost formula.
- Teach the later curve step about included quantities and monthly minimums before trusting a single marginal rate.
- Keep [INT-356](https://linear.app/intelip/issue/INT-356) blocked on the missing measurements named above if the decision must rank a full stack, including a database, across all three designs.
- A GCP number waits on an authorized API key. An AWS SKU check waits on either a parsed public offer file or an authorized `GetProducts` call. Neither is required to keep this memo's page-backed curve honest, and both are out of this issue.

## Sources

Retrieved 2026-12-07 unless the row names an older publication date.

- AWS Price List Query API: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-price-list-query-api.html
- AWS Price List overview, endpoints, and the marketing-page rule: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/price-changes.html
- AWS Price List Bulk API: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api.html
- AWS offer files, manual download: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api-fetching-price-list-files-manually.html
- Offer index file shape: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/bulk-api-reading-price-list-files.html
- Price List IAM actions: https://docs.aws.amazon.com/service-authorization/latest/reference/list_pricing.html
- Price List endpoints: https://docs.aws.amazon.com/general/latest/gr/billing.html
- GetProducts, including SigV4: https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_pricing_GetProducts.html
- Public offer index (fetched): https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json — `publicationDate` 2026-12-05T01:37:16Z
- Public Pricing Calculator getting started: https://docs.aws.amazon.com/pricing-calculator/latest/userguide/getting-started.html
- In-console Pricing Calculator: https://docs.aws.amazon.com/cost-management/latest/userguide/pricing-calculator.html
- CreateBillEstimate: https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_AWSBCMPricingCalculator_CreateBillEstimate.html
- CreateWorkloadEstimate: https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_AWSBCMPricingCalculator_CreateWorkloadEstimate.html
- Lambda pricing page: https://aws.amazon.com/lambda/pricing/
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Cloudflare billing API: https://developers.cloudflare.com/api/resources/billing/
- Vercel Pro plan: https://vercel.com/docs/plans/pro-plan
- Vercel Fluid compute pricing: https://vercel.com/docs/functions/usage-and-pricing
- Neon plans, last updated 2026-12-01: https://neon.com/docs/introduction/plans
- GCP Cloud Billing Catalog: https://docs.cloud.google.com/billing/v1/how-tos/catalog-api
- GCP services.skus.list: https://docs.cloud.google.com/billing/docs/reference/rest/v1/services.skus/list
- Azure Retail Prices: https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices
- Azure retail sample (fetched): `https://prices.azure.com/api/retail/prices` filtered to Functions, `eastus`, Consumption, execution meters

Repo paths cited above are from this worktree of `IntelIP/ProfitCtl` on the INT-634 branch.
