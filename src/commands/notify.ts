/**
 * 评审清单追踪器 - 升级通知命令
 * 显示所有待升级节点列表，手动触发升级通知生成，输出升级内容草稿
 */

import { Command } from 'commander';
import { ConfigLoader } from '../config';
import { ChecklistEngine } from '../engine';
import { ChecklistNode, EscalationNotice } from '../model';
import * as fs from 'fs';
import * as path from 'path';

/** 加载清单数据 */
async function loadChecklist(config: ConfigLoader) {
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

  // 无现有清单时，尝试从默认模板加载
  // 直接将模板文件内容作为清单加载（模板文件结构等同于 ReviewChecklist）
  const template = await config.getDefaultChecklist();
  if (template) {
    // 模板可能以 meta + rootNodes 形式，或直接是 ReviewChecklist 形式
    if ('meta' in template && 'rootNodes' in template) {
      // ChecklistTemplate 格式（meta + rootNodes）
      return {
        id: template.meta.id,
        name: template.meta.name,
        description: template.meta.description,
        version: template.meta.version,
        nodes: flattenNodes(template.rootNodes),
        rootNodes: template.rootNodes,
        createdAt: template.meta.createdAt,
        updatedAt: template.meta.updatedAt,
        status: 'active',
        tags: template.meta.tags
      };
    } else {
      // 直接是 ReviewChecklist 格式
      return {
        id: (template as any).id,
        name: (template as any).name,
        description: (template as any).description,
        version: (template as any).version,
        nodes: flattenNodes((template as any).rootNodes || (template as any).nodes || []),
        rootNodes: (template as any).rootNodes || (template as any).nodes || [],
        createdAt: (template as any).created_at || (template as any).createdAt,
        updatedAt: (template as any).updated_at || (template as any).updatedAt,
        status: 'active',
        tags: (template as any).tags || []
      };
    }
  }

  return null;
}

/**
 * 将模板的根节点平铺为节点数组（用于引擎计算）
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
 * 获取所有可升级节点（已超时但未完成的节点）
 */
export function listEscalateableNodes(engine: ChecklistEngine): ChecklistNode[] {
  return engine.getOverdueNodes();
}

/**
 * 生成升级通知内容
 */
export function generateEscalationNotice(engine: ChecklistEngine): EscalationNotice[] {
  return engine.triggerEscalation();
}

/**
 * 显示升级通知详情
 */
export function displayNotice(notice: EscalationNotice): void {
  const now = new Date();
  const deadline = new Date(notice.deadline);
  const overdueMs = now.getTime() - deadline.getTime();
  const overdueDays = Math.floor(overdueMs / (1000 * 60 * 60 * 24));

  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║         升级通知详情                ║');
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
  console.log(`  📌 节点名称：${notice.nodeName}`);
  console.log(`  👤 责任人：${notice.owner}`);
  console.log(`  📅 截止时间：${notice.deadline}`);
  console.log(`  ⚠️  超时天数：${notice.overdueDays} 天`);
  console.log('');

  // 根据超时天数显示不同级别
  if (notice.type === 'critical' || overdueDays >= 7) {
    console.log('  🔴 级别：【紧急】');
    console.log('  📝 通知内容：');
    console.log(`     ${notice.message}`);
    console.log('');
    console.log('  💡 建议操作：');
    console.log(`     ${notice.suggestedAction}`);
  } else if (notice.type === 'escalation' || overdueDays >= 3) {
    console.log('  🟡 级别：【警告】');
    console.log('  📝 通知内容：');
    console.log(`     ${notice.message}`);
    console.log('');
    console.log('  💡 建议操作：');
    console.log(`     ${notice.suggestedAction}`);
  } else {
    console.log('  🟢 级别：【提醒】');
    console.log('  📝 通知内容：');
    console.log(`     ${notice.message}`);
    console.log('');
    console.log('  💡 建议操作：');
    console.log(`     ${notice.suggestedAction}`);
  }

  console.log('');
  console.log(`  ⏰ 通知生成时间：${new Date(notice.createdAt).toLocaleString('zh-CN')}`);
  console.log('  ───────────────────────────────────────');
}

/**
 * 显示摘要信息
 */
