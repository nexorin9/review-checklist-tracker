/**
 * 评审清单追踪器 - i18n 中文化支持
 * 内置中文状态文案、中文日期格式、翻译函数
 */

import { DateTime } from 'luxon';
import { ChecklistStatus } from './model';

/** 状态标签中文映射 */
const STATUS_LABELS_CN: Record<ChecklistStatus, string> = {
  [ChecklistStatus.PENDING]: '待处理',
  [ChecklistStatus.IN_PROGRESS]: '进行中',
  [ChecklistStatus.COMPLETED]: '已完成',
  [ChecklistStatus.SKIPPED]: '已跳过'
};

/** 状态标签英文映射 */
const STATUS_LABELS_EN: Record<ChecklistStatus, string> = {
  [ChecklistStatus.PENDING]: 'Pending',
  [ChecklistStatus.IN_PROGRESS]: 'In Progress',
  [ChecklistStatus.COMPLETED]: 'Completed',
  [ChecklistStatus.SKIPPED]: 'Skipped'
};

/** 消息标签中文映射 */
const MESSAGE_LABELS_CN: Record<string, string> = {
  'checklist.created': '清单已创建',
  'checklist.updated': '清单已更新',
  'checklist.loaded': '清单已加载',
  'node.added': '节点已添加',
  'node.updated': '节点已更新',
  'node.deleted': '节点已删除',
  'node.completed': '节点已完成',
  'node.skipped': '节点已跳过',
  'node.escalated': '节点已升级',
  'error.not_found': '未找到',
  'error.invalid_input': '输入无效',
  'error.save_failed': '保存失败',
  'error.load_failed': '加载失败',
  'confirm.delete': '确认删除',
  'confirm.cancel': '取消',
  'confirm.yes': '是',
  'confirm.no': '否',
  'progress.completion_rate': '完成率',
  'progress.overdue_nodes': '超时节点',
  'progress.pending_nodes': '待处理节点',
  'deadline.overdue': '已超时',
  'deadline.approaching': '即将到期',
  'deadline.normal': '正常',
  'owner.unassigned': '未分配',
  'no.nodes': '暂无节点',
  'no.checklist': '暂无清单'
};

/** 消息标签英文映射 */
const MESSAGE_LABELS_EN: Record<string, string> = {
  'checklist.created': 'Checklist created',
  'checklist.updated': 'Checklist updated',
  'checklist.loaded': 'Checklist loaded',
  'node.added': 'Node added',
  'node.updated': 'Node updated',
  'node.deleted': 'Node deleted',
  'node.completed': 'Node completed',
  'node.skipped': 'Node skipped',
  'node.escalated': 'Node escalated',
  'error.not_found': 'Not found',
  'error.invalid_input': 'Invalid input',
  'error.save_failed': 'Save failed',
  'error.load_failed': 'Load failed',
  'confirm.delete': 'Confirm delete',
  'confirm.cancel': 'Cancel',
  'confirm.yes': 'Yes',
  'confirm.no': 'No',
  'progress.completion_rate': 'Completion rate',
  'progress.overdue_nodes': 'Overdue nodes',
  'progress.pending_nodes': 'Pending nodes',
  'deadline.overdue': 'Overdue',
  'deadline.approaching': 'Approaching deadline',
  'deadline.normal': 'Normal',
  'owner.unassigned': 'Unassigned',
  'no.nodes': 'No nodes',
  'no.checklist': 'No checklist'
};

/** 模板类型中文映射 */
const TEMPLATE_TYPE_LABELS_CN: Record<string, string> = {
  'level-review': '等级评审',
  'inspection': '飞检自查',
  'annual-audit': '年度检',
  'custom': '自定义'
};

/** 模板类型英文映射 */
const TEMPLATE_TYPE_LABELS_EN: Record<string, string> = {
  'level-review': 'Level Review',
  'inspection': 'Inspection',
  'annual-audit': 'Annual Audit',
  'custom': 'Custom'
};

/**
 * 翻译函数
 */
function t(key: string, lang: 'zh-CN' | 'en-US' = 'zh-CN'): string {
  if (lang === 'zh-CN') {
    return MESSAGE_LABELS_CN[key] || key;
  } else {
    return MESSAGE_LABELS_EN[key] || key;
  }
}

/**
 * 获取状态标签
 */
