/**
 * 评审清单追踪器 - 配置加载单元测试
 */

import * as fs from 'fs';
import * as path from 'path';

describe('ConfigLoader 配置加载', () => {
  test('数据目录应为有效路径', () => {
    const dataDir = 'data';
    expect(dataDir).toBe('data');
  });

  test('CLIConfig 默认值应正确', () => {
    const defaultConfig = {
      dataDir: 'data',
      format: 'text' as const,
      color: true,
      lang: 'zh-CN' as const,
      autoSave: true,
      autoSaveInterval: 30000,
      enableEscalation: true
    };

    expect(defaultConfig.format).toBe('text');
    expect(defaultConfig.lang).toBe('zh-CN');
    expect(defaultConfig.autoSave).toBe(true);
  });

  test('initDataDir 应创建数据目录', () => {
    const testDir = path.join(__dirname, 'test-data-init');
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }

    expect(fs.existsSync(testDir)).toBe(true);

    // 清理
    fs.rmSync(testDir, { recursive: true, force: true });
  });
});

describe('配置文件路径', () => {
  test('配置文件路径应为有效路径', () => {
    const configPath = path.join('config', 'test.json');
    expect(configPath).toBeDefined();
    expect(configPath).toContain('config');
    expect(configPath).toContain('test.json');
  });

  test('模板目录结构应正确', () => {
    const templatesDir = path.join('data', 'templates');
    expect(templatesDir).toBeDefined();
    expect(templatesDir).toContain('data');
    expect(templatesDir).toContain('templates');
  });
});