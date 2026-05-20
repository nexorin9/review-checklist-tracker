/**
 * 评审清单追踪器 - 进度详情命令
 * 显示完成度百分比条、各状态节点数量分布、关键路径节点预计完成时间
 */

import { Command } from 'commander';
import { ConfigLoader } from '../config';
import { ChecklistEngine } from '../engine';
import { ChecklistStatus, ReviewChecklist } from '../model';
import * as fs from 'fs';
import * as path from 'path';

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
 * 渲染进度条（ASCII 风格）
 */
function renderProgressBar(completionRate: number, barLength: number = 30): string {
  const filled = Math.round((completionRate / 100) * barLength);
  const empty = barLength - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  return `[${bar}] ${completionRate.toFixed(1)}%`;
}

/**
 * 渲染状态分布（带颜色）
 */
function renderStatusDistribution(statusDist: Array<{ status: ChecklistStatus; count: number; percentage: number }>, total: number): string {
  if (total === 0) {
    return '  暂无节点数据';
  }

  const statusConfig: Record<ChecklistStatus, { icon: string; label: string; color: string }> = {
    [ChecklistStatus.PENDING]: { icon: '⏳', label: '待处理', color: '\x1b[90m' },    // 灰色
    [ChecklistStatus.IN_PROGRESS]: { icon: '🔄', label: '进行中', color: '\x1b[33m' }, // 黄色
    [ChecklistStatus.COMPLETED]: { icon: '✅', label: '已完成', color: '\x1b[32m' },  // 绿色
    [ChecklistStatus.SKIPPED]: { icon: '➖', label: '已跳过', color: '\x1b[90m' }     // 灰色
  };

  let output = '  状态分布：\n';

  for (const dist of statusDist) {
    const config = statusConfig[dist.status];
    const barFilled = Math.round((dist.count / total) * 20);
    const bar = '█'.repeat(barFilled) + '░'.repeat(20 - barFilled);
    output += `    ${config.color}${config.icon} ${config.label.padEnd(6)}\x1b[0m ${String(dist.count).padStart(3)} ${bar} ${dist.percentage.toFixed(1)}%\n`;
  }

  return output;
}

/**
 * 渲染关键路径节点
 */
function renderCriticalPath(criticalPath: Array<{ node: any; earliestStart: string; earliestFinish: string; latestStart: string; latestFinish: string; slack: number }>): string {
  if (criticalPath.length === 0) {
    return '  暂无关键路径数据';
  }

  let output = '  关键路径（最晚完成链）：\n';

  for (let i = 0; i < criticalPath.length; i++) {
    const cpn = criticalPath[i];
    const node = cpn.node;
    const arrow = i === 0 ? '▶' : '→';
    const deadline = node.deadline ? new Date(node.deadline).toLocaleDateString('zh-CN') : '未设置';
    const isOverdue = node.deadline && new Date(node.deadline) < new Date() && node.status !== ChecklistStatus.COMPLETED;
    const overdueMarker = isOverdue ? ' \x1b[31m⚠️ 超时\x1b[0m' : '';

    output += `    ${arrow} ${node.name}\n`;
    output += `      截止时间：${deadline}${overdueMarker}\n`;
    output += `      状态：${node.status} | 责任人：${node.owner || '未分配'}\n`;

    if (i < criticalPath.length - 1) {
      output += '\n';
    }
  }

  // 计算关键路径总时长
  if (criticalPath.length > 0) {
    const firstDeadline = criticalPath[0].node.deadline;
    const lastDeadline = criticalPath[criticalPath.length - 1].node.deadline;
    if (firstDeadline && lastDeadline) {
      const start = new Date(firstDeadline);
      const end = new Date(lastDeadline);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      output += `\n    📅 关键路径预计总时长：约 ${days} 天`;
    }
  }

  return output;
}

/**
 * 创建 progress 命令
 */
export function createProgressCommand(): Command {
  const command = new Command('progress');
  command
    .description('显示完成度百分比条、状态分布和关键路径')
    .option('--no-bar', '不显示进度条')
    .option('--no-dist', '不显示状态分布')
    .option('--no-path', '不显示关键路径')
    .action(async (options) => {
      const config = new ConfigLoader();
      await config.loadConfig();
      const checklist = loadChecklist(config);
      const engine = new ChecklistEngine(checklist, {
        enableEscalation: config.getConfig().enableEscalation
      });

      const progress = engine.calculateProgress();
      const statusDist = engine.getStatusDistribution();
      const criticalPath = engine.getCriticalPath();

      console.log('\n\x1b[1m📈 进度详情\x1b[0m\n');

      // 进度条
      if (options.bar !== false) {
        console.log('  完成度：');
        console.log(`  ${renderProgressBar(progress.completionRate)}`);
        console.log('');
      }

      // 状态分布
      if (options.dist !== false) {
        console.log(renderStatusDistribution(statusDist, progress.total));
        console.log('');
      }

      // 关键路径
      if (options.path !== false) {
        console.log('\x1b[1m🔑 关键路径\x1b[0m\n');
        console.log(renderCriticalPath(criticalPath));
        console.log('');
      }

      // 汇总信息
      console.log('\x1b[1m📊 汇总\x1b[0m\n');
      console.log(`  总节点数：${progress.total}`);
      console.log(`  已完成：${progress.completed}`);
      console.log(`  超时节点：${progress.overdue}`);
      if (progress.total > 0) {
        console.log(`  当前效率：${progress.completionRate.toFixed(1)}%`);
      }
      console.log('');
    });

  return command;
}

export { loadChecklist, renderProgressBar, renderStatusDistribution, renderCriticalPath };