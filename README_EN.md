# Level Review Materials Progress Tracker

A progress tracking tool for level review and inspection material preparation — decomposes complex multi-department collaboration tasks into checklist nodes, automatically tracks completion status, and escalates overdue items, outputting structured progress reports.

## Features

- **Checklist Management**: Decomposes review material preparation into tree-structured task nodes
- **Progress Tracking**: Automatically calculates completion rate and displays status distribution
- **Overdue Alerts**: Automatically detects overdue nodes and triggers escalation notifications
- **Multi-Department Signing**: Supports collaborative tracking with multiple responsible parties
- **Template System**: Built-in templates for level review, inspection, and annual audit
- **Rich CLI**: Colorful terminal output with Chinese-friendly interface

## Quick Start

```bash
# View help
npm run cli -- --help

# View checklist
npm run cli -- view

# Show progress
npm run cli -- progress

# Create new checklist from template
npm run cli -- template --import level-review

# Mark node as complete
npm run cli -- complete <node-id>
```

## Project Structure

```
review-checklist-tracker/
├── src/
│   ├── index.ts          # CLI main entry
│   ├── model.ts          # Data model
│   ├── config.ts         # Configuration loading
│   ├── engine.ts         # Progress tracking engine
│   ├── formatter.ts      # Output formatting
│   ├── i18n.ts           # Internationalization support
│   ├── error.ts          # Error handling
│   ├── storage.ts        # Data persistence
│   ├── validator.ts      # Configuration validation
│   └── commands/         # CLI subcommands
│       ├── view.ts
│       ├── complete.ts
│       ├── template.ts
│       ├── notify.ts
│       ├── report.ts
│       ├── progress.ts
│       ├── add.ts
│       ├── edit.ts
│       └── delete.ts
├── data/
│   └── templates/        # Checklist templates
│       ├── level-review-template.json
│       ├── inspection-template.json
│       └── annual-audit-template.json
└── tests/                # Unit tests
```

## Tech Stack

- TypeScript + Node.js
- commander.js (CLI framework)
- Rich (colorful terminal output)
- js-yaml (configuration parsing)
- Luxon (date handling)

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
