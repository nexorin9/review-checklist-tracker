/**
 * 评审清单追踪器 - 报告导出命令
 * 导出 Markdown/JSON/Text 格式进度报告
 */

import { Command } from 'commander';
import { ConfigLoader } from '../config';
import { ChecklistEngine } from '../engine';
import { ReviewChecklist } from '../model';
import * as fs from 'fs';
import * as path from 'path';

/** 报告格式类型 */
export type ReportFormat = 'markdown' | 'json' | 'text';

/** 加载清单数据 */
function loadChecklist(config: ConfigLoader): ReviewChecklist {
  const dataDir = config.getConfig().dataDir;
  const checklistPath = path.join(dataDir, 'current-checklist.json');

  if (fs.existsSync(checklistPath)) {
    try {
      const content = fs.readFileSync(checklistPath, 'utf-8');
      return JSON.parse(content);
    } catch {
      console.warn('⚠️  加载已有清单失败，使用默认清单');
    }
  }

  return createDefaultChecklist();
}

/** 创建默认清单 */
function createDefaultChecklist(): ReviewChecklist {
  const now = new Date().toISOString();
  return {
    id: 'default-checklist',
    name: '等级评审材料准备',
    description: '医院等级评审材料准备工作清单',
    version: '1.0.0',
    nodes: [],
    rootNodes: [],
    createdAt: now,
    updatedAt: now,
    status: 'active',
    tags: ['等级评审', '飞检', '材料准备']
  };
}

/**
 * 生成 Markdown 格式报告
 */
function generateMarkdownReport(engine: ChecklistEngine): string {
  return engine.generateMarkdownReport({ includeOverdue: true, includeCriticalPath: true });
}

/**
 * 生成 JSON 格式报告
 */
function generateJSONReport(engine: ChecklistEngine): string {
  return engine.generateJSONReport({ includeOverdue: true, includeCriticalPath: true });
}

/**
 * 生成 Text 格式报告
 */
function generateTextReport(engine: ChecklistEngine): string {
  const progress = engine.calculateProgress();
  const overdueNodes = engine.getOverdueNodes();
  const statusDist = engine.getStatusDistribution();

  let text = '='.repeat(50) + '\n';
  text += '等级评审材料准备 - 进度报告\n';
  text += '='.repeat(50) + '\n\n';

  text += '【完成度】\n';
  text += `  ${progress.completionRate}% (${progress.completed}/${progress.total} 个节点)\n\n`;

  text += '【状态分布】\n';
  for (const dist of statusDist) {
    const labels: Record<string, string> = {
      'pending': '待处理',
      'in_progress': '进行中',
      'completed': '已完成',
      'skipped': '已跳过'
    };
    text += `  ${labels[dist.status] || dist.status}: ${dist.count} (${dist.percentage}%)\n`;
  }
  text += '\n';

  if (overdueNodes.length > 0) {
    text += `【超时节点】(${overdueNodes.length})\n`;
    for (const node of overdueNodes) {
      const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
      text += `  - ${node.name} | 责任人: ${node.owner} | 超时 ${days} 天\n`;
    }
    text += '\n';
  }

  text += '【建议】\n';
  if (overdueNodes.length > 0) {
    text += `  1. 您有 ${overdueNodes.length} 个超时节点需要处理\n`;
  }
  if (progress.completionRate < 30) {
    text += '  2. 进度偏低，建议加快关键节点推进\n';
  } else if (progress.completionRate < 60) {
    text += '  2. 进度正常，请持续关注超时风险节点\n';
  } else {
    text += '  2. 进度良好，保持当前节奏\n';
  }

  return text;
}

/**
 * 输出报告到文件或 stdout
 */
function outputReport(report: string, outputPath?: string): void {
  if (outputPath) {
    fs.writeFileSync(outputPath, report, 'utf-8');
    console.log(`\n✅ 报告已导出到：${outputPath}\n`);
  } else {
    console.log('\n' + report);
  }
}

/**
 * 创建 report 命令
 */
export function createReportCommand(): Command {
  const command = new Command('report');
  command
    .description('导出进度报告')
    .option('-o, --output <path>', '输出文件路径（默认 stdout）')
    .option('-f, --format <type>', '报告格式: markdown|json|text', 'markdown')
    .action(async function(this: Command, options) {
      try {
        // Get merged options from parent (Commander 11 bug: subcommand option default shadows passed -f value)
        const parentOpts = this.parent ? this.parent.opts() : {};
        const mergedOpts = { ...options, ...parentOpts };

        const config = new ConfigLoader();
        await config.loadConfig(mergedOpts.config);
        const checklist = loadChecklist(config);
        const engine = new ChecklistEngine(checklist, {
          enableEscalation: config.getConfig().enableEscalation
        });

        // 确定报告格式（优先使用传入的选项，否则用父级选项）
        const format = (mergedOpts.format || options.format || 'markdown') as ReportFormat;
        let report: string;

        switch (format) {
          case 'json':
            report = generateJSONReport(engine);
            break;
          case 'text':
            report = generateTextReport(engine);
            break;
          case 'markdown':
          default:
            report = generateMarkdownReport(engine);
            break;
        }

        outputReport(report, mergedOpts.output || options.output);
      } catch (error) {
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return command;
}

export { loadChecklist, createDefaultChecklist, generateMarkdownReport, generateJSONReport, generateTextReport, outputReport };