function displaySummary(notices: EscalationNotice[]): void {
  const critical = notices.filter(n => n.type === 'critical').length;
  const warning = notices.filter(n => n.type === 'warning').length;
  const normal = notices.filter(n => n.type !== 'critical' && n.type !== 'warning').length;

  console.log('\n  ╭─────────────────────────────────╮');
  console.log('  │     📊 升级通知摘要            │');
  console.log('  ╰─────────────────────────────────╯');
  console.log('');
  console.log(`  📋 待升级节点总数：${notices.length}`);
  console.log('');

  if (critical > 0) {
    console.log(`  🔴 紧急：${critical} 个`);
  }
  if (warning > 0) {
    console.log(`  🟡 警告：${warning} 个`);
  }
  if (normal > 0) {
    console.log(`  🟢 提醒：${normal} 个`);
  }

  console.log('');
}

/**
 * 创建 notify 子命令
 */
export function createNotifyCommand(): Command {
  const notifyCmd = new Command('notify');
  notifyCmd
    .description('显示待升级节点列表，手动触发升级通知生成')
    .alias('n')
    .option('-c, --config <path>', '指定配置文件路径')
    .option('-l, --list', '仅显示可升级节点列表')
    .option('-d, --detail <nodeId>', '显示指定节点升级详情')
    .option('--no-summary', '不显示摘要信息')
    .action(async (options) => {
      try {
        const config = new ConfigLoader();
        await config.loadConfig(options.config);

        const checklist = await loadChecklist(config);
        if (!checklist) {
          console.error('\n❌ 未找到清单数据，请先创建或导入清单\n');
          process.exit(1);
        }

        const engine = new ChecklistEngine(checklist, {
          enableEscalation: config.getConfig().enableEscalation
        });

        // 检测超时节点
        engine.checkTimeouts();

        // 获取可升级节点
        const overdueNodes = listEscalateableNodes(engine);

        console.log('\n\x1b[1m🔔 升级通知中心\x1b[0m\n');
        console.log(`  清单名称：${checklist.name}`);
        console.log(`  检查时间：${new Date().toLocaleString('zh-CN')}`);

        if (overdueNodes.length === 0) {
          console.log('\n  ✅ 暂无超时节点，所有节点进度正常\n');
          return;
        }

        console.log(`\n  ⚠️  发现 ${overdueNodes.length} 个超时节点\n`);

        // 显示摘要
        if (options.summary !== false) {
          const notices = generateEscalationNotice(engine);
          displaySummary(notices);
        }

        // 如果指定了详情节点
        if (options.detail) {
          const node = overdueNodes.find(n => n.id === options.detail);
          if (node) {
            const notice = engine.buildEscalationMessage(node, {
              ruleId: 'manual',
              nodeId: node.id,
              condition: 'overdue' as any,
              type: 'warning' as any,
              message: `${node.name} 已超时，请尽快处理`,
              enabled: true
            });
            displayNotice(notice);
          } else {
            console.error(`\n❌ 未找到节点: ${options.detail}\n`);
          }
          return;
        }

        // 如果只显示列表
        if (options.list) {
          console.log('  超时节点列表：\n');
          for (const node of overdueNodes) {
            const days = Math.floor(
              (Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24)
            );
            const levelIcon = days >= 7 ? '🔴' : days >= 3 ? '🟡' : '🟢';
            console.log(`  ${levelIcon} [${node.id}] ${node.name}`);
            console.log(`       责任人：${node.owner} | 超时：${days} 天`);
          }
          console.log('');
          return;
        }

        // 默认：显示每个节点的升级详情
        for (const node of overdueNodes) {
          const days = Math.floor(
            (Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24)
          );
          const levelIcon = days >= 7 ? '🔴' : days >= 3 ? '🟡' : '🟢';
          console.log(`\n  ${levelIcon} 节点：${node.name}`);

          // 生成通知
          const notice = engine.buildEscalationMessage(node, {
            ruleId: 'auto-escalation',
            nodeId: node.id,
            condition: 'overdue' as any,
            type: days >= 7 ? 'critical' : days >= 3 ? 'warning' : 'warning' as any,
            message: `${node.name} 已超时 ${days} 天（责任人：${node.owner}）`,
            enabled: true
          });

          displayNotice(notice);
        }

      } catch (error) {
        console.error(`\n\x1b[31m错误：${error instanceof Error ? error.message : String(error)}\x1b[0m\n`);
        process.exit(1);
      }
    });

  return notifyCmd;
}