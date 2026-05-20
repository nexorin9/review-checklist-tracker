/**
 * 评审清单追踪器 - 模板管理命令
 * 显示内置模板列表、导入自定义模板、导出当前清单为模板
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { ConfigLoader } from '../config';
import { ReviewChecklist } from '../model';

/** 内置模板类型 */
export type BuiltInTemplate = {
  id: string;
  name: string;
  type: 'level-review' | 'inspection' | 'annual-audit';
  description: string;
  fileName: string;
};

/** 模板信息 */
export interface TemplateInfo {
  id: string;
  name: string;
  type: string;
  description: string;
  path: string;
}

/**
 * 加载所有可用模板
 */
function loadTemplates(config: ConfigLoader): TemplateInfo[] {
  const templatesDir = path.join(config.getConfig().dataDir, 'templates');
  const templates: TemplateInfo[] = [];

  // 内置模板（从 templates 目录加载）
  if (fs.existsSync(templatesDir)) {
    const files = fs.readdirSync(templatesDir);
    for (const file of files) {
      if (file.endsWith('.json') || file.endsWith('.yaml') || file.endsWith('.yml')) {
        const filePath = path.join(templatesDir, file);
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          let data: any;
          if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            data = yaml.load(content);
          } else {
            data = JSON.parse(content);
          }
          templates.push({
            id: data.id || path.basename(file, path.extname(file)),
            name: data.name || '未命名模板',
            type: data.type || 'custom',
            description: data.description || '',
            path: filePath
          });
        } catch (e) {
          console.warn(`⚠️  加载模板失败: ${file}`);
        }
      }
    }
  }

  // 添加内置模板描述（即使文件不存在）
  const builtInTemplates: TemplateInfo[] = [
    {
      id: 'level-review-template',
      name: '等级评审模板',
      type: 'level-review',
      description: '医院等级评审材料准备工作清单：台账准备→数据核实→报告初稿→多部门会签→提交',
      path: path.join(templatesDir, 'level-review-template.json')
    },
    {
      id: 'inspection-template',
      name: '飞检自查模板',
      type: 'inspection',
      description: '飞行检查自查清单：证照资料→制度文件→现场准备→访谈准备',
      path: path.join(templatesDir, 'inspection-template.json')
    },
    {
      id: 'annual-audit-template',
      name: '年度检模板',
      type: 'annual-audit',
      description: '年度检工作清单：年报编制→财务审核→资产盘点',
      path: path.join(templatesDir, 'annual-audit-template.json')
    }
  ];

  // 合并模板（如果文件存在则更新描述）
  for (const builtin of builtInTemplates) {
    const existing = templates.find(t => t.id === builtin.id);
    if (existing) {
      existing.description = builtin.description;
    } else {
      templates.push(builtin);
    }
  }

  return templates;
}

/**
 * 列出所有可用模板
 */
export function listTemplates(config: ConfigLoader): TemplateInfo[] {
  return loadTemplates(config);
}

/**
 * 导入自定义模板
 */
export async function importTemplate(
  config: ConfigLoader,
  templatePath: string
): Promise<{ success: boolean; message: string; template?: any }> {
  const templatesDir = path.join(config.getConfig().dataDir, 'templates');

  // 确保 templates 目录存在
  if (!fs.existsSync(templatesDir)) {
    fs.mkdirSync(templatesDir, { recursive: true });
  }

  // 检查文件是否存在
  if (!fs.existsSync(templatePath)) {
    return { success: false, message: `模板文件不存在: ${templatePath}` };
  }

  try {
    const content = fs.readFileSync(templatePath, 'utf-8');
    let data: any;

    // 解析文件
    if (templatePath.endsWith('.yaml') || templatePath.endsWith('.yml')) {
      data = yaml.load(content);
    } else {
      data = JSON.parse(content);
    }

    // 验证模板结构
    if (!data.id || !data.name || !data.nodes) {
      return { success: false, message: '模板结构无效：缺少必填字段（id/name/nodes）' };
    }

    // 生成目标路径
    const fileName = path.basename(templatePath);
    const destPath = path.join(templatesDir, fileName);

    // 复制到 templates 目录
    fs.copyFileSync(templatePath, destPath);

    return {
      success: true,
      message: `模板导入成功: ${data.name}`,
      template: data
    };
  } catch (e: any) {
    return { success: false, message: `导入失败: ${e.message}` };
  }
}

/**
 * 导出当前清单为模板
 */
