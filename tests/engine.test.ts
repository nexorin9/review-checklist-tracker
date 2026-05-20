/**
 * 评审清单追踪器 - 引擎核心逻辑单元测试
 */

import {
  ChecklistStatus,
  ReviewChecklist
} from '../src/model';
import { ChecklistEngine } from '../src/engine';

describe('ChecklistEngine 引擎核心逻辑', () => {
  let engine: ChecklistEngine;
  let testChecklist: ReviewChecklist;

  beforeEach(() => {
    // 创建测试清单
    const now = new Date().toISOString();
    testChecklist = {
      id: 'test-checklist',
      name: '测试清单',
      description: '用于单元测试的清单',
      version: '1.0.0',
      nodes: [],
      rootNodes: [],
      createdAt: now,
      updatedAt: now,
      status: 'active',
      tags: ['测试']
    };

    engine = new ChecklistEngine(testChecklist, { enableEscalation: true });
  });

  describe('checkTimeouts 超时检测', () => {
    test('checkTimeouts 应执行不抛错', () => {
      expect(() => engine.checkTimeouts()).not.toThrow();
    });
  });

  describe('calculateProgress 进度统计', () => {
    test('应能正确计算空清单进度', () => {
      const progress = engine.calculateProgress();

      expect(progress).toBeDefined();
      expect(progress.total).toBe(0);
      expect(progress.completed).toBe(0);
      expect(progress.completionRate).toBe(0);
    });

    test('进度统计应包含必要字段', () => {
      const progress = engine.calculateProgress();

      expect(progress).toHaveProperty('total');
      expect(progress).toHaveProperty('completed');
      expect(progress).toHaveProperty('inProgress');
      expect(progress).toHaveProperty('pending');
      expect(progress).toHaveProperty('skipped');
      expect(progress).toHaveProperty('overdue');
      expect(progress).toHaveProperty('completionRate');
    });
  });

  describe('getStatusDistribution 状态分布', () => {
    test('应能返回状态分布数组', () => {
      const distribution = engine.getStatusDistribution();

      expect(Array.isArray(distribution)).toBe(true);
      expect(distribution.length).toBeGreaterThan(0);
    });

    test('状态分布应包含各状态信息', () => {
      const distribution = engine.getStatusDistribution();

      for (const dist of distribution) {
        expect(dist).toHaveProperty('status');
        expect(dist).toHaveProperty('count');
        expect(dist).toHaveProperty('percentage');
      }
    });
  });

  describe('getOverdueNodes 超时节点', () => {
    test('应能返回超时节点列表', () => {
      const overdueNodes = engine.getOverdueNodes();

      expect(Array.isArray(overdueNodes)).toBe(true);
    });
  });

  describe('triggerEscalation 升级触发', () => {
    test('应能返回升级通知列表', () => {
      const notices = engine.triggerEscalation();

      expect(Array.isArray(notices)).toBe(true);
    });
  });

  describe('generateMarkdownReport 报告生成', () => {
    test('应能生成非空报告', () => {
      const report = engine.generateMarkdownReport({
        includeOverdue: true,
        includeCriticalPath: true
      });

      expect(report).toBeDefined();
      expect(typeof report).toBe('string');
      expect(report.length).toBeGreaterThan(0);
    });

    test('报告应为 Markdown 格式', () => {
      const report = engine.generateMarkdownReport({});

      expect(report).toContain('#');
    });
  });

  describe('generateJSONReport JSON报告', () => {
    test('应能生成有效 JSON', () => {
      const report = engine.generateJSONReport({
        includeOverdue: true
      });

      expect(report).toBeDefined();

      // 验证是有效 JSON
      expect(() => JSON.parse(report)).not.toThrow();
    });

    test('JSON报告应包含清单信息', () => {
      const report = engine.generateJSONReport({});
      const parsed = JSON.parse(report);

      expect(parsed).toHaveProperty('checklist');
      expect(parsed.checklist).toHaveProperty('name');
      expect(parsed.checklist).toHaveProperty('status');
    });

    test('JSON报告应包含进度信息', () => {
      const report = engine.generateJSONReport({});
      const parsed = JSON.parse(report);

      expect(parsed).toHaveProperty('progress');
      expect(parsed.progress).toHaveProperty('total');
    });
  });

  describe('getCriticalPath 关键路径', () => {
    test('应能返回关键路径节点', () => {
      const criticalPath = engine.getCriticalPath();

      expect(Array.isArray(criticalPath)).toBe(true);
    });
  });

  describe('formatNodeStatus 格式化节点状态', () => {
    test('应能为各状态返回格式化字符串', () => {
      const statuses = [
        ChecklistStatus.PENDING,
        ChecklistStatus.IN_PROGRESS,
        ChecklistStatus.COMPLETED,
        ChecklistStatus.SKIPPED
      ];

      for (const status of statuses) {
        const formatted = engine.formatNodeStatus(status);
        expect(typeof formatted).toBe('string');
        expect(formatted.length).toBeGreaterThan(0);
      }
    });
  });
});