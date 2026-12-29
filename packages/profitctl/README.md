# ProfitCtl

Know your AI costs before you ship. ProfitCtl is a free command-line tool that compares product, pricing and infrastructure choices and shows whether each one still leaves enough margin. It runs on your machine and needs no account or API key.

```bash
npm install -g profitctl    # or: pnpm add -g profitctl / bun add -g profitctl
profitctl --help
```

Add the skill to Codex and Claude Code:

```bash
profitctl skill install
```

npm downloads only the program for your platform: macOS and Linux on arm64 or x64. The launcher needs Node.js 18 or later. On Windows, use the [release ZIP](https://github.com/IntelIP/ProfitCtl/releases).

Documentation: <https://profitctl.com/docs/>

## Work from source

```bash
cd packages/profitctl
npm run build:native
node bin/profitctl.js --help
```