export async function exportAsTemplate(
  _config: ConfigLoader,
  checklist: ReviewChecklist,
  outputPath: string,
  format: 'json' | 'yaml' = 'json'
): Promise<{ success: boolean; message: string }> {
  // 创建模板对象（去除运行时数据）
  const template = {
    id: `${checklist.id}-template`,
    name: `${checklist.name}（模板）`,
    description: checklist.description,
    type: 'custom',
    version: '1.0.0',
    nodes: checklist.nodes,
    rootNodes: checklist.rootNodes,
    createdAt: new Date().toISOString()
  };

  try {
    let content: string;
    let finalPath = outputPath;

    if (format === 'yaml') {
      content = yaml.dump(template, { indent: 2 });
      if (!outputPath.endsWith('.yaml') && !outputPath.endsWith('.yml')) {
        finalPath = outputPath + '.yaml';
      }
    } else {
      content = JSON.stringify(template, null, 2);
      if (!outputPath.endsWith('.json')) {
        finalPath = outputPath + '.json';
      }
    }

    fs.writeFileSync(finalPath, content, 'utf-8');
    return { success: true, message: `模板导出成功: ${finalPath}` };
  } catch (e: any) {
    return { success: false, message: `导出失败: ${e.message}` };
  }
}

/**
 * 创建 template 子命令
 */
export function createTemplateCommand(): Command {
  const templateCmd = new Command('template');
  templateCmd
    .description('模板管理：显示内置模板列表、导入自定义模板、导出当前清单为模板')
    .alias('t');

  // 列出模板
  templateCmd
    .command('list')
    .description('显示可用模板列表')
    .alias('ls')
    .action(async () => {
      const config = new ConfigLoader();
      await config.loadConfig();

      const templates = listTemplates(config);

      console.log('\n\x1b[1m📁 可用模板\x1b[0m\n');
      if (templates.length === 0) {
        console.log('  暂无可用模板');
      } else {
        for (const tmpl of templates) {
          const exists = fs.existsSync(tmpl.path);
          const status = exists ? '✓' : '✗';
          console.log(`  ${status} ${tmpl.name} (${tmpl.type})`);
          console.log(`      ${tmpl.description}`);
          console.log(`      路径: ${tmpl.path}`);
          console.log('');
        }
      }
    });

  // 导入模板
  templateCmd
    .command('import')
    .description('导入自定义模板（YAML/JSON）')
    .argument('<path>', '模板文件路径')
    .action(async (templatePath: string) => {
      const config = new ConfigLoader();
      await config.loadConfig();

      const result = await importTemplate(config, templatePath);

      if (result.success) {
        console.log(`\n✅ ${result.message}\n`);
      } else {
        console.error(`\n❌ ${result.message}\n`);
        process.exit(1);
      }
    });

  // 导出模板
  templateCmd
    .command('export')
    .description('将当前清单导出为模板')
    .argument('<path>', '输出文件路径')
    .option('-f, --format <type>', '导出格式: json|yaml', 'json')
    .action(async (outputPath: string, options: { format?: string }) => {
      const config = new ConfigLoader();
      await config.loadConfig();

      // 加载当前清单
      const dataDir = config.getConfig().dataDir;
      const checklistPath = path.join(dataDir, 'current-checklist.json');

      let checklist: ReviewChecklist;
      if (fs.existsSync(checklistPath)) {
        const content = fs.readFileSync(checklistPath, 'utf-8');
        checklist = JSON.parse(content);
      } else {
        console.error('\n❌ 当前无清单数据，请先创建或加载清单\n');
        process.exit(1);
      }

      const format = (options.format || 'json') as 'json' | 'yaml';
      const result = await exportAsTemplate(config, checklist, outputPath, format);

      if (result.success) {
        console.log(`\n✅ ${result.message}\n`);
      } else {
        console.error(`\n❌ ${result.message}\n`);
        process.exit(1);
      }
    });

  // 默认：列出模板
  templateCmd.action(async () => {
    const config = new ConfigLoader();
    await config.loadConfig();

    const templates = listTemplates(config);

    console.log('\n\x1b[1m📁 可用模板列表\x1b[0m\n');
    if (templates.length === 0) {
      console.log('  暂无可用模板');
      console.log('\n  使用以下命令管理模板：');
      console.log('    rct template list     - 列出所有模板');
      console.log('    rct template import   - 导入自定义模板');
      console.log('    rct template export   - 导出当前清单为模板');
    } else {
      console.log(`  共 ${templates.length} 个模板：\n`);
      for (const tmpl of templates) {
        const exists = fs.existsSync(tmpl.path);
        const status = exists ? '✓' : '○';
        console.log(`  ${status} ${tmpl.name} (${tmpl.type})`);
        console.log(`      ${tmpl.description}`);
        console.log('');
      }
      console.log('  使用帮助：');
      console.log('    rct template list     - 列出所有模板');
      console.log('    rct template import <path>  - 导入自定义模板');
      console.log('    rct template export <path>  - 导出当前清单为模板');
    }
    console.log('');
  });

  return templateCmd;
}