/**
 * 评审清单追踪器 - 配置加载模块
 * 从 data/templates/ 加载默认清单模板，支持 YAML/JSON 格式配置文件
 */

import * as fs from 'fs';
import * as path from 'path';
import yaml from 'js-yaml';
import { CLIConfig, ChecklistTemplate, TemplateMeta } from './model';

// 默认配置
const DEFAULT_CONFIG: CLIConfig = {
  format: 'text',
  dataDir: path.join(__dirname, '..', 'data'),
  color: true,
  lang: 'zh-CN',
  autoSave: true,
  autoSaveInterval: 300,
  enableEscalation: true
};

/**
 * 配置加载器类
 * 负责加载和管理配置信息
 */
export class ConfigLoader {
  private config: CLIConfig;
  private configPath: string | undefined;

  constructor(config?: Partial<CLIConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 加载配置文件
   * @param configPath 配置文件路径（可选）
   */
  async loadConfig(configPath?: string): Promise<CLIConfig> {
    if (configPath) {
      this.configPath = configPath;
      return this.loadFromFile(configPath);
    }

    // 尝试从默认位置加载
    const defaultPaths = [
      path.join(process.cwd(), 'config.json'),
      path.join(process.cwd(), 'config.yaml'),
      path.join(this.config.dataDir, 'config.json'),
      path.join(this.config.dataDir, 'config.yaml')
    ];

    for (const p of defaultPaths) {
      if (fs.existsSync(p)) {
        this.configPath = p;
        return this.loadFromFile(p);
      }
    }

    return this.config;
  }

  /**
   * 从指定文件加载配置
   */
  private loadFromFile(filePath: string): CLIConfig {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const ext = path.extname(filePath).toLowerCase();

      let loadedConfig: Partial<CLIConfig>;
      if (ext === '.yaml' || ext === '.yml') {
        loadedConfig = yaml.load(content) as Partial<CLIConfig>;
      } else {
        loadedConfig = JSON.parse(content);
      }

      this.config = { ...DEFAULT_CONFIG, ...loadedConfig };
      return this.config;
    } catch (error) {
      throw new Error(`加载配置文件失败: ${filePath}, 错误: ${error}`);
    }
  }

  /**
   * 保存配置到文件
   * @param filePath 保存路径（可选，默认使用加载时的路径）
   */
  async saveConfig(filePath?: string): Promise<void> {
    const savePath = filePath || this.configPath;
    if (!savePath) {
      throw new Error('未指定配置文件路径');
    }

    const ext = path.extname(savePath).toLowerCase();
    let content: string;

    if (ext === '.yaml' || ext === '.yml') {
      content = yaml.dump(this.config);
    } else {
      content = JSON.stringify(this.config, null, 2);
    }

    fs.writeFileSync(savePath, content, 'utf-8');
  }

  /**
   * 获取默认清单模板
   * @param templateName 模板名称（可选）
   */
  async getDefaultChecklist(templateName?: string): Promise<ChecklistTemplate | null> {
    const templatesDir = path.join(this.config.dataDir, 'templates');

    if (!fs.existsSync(templatesDir)) {
      return null;
    }

    let templatePath: string;
    if (templateName) {
      templatePath = path.join(templatesDir, templateName);
      if (!templatePath.endsWith('.json') && !templatePath.endsWith('.yaml')) {
        templatePath += '.json';
      }
    } else {
      // 使用默认等级评审模板
      templatePath = path.join(templatesDir, 'level-review-template.json');
    }

    if (!fs.existsSync(templatePath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(templatePath, 'utf-8');
      const ext = path.extname(templatePath).toLowerCase();

      if (ext === '.yaml' || ext === '.yml') {
        return yaml.load(content) as ChecklistTemplate;
      } else {
        return JSON.parse(content) as ChecklistTemplate;
      }
    } catch (error) {
      throw new Error(`加载模板失败: ${templatePath}, 错误: ${error}`);
    }
  }

  /**
   * 获取所有可用模板列表
   */
  async getTemplateList(): Promise<TemplateMeta[]> {
    const templatesDir = path.join(this.config.dataDir, 'templates');

    if (!fs.existsSync(templatesDir)) {
      return [];
    }

    const files = fs.readdirSync(templatesDir);
    const templates: TemplateMeta[] = [];

    for (const file of files) {
      if (file.endsWith('.json') || file.endsWith('.yaml') || file.endsWith('.yml')) {
        const filePath = path.join(templatesDir, file);
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          let template: ChecklistTemplate;

          if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            template = yaml.load(content) as ChecklistTemplate;
          } else {
            template = JSON.parse(content);
          }

          if (template.meta) {
            templates.push(template.meta);
          }
        } catch {
          // 忽略无效模板文件
        }
      }
    }

    return templates;
  }

  /**
   * 初始化数据目录
   */
  async initDataDir(): Promise<void> {
    const dirs = [
      this.config.dataDir,
      path.join(this.config.dataDir, 'templates'),
      path.join(this.config.dataDir, 'logs')
    ];

    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  /**
   * 获取当前配置
   */
  getConfig(): CLIConfig {
    return this.config;
  }

  /**
   * 更新配置项
   */
  updateConfig(updates: Partial<CLIConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * 重置为默认配置
   */
  resetConfig(): void {
    this.config = { ...DEFAULT_CONFIG };
  }
}

// 导出默认配置常量
export { DEFAULT_CONFIG };

// 导出便捷函数
export const createConfigLoader = (config?: Partial<CLIConfig>): ConfigLoader => {
  return new ConfigLoader(config);
};