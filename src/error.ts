/**
 * 评审清单追踪器 - 错误处理与日志
 * 捕获 CLI 参数错误/文件读取错误/配置错误，输出友好错误提示（中文），写入 logs/error.log
 */

import * as fs from 'fs';
import * as path from 'path';

/** CLI 错误类 */
export class CliError extends Error {
  public readonly exitCode: number;
  public readonly category: 'argument' | 'file' | 'config' | 'validation' | 'system';

  public constructor(
    message: string,
    exitCode: number = 1,
    category: 'argument' | 'file' | 'config' | 'validation' | 'system' = 'system'
  ) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
    this.category = category;
    this.message = message;
  }
}

/** 错误类别标签（中文） */
const ERROR_CATEGORY_LABELS: Record<CliError['category'], string> = {
  argument: '参数错误',
  file: '文件错误',
  config: '配置错误',
  validation: '验证错误',
  system: '系统错误'
};

/** 日志目录 */
const LOG_DIR = 'logs';

/** 错误日志文件 */
const ERROR_LOG_FILE = 'error.log';

/** 初始化日志目录 */
function initLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

/** 获取日志文件路径 */
function getLogFilePath(): string {
  initLogDir();
  return path.join(LOG_DIR, ERROR_LOG_FILE);
}

/** 格式化日志时间戳 */
function formatLogTimestamp(): string {
  const now = new Date();
  return now.toISOString();
}

/** 写入错误日志 */
function logError(error: Error | CliError, context?: string): void {
  initLogDir();

  const timestamp = formatLogTimestamp();
  const category = error instanceof CliError ? error.category : 'system';
  const categoryLabel = ERROR_CATEGORY_LABELS[category];

  const logEntry = [
    `[${timestamp}]`,
    `[${categoryLabel}]`,
    context ? `[${context}]` : '',
    `${error.name}: ${error.message}`,
    error.stack ? `\n${error.stack}` : '',
    '\n---\n'
  ].filter(Boolean).join(' ');

  try {
    fs.appendFileSync(getLogFilePath(), logEntry, 'utf-8');
  } catch (e) {
    // 忽略写入日志失败
    console.error('⚠️  写入日志文件失败');
  }
}

/**
 * 错误处理中间件
 */
function errorHandler(error: unknown): void {
  if (error instanceof CliError) {
    // CLI 错误 - 友好输出
    console.error(`\n\x1b[31m❌ ${ERROR_CATEGORY_LABELS[error.category]}：${error.message}\x1b[0m\n`);
    logError(error);
    process.exit(error.exitCode);
  } else if (error instanceof Error) {
    // 普通错误
    console.error(`\n\x1b[31m❌ 错误：${error.message}\x1b[0m\n`);
    logError(error);
    process.exit(1);
  } else {
    // 未知错误
    const unknownError = new Error(String(error));
    console.error(`\n\x1b[31m❌ 系统错误：${unknownError.message}\x1b[0m\n`);
    logError(unknownError);
    process.exit(1);
  }
}

/**
 * 设置日志记录器
 */
function setupLogger(): void {
  // 初始化日志目录
  initLogDir();

  // 捕获未处理的错误
  process.on('uncaughtException', (error) => {
    logError(error, 'uncaughtException');
    console.error('\n\x1b[31m❌ 发现未处理的异常，程序即将退出\x1b[0m');
    console.error(error.message);
    process.exit(1);
  });

  // 捕获未处理的 Promise 拒绝
  process.on('unhandledRejection', (reason, _promise) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    logError(error, 'unhandledRejection');
    console.error('\n\x1b[31m❌ 发现未处理的 Promise 拒绝\x1b[0m');
    console.error(error.message);
    // 不强制退出，因为可能某些操作已经完成
  });
}

/**
 * 创建 CLI 错误
 */
function createArgumentError(message: string): CliError {
  return new CliError(message, 1, 'argument');
}

function createFileError(message: string): CliError {
  return new CliError(message, 1, 'file');
}

function createConfigError(message: string): CliError {
  return new CliError(message, 1, 'config');
}

function createValidationError(message: string): CliError {
  return new CliError(message, 1, 'validation');
}

function createSystemError(message: string): CliError {
  return new CliError(message, 1, 'system');
}

/**
 * 打印友好错误信息（带图标和颜色）
 */
function printError(message: string, category: CliError['category'] = 'system'): void {
  const icon = category === 'argument' ? '⚠️' : category === 'file' ? '📁' : '❌';
  const label = ERROR_CATEGORY_LABELS[category];
  console.error(`\n${icon} \x1b[31m[${label}] ${message}\x1b[0m\n`);
}

/**
 * 打印警告信息
 */
function printWarning(message: string): void {
  console.error(`\n⚠️  \x1b[33m[警告] ${message}\x1b[0m\n`);
}

/**
 * 打印成功信息
 */
function printSuccess(message: string): void {
  console.log(`\n✅ \x1b[32m${message}\x1b[0m\n`);
}

/**
 * 打印信息
 */
function printInfo(message: string): void {
  console.log(`\nℹ️  ${message}\n`);
}

export { CliError as CliErrorClass, ERROR_CATEGORY_LABELS, LOG_DIR, ERROR_LOG_FILE, getLogFilePath, logError, errorHandler, setupLogger, createArgumentError, createFileError, createConfigError, createValidationError, createSystemError, printError, printWarning, printSuccess, printInfo };