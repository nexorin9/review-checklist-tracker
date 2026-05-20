/**
 * 评审清单追踪器 - 数据模型
 * 定义等级评审/飞检材料准备任务节点的数据结构
 */

/** 节点状态枚举 */
export enum ChecklistStatus {
  /** 待处理 */
  PENDING = 'pending',
  /** 进行中 */
  IN_PROGRESS = 'in_progress',
  /** 已完成 */
  COMPLETED = 'completed',
  /** 已跳过 */
  SKIPPED = 'skipped'
}

/** 升级规则条件类型 */
export enum EscalationConditionType {
  /** 超时未完成 */
  OVERDUE = 'overdue',
  /** 临近截止时间 */
  APPROACHING_DEADLINE = 'approaching',
  /** 手动触发 */
  MANUAL = 'manual'
}

/** 升级通知类型 */
export enum EscalationType {
  /** 警告 */
  WARNING = 'warning',
  /** 升级 */
  ESCALATION = 'escalation',
  /** 严重 */
  CRITICAL = 'critical'
}

/** 附件信息 */
export interface Attachment {
  id: string;
  name: string;
  path: string;
  size: number;
  uploadedAt: string;
}

/** 评审任务节点 */
export interface ChecklistNode {
  /** 节点唯一标识 */
  id: string;
  /** 节点名称 */
  name: string;
  /** 节点描述 */
  description: string;
  /** 负责人 */
  owner: string;
  /** 截止时间（ISO 8601 格式） */
  deadline: string;
  /** 当前状态 */
  status: ChecklistStatus;
  /** 附件列表 */
  attachments: Attachment[];
  /** 子节点 */
  children: ChecklistNode[];
  /** 是否已升级 */
  escalated: boolean;
  /** 升级时间 */
  escalatedAt?: string;
  /** 升级原因 */
  escalationReason?: string;
  /** 完成时间 */
  completedAt?: string;
  /** 完成人 */
  completedBy?: string;
  /** 创建时间 */
  createdAt: string;
  /** 更新时间 */
  updatedAt: string;
  /** 排序权重 */
  order: number;
  /** 备注 */
  notes?: string;
}

/** 评审清单 */
export interface ReviewChecklist {
  /** 清单唯一标识 */
  id: string;
  /** 清单名称 */
  name: string;
  /** 清单描述 */
  description: string;
  /** 版本号 */
  version: string;
  /** 节点列表（平铺，用于快速查找） */
  nodes: ChecklistNode[];
  /** 根节点列表 */
  rootNodes: ChecklistNode[];
  /** 创建时间 */
  createdAt: string;
  /** 更新时间 */
  updatedAt: string;
  /** 清单状态 */
  status: 'active' | 'completed' | 'archived';
  /** 标签列表 */
  tags: string[];
}

/** 升级规则 */
export interface EscalationRule {
  /** 规则ID */
  ruleId: string;
  /** 关联节点ID（支持通配符 * 表示所有节点） */
  nodeId: string;
  /** 条件类型 */
  condition: EscalationConditionType;
  /** 升级类型 */
  type: EscalationType;
  /** 升级消息模板 */
  message: string;
  /** 是否启用 */
  enabled: boolean;
  /** 升级阈值（小时，临近截止时间时触发） */
  thresholdHours?: number;
}

/** CLI 配置 */
export interface CLIConfig {
  /** 配置文件路径 */
  configPath?: string;
  /** 输出格式：text | markdown | json */
  format: 'text' | 'markdown' | 'json';
  /** 数据目录路径 */
  dataDir: string;
  /** 是否启用颜色输出 */
  color: boolean;
  /** 语言：zh-CN | en-US */
  lang: 'zh-CN' | 'en-US';
  /** 清单文件路径 */
  checklistPath?: string;
  /** 是否启用自动保存 */
  autoSave: boolean;
  /** 自动保存间隔（秒） */
  autoSaveInterval: number;
  /** 是否启用升级通知 */
  enableEscalation: boolean;
}

/** 模板元信息 */
export interface TemplateMeta {
  id: string;
  name: string;
  description: string;
  type: 'level-review' | 'inspection' | 'annual-audit' | 'custom';
  version: string;
  author?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
}

/** 清单模板 */
export interface ChecklistTemplate {
  meta: TemplateMeta;
  rootNodes: ChecklistNode[];
}

/** 进度统计 */
export interface ProgressStats {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  skipped: number;
  overdue: number;
  completionRate: number;
}

/** 节点状态分布 */
export interface StatusDistribution {
  status: ChecklistStatus;
  count: number;
  percentage: number;
}

/** 关键路径节点 */
export interface CriticalPathNode {
  node: ChecklistNode;
  earliestStart: string;
  earliestFinish: string;
  latestStart: string;
  latestFinish: string;
  slack: number;
}

/** 升级通知 */
export interface EscalationNotice {
  nodeId: string;
  nodeName: string;
  owner: string;
  deadline: string;
  overdueDays: number;
  type: EscalationType;
  message: string;
  suggestedAction: string;
  createdAt: string;
}

/** 报告生成选项 */
export interface ReportOptions {
  format: 'markdown' | 'json' | 'text';
  includeCompleted: boolean;
  includeSkipped: boolean;
  includeOverdue: boolean;
  includeCriticalPath: boolean;
  outputPath?: string;
}

/** 节点操作日志 */
export interface NodeOperationLog {
  nodeId: string;
  operation: 'create' | 'update' | 'complete' | 'delete' | 'escalate';
  operator: string;
  timestamp: string;
  details: Record<string, unknown>;
}