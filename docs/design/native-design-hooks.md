# Automatic design review in Codex and Claude Code

Ask “Should we move Condere report assembly behind a queue?” In an approved Condere checkout, the hook can look up the prepared `condere-queue` comparison. The host receives its source-qualified summary along with questions about workload, failure recovery, security and cost per successful outcome. It can request a full inline comparison through `profitctl_review_design`.

A billing-email queue and a Redis cache for report assembly are different decisions. For either one, the host gets guidance to evaluate the actual workload using sourced assumptions, or identify the missing measurement. Everyday requests such as listing services and updating tests proceed silently.

## Configure the two clients

Use the Python interpreter of an installed ProfitCtl agent build. Choose owner-controlled locations for the Unix socket, routes and backups. In the commands below, set `agent_python` to that interpreter and `socket_path` to the running design review service's socket. Run from the ProfitCtl checkout when copying the example.

```sh
agent_python="/absolute/path/to/the/installed/venv/bin/python"
socket_path="/absolute/path/to/the/running/design-review.sock"
hook_dir="$HOME/.local/share/profitctl/design-hooks"
mkdir -p -m 700 "$hook_dir"
install -m 600 examples/design/hook-routes.json "$hook_dir/routes.json"
```

Edit `roots` in the copied file to point at the actual project checkout. The prepared profile name must match one on the service. The route file and its directory must belong to the current user and permit writes only from that user. An empty `routes` list enables generic reviews everywhere.

| Route field | How it affects matching |
| --- | --- |
| `profile` | A service profile slug such as `condere-queue`. |
| `project` | A project name matched as a complete term, ignoring case. |
| `roots` | Absolute, approved directories. The hook process and the event's reported working directory must both fall under the same root. |
| `workloads` | Names for this particular workload, such as `report assembly` and `assemble reports`. A matching workload and a proposed change must appear together. |
| `topics` | Names for that change, such as `queue` or `message broker`. An existing or rejected queue does not qualify as the proposal. |
| `infer_project` | Optional and false by default. Set true for a dedicated project root to allow “Should we put report assembly behind a queue?” A shared directory requires an explicit project name. |

The outer document has integer `version` 1 and a `routes` array. Pricing requires one matching profile. Ambiguous scopes, routes without workload terms, mismatched projects, and a service outage all leave the host with generic guidance. Keep workload terms as specific as the economic model. Use separate records for dedicated and shared roots.

```sh
"$agent_python" -I -m profitctl_agent.design_hook_config install \
  --codex-config "$HOME/.codex/hooks.json" \
  --claude-config "$HOME/.claude/settings.json" \
  --python "$agent_python" --socket "$socket_path" \
  --routes "$hook_dir/routes.json" --backup-dir "$hook_dir/backups"
```

The installer appends one `UserPromptSubmit` command handler per client and removes the `Stop` handler that earlier releases installed. It preserves existing hooks, checks for concurrent edits, and prints the private backup folder when it changes settings. Use the same arguments for a repeat installation or uninstallation. In Codex, use `/hooks` to review and trust the new definition. Claude Code also lists them under `/hooks`. Start fresh client sessions after changing the configuration. [Codex hooks](https://developers.openai.com/codex/hooks/) · [Claude Code hooks](https://code.claude.com/docs/en/hooks)

```sh
"$agent_python" -I -m profitctl_agent.design_hook_config uninstall \
  --codex-config "$HOME/.codex/hooks.json" \
  --claude-config "$HOME/.claude/settings.json" \
  --python "$agent_python" --socket "$socket_path" \
  --routes "$hook_dir/routes.json" --backup-dir "$hook_dir/backups"
```

Uninstallation restores the original file when it still matches the installed version. If settings have evolved, it removes matching ProfitCtl handlers and preserves later changes. An operator-edited ProfitCtl handler requires inspection.

## Hook behavior

`UserPromptSubmit` classifies the current prompt locally and can return `additionalContext`. It advises at most once per session for each topic: one prepared profile, or generic guidance. It ignores prompts that carry agent or harness envelopes, such as subagent hand-backs, task notifications and system reminders, because no person proposed them. It never blocks or extends a turn, and it ignores `Stop` and all other events. Set `PROFITCTL_DESIGN_HOOK=off` for unattended runs; the review then belongs in the plan step instead.

The hook reads up to 64 KiB from stdin. It ignores unsupported events and oversized inputs. It passes only the fixed review action and an owner-configured profile slug to the local socket, with a one-second request timeout. It evaluates text in memory, ignores transcript paths, and stores no prompt or transcript. To remember what it already advised, it creates an empty file under `hook-state/` beside the routes file, named by a hash of the session ID and topic; once more than 256 accumulate, those older than 12 hours are removed. It also keeps tallies as `hook-state/count-<outcome>` files whose size in bytes is the count: `prompt`, `envelope`, `off`, `repeat`, `advised-generic` and `advised-profile`. Run `wc -c hook-state/count-*` to see how often the hook speaks relative to prompts seen.

Claude Code and Codex receive the guidance through `UserPromptSubmit`. The Antigravity CLI can receive it too: register the same command as a `PreInvocation` handler in `~/.gemini/config/hooks.json`. The hook reads the person's latest prompt from `lastUserInput`, uses `conversationId` as the session, and answers with an injected system message. Because `PreInvocation` runs before every model call, the `prompt` tally counts model calls rather than prompts for Antigravity. Grok Build reads Claude hook files but discards the context a prompt hook returns, so it gets no guidance from this hook. Unattended factory runs set `PROFITCTL_DESIGN_HOOK=off` in every client, so the design review for those runs belongs in the plan step, where the `system-design-review` skill applies the same questions. For upgrades, point client configuration at a stable `current` link to the active installation, so a new build changes one link instead of every client's settings. The local service summary is bounded to 1,400 characters. Isolated Python mode keeps project files and `PYTHONPATH` out of module resolution. The hook has a two-second internal deadline and a four-second native command limit.
