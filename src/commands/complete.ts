/**
 * 评审清单追踪器 - 标记完成命令
 * 根据节点 ID 或路径标记节点为完成，记录完成时间和完成人
 */

import { Command } from 'commander';
import { ConfigLoader } from '../config';
import { ChecklistStatus, ChecklistNode, ReviewChecklist } from '../model';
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
      console.warn('⚠️  加载已有清单失败');
    }
  }

  throw new Error('未找到清单文件，请先创建或导入清单');
}

/** 保存清单数据 */
function saveChecklist(config: ConfigLoader, checklist: ReviewChecklist): void {
  const dataDir = config.getConfig().dataDir;
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const checklistPath = path.join(dataDir, 'current-checklist.json');
  checklist.updatedAt = new Date().toISOString();
  fs.writeFileSync(checklistPath, JSON.stringify(checklist, null, 2), 'utf-8');
}

/**
 * 查找节点（支持 ID 和路径）
 */
function findNodeById(nodes: ChecklistNode[], nodeId: string): ChecklistNode | null {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }
    if (node.children && node.children.length > 0) {
      const found = findNodeById(node.children, nodeId);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

/**
 * 标记节点为完成
 */
function markNodeComplete(checklist: ReviewChecklist, nodeId: string, completedBy?: string): boolean {
  const node = findNodeById(checklist.nodes, nodeId);
  if (!node) {
    return false;
  }

  node.status = ChecklistStatus.COMPLETED;
  node.completedAt = new Date().toISOString();
  if (completedBy) {
    node.completedBy = completedBy;
  }

  return true;
}

/**
 * 更新子节点状态（如果父节点完成，子节点可能也需要相应处理）
 */
function updateChildNodes(node: ChecklistNode): void {
  if (node.children && node.children.length > 0) {
    // 递归检查子节点状态
    for (const child of node.children) {
      updateChildNodes(child);
    }
  }
}

/**
 * 记录完成操作日志
 */
function recordCompletion(node: ChecklistNode, completedBy?: string): void {
  const now = new Date().toISOString();
  console.log(`\n✅ 节点 "${node.name}" 已标记为完成`);
  console.log(`   完成时间：${new Date(now).toLocaleString('zh-CN')}`);
  if (completedBy) {
    console.log(`   完成人：${completedBy}`);
  }
  if (node.deadline) {
    const deadline = new Date(node.deadline);
    const completedTime = new Date(now);
    if (completedTime > deadline) {
      const overdueDays = Math.floor((completedTime.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));
      console.log(`   ⚠️  注意：此节点已超时 ${overdueDays} 天才完成`);
    }
  }
}

/**
 * 递归查找节点（辅助函数）
 */
function findNodeInTree(nodes: ChecklistNode[], nodeId: string): ChecklistNode | null {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }
    if (node.children && node.children.length > 0) {
      const found = findNodeInTree(node.children, nodeId);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

/**
 * 创建 complete 命令
 */
export function createCompleteCommand(): Command {
  const command = new Command('complete');
  command
    .description('标记节点为已完成')
    .argument('<nodeId>', '节点 ID')
    .option('-b, --by <name>', '完成人姓名')
    .option('-c, --config <path>', '指定配置文件路径')
    .action(async (nodeId, options) => {
      try {
        const config = new ConfigLoader();
        await config.loadConfig(options.config);
        let checklist = loadChecklist(config);

        // 查找节点
        const node = findNodeInTree(checklist.nodes, nodeId);
        if (!node) {
          console.error(`\n\x1b[31m错误：未找到节点 ${nodeId}\x1b[0m\n`);
          process.exit(1);
        }

        if (node.status === ChecklistStatus.COMPLETED) {
          console.log(`\nℹ️  节点 "${node.name}" 已经是完成状态\n`);
          return;
        }

        if (node.status === ChecklistStatus.SKIPPED) {
          console.log(`\n⚠️  节点 "${node.name}" 已跳过，无法标记为完成\n`);
          return;
        }

        // 标记完成
        node.status = ChecklistStatus.COMPLETED;
        node.completedAt = new Date().toISOString();
        if (options.by) {
          node.completedBy = options.by;
        }

        // 更新子节点
        updateChildNodes(node);

        // 记录完成
        recordCompletion(node, options.by);

        // 保存清单
        checklist.updatedAt = new Date().toISOString();
        saveChecklist(config, checklist);

        console.log('');
      } catch (error) {
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return command;
}

export { loadChecklist, saveChecklist, findNodeById, markNodeComplete, updateChildNodes, recordCompletion };