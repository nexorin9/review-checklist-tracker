/**
 * 评审清单追踪器 - 查看清单命令
 * 显示清单概览、节点树形结构、超时告警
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
 * 渲染节点树形结构
 */
function renderChecklistTree(nodes: any[], indent: string = '', isLast: boolean = true): string {
  let output = '';

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const currentIndent = indent + (isLast ? '    ' : '│   ');

    // 状态图标
    let statusIcon = '';
    switch (node.status) {
      case ChecklistStatus.COMPLETED:
        statusIcon = '✅';
        break;
      case ChecklistStatus.IN_PROGRESS:
        statusIcon = '🔄';
        break;
      case ChecklistStatus.PENDING:
        statusIcon = '⏳';
        break;
      case ChecklistStatus.SKIPPED:
        statusIcon = '➖';
        break;
      default:
        statusIcon = '❓';
    }

    // 超时告警
    const isOverdue = new Date(node.deadline) < new Date() && node.status !== ChecklistStatus.COMPLETED;
    const overdueMarker = isOverdue ? ' ⚠️' : '';

    // 构建节点行
    const deadlineStr = node.deadline ? new Date(node.deadline).toLocaleDateString('zh-CN') : '无截止';
    const connector = isLast ? '└── ' : '├── ';
    output += `${indent}${connector}${statusIcon} ${node.name}${overdueMarker}\n`;
    output += `${currentIndent}📅 截止: ${deadlineStr}\n`;
    output += `${currentIndent}👤 责任人: ${node.owner || '未分配'}\n`;
    output += `${currentIndent}📝 状态: ${node.status}\n`;

    // 递归渲染子节点
    if (node.children && node.children.length > 0) {
      output += renderChecklistTree(node.children, currentIndent, true);
    }
  }

  return output;
}

/**
 * 渲染节点行（简化版，用于列表显示）
 */
function renderNodeRow(node: any, index: number): string {
  const statusIconMap: Record<string, string> = {
    'completed': '✅',
    'in_progress': '🔄',
    'pending': '⏳',
    'skipped': '➖'
  };

  const statusValue = typeof node.status === 'string' ? node.status : node.status.value;
  const icon = statusIconMap[statusValue] || '❓';

  const isOverdue = new Date(node.deadline) < new Date() && statusValue !== ChecklistStatus.COMPLETED;
  const overdueMarker = isOverdue ? ' ⚠️ 超时' : '';
  const deadlineStr = node.deadline ? new Date(node.deadline).toLocaleDateString('zh-CN') : '无';

  return `  ${icon} [${index + 1}] ${node.name}${overdueMarker}
      截止: ${deadlineStr} | 责任人: ${node.owner || '未分配'}`;
}

/**
 * 渲染超时告警
 */
function renderOverdueAlert(overdueNodes: any[]): string {
  if (overdueNodes.length === 0) {
    return '  ✅ 暂无超时节点';
  }

  let output = `  ⚠️  发现 ${overdueNodes.length} 个超时节点：\n\n`;

  for (const node of overdueNodes) {
    const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
    output += `    🔴 ${node.name}\n`;
    output += `       责任人：${node.owner} | 超时 ${days} 天\n\n`;
  }

  return output;
}

/**
 * 创建 view 命令
 */
export function createViewCommand(): Command {
  const command = new Command('view');
  command
    .description('查看清单概览和节点树形结构')
    .option('-t, --tree', '以树形结构显示所有节点')
    .option('-l, --list', '以列表形式显示节点（默认）')
    .action(async (options) => {
      const config = new ConfigLoader();
      await config.loadConfig();
      const checklist = loadChecklist(config);
      const engine = new ChecklistEngine(checklist, {
        enableEscalation: config.getConfig().enableEscalation
      });

      // 渲染清单概览
      console.log('\n\x1b[1m📋 清单概览\x1b[0m\n');
      console.log(`  名称：${checklist.name}`);
      console.log(`  描述：${checklist.description}`);
      console.log(`  状态：${checklist.status}`);
      console.log(`  创建时间：${new Date(checklist.createdAt).toLocaleString('zh-CN')}`);
      console.log(`  更新时间：${new Date(checklist.updatedAt).toLocaleString('zh-CN')}`);

      // 渲染进度统计
      const progress = engine.calculateProgress();
      console.log(`\n\x1b[1m📊 进度统计\x1b[0m\n`);
      console.log(`  总节点数：${progress.total}`);
      console.log(`  已完成：${progress.completed}`);
      console.log(`  进行中：${progress.inProgress}`);
      console.log(`  待处理：${progress.pending}`);
      console.log(`  已跳过：${progress.skipped}`);
      console.log(`  超时节点：${progress.overdue}`);
      console.log(`  完成率：${progress.completionRate}%`);

      // 渲染超时告警
      const overdueNodes = engine.getOverdueNodes();
      if (overdueNodes.length > 0) {
        console.log(`\n\x1b[31m⚠️  超时节点告警\x1b[0m\n`);
        console.log(renderOverdueAlert(overdueNodes));
      }

      // 渲染节点列表或树形结构
      if (options.tree) {
        console.log('\n\x1b[1m🌳 节点树形结构\x1b[0m\n');
        if (checklist.rootNodes && checklist.rootNodes.length > 0) {
          console.log(renderChecklistTree(checklist.rootNodes));
        } else if (checklist.nodes && checklist.nodes.length > 0) {
          console.log(renderChecklistTree(checklist.nodes));
        } else {
          console.log('  暂无节点数据');
        }
      } else {
        console.log('\n\x1b[1m📝 节点列表\x1b[0m\n');
        if (checklist.nodes && checklist.nodes.length > 0) {
          checklist.nodes.forEach((node, idx) => {
            console.log(renderNodeRow(node, idx));
            console.log('');
          });
        } else {
          console.log('  暂无节点数据');
        }
      }

      console.log('');
    });

  return command;
}

export { loadChecklist, createDefaultChecklist };