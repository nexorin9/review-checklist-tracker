/**
 * 评审清单追踪器 - CLI 主入口
 * 注册全局参数和子命令，输出 Rich 彩色帮助信息
 */

import { Command } from 'commander';
import { ConfigLoader } from './config';
import { ChecklistEngine } from './engine';
import { ReviewChecklist } from './model';
import { createCompleteCommand } from './commands/complete';
import { createTemplateCommand } from './commands/template';
import { createNotifyCommand } from './commands/notify';
import { createAddCommand } from './commands/add';
import { createEditCommand } from './commands/edit';
import { createDeleteCommand } from './commands/delete';
import { createProgressCommand } from './commands/progress';
import { createReportCommand } from './commands/report';
import * as fs from 'fs';
import * as path from 'path';

/** 版本信息 */
const VERSION = '1.0.0';

/** 默认清单数据（用于无模板时） */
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

/** 创建主命令 */
export function createCommand(): Command {
  const program = new Command();

  // 全局参数
  program
    .name('rct')
    .description('等级评审材料进度追踪器 — 将等级评审/飞检材料准备按时间轴分解为任务节点，自动追踪完成度，超时自动升级，输出清单化进度报告')
    .version(VERSION)
    .option('-c, --config <path>', '指定配置文件路径')
    .option('-f, --format <type>', '输出格式: text|markdown|json', 'text')
    .option('--no-color', '禁用彩色输出')
    .option('--lang <lang>', '语言: zh-CN|en-US', 'zh-CN');

  // 注册子命令
  program
    .command('view')
    .description('查看清单概览和节点树形结构')
    .action(async () => {
      const config = new ConfigLoader();
      await config.loadConfig(program.opts().config);
      const checklist = loadChecklist(config);
      const engine = new ChecklistEngine(checklist, { enableEscalation: config.getConfig().enableEscalation });

      console.log('\n\x1b[1m📋 清单概览\x1b[0m\n');
      console.log(`  名称：${checklist.name}`);
      console.log(`  描述：${checklist.description}`);
      console.log(`  状态：${checklist.status}`);
      console.log(`  创建时间：${new Date(checklist.createdAt).toLocaleString('zh-CN')}`);
      console.log(`  更新时间：${new Date(checklist.updatedAt).toLocaleString('zh-CN')}`);

      const progress = engine.calculateProgress();
      console.log(`\n\x1b[1m📊 进度统计\x1b[0m\n`);
      console.log(`  总节点数：${progress.total}`);
      console.log(`  已完成：${progress.completed}`);
      console.log(`  进行中：${progress.inProgress}`);
      console.log(`  待处理：${progress.pending}`);
      console.log(`  已跳过：${progress.skipped}`);
      console.log(`  超时节点：${progress.overdue}`);
      console.log(`  完成率：${progress.completionRate}%`);

      const overdueNodes = engine.getOverdueNodes();
      if (overdueNodes.length > 0) {
        console.log(`\n\x1b[31m⚠️  超时节点告警\x1b[0m\n`);
        for (const node of overdueNodes) {
          const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
          console.log(`  - ${node.name} | 责任人：${node.owner} | 超时 ${days} 天`);
        }
      }

      console.log('');
    });

  program.addCommand(createReportCommand());
  program.addCommand(createCompleteCommand());
  program.addCommand(createTemplateCommand());
  program.addCommand(createNotifyCommand());
  program.addCommand(createAddCommand());
  program.addCommand(createEditCommand());
  program.addCommand(createDeleteCommand());
  program.addCommand(createProgressCommand());

  program
    .command('notify')
    .description('显示待升级节点列表')
    .action(async () => {
      const config = new ConfigLoader();
      await config.loadConfig(program.opts().config);
      const checklist = loadChecklist(config);
      const engine = new ChecklistEngine(checklist, { enableEscalation: config.getConfig().enableEscalation });

      const overdueNodes = engine.getOverdueNodes();

      console.log('\n\x1b[1m🔔 升级通知\x1b[0m\n');
      if (overdueNodes.length === 0) {
        console.log('  暂无超时节点');
      } else {
        for (const node of overdueNodes) {
          const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
          console.log(`\n  节点：${node.name}`);
          console.log(`  责任人：${node.owner}`);
          console.log(`  截止时间：${node.deadline}`);
          console.log(`  超时天数：${days} 天`);
          if (days >= 7) {
            console.log(`  建议：【紧急】请立即处理或联系责任人协调！`);
          } else if (days >= 3) {
            console.log(`  建议：【警告】建议提醒责任人尽快完成。`);
          } else {
            console.log(`  建议：请关注进度`);
          }
        }
      }
      console.log('');
    });

  return program;
}

/** 主入口 */
export async function main(): Promise<void> {
  const program = createCommand();
  await program.parseAsync(process.argv);
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

// 导出便捷函数
export { ConfigLoader } from './config';
export { ChecklistEngine } from './engine';