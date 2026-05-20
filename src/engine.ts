/**
 * 评审清单追踪器 - 进度追踪引擎
 * 负责超时检测、进度统计、升级触发、报告生成
 */

import {
  ChecklistStatus,
  ChecklistNode,
  ReviewChecklist,
  EscalationRule,
  EscalationConditionType,
  EscalationNotice,
  ProgressStats,
  StatusDistribution,
  CriticalPathNode,
  ReportOptions
} from './model';

/** 引擎配置 */
export interface EngineConfig {
  /** 当前时间（可注入，用于测试） */
  now?: Date;
  /** 是否启用升级 */
  enableEscalation: boolean;
  /** 升级规则列表 */
  escalationRules: EscalationRule[];
}

/**
 * 进度追踪引擎
 * 核心逻辑：遍历节点、检测超时、计算进度、触发升级、生成报告
 */
export class ChecklistEngine {
  private checklist: ReviewChecklist;
  private config: EngineConfig;

  constructor(checklist: ReviewChecklist, config: Partial<EngineConfig> = {}) {
    this.checklist = checklist;
    this.config = {
      now: new Date(),
      enableEscalation: true,
      escalationRules: [],
      ...config
    };
  }

  /** 获取当前时间 */
  private getNow(): Date {
    return this.config.now || new Date();
  }

  /** ========== Task 5: 超时检测 ========== */

  /**
   * 检测所有超时节点
   * 规则：deadline < 当前时间 && status !== completed
   */
  public checkTimeouts(): void {
    const now = this.getNow();
    for (const node of this.checklist.nodes) {
      if (this.isOverdue(node, now) && node.status !== ChecklistStatus.COMPLETED) {
        node.escalated = true;
        node.escalatedAt = now.toISOString();
        node.escalationReason = `超时未完成：截止时间 ${node.deadline}`;
      }
      // 递归检查子节点
      if (node.children && node.children.length > 0) {
        this.checkChildTimeouts(node.children, now);
      }
    }
  }

  /**
   * 递归检查子节点超时
   */
  private checkChildTimeouts(nodes: ChecklistNode[], now: Date): void {
    for (const node of nodes) {
      if (this.isOverdue(node, now) && node.status !== ChecklistStatus.COMPLETED) {
        node.escalated = true;
        node.escalatedAt = now.toISOString();
        node.escalationReason = `超时未完成：截止时间 ${node.deadline}`;
      }
      if (node.children && node.children.length > 0) {
        this.checkChildTimeouts(node.children, now);
      }
    }
  }

  /**
   * 判断节点是否超时
   */
  public isOverdue(node: ChecklistNode, now?: Date): boolean {
    const currentTime = now || this.getNow();
    const deadline = new Date(node.deadline);
    return deadline < currentTime;
  }

  /**
   * 获取所有超时节点
   */
  public getOverdueNodes(): ChecklistNode[] {
    const now = this.getNow();
    return this.checklist.nodes.filter(
      node => this.isOverdue(node, now) && node.status !== ChecklistStatus.COMPLETED
    );
  }

  /** ========== Task 6: 进度统计 ========== */

  /**
   * 计算总体完成度
   * 公式：completed_nodes / total_nodes
   */
  public calculateProgress(): ProgressStats {
    const nodes = this.checklist.nodes;
    const total = nodes.length;
    let completed = 0;
    let inProgress = 0;
    let pending = 0;
    let skipped = 0;
    let overdue = 0;

    const now = this.getNow();

    for (const node of nodes) {
      switch (node.status) {
        case ChecklistStatus.COMPLETED:
          completed++;
          break;
        case ChecklistStatus.IN_PROGRESS:
          inProgress++;
          break;
        case ChecklistStatus.PENDING:
          pending++;
          break;
        case ChecklistStatus.SKIPPED:
          skipped++;
          break;
      }

      // 超时检测
      if (this.isOverdue(node, now) && node.status !== ChecklistStatus.COMPLETED) {
        overdue++;
      }
    }

    const completionRate = total > 0 ? (completed / total) * 100 : 0;

    return {
      total,
      completed,
      inProgress,
      pending,
      skipped,
      overdue,
      completionRate: Math.round(completionRate * 10) / 10
    };
  }

  /**
   * 获取各状态分布
   */
  public getStatusDistribution(): StatusDistribution[] {
    const nodes = this.checklist.nodes;
    const total = nodes.length;
    const counts: Record<ChecklistStatus, number> = {
      [ChecklistStatus.PENDING]: 0,
      [ChecklistStatus.IN_PROGRESS]: 0,
      [ChecklistStatus.COMPLETED]: 0,
      [ChecklistStatus.SKIPPED]: 0
    };

    for (const node of nodes) {
      counts[node.status]++;
    }

    return Object.entries(counts).map(([status, count]) => ({
      status: status as ChecklistStatus,
      count,
      percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0
    }));
  }

