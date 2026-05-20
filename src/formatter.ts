/**
 * 评审清单追踪器 - 格式化输出
 * 统一的 Rich 彩色输出格式：状态标签、截止时间、进度条、节点树形结构
 */

import { ChecklistNode, ChecklistStatus } from './model';
import { DateTime } from 'luxon';

/**
 * 状态标签颜色映射
 */
const STATUS_COLORS: Record<ChecklistStatus, string> = {
  [ChecklistStatus.PENDING]: 'gray',
  [ChecklistStatus.IN_PROGRESS]: 'yellow',
  [ChecklistStatus.COMPLETED]: 'green',
  [ChecklistStatus.SKIPPED]: 'dim'
};

/**
 * 状态标签文本映射
 */
const STATUS_LABELS: Record<ChecklistStatus, string> = {
  [ChecklistStatus.PENDING]: '待处理',
  [ChecklistStatus.IN_PROGRESS]: '进行中',
  [ChecklistStatus.COMPLETED]: '已完成',
  [ChecklistStatus.SKIPPED]: '已跳过'
};

/**
 * 状态 emoji 映射
 */
const STATUS_EMOJI: Record<ChecklistStatus, string> = {
  [ChecklistStatus.PENDING]: '⏳',
  [ChecklistStatus.IN_PROGRESS]: '🔄',
  [ChecklistStatus.COMPLETED]: '✅',
  [ChecklistStatus.SKIPPED]: '⏭️'
};

/**
 * 格式化状态标签（带颜色）
 */
function formatStatus(status: ChecklistStatus, useColor: boolean = true): string {
  const label = STATUS_LABELS[status] || status;

  if (!useColor) {
    return `[${label}]`;
  }

  return `[${label}]`;
}

/**
 * 格式化截止时间（超时显示红色）
 */
function formatDeadline(deadline: string | undefined, useColor: boolean = true): string {
  if (!deadline) {
    return '未设置';
  }

  const deadlineDate = DateTime.fromISO(deadline);
  const now = DateTime.now();
  const isOverdue = deadlineDate < now;

  const formatted = deadlineDate.setLocale('zh-CN').toLocaleString({
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  if (!useColor) {
    return isOverdue ? `${formatted} (已超时)` : formatted;
  }

  if (isOverdue) {
    return `${formatted} 🔴`;
  }

  // 临近截止时间（3天内）
  const daysUntil = deadlineDate.diff(now, 'days').days;
  if (daysUntil <= 3 && daysUntil >= 0) {
    return `${formatted} 🟡`;
  }

  return formatted;
}

/**
 * 格式化进度条
 */
function formatProgress(completed: number, total: number, width: number = 20): string {
  if (total === 0) {
    return '░'.repeat(width) + ' 0%';
  }

  const percentage = Math.round((completed / total) * 100);
  const filledWidth = Math.round((completed / total) * width);
  const emptyWidth = width - filledWidth;

  const filledBar = '█'.repeat(filledWidth);
  const emptyBar = '░'.repeat(emptyWidth);

  return `${filledBar}${emptyBar} ${percentage}%`;
}

/**
 * 格式化节点树形结构
 */
function formatNodeTree(nodes: ChecklistNode[], indent: string = '', includeDetails: boolean = false): string[] {
  const lines: string[] = [];

  for (const node of nodes) {
    const statusEmoji = STATUS_EMOJI[node.status] || '❓';
    const statusLabel = STATUS_LABELS[node.status] || node.status;
    const deadlineInfo = formatDeadline(node.deadline, false);

    let line = `${indent}${statusEmoji} ${node.name}`;
    if (includeDetails) {
      line += ` | ${statusLabel} | ${deadlineInfo}`;
      if (node.owner) {
        line += ` | 👤 ${node.owner}`;
      }
    }

    lines.push(line);

    // 递归处理子节点
    if (node.children && node.children.length > 0) {
      const childIndent = indent + '  ';
      lines.push(...formatNodeTree(node.children, childIndent, includeDetails));
    }
  }

  return lines;
}

/**
 * 格式化节点状态行（用于表格显示）
 */
function formatNodeRow(node: ChecklistNode): string {
  const statusEmoji = STATUS_EMOJI[node.status] || '❓';
  const deadlineInfo = formatDeadline(node.deadline, false);
  const ownerInfo = node.owner ? `👤 ${node.owner}` : '';

  return `${statusEmoji} ${node.name} | ${deadlineInfo} ${ownerInfo}`.trim();
}

/**
 * 格式化超时时告警信息
 */
function formatOverdueAlert(nodes: ChecklistNode[]): string[] {
  const lines: string[] = [];

  for (const node of nodes) {
    if (node.deadline) {
      const deadlineDate = DateTime.fromISO(node.deadline);
      const now = DateTime.now();
      const isOverdue = deadlineDate < now;

      if (isOverdue) {
        const daysOverdue = now.diff(deadlineDate, 'days').days;
        const overdueText = daysOverdue > 0
          ? `已超时 ${Math.round(daysOverdue)} 天`
          : '已超时';

        lines.push(`🔴 ${node.name} - ${overdueText}${node.owner ? ` | 👤 ${node.owner}` : ''}`);
      }
    }

    // 递归检查子节点
    if (node.children && node.children.length > 0) {
      lines.push(...formatOverdueAlert(node.children));
    }
  }

  return lines;
}

/**
 * 格式化完成时间
 */
function formatCompletedAt(completedAt: string | undefined): string {
  if (!completedAt) {
    return '-';
  }

  return DateTime.fromISO(completedAt).setLocale('zh-CN').toLocaleString({
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * 格式化相对时间
 */
function formatRelativeTime(dateString: string | undefined): string {
  if (!dateString) {
    return '未知';
  }

  const date = DateTime.fromISO(dateString);
  const now = DateTime.now();
  const diffDays = Math.floor(now.diff(date, 'days').days);

  if (diffDays === 0) {
    return '今天';
  } else if (diffDays === 1) {
    return '昨天';
  } else if (diffDays < 7) {
    return `${diffDays} 天前`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} 周前`;
  } else {
    return date.setLocale('zh-CN').toLocaleString({ month: '2-digit', day: '2-digit' });
  }
}

export {
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_EMOJI,
  formatStatus,
  formatDeadline,
  formatProgress,
  formatNodeTree,
  formatNodeRow,
  formatOverdueAlert,
  formatCompletedAt,
  formatRelativeTime
};