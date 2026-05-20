/**
 * 评审清单追踪器 - 删除节点命令
 * 删除节点及其子节点（二次确认），支持软删除（标记为 skipped）
 */

import { Command } from 'commander';
import { ConfigLoader } from '../config';
import { ChecklistNode, ChecklistStatus, ReviewChecklist } from '../model';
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
      throw new Error('⚠️  加载已有清单失败');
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
 * 查找节点（递归）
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
 * 获取所有节点ID（包含子节点）
 */
function getAllNodeIds(node: ChecklistNode): string[] {
  const ids = [node.id];
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      ids.push(...getAllNodeIds(child));
    }
  }
  return ids;
}

/**
 * 获取节点路径名称
 */
function getNodePath(nodes: ChecklistNode[], nodeId: string, pathParts: string[] = []): string[] | null {
  for (const node of nodes) {
    const currentPath = [...pathParts, node.name];
    if (node.id === nodeId) {
      return currentPath;
    }
    if (node.children && node.children.length > 0) {
      const found = getNodePath(node.children, nodeId, currentPath);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

/**
 * 显示节点信息
 */
function displayNodeInfo(node: ChecklistNode): void {
  console.log('\n📋 将删除的节点信息：');
  console.log(`   节点名称：${node.name}`);
  console.log(`   节点ID：${node.id}`);
  console.log(`   状态：${node.status}`);
  console.log(`   责任人：${node.owner || '未分配'}`);
  console.log(`   截止时间：${node.deadline ? new Date(node.deadline).toLocaleDateString('zh-CN') : '未设置'}`);

  if (node.children && node.children.length > 0) {
    const childCount = getAllNodeIds(node).length - 1;
    console.log(`   子节点数：${childCount}`);
  }

  const nodePath = getNodePath(
    loadChecklist(new ConfigLoader()).rootNodes,
    node.id
  );
  if (nodePath) {
    console.log(`   路径：${nodePath.join(' > ')}`);
  }
}

/**
 * 确认删除提示
 */
async function confirmDelete(node: ChecklistNode): Promise<boolean> {
  const nodeName = node.name.length > 30 ? node.name.substring(0, 30) + '...' : node.name;

  return new Promise<boolean>((resolve) => {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    console.log(`\n⚠️  确认删除节点 "${nodeName}" 吗？`);
    console.log('   此操作不可撤销（子节点也将被删除）');
    console.log('\n请输入 "yes" 确认删除，或 "no" 取消：');

    rl.on('line', (input: string) => {
      rl.close();
      const answer = input.trim().toLowerCase();
      if (answer === 'yes' || answer === '是' || answer === 'y') {
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

/**
 * 移除节点（从父节点的 children 中移除）
 */
function removeNodeFromParent(nodes: ChecklistNode[], nodeId: string): boolean {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.id === nodeId) {
      nodes.splice(i, 1);
      return true;
    }
    if (node.children && node.children.length > 0) {
      if (removeNodeFromParent(node.children, nodeId)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 从平铺 nodes 数组中移除节点
 */
function removeNodeFromFlatList(nodes: ChecklistNode[], nodeId: string): boolean {
  const index = nodes.findIndex(n => n.id === nodeId);
  if (index !== -1) {
    nodes.splice(index, 1);
    return true;
  }
  return false;
}

/**
 * 移除节点及其子节点
 */
function removeNode(checklist: ReviewChecklist, nodeId: string): boolean {
  // 从根节点中移除
  if (removeNodeFromParent(checklist.rootNodes, nodeId)) {
    // 从平铺列表中移除（包含该节点及其所有子节点）
    const node = findNodeById(checklist.nodes, nodeId);
    if (node) {
      const allIds = getAllNodeIds(node);
      for (const id of allIds) {
        removeNodeFromFlatList(checklist.nodes, id);
      }
    }
    return true;
  }
  return false;
}

/**
 * 软删除节点（标记为 skipped）
 */
function softDeleteNode(checklist: ReviewChecklist, nodeId: string): boolean {
  const node = findNodeById(checklist.nodes, nodeId);
  if (!node) {
    return false;
  }

  node.status = ChecklistStatus.SKIPPED;
  node.updatedAt = new Date().toISOString();

  // 递归软删除子节点
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      softDeleteNode(checklist, child.id);
    }
  }

  return true;
}

/**
 * 显示删除成功信息
 */
function displayDeleteSuccess(node: ChecklistNode, softDelete: boolean = false): void {
  if (softDelete) {
    console.log('\n🔗 节点已标记为已跳过（软删除）');
    console.log(`   节点名称：${node.name}`);
    console.log(`   节点ID：${node.id}`);
  } else {
    console.log('\n🗑️  节点已删除');
    console.log(`   节点名称：${node.name}`);
    console.log(`   节点ID：${node.id}`);

    if (node.children && node.children.length > 0) {
      const childCount = getAllNodeIds(node).length - 1;
      console.log(`   已删除子节点数：${childCount}`);
    }
  }
}

/**
 * 显示取消删除信息
 */
function displayCancelDelete(): void {
  console.log('\n❌ 删除操作已取消\n');
}

/**
 * 创建 delete 命令
 */
export function createDeleteCommand(): Command {
  const command = new Command('delete');
  command
    .description('删除节点及其子节点（二次确认），支持软删除（标记为 skipped）')
    .argument('<nodeId>', '要删除的节点 ID')
    .option('-s, --soft', '软删除（仅标记为已跳过，不实际删除）')
    .option('-c, --config <path>', '指定配置文件路径')
    .option('-f, --force', '跳过确认直接删除（谨慎使用）')
    .action(async (nodeId, options) => {
      try {
        const config = new ConfigLoader();
        await config.loadConfig(options.config);
        let checklist = loadChecklist(config);

        // 查找节点
        const node = findNodeById(checklist.nodes, nodeId);
        if (!node) {
          console.error(`\n\x1b[31m错误：未找到节点 ${nodeId}\x1b[0m\n`);
          process.exit(1);
        }

        // 显示节点信息
        displayNodeInfo(node);

        // 软删除模式
        if (options.soft) {
          const success = softDeleteNode(checklist, nodeId);
          if (success) {
            saveChecklist(config, checklist);
            displayDeleteSuccess(node, true);
          } else {
            console.error(`\n\x1b[31m错误：软删除节点失败\x1b[0m\n`);
            process.exit(1);
          }
          return;
        }

        // 确认删除（除非使用 --force）
        if (!options.force) {
          const confirmed = await confirmDelete(node);
          if (!confirmed) {
            displayCancelDelete();
            return;
          }
        } else {
          console.log('\n⚠️  使用 --force 跳过确认，直接删除\n');
        }

        // 执行删除
        const success = removeNode(checklist, nodeId);
        if (success) {
          saveChecklist(config, checklist);
          displayDeleteSuccess(node, false);
        } else {
          console.error(`\n\x1b[31m错误：删除节点失败\x1b[0m\n`);
          process.exit(1);
        }
      } catch (error) {
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return command;
}

export { loadChecklist, saveChecklist, findNodeById, getAllNodeIds, getNodePath, confirmDelete, removeNode, softDeleteNode };