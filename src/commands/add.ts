/**
 * 评审清单追踪器 - 添加节点命令
 * 在指定父节点下添加新任务节点，设置节点名称/截止时间/负责人
 * 支持交互式添加流程
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import { ConfigLoader } from '../config';
import { ChecklistNode, ChecklistStatus, ReviewChecklist } from '../model';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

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
 * 获取所有节点（平铺）
 */
function flattenNodes(nodes: ChecklistNode[]): ChecklistNode[] {
  const result: ChecklistNode[] = [];
  for (const node of nodes) {
    result.push(node);
    if (node.children && node.children.length > 0) {
      result.push(...flattenNodes(node.children));
    }
  }
  return result;
}

/**
 * 验证节点数据
 */
function validateNode(name: string, deadline?: string): string | null {
  if (!name || name.trim().length === 0) {
    return '节点名称不能为空';
  }
  if (name.trim().length > 200) {
    return '节点名称不能超过200字符';
  }
  if (deadline) {
    const deadlineDate = new Date(deadline);
    if (isNaN(deadlineDate.getTime())) {
      return '截止时间格式不正确，请使用 ISO 8601 格式（如 2026-06-01）';
    }
  }
  return null;
}

/**
 * 创建新节点
 */
function createNode(
  name: string,
  owner: string,
  deadline: string,
  description: string = ''
): ChecklistNode {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    description,
    owner,
    deadline,
    status: ChecklistStatus.PENDING,
    attachments: [],
    children: [],
    escalated: false,
    createdAt: now,
    updatedAt: now,
    order: Date.now()
  };
}

/**
 * 添加节点到清单
 */
function addNodeToChecklist(checklist: ReviewChecklist, node: ChecklistNode, parentId?: string): boolean {
  if (!parentId) {
    checklist.rootNodes.push(node);
    checklist.nodes.push(node);
    return true;
  }

  const parent = findNodeById(checklist.nodes, parentId);
  if (parent) {
    if (!parent.children) {
      parent.children = [];
    }
    parent.children.push(node);
    checklist.nodes.push(node);
    return true;
  }

  return false;
}

/**
 * 显示添加成功信息
 */
function displayAddSuccess(node: ChecklistNode, parentName?: string): void {
  console.log('\n✅ 节点添加成功！');
  console.log(`   节点名称：${node.name}`);
  console.log(`   截止时间：${node.deadline ? new Date(node.deadline).toLocaleDateString('zh-CN') : '未设置'}`);
  console.log(`   责任人：${node.owner || '未分配'}`);
  if (parentName) {
    console.log(`   父节点：${parentName}`);
  }
  console.log(`   节点ID：${node.id}`);
}

/**
 * 显示节点列表供选择父节点
 */
function displayNodeList(nodes: ChecklistNode[], indent: string = ''): void {
  for (const node of nodes) {
    console.log(`${indent}- ${node.name} (ID: ${node.id})`);
    if (node.children && node.children.length > 0) {
      displayNodeList(node.children, indent + '  ');
    }
  }
}

/**
 * 交互式选择父节点
 */
async function interactiveSelectParent(checklist: ReviewChecklist): Promise<string | null> {
  const choices: Array<{ name: string; value: string }> = [
    { name: '(作为根节点)', value: '' }
  ];

  function addNodeChoices(nodes: ChecklistNode[], prefix: string = ''): void {
    for (const node of nodes) {
      choices.push({
        name: `${prefix}${node.name} (ID: ${node.id.substring(0, 8)}...)`,
        value: node.id
      });
      if (node.children && node.children.length > 0) {
        addNodeChoices(node.children, prefix + '  ');
      }
    }
  }

  addNodeChoices(checklist.rootNodes);

  const { parentId } = await inquirer.prompt([
    {
      type: 'list',
      name: 'parentId',
      message: '选择父节点（直接回车作为根节点）：',
      choices
    }
  ]);

  return parentId || null;
}

/**
 * 交互式输入节点信息
 */
