// Package skills carries the agent skill inside the CLI, so every install
// method can add it without a second download.
package skills

import "embed"

// Name is the folder an agent client looks for.
const Name = "profitctl-cost-aware"

// Files are listed one by one to keep scratch files in a checkout out of releases.
//
//go:embed profitctl-cost-aware/SKILL.md
//go:embed profitctl-cost-aware/agents/openai.yaml
//go:embed profitctl-cost-aware/scripts/run_profitctl_scenarios.py
//go:embed profitctl-cost-aware/references/templates/cloud-run-ai-saas.yml
//go:embed profitctl-cost-aware/references/templates/cloudflare-workers-ai-saas.yml
//go:embed profitctl-cost-aware/references/templates/vercel-ai-saas.yml
var Files embed.FS
