/**
 * 评审清单追踪器 - 配置文件验证
 * 检查 YAML/JSON 格式是否合法，验证必填字段，验证节点引用完整性
 */

import { ChecklistNode, ReviewChecklist } from './model';

/** 验证错误类 */
export class ValidationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
    this.message = message;
  }
}

/** 验证结果 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

/**
 * 验证配置清单结构
 */
function validateNodeStructure(node: ChecklistNode, path: string = ''): ValidationError[] {
  const errors: ValidationError[] = [];
  const currentPath = path ? `${path}.${node.name}` : node.name;

  // 检查必填字段
  if (!node.id || typeof node.id !== 'string') {
    errors.push(new ValidationError(`节点缺少有效 ID [${currentPath}]`));
  }

  if (!node.name || typeof node.name !== 'string') {
    errors.push(new ValidationError(`节点缺少有效名称 [${currentPath}]`));
  }

  if (node.name && node.name.trim().length === 0) {
    errors.push(new ValidationError(`节点名称不能为空 [${currentPath}]`));
  }

  if (node.name && node.name.length > 200) {
    errors.push(new ValidationError(`节点名称过长（最大200字符）[${currentPath}]`));
  }

  // 检查 deadline 格式
  if (node.deadline) {
    const deadlineDate = new Date(node.deadline);
    if (isNaN(deadlineDate.getTime())) {
      errors.push(new ValidationError(`截止时间格式不正确 [${currentPath}]`));
    }
  }

  // 检查 status 值
  const validStatuses = ['pending', 'in_progress', 'completed', 'skipped'];
  if (node.status && !validStatuses.includes(node.status)) {
    errors.push(new ValidationError(`节点状态值无效 [${currentPath}]: ${node.status}`));
  }

  // 递归验证子节点
  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      errors.push(...validateNodeStructure(child, currentPath));
    }
  }

  return errors;
}

/**
 * 验证节点引用完整性（父节点ID是否存在）
 */
function validateNodeReferences(checklist: ReviewChecklist): ValidationError[] {
  const errors: ValidationError[] = [];
  const nodeIds = new Set<string>();

  // 收集所有节点ID
  function collectNodeIds(nodes: ChecklistNode[]): void {
    for (const node of nodes) {
      nodeIds.add(node.id);
      if (node.children && node.children.length > 0) {
        collectNodeIds(node.children);
      }
    }
  }

  collectNodeIds(checklist.rootNodes);
  collectNodeIds(checklist.nodes);

  // 检查每个节点的子节点引用是否有效
  function checkChildReferences(nodes: ChecklistNode[], parentPath: string = ''): void {
    for (const node of nodes) {
      const currentPath = parentPath ? `${parentPath}.${node.name}` : node.name;
      if (node.children && Array.isArray(node.children)) {
        for (const child of node.children) {
          if (!nodeIds.has(child.id)) {
            errors.push(new ValidationError(
              `子节点引用无效 [${currentPath}] -> 子节点 ID: ${child.id}`
            ));
          }
          checkChildReferences([child], currentPath);
        }
      }
    }
  }

  checkChildReferences(checklist.rootNodes);

  return errors;
}

/**
 * 验证清单必填字段
 */
function validateRequiredFields(checklist: ReviewChecklist): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!checklist.id || typeof checklist.id !== 'string') {
    errors.push(new ValidationError('清单缺少有效 ID'));
  }

  if (!checklist.name || typeof checklist.name !== 'string') {
    errors.push(new ValidationError('清单缺少有效名称'));
  }

  if (checklist.name && checklist.name.trim().length === 0) {
    errors.push(new ValidationError('清单名称不能为空'));
  }

  if (!checklist.createdAt || typeof checklist.createdAt !== 'string') {
    errors.push(new ValidationError('清单缺少创建时间'));
  }

  if (!checklist.updatedAt || typeof checklist.updatedAt !== 'string') {
    errors.push(new ValidationError('清单缺少更新时间'));
  }

  return errors;
}

/**
 * 验证配置清单完整性和合法性
 */
function validateConfig(checklist: unknown): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: string[] = [];

  // 检查是否为对象
  if (!checklist || typeof checklist !== 'object') {
    return {
      valid: false,
      errors: [new ValidationError('配置文件格式错误：不是有效的 JSON 对象')],
      warnings: []
    };
  }

  const config = checklist as Record<string, unknown>;

  // 检查根节点列表
  if (!config.rootNodes || !Array.isArray(config.rootNodes)) {
    errors.push(new ValidationError('清单缺少 rootNodes 或 rootNodes 不是数组'));
  }

  if (!config.nodes || !Array.isArray(config.nodes)) {
    errors.push(new ValidationError('清单缺少 nodes 或 nodes 不是数组'));
  }

  // 如果基本结构缺失，停止进一步验证
  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const checklistTyped = config as unknown as ReviewChecklist;

  // 验证必填字段
  errors.push(...validateRequiredFields(checklistTyped));

  // 验证节点结构
  for (const node of checklistTyped.rootNodes) {
    errors.push(...validateNodeStructure(node));
  }

  // 验证节点引用完整性
  errors.push(...validateNodeReferences(checklistTyped));

  // 检查警告（不影响加载，但建议修复）
  if (checklistTyped.rootNodes.length === 0) {
    warnings.push('清单中没有根节点');
  }

  if (checklistTyped.nodes.length === 0) {
    warnings.push('清单中没有节点');
  }

  // 检查循环引用（通过检查重复 ID）
  const nodeIds = new Set<string>();
  function checkDuplicateIds(nodes: ChecklistNode[], path: string = ''): void {
    for (const node of nodes) {
      const currentPath = path ? `${path}.${node.id}` : node.id;
      if (nodeIds.has(node.id)) {
        errors.push(new ValidationError(`发现重复节点 ID: ${node.id} [${currentPath}]`));
      }
      nodeIds.add(node.id);
      if (node.children && node.children.length > 0) {
        checkDuplicateIds(node.children, currentPath);
      }
    }
  }
  checkDuplicateIds(checklistTyped.rootNodes);

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * 验证 JSON 字符串格式
 */
function validateJsonSyntax(jsonString: string): ValidationError[] {
  const errors: ValidationError[] = [];

  try {
    JSON.parse(jsonString);
  } catch (e) {
    if (e instanceof SyntaxError) {
      errors.push(new ValidationError(`JSON 格式错误: ${e.message}`));
    } else {
      errors.push(new ValidationError('JSON 解析失败'));
    }
  }

  return errors;
}

/**
 * 验证 YAML 字符串格式
 */
function validateYamlSyntax(yamlString: string): ValidationError[] {
  const errors: ValidationError[] = [];

  // 简单的 YAML 格式检查
  // 实际项目中应使用 yaml 库进行解析
  try {
    // 检查基本缩进一致性
    const lines = yamlString.split('\n');
    let lastIndent = 0;

    for (const line of lines) {
      if (line.trim() === '' || line.trim().startsWith('#')) {
        continue;
      }

      const indent = line.search(/\S/);
      if (indent === -1) continue;

      // 缩进应该是 2 的倍数
      if (indent % 2 !== 0 && indent < lastIndent) {
        errors.push(new ValidationError(`YAML 缩进不一致: "${line}"`));
        break;
      }

      lastIndent = indent;
    }
  } catch {
    errors.push(new ValidationError('YAML 格式验证失败'));
  }

  return errors;
}

export { ValidationError as ValidationErrorClass, validateConfig, validateNodeStructure, validateNodeReferences, validateRequiredFields, validateJsonSyntax, validateYamlSyntax };