async function interactiveInputNode(): Promise<{
  name: string;
  owner: string;
  deadline: string;
  description: string;
}> {
  const { name } = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: '输入节点名称：',
      validate: (value: string) => {
        if (!value || value.trim().length === 0) {
          return '节点名称不能为空';
        }
        if (value.trim().length > 200) {
          return '节点名称不能超过200字符';
        }
        return true;
      }
    }
  ]);

  const { owner } = await inquirer.prompt([
    {
      type: 'input',
      name: 'owner',
      message: '输入责任人（直接回车跳过）：',
      default: ''
    }
  ]);

  const { deadline } = await inquirer.prompt([
    {
      type: 'input',
      name: 'deadline',
      message: '输入截止时间（YYYY-MM-DD，直接回车跳过）：',
      default: ''
    }
  ]);

  const { description } = await inquirer.prompt([
    {
      type: 'input',
      name: 'description',
      message: '输入节点描述（直接回车跳过）：',
      default: ''
    }
  ]);

  return { name, owner, deadline, description };
}

/**
 * 创建 add 命令
 */
export function createAddCommand(): Command {
  const command = new Command('add');
  command
    .description('添加新节点到清单')
    .argument('<name>', '节点名称')
    .option('-d, --deadline <date>', '截止时间（ISO 8601 格式，如 2026-06-01）')
    .option('-o, --owner <name>', '责任人')
    .option('-p, --parent <nodeId>', '父节点 ID')
    .option('-c, --config <path>', '指定配置文件路径')
    .option('--list', '列出所有可用的父节点')
    .option('-i, --interactive', '交互式添加节点')
    .action(async (name, options) => {
      try {
        const config = new ConfigLoader();
        await config.loadConfig(options.config);
        let checklist = loadChecklist(config);

        // 如果使用 --list 选项，显示所有节点并退出
        if (options.list) {
          console.log('\n📋 可用的父节点：\n');
          if (checklist.rootNodes.length === 0) {
            console.log('  暂无节点，请先创建根节点');
          } else {
            displayNodeList(checklist.rootNodes);
          }
          console.log('');
          return;
        }

        // 如果使用交互模式
        if (options.interactive) {
          // 先选择父节点
          const parentId = await interactiveSelectParent(checklist);
          let parentNodeName: string | undefined;

          if (parentId) {
            const parent = findNodeById(checklist.nodes, parentId);
            parentNodeName = parent?.name;
          }

          // 交互式输入节点信息
          const nodeInfo = await interactiveInputNode();

          // 验证节点数据
          const validationError = validateNode(nodeInfo.name, nodeInfo.deadline);
          if (validationError) {
            console.error(`\n\x1b[31m错误：${validationError}\x1b[0m\n`);
            process.exit(1);
          }

          // 创建新节点
          const newNode = createNode(
            nodeInfo.name,
            nodeInfo.owner,
            nodeInfo.deadline,
            nodeInfo.description
          );

          // 添加到清单
          const success = addNodeToChecklist(checklist, newNode, parentId || undefined);
          if (!success) {
            console.error(`\n\x1b[31m错误：添加节点失败\x1b[0m\n`);
            process.exit(1);
          }

          // 保存清单
          saveChecklist(config, checklist);

          // 显示成功信息
          displayAddSuccess(newNode, parentNodeName);
          console.log('');
          return;
        }

        // 非交互模式
        // 验证节点数据
        const validationError = validateNode(name, options.deadline);
        if (validationError) {
          console.error(`\n\x1b[31m错误：${validationError}\x1b[0m\n`);
          process.exit(1);
        }

        // 验证父节点是否存在
        let parentNodeName: string | undefined;
        if (options.parent) {
          const parent = findNodeById(checklist.nodes, options.parent);
          if (!parent) {
            console.error(`\n\x1b[31m错误：未找到父节点 ${options.parent}\x1b[0m\n`);
            console.log('使用 --list 选项查看所有可用节点');
            process.exit(1);
          }
          parentNodeName = parent.name;
        }

        // 创建新节点
        const newNode = createNode(
          name,
          options.owner || '',
          options.deadline || '',
          ''
        );

        // 添加到清单
        const success = addNodeToChecklist(checklist, newNode, options.parent);
        if (!success) {
          console.error(`\n\x1b[31m错误：添加节点失败\x1b[0m\n`);
          process.exit(1);
        }

        // 保存清单
        saveChecklist(config, checklist);

        // 显示成功信息
        displayAddSuccess(newNode, parentNodeName);
        console.log('');
      } catch (error) {
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return command;
}

export { loadChecklist, saveChecklist, findNodeById, flattenNodes, validateNode, createNode, addNodeToChecklist };