  /**
   * 识别关键路径（最晚完成路径）
   * 规则：找出从根节点到叶节点中，截止时间最长的那条路径
   */
  public getCriticalPath(): CriticalPathNode[] {
    const criticalPath: CriticalPathNode[] = [];

    for (const rootNode of this.checklist.rootNodes) {
      const path = this.findLongestDeadlinePath(rootNode);
      if (path.length > criticalPath.length) {
        criticalPath.length = 0;
        criticalPath.push(...path);
      }
    }

    return criticalPath;
  }

  /**
   * 递归查找最长截止时间路径
   */
  private findLongestDeadlinePath(node: ChecklistNode, path: CriticalPathNode[] = []): CriticalPathNode[] {
    const currentPath: CriticalPathNode[] = [
      ...path,
      {
        node,
        earliestStart: node.createdAt,
        earliestFinish: node.deadline,
        latestStart: node.deadline,
        latestFinish: node.deadline,
        slack: 0
      }
    ];

    if (!node.children || node.children.length === 0) {
      return currentPath;
    }

    let longestChildPath: CriticalPathNode[] = [];
    for (const child of node.children) {
      const childPath = this.findLongestDeadlinePath(child, currentPath);
      if (childPath.length > longestChildPath.length) {
        longestChildPath = childPath;
      }
    }

    return longestChildPath;
  }

  /** ========== Task 7: 升级触发 ========== */

  /**
   * 触发升级通知
   * 找出所有需要升级的节点，生成升级通知
   */
  public triggerEscalation(): EscalationNotice[] {
    if (!this.config.enableEscalation) {
      return [];
    }

    const notices: EscalationNotice[] = [];
    const overdueNodes = this.getOverdueNodes();

    for (const node of overdueNodes) {
      const rules = this.getEscalationRules(node);
      for (const rule of rules) {
        if (rule.condition === EscalationConditionType.OVERDUE || rule.condition === EscalationConditionType.MANUAL) {
          const notice = this.buildEscalationMessage(node, rule);
          notices.push(notice);
          this.setEscalated(node, notice);
        }
      }
    }

    return notices;
  }

  /**
   * 生成升级通知内容
   */
  public buildEscalationMessage(node: ChecklistNode, rule: EscalationRule): EscalationNotice {
    const now = this.getNow();
    const deadline = new Date(node.deadline);
    const overdueDays = Math.floor((now.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));

    const message = rule.message
      .replace('{nodeName}', node.name)
      .replace('{deadline}', node.deadline)
      .replace('{owner}', node.owner)
      .replace('{overdueDays}', String(overdueDays));

    const suggestedAction = this.getSuggestedAction(node, overdueDays);

    return {
      nodeId: node.id,
      nodeName: node.name,
      owner: node.owner,
      deadline: node.deadline,
      overdueDays,
      type: rule.type,
      message,
      suggestedAction,
      createdAt: now.toISOString()
    };
  }

  /**
   * 获取节点对应的升级规则
   */
  public getEscalationRules(node: ChecklistNode): EscalationRule[] {
    return this.config.escalationRules.filter(
      rule => (rule.nodeId === node.id || rule.nodeId === '*') && rule.enabled
    );
  }

  /**
   * 标记节点已升级
   */
  public setEscalated(node: ChecklistNode, notice: EscalationNotice): void {
    node.escalated = true;
    node.escalatedAt = notice.createdAt;
    node.escalationReason = notice.message;
  }

  /**
   * 获取建议操作
   */
  private getSuggestedAction(node: ChecklistNode, overdueDays: number): string {
    if (overdueDays >= 7) {
      return `【紧急】${node.name} 已超时 ${overdueDays} 天，请立即处理或联系责任人 ${node.owner} 协调！`;
    } else if (overdueDays >= 3) {
      return `【警告】${node.name} 超时 ${overdueDays} 天，建议提醒责任人 ${node.owner} 尽快完成。`;
    } else {
      return `${node.name} 已超时 ${overdueDays} 天，请关注进度。`;
    }
  }

  /** ========== Task 8: 报告生成 ========== */

