# 等级评审材料进度追踪器

等级评审/飞检材料准备进度追踪工具——将复杂的多部门协作任务分解为清单节点，自动追踪完成度，超时自动升级，输出清单化进度报告。

## 功能特性

- **清单化管理**：将评审材料准备分解为树形任务节点
- **进度追踪**：自动计算完成度，显示各状态分布
- **超时预警**：自动检测超时节点并触发升级通知
- **多部门会签**：支持多责任人协同追踪
- **模板系统**：内置等级评审/飞检/年度检模板
- **Rich CLI**：彩色终端输出，中文友好界面

## 快速开始

```bash
# 查看帮助
npm run cli -- --help

# 查看清单
npm run cli -- view

# 显示进度
npm run cli -- progress

# 使用模板创建新清单
npm run cli -- template --import level-review

# 标记节点完成
npm run cli -- complete <节点ID>
```

## 项目结构

```
review-checklist-tracker/
├── src/
│   ├── index.ts          # CLI 主入口
│   ├── model.ts          # 数据模型
│   ├── config.ts         # 配置加载
│   ├── engine.ts         # 进度追踪引擎
│   ├── formatter.ts      # 格式化输出
│   ├── i18n.ts           # 中文化支持
│   ├── error.ts          # 错误处理
│   ├── storage.ts        # 数据持久化
│   ├── validator.ts      # 配置验证
│   └── commands/         # CLI 子命令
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
│   └── templates/        # 清单模板
│       ├── level-review-template.json
│       ├── inspection-template.json
│       └── annual-audit-template.json
└── tests/                # 单元测试
```

## 技术栈

- TypeScript + Node.js
- commander.js (CLI 框架)
- Rich (彩色终端输出)
- js-yaml (配置解析)
- Luxon (日期处理)

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |