/**
 * 评审清单追踪器 - 数据模型单元测试
 */

import {
  ChecklistStatus,
  ChecklistNode,
  ReviewChecklist,
  EscalationRule,
  EscalationConditionType,
  EscalationType,
  CLIConfig
} from '../src/model';

describe('ChecklistStatus 枚举', () => {
  test('应有 4 种状态', () => {
    expect(Object.keys(ChecklistStatus)).toHaveLength(4);
  });

  test('状态值应正确', () => {
    expect(ChecklistStatus.PENDING).toBe('pending');
    expect(ChecklistStatus.IN_PROGRESS).toBe('in_progress');
    expect(ChecklistStatus.COMPLETED).toBe('completed');
    expect(ChecklistStatus.SKIPPED).toBe('skipped');
  });
});

describe('ChecklistNode 接口', () => {
  test('应能创建完整的节点对象', () => {
    const now = new Date().toISOString();
    const node: ChecklistNode = {
      id: 'test-node-001',
      name: '测试节点',
      description: '这是一个测试节点',
      owner: '测试员',
      deadline: '2026-06-01T17:00:00Z',
      status: ChecklistStatus.PENDING,
      attachments: [],
      children: [],
      escalated: false,
      createdAt: now,
      updatedAt: now,
      order: 1
    };

    expect(node.id).toBe('test-node-001');
    expect(node.name).toBe('测试节点');
    expect(node.status).toBe(ChecklistStatus.PENDING);
    expect(node.escalated).toBe(false);
  });

  test('应能创建带子节点的节点', () => {
    const now = new Date().toISOString();
    const childNode: ChecklistNode = {
      id: 'child-001',
      name: '子节点',
      description: '',
      owner: '负责人',
      deadline: '2026-06-01T17:00:00Z',
      status: ChecklistStatus.PENDING,
      attachments: [],
      children: [],
      escalated: false,
      createdAt: now,
      updatedAt: now,
      order: 1
    };

    const parentNode: ChecklistNode = {
      id: 'parent-001',
      name: '父节点',
      description: '',
      owner: '负责人',
      deadline: '2026-06-15T17:00:00Z',
      status: ChecklistStatus.IN_PROGRESS,
      attachments: [],
      children: [childNode],
      escalated: false,
      createdAt: now,
      updatedAt: now,
      order: 0
    };

    expect(parentNode.children).toHaveLength(1);
    expect(parentNode.children![0].id).toBe('child-001');
  });

  test('可选字段应可省略', () => {
    const now = new Date().toISOString();
    const node: ChecklistNode = {
      id: 'test-node',
      name: '测试',
      description: '',
      owner: '',
      deadline: '',
      status: ChecklistStatus.PENDING,
      attachments: [],
      children: [],
      escalated: false,
      createdAt: now,
      updatedAt: now,
      order: 1
    };

    expect(node.notes).toBeUndefined();
    expect(node.completedAt).toBeUndefined();
    expect(node.completedBy).toBeUndefined();
  });
});

describe('ReviewChecklist 接口', () => {
  test('应能创建完整的清单对象', () => {
    const now = new Date().toISOString();
    const checklist: ReviewChecklist = {
      id: 'checklist-001',
      name: '测试清单',
      description: '这是一个测试清单',
      version: '1.0.0',
      nodes: [],
      rootNodes: [],
      createdAt: now,
      updatedAt: now,
      status: 'active',
      tags: ['测试', '示例']
    };

    expect(checklist.id).toBe('checklist-001');
    expect(checklist.name).toBe('测试清单');
    expect(checklist.status).toBe('active');
    expect(checklist.tags).toContain('测试');
  });

  test('状态应为有效值之一', () => {
    const now = new Date().toISOString();
    const activeChecklist: ReviewChecklist = {
      id: 'checklist-001',
      name: '测试清单',
      description: '',
      version: '1.0.0',
      nodes: [],
      rootNodes: [],
      createdAt: now,
      updatedAt: now,
      status: 'active',
      tags: []
    };

    expect(['active', 'completed', 'archived']).toContain(activeChecklist.status);
  });
});

describe('EscalationRule 接口', () => {
  test('应能创建升级规则', () => {
    const rule: EscalationRule = {
      ruleId: 'rule-001',
      nodeId: 'node-001',
      condition: EscalationConditionType.OVERDUE,
      type: EscalationType.WARNING,
      message: '节点已超时',
      enabled: true,
      thresholdHours: 24
    };

    expect(rule.ruleId).toBe('rule-001');
    expect(rule.condition).toBe(EscalationConditionType.OVERDUE);
    expect(rule.enabled).toBe(true);
  });
});

describe('CLIConfig 接口', () => {
  test('应有正确的默认值', () => {
    const config: CLIConfig = {
      dataDir: 'data',
      format: 'text',
      color: true,
      lang: 'zh-CN',
      autoSave: true,
      autoSaveInterval: 30000,
      enableEscalation: true
    };

    expect(config.format).toBe('text');
    expect(config.lang).toBe('zh-CN');
    expect(config.autoSave).toBe(true);
  });
});