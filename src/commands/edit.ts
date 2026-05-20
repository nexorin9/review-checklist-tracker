/**
 * 评审清单追踪器 - 编辑节点命令
 * 编辑已有节点（名称/截止时间/负责人/状态），交互式修改
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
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
 * 更新节点
 */
function updateNode(node: ChecklistNode, updates: Partial<ChecklistNode>): ChecklistNode {
  const now = new Date().toISOString();
  return {
    ...node,
    ...updates,
    updatedAt: now
  };
}

/**
 * inquirer 交互式提示
 */
async function inquirerPrompts(node: ChecklistNode): Promise<Partial<ChecklistNode>> {
  const statusChoices = [
    { name: '待处理', value: ChecklistStatus.PENDING },
    { name: '进行中', value: ChecklistStatus.IN_PROGRESS },
    { name: '已完成', value: ChecklistStatus.COMPLETED },
    { name: '已跳过', value: ChecklistStatus.SKIPPED }
  ];

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: '节点名称:',
      default: node.name,
      validate: (input: string) => {
        if (input.trim().length === 0) return '节点名称不能为空';
        if (input.trim().length > 200) return '节点名称不能超过200字符';
        return true;
      }
    },
    {
      type: 'input',
      name: 'description',
      message: '节点描述:',
      default: node.description
    },
    {
      type: 'input',
      name: 'owner',
      message: '责任人:',
      default: node.owner
    },
    {
      type: 'input',
      name: 'deadline',
      message: '截止时间 (YYYY-MM-DD):',
      default: node.deadline ? node.deadline.split('T')[0] : '',
      validate: (input: string) => {
        if (!input) return true; // 允许空
        const date = new Date(input);
        if (isNaN(date.getTime())) return '请输入有效的日期格式 (YYYY-MM-DD)';
        return true;
      }
    },
    {
      type: 'list',
      name: 'status',
      message: '状态:',
      choices: statusChoices,
      default: node.status
    },
    {
      type: 'input',
      name: 'notes',
      message: '备注:',
      default: node.notes || ''
    }
  ]);

  const updates: Partial<ChecklistNode> = {
    name: answers.name.trim(),
    description: answers.description.trim(),
    owner: answers.owner.trim(),
    deadline: answers.deadline ? new Date(answers.deadline).toISOString() : '',
    status: answers.status,
    notes: answers.notes.trim() || undefined
  };

  return updates;
}

/**
 * 创建 edit 命令
 */
export function createEditCommand(): Command {
  const command = new Command('edit');
  command
    .description('编辑已有节点')
    .argument('<nodeId>', '节点 ID')
    .option('-n, --name <name>', '节点名称')
    .option('-d, --deadline <date>', '截止时间（YYYY-MM-DD）')
    .option('-o, --owner <owner>', '责任人')
    .option('-s, --status <status>', '状态 (pending/in_progress/completed/skipped)')
    .option('-c, --config <path>', '指定配置文件路径')
    .action(async (nodeId, options) => {
      try {
        const config = new ConfigLoader();
        await config.loadConfig(options.config);
        let checklist = loadChecklist(config);

        // 查找节点
        const node = findNodeById(checklist.nodes, nodeId);
        if (!node) {
          console.error(`\n\x1b[31m错误：未找到节点 ${nodeId}\x1b[0m\n`);
          console.log('使用 view 命令查看所有节点');
          process.exit(1);
        }

        // 如果没有传入任何选项，使用交互式编辑
        const hasDirectOptions = options.name || options.deadline || options.owner || options.status;

        let updates: Partial<ChecklistNode>;

        if (hasDirectOptions) {
          // 命令行直接参数
          updates = {};
          if (options.name) updates.name = options.name.trim();
          if (options.deadline) {
            const deadlineDate = new Date(options.deadline);
            if (isNaN(deadlineDate.getTime())) {
              console.error('\n\x1b[31m错误：无效的日期格式\x1b[0m\n');
              process.exit(1);
            }
            updates.deadline = deadlineDate.toISOString();
          }
          if (options.owner) updates.owner = options.owner.trim();
          if (options.status) {
            const validStatuses = Object.values(ChecklistStatus);
            if (!validStatuses.includes(options.status as ChecklistStatus)) {
              console.error(`\n\x1b[31m错误：无效的状态值。可选值: ${validStatuses.join(', ')}\x1b[0m\n`);
              process.exit(1);
            }
            updates.status = options.status as ChecklistStatus;
          }
        } else {
          // 交互式编辑
          console.log(`\n📝 编辑节点: ${node.name}\n`);
          updates = await inquirerPrompts(node);
        }

        // 更新节点
        const updatedNode = updateNode(node, updates);

        // 同步更新根节点和子节点中的引用
        const updateNodeInTree = (nodes: ChecklistNode[]): boolean => {
          for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].id === nodeId) {
              nodes[i] = updatedNode;
              return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
              if (updateNodeInTree(nodes[i].children)) {
                return true;
              }
            }
          }
          return false;
        };

        // 更新平铺列表中的引用
        const flatNodeIndex = checklist.nodes.findIndex(n => n.id === nodeId);
        if (flatNodeIndex !== -1) {
          checklist.nodes[flatNodeIndex] = updatedNode;
        }

        // 更新树形结构中的引用
        updateNodeInTree(checklist.rootNodes);

        // 保存清单
        saveChecklist(config, checklist);

        // 显示成功信息
        console.log('\n✅ 节点更新成功！');
        console.log(`   节点名称：${updatedNode.name}`);
        console.log(`   截止时间：${updatedNode.deadline ? new Date(updatedNode.deadline).toLocaleDateString('zh-CN') : '未设置'}`);
        console.log(`   责任人：${updatedNode.owner || '未分配'}`);
        console.log(`   状态：${updatedNode.status}`);
        console.log('');

      } catch (error) {
        if (error instanceof Error && error.message.includes('inquirer')) {
          console.log('\n⚠️  操作已取消\n');
          process.exit(0);
        }
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return command;
}

export { loadChecklist, saveChecklist, findNodeById, flattenNodes, updateNode, inquirerPrompts };