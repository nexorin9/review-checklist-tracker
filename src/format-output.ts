/**
 * 评审清单追踪器 - 输出格式化工厂
 * 根据全局 --format 参数控制输出格式（text/markdown/json）
 */

import { ReviewChecklist, ChecklistNode, ProgressStats } from './model';

/** 输出格式类型 */
export type OutputFormat = 'text' | 'markdown' | 'json';

/** 通用输出接口 */
export interface FormattedOutput {
  format: OutputFormat;
  content: string;
}

/**
 * 格式化进度统计为指定格式
 */
function formatProgressOutput(
  progress: ProgressStats,
  format: OutputFormat
): string {
  if (format === 'json') {
    return JSON.stringify({
      type: 'progress',
      data: progress
    }, null, 2);
  }

  if (format === 'markdown') {
    return `## 进度统计

- 总节点数：${progress.total}
- 已完成：${progress.completed}
- 进行中：${progress.inProgress}
- 待处理：${progress.pending}
- 已跳过：${progress.skipped}
- 超时节点：${progress.overdue}
- 完成率：${progress.completionRate}%
`;
  }

  // text format
  return [
    '📊 进度统计',
    `  总节点数：${progress.total}`,
    `  已完成：${progress.completed}`,
    `  进行中：${progress.inProgress}`,
    `  待处理：${progress.pending}`,
    `  已跳过：${progress.skipped}`,
    `  超时节点：${progress.overdue}`,
    `  完成率：${progress.completionRate}%`
  ].join('\n');
}

/**
 * 格式化节点列表为指定格式
 */
function formatNodesOutput(
  nodes: ChecklistNode[],
  format: OutputFormat,
  title: string = '节点列表'
): string {
  if (format === 'json') {
    return JSON.stringify({
      type: 'nodes',
      data: nodes
    }, null, 2);
  }

  if (format === 'markdown') {
    const lines = [`## ${title}`, ''];
    for (const node of nodes) {
      lines.push(`- **${node.name}** (${node.status})`);
      if (node.owner) {
        lines.push(`  - 责任人：${node.owner}`);
      }
      if (node.deadline) {
        lines.push(`  - 截止时间：${node.deadline}`);
      }
    }
    return lines.join('\n');
  }

  // text format
  const lines = [title, ''];
  for (const node of nodes) {
    lines.push(`• ${node.name} [${node.status}]`);
    if (node.owner) {
      lines.push(`  责任人：${node.owner}`);
    }
    if (node.deadline) {
      lines.push(`  截止时间：${node.deadline}`);
    }
  }
  return lines.join('\n');
}

/**
 * 格式化清单概览为指定格式
 */
function formatChecklistOutput(
  checklist: ReviewChecklist,
  format: OutputFormat
): string {
  if (format === 'json') {
    return JSON.stringify({
      type: 'checklist',
      data: {
        id: checklist.id,
        name: checklist.name,
        description: checklist.description,
        status: checklist.status,
        createdAt: checklist.createdAt,
        updatedAt: checklist.updatedAt,
        nodeCount: checklist.nodes.length
      }
    }, null, 2);
  }

  if (format === 'markdown') {
    return `## ${checklist.name}

${checklist.description}

- 状态：${checklist.status}
- 创建时间：${checklist.createdAt}
- 更新时间：${checklist.updatedAt}
- 节点总数：${checklist.nodes.length}
`;
  }

  // text format
  return [
    `📋 ${checklist.name}`,
    checklist.description,
    '',
    `  状态：${checklist.status}`,
    `  创建时间：${checklist.createdAt}`,
    `  更新时间：${checklist.updatedAt}`,
    `  节点总数：${checklist.nodes.length}`
  ].join('\n');
}

/**
 * 格式化超节点告警为指定格式
 */
function formatOverdueOutput(
  nodes: ChecklistNode[],
  format: OutputFormat
): string {
  if (format === 'json') {
    return JSON.stringify({
      type: 'overdue',
      data: nodes.map(n => ({
        id: n.id,
        name: n.name,
        owner: n.owner,
        deadline: n.deadline
      }))
    }, null, 2);
  }

  if (format === 'markdown') {
    const lines = ['## 超时节点告警', ''];
    for (const node of nodes) {
      const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
      lines.push(`- **${node.name}** - 超时 ${days} 天`);
      if (node.owner) {
        lines.push(`  - 责任人：${node.owner}`);
      }
    }
    return lines.join('\n');
  }

  // text format
  const lines = ['⚠️  超时节点告警', ''];
  for (const node of nodes) {
    const days = Math.floor((Date.now() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
    lines.push(`🔴 ${node.name} | 超时 ${days} 天 | 责任人：${node.owner || '未分配'}`);
  }
  return lines.join('\n');
}

/**
 * 输出格式化工厂方法
 */
export function formatOutput(
  data: unknown,
  format: OutputFormat,
  options?: {
    title?: string;
    type?: 'progress' | 'nodes' | 'checklist' | 'overdue' | 'custom';
  }
): string {
  const outputFormat = format || 'text';

  if (outputFormat === 'json') {
    if (typeof data === 'object' && data !== null) {
      return JSON.stringify(data, null, 2);
    }
    return JSON.stringify({ data }, null, 2);
  }

  // 对于 text 和 markdown，使用类型推断
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;

    if (obj.type === 'progress' || (obj.total !== undefined && obj.completed !== undefined)) {
      return formatProgressOutput(data as unknown as ProgressStats, outputFormat);
    }

    if (obj.type === 'nodes' || Array.isArray(obj.data)) {
      return formatNodesOutput(data as unknown as ChecklistNode[], outputFormat, options?.title || '节点列表');
    }

    if (obj.type === 'checklist' || (obj.name !== undefined && obj.nodes !== undefined)) {
      return formatChecklistOutput(data as unknown as ReviewChecklist, outputFormat);
    }

    if (obj.type === 'overdue' || Array.isArray(obj)) {
      return formatOverdueOutput(data as unknown as ChecklistNode[], outputFormat);
    }
  }

  // 默认：如果无法识别类型，直接输出 JSON 或文本形式
  if (outputFormat === 'markdown') {
    return `## 输出\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;
  }

  return String(data);
}

/**
 * 获取输出格式对应的 MIME 类型
 */
export function getMimeType(format: OutputFormat): string {
  switch (format) {
    case 'json':
      return 'application/json';
    case 'markdown':
      return 'text/markdown';
    case 'text':
    default:
      return 'text/plain';
  }
}

/**
 * 获取输出格式对应的文件扩展名
 */
export function getFileExtension(format: OutputFormat): string {
  switch (format) {
    case 'json':
      return 'json';
    case 'markdown':
      return 'md';
    case 'text':
    default:
      return 'txt';
  }
}

/**
 * 判断输出格式是否为纯文本
 */
export function isTextFormat(format: OutputFormat): boolean {
  return format === 'text';
}

/**
 * 判断输出格式是否为富文本格式
 */
export function isRichFormat(format: OutputFormat): boolean {
  return format === 'text'; // 未来可扩展为带 ANSI 颜色码的文本
}

export {
  formatProgressOutput,
  formatNodesOutput,
  formatChecklistOutput,
  formatOverdueOutput
};