function getStatusLabel(status: ChecklistStatus, lang: 'zh-CN' | 'en-US' = 'zh-CN'): string {
  if (lang === 'zh-CN') {
    return STATUS_LABELS_CN[status] || status;
  } else {
    return STATUS_LABELS_EN[status] || status;
  }
}

/**
 * 获取模板类型标签
 */
function getTemplateTypeLabel(type: string, lang: 'zh-CN' | 'en-US' = 'zh-CN'): string {
  if (lang === 'zh-CN') {
    return TEMPLATE_TYPE_LABELS_CN[type] || type;
  } else {
    return TEMPLATE_TYPE_LABELS_EN[type] || type;
  }
}

/**
 * 格式化日期（中文格式）
 */
function formatDateCN(dateString: string | undefined): string {
  if (!dateString) {
    return '-';
  }

  const date = DateTime.fromISO(dateString);
  return date.setLocale('zh-CN').toLocaleString({
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
}

/**
 * 格式化日期时间（中文格式）
 */
function formatDateTimeCN(dateString: string | undefined): string {
  if (!dateString) {
    return '-';
  }

  const date = DateTime.fromISO(dateString);
  return date.setLocale('zh-CN').toLocaleString({
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * 格式化相对时间（中文）
 */
function formatRelativeTimeCN(dateString: string | undefined): string {
  if (!dateString) {
    return '未知';
  }

  const date = DateTime.fromISO(dateString);
  const now = DateTime.now();
  const diffMinutes = now.diff(date, 'minutes').minutes;
  const diffHours = now.diff(date, 'hours').hours;
  const diffDays = now.diff(date, 'days').days;

  if (diffMinutes < 1) {
    return '刚刚';
  } else if (diffMinutes < 60) {
    return `${Math.floor(diffMinutes)} 分钟前`;
  } else if (diffHours < 24) {
    return `${Math.floor(diffHours)} 小时前`;
  } else if (diffDays < 7) {
    return `${Math.floor(diffDays)} 天前`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} 周前`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} 个月前`;
  } else {
    return date.setLocale('zh-CN').toLocaleString({ year: 'numeric', month: '2-digit', day: '2-digit' });
  }
}

/**
 * 解析中文日期输入
 */
function parseDateCN(input: string): string | null {
  // 尝试多种中文日期格式
  const patterns = [
    // yyyy-MM-dd
    /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
    // yyyy/MM/dd
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
    // MM月dd日
    /^(\d{1,2})月(\d{1,2})日$/,
    // dd/MM/yyyy
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) {
      let year: number, month: number, day: number;

      if (pattern === patterns[0] || pattern === patterns[1]) {
        year = parseInt(match[1]);
        month = parseInt(match[2]);
        day = parseInt(match[3]);
      } else if (pattern === patterns[2]) {
        const now = DateTime.now();
        year = now.year;
        month = parseInt(match[1]);
        day = parseInt(match[2]);
      } else {
        day = parseInt(match[1]);
        month = parseInt(match[2]);
        year = parseInt(match[3]);
      }

      const date = DateTime.local(year, month, day);
      if (date.isValid) {
        return date.toISO()!;
      }
    }
  }

  // 尝试直接解析
  const date = DateTime.fromFormat(input, 'yyyy-MM-dd');
  if (date.isValid) {
    return date.toISO()!;
  }

  return null;
}

/**
 * 获取所有可翻译的键
 */
function getAllMessageKeys(): string[] {
  return Object.keys(MESSAGE_LABELS_CN);
}

/**
 * 获取所有状态类型
 */
function getAllStatusTypes(): ChecklistStatus[] {
  return [
    ChecklistStatus.PENDING,
    ChecklistStatus.IN_PROGRESS,
    ChecklistStatus.COMPLETED,
    ChecklistStatus.SKIPPED
  ];
}

export {
  STATUS_LABELS_CN,
  STATUS_LABELS_EN,
  MESSAGE_LABELS_CN,
  MESSAGE_LABELS_EN,
  TEMPLATE_TYPE_LABELS_CN,
  TEMPLATE_TYPE_LABELS_EN,
  t,
  getStatusLabel,
  getTemplateTypeLabel,
  formatDateCN,
  formatDateTimeCN,
  formatRelativeTimeCN,
  parseDateCN,
  getAllMessageKeys,
  getAllStatusTypes
};