  /**
   * 生成 Markdown 格式进度报告
   */
  public generateMarkdownReport(options: Partial<ReportOptions> = {}): string {
    const progress = this.calculateProgress();
    const statusDist = this.getStatusDistribution();
    const overdueNodes = this.getOverdueNodes();
    const criticalPath = this.getCriticalPath();

    let md = `# ${this.checklist.name} - 进度报告\n\n`;
    md += `> 生成时间：${new Date().toLocaleString('zh-CN')}\n\n`;

    // 清单概览
    md += this.buildSummary();
    md += '\n\n';

    // 完成度
    md += `## 完成度\n\n`;
    md += `${progress.completionRate}% （${progress.completed}/${progress.total} 个节点）\n\n`;

    // 状态分布
    md += `## 状态分布\n\n`;
    md += `| 状态 | 数量 | 占比 |\n`;
    md += `|------|------|------|\n`;
    for (const dist of statusDist) {
      md += `| ${this.formatNodeStatus(dist.status)} | ${dist.count} | ${dist.percentage}% |\n`;
    }
    md += '\n';

    // 超时节点
    if (options.includeOverdue !== false && overdueNodes.length > 0) {
      md += `## 超时节点 (${overdueNodes.length})\n\n`;
      for (const node of overdueNodes) {
        const days = Math.floor((this.getNow().getTime() - new Date(node.deadline).getTime()) / (1000 * 60 * 60 * 24));
        md += `- ⚠️ **${node.name}** | 责任人：${node.owner} | 超时 ${days} 天\n`;
      }
      md += '\n';
    }

    // 关键路径
    if (options.includeCriticalPath && criticalPath.length > 0) {
      md += `## 关键路径\n\n`;
      for (let i = 0; i < criticalPath.length; i++) {
        const cpn = criticalPath[i];
        const arrow = i === 0 ? '▶' : '→';
        md += `${arrow} ${cpn.node.name} (截止：${cpn.node.deadline})\n`;
      }
      md += '\n';
    }

    // 建议
    md += `## 建议\n\n`;
    md += this.buildSuggestions(progress, overdueNodes);

    return md;
  }

  /**
   * 生成 JSON 格式进度报告
   */
  public generateJSONReport(options: Partial<ReportOptions> = {}): string {
    const progress = this.calculateProgress();
    const statusDist = this.getStatusDistribution();
    const overdueNodes = this.getOverdueNodes();
    const criticalPath = this.getCriticalPath();

    const report = {
      checklist: {
        id: this.checklist.id,
        name: this.checklist.name,
        description: this.checklist.description,
        status: this.checklist.status
      },
      progress,
      statusDistribution: statusDist,
      overdueNodes: options.includeOverdue !== false ? overdueNodes.map(n => ({
        id: n.id,
        name: n.name,
        owner: n.owner,
        deadline: n.deadline,
        status: n.status
      })) : [],
      criticalPath: options.includeCriticalPath ? criticalPath.map(cpn => ({
        id: cpn.node.id,
        name: cpn.node.name,
        deadline: cpn.node.deadline
      })) : [],
      generatedAt: new Date().toISOString()
    };

    return JSON.stringify(report, null, 2);
  }

  /**
   * 格式化节点状态（中文标签）
   */
  public formatNodeStatus(status: ChecklistStatus): string {
    const labels: Record<ChecklistStatus, string> = {
      [ChecklistStatus.PENDING]: '⏳ 待处理',
      [ChecklistStatus.IN_PROGRESS]: '🔄 进行中',
      [ChecklistStatus.COMPLETED]: '✅ 已完成',
      [ChecklistStatus.SKIPPED]: '➖ 已跳过'
    };
    return labels[status] || status;
  }

  /**
   * 构建摘要信息
   */
  public buildSummary(): string {
    const lines: string[] = [];
    lines.push(`**清单名称**：${this.checklist.name}`);
    lines.push(`**描述**：${this.checklist.description}`);
    lines.push(`**版本**：${this.checklist.version}`);
    lines.push(`**状态**：${this.checklist.status}`);
    lines.push(`**创建时间**：${new Date(this.checklist.createdAt).toLocaleString('zh-CN')}`);
    lines.push(`**更新时间**：${new Date(this.checklist.updatedAt).toLocaleString('zh-CN')}`);
    return lines.join('\n');
  }

  /**
   * 根据进度和超时节点生成建议
   */
  private buildSuggestions(progress: ProgressStats, overdueNodes: ChecklistNode[]): string {
    const suggestions: string[] = [];

    if (overdueNodes.length > 0) {
      suggestions.push(`1. 您有 ${overdueNodes.length} 个超时节点需要处理`);
    }

    if (progress.completionRate < 30) {
      suggestions.push('2. 进度偏低，建议加快关键节点推进');
    } else if (progress.completionRate < 60) {
      suggestions.push('2. 进度正常，请持续关注超时风险节点');
    } else {
      suggestions.push('2. 进度良好，保持当前节奏');
    }

    if (suggestions.length === 0) {
      suggestions.push('1. 所有节点进度正常，继续保持');
    }

    return suggestions.join('\n');
  }
}

/**
 * 创建引擎实例（便捷函数）
 */
export function createEngine(checklist: ReviewChecklist, config?: Partial<EngineConfig>): ChecklistEngine {
  return new ChecklistEngine(checklist, config);
}