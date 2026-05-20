/**
 * 评审清单追踪器 - 数据持久化
 * 将当前清单状态保存到 JSON 文件，下次运行时自动加载，支持 save/load 命令
 */

import { ReviewChecklist } from './model';
import { ConfigLoader } from './config';
import * as fs from 'fs';
import * as path from 'path';

/** 默认清单文件名 */
const DEFAULT_CHECKLIST_FILE = 'current-checklist.json';

/** 自动保存间隔（毫秒） */
const DEFAULT_AUTO_SAVE_INTERVAL = 30000;

/** 备份目录 */
const BACKUP_DIR = 'backups';

/**
 * 获取存储路径
 */
function getStoragePath(config: ConfigLoader, fileName?: string): string {
  const dataDir = config.getConfig().dataDir;
  return path.join(dataDir, fileName || DEFAULT_CHECKLIST_FILE);
}

/**
 * 保存清单到文件
 */
function saveChecklist(checklist: ReviewChecklist, config: ConfigLoader, fileName?: string): void {
  const dataDir = config.getConfig().dataDir;

  // 确保目录存在
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const filePath = getStoragePath(config, fileName);

  // 更新清单时间戳
  checklist.updatedAt = new Date().toISOString();

  // 写入文件
  const content = JSON.stringify(checklist, null, 2);
  fs.writeFileSync(filePath, content, 'utf-8');
}

/**
 * 从文件加载清单
 */
function loadChecklist(config: ConfigLoader, fileName?: string): ReviewChecklist | null {
  const filePath = getStoragePath(config, fileName);

  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as ReviewChecklist;
  } catch (e) {
    if (e instanceof Error) {
      throw new Error(`加载清单失败: ${e.message}`);
    }
    throw new Error('加载清单失败');
  }
}

/**
 * 检查清单文件是否存在
 */
function checklistExists(config: ConfigLoader, fileName?: string): boolean {
  const filePath = getStoragePath(config, fileName);
  return fs.existsSync(filePath);
}

/**
 * 删除清单文件
 */
function deleteChecklist(config: ConfigLoader, fileName?: string): void {
  const filePath = getStoragePath(config, fileName);

  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

/**
 * 创建备份
 */
function createBackup(config: ConfigLoader, fileName?: string): string | null {
  const filePath = getStoragePath(config, fileName);

  if (!fs.existsSync(filePath)) {
    return null;
  }

  // 确保备份目录存在
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  // 生成备份文件名（带时间戳）
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const originalName = fileName || DEFAULT_CHECKLIST_FILE;
  const backupName = `${originalName.replace('.json', '')}-${timestamp}.json`;
  const backupPath = path.join(BACKUP_DIR, backupName);

  try {
    fs.copyFileSync(filePath, backupPath);
    return backupPath;
  } catch {
    return null;
  }
}

/**
 * 列出所有备份
 */
function listBackups(): string[] {
  if (!fs.existsSync(BACKUP_DIR)) {
    return [];
  }

  try {
    const files = fs.readdirSync(BACKUP_DIR);
    return files
      .filter(f => f.endsWith('.json'))
      .map(f => path.join(BACKUP_DIR, f))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * 从备份恢复
 */
function restoreFromBackup(config: ConfigLoader, backupPath: string): void {
  if (!fs.existsSync(backupPath)) {
    throw new Error('备份文件不存在');
  }

  const content = fs.readFileSync(backupPath, 'utf-8');
  const checklist = JSON.parse(content) as ReviewChecklist;

  // 保存到当前文件
  saveChecklist(checklist, config);
}

/**
 * 自动保存钩子
 */
function createAutoSaveHook(
  config: ConfigLoader,
  getChecklist: () => ReviewChecklist,
  interval?: number
): { start: () => void; stop: () => void } {
  let timer: NodeJS.Timeout | null = null;
  const saveInterval = interval || DEFAULT_AUTO_SAVE_INTERVAL;

  return {
    start: () => {
      if (timer) {
        return;
      }

      timer = setInterval(() => {
        try {
          const checklist = getChecklist();
          if (checklist) {
            // 创建备份
            createBackup(config);
            // 保存
            saveChecklist(checklist, config);
          }
        } catch {
          // 忽略自动保存失败
        }
      }, saveInterval);
    },
    stop: () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }
  };
}

/**
 * 导出清单到指定路径
 */
function exportToPath(checklist: ReviewChecklist, targetPath: string): void {
  const dir = path.dirname(targetPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const content = JSON.stringify(checklist, null, 2);
  fs.writeFileSync(targetPath, content, 'utf-8');
}

/**
 * 从指定路径导入清单
 */
function importFromPath(targetPath: string): ReviewChecklist {
  if (!fs.existsSync(targetPath)) {
    throw new Error(`文件不存在: ${targetPath}`);
  }

  try {
    const content = fs.readFileSync(targetPath, 'utf-8');
    return JSON.parse(content) as ReviewChecklist;
  } catch (e) {
    if (e instanceof SyntaxError) {
      throw new Error('文件格式错误，不是有效的 JSON');
    }
    throw new Error('读取文件失败');
  }
}

/**
 * 获取清单文件信息
 */
function getChecklistInfo(config: ConfigLoader): {
  path: string;
  exists: boolean;
  size: number | null;
  modifiedAt: string | null;
} {
  const filePath = getStoragePath(config);

  if (!fs.existsSync(filePath)) {
    return {
      path: filePath,
      exists: false,
      size: null,
      modifiedAt: null
    };
  }

  const stats = fs.statSync(filePath);

  return {
    path: filePath,
    exists: true,
    size: stats.size,
    modifiedAt: stats.mtime.toISOString()
  };
}

export {
  DEFAULT_CHECKLIST_FILE,
  DEFAULT_AUTO_SAVE_INTERVAL,
  BACKUP_DIR,
  getStoragePath,
  saveChecklist,
  loadChecklist,
  checklistExists,
  deleteChecklist,
  createBackup,
  listBackups,
  restoreFromBackup,
  createAutoSaveHook,
  exportToPath,
  importFromPath,
  getChecklistInfo
};