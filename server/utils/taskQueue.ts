/**
 * server/utils/taskQueue.ts
 * 内存级任务队列管理器
 * 支持可配置的并发数和队列长度，管理任务完整生命周期
 * 包含自动清理过期任务和临时文件的机制
 */

import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { unlink } from 'node:fs/promises'
import { v4 as uuidv4 } from 'uuid'
import type {
  QuadriFlowParams,
  TaskStatus,
  TaskInfo,
  QueueInfo,
  FileStats,
  ModelFormat
} from '~~/shared/types/task'

/** 服务端内部任务数据结构（比 TaskInfo 多存储文件路径等内部字段） */
interface InternalTask {
  /** 任务唯一 ID */
  id: string
  /** 任务状态 */
  status: TaskStatus
  /** 原始文件名 */
  originalFileName: string
  /** 上传文件的 ID */
  fileId: string
  /** 输入文件路径（服务端绝对路径） */
  inputPath: string
  /** 输出文件路径（服务端绝对路径） */
  outputPath: string
  /** QuadriFlow 处理参数 */
  params: QuadriFlowParams
  /** 创建时间戳 */
  createdAt: number
  /** 开始处理时间戳 */
  startedAt?: number
  /** 完成时间戳 */
  completedAt?: number
  /** 失败时的错误信息 */
  error?: string
  /** 输入文件统计 */
  inputStats?: FileStats
  /** 输出文件统计 */
  outputStats?: FileStats
  /** 原始上传文件格式 */
  originalFormat: ModelFormat
  /** 原始上传文件路径（GLB 时与 inputPath 不同） */
  originalInputPath: string
}

/** 任务队列管理器类 */
class TaskQueue {
  /** 所有任务的映射（taskId -> InternalTask） */
  private tasks: Map<string, InternalTask> = new Map()

  /** 等待处理的任务 ID 队列（FIFO） */
  private queue: string[] = []

  /** 正在处理中的任务 ID 集合 */
  private processing: Set<string> = new Set()

  /** 最大并发处理数 */
  private maxConcurrency: number = 2

  /** 最大队列长度 */
  private maxQueueLength: number = 10

  /** 清理定时器 */
  private cleanupTimer: ReturnType<typeof setInterval> | null = null

  /** 数据过期时间（毫秒） */
  private dataExpiry: number = 3600000

  /**
   * 初始化队列配置
   * 从运行时配置中读取并发数、队列长度等参数
   */
  initialize(): void {
    const config = useRuntimeConfig()
    this.maxConcurrency = Number(config.quadriflow.maxConcurrency) || 2
    this.maxQueueLength = Number(config.quadriflow.maxQueueLength) || 10
    this.dataExpiry = Number(config.quadriflow.dataExpiry) || 3600000

    console.log(
      `[TaskQueue] 初始化完成 - 最大并发: ${this.maxConcurrency}, 最大队列: ${this.maxQueueLength}, 过期清理: ${this.dataExpiry}ms`
    )

    // 启动定期清理（每 10 分钟检查一次）
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredTasks()
    }, 600000)
  }

  /**
   * 提交新任务到队列
   * @param fileId - 已上传文件的 ID
   * @param originalFileName - 原始文件名
   * @param params - QuadriFlow 处理参数
   * @param originalFormat - 原始文件格式
   * @returns 任务 ID 和队列位置，或 null（队列已满）
   */
  submit(
    fileId: string,
    originalFileName: string,
    params: QuadriFlowParams,
    originalFormat: ModelFormat = 'obj'
  ): { taskId: string; queuePosition: number } | null {
    // 检查队列是否已满（排队中 + 处理中 的总数不超过限制）
    if (this.queue.length >= this.maxQueueLength) {
      return null
    }

    const taskId = uuidv4()
    const inputPath = resolve(`data/uploads/${fileId}.obj`)
    const outputPath = resolve(`data/outputs/${taskId}.obj`)
    // 原始文件路径（GLB 时指向 .glb，OBJ 时与 inputPath 相同）
    const originalInputPath =
      originalFormat === 'glb'
        ? resolve(`data/uploads/${fileId}.glb`)
        : inputPath

    // 创建内部任务对象
    const task: InternalTask = {
      id: taskId,
      status: 'queued',
      originalFileName,
      fileId,
      inputPath,
      outputPath,
      params,
      createdAt: Date.now(),
      originalFormat,
      originalInputPath
    }

    // 存入任务映射和队列
    this.tasks.set(taskId, task)
    this.queue.push(taskId)

    // 异步收集输入文件统计（不阻塞入队操作）
    getObjFileStats(inputPath).then((stats) => {
      if (stats) task.inputStats = stats
    })

    console.log(
      `[TaskQueue] 新任务入队: ${taskId}, 队列位置: ${this.queue.length}, 文件: ${originalFileName}`
    )

    // 通知 WebSocket 客户端（队列变更）
    this.notifyQueueChange()

    // 尝试调度下一个可执行的任务
    this.processNext()

    return { taskId, queuePosition: this.queue.length }
  }

  /**
   * 尝试从队列中取出任务并开始处理
   * 当有空闲并发槽时自动调度
   */
  private processNext(): void {
    // 只要有空闲槽位且队列中有任务，就继续调度
    while (this.processing.size < this.maxConcurrency && this.queue.length > 0) {
      const taskId = this.queue.shift()!
      const task = this.tasks.get(taskId)

      if (!task) {
        continue
      }

      // 更新任务状态为处理中
      task.status = 'processing'
      task.startedAt = Date.now()
      this.processing.add(taskId)

      console.log(
        `[TaskQueue] 开始处理任务: ${taskId}, 当前并发: ${this.processing.size}/${this.maxConcurrency}`
      )

      // 通知 WebSocket 客户端（任务状态变更为 processing + 队列变更）
      this.notifyTaskChange(task)
      this.notifyQueueChange()

      // 异步执行 QuadriFlow（不阻塞队列调度）
      this.executeTask(task)
    }
  }

  /**
   * 执行单个 QuadriFlow 任务
   * @param task - 内部任务对象
   */
  private async executeTask(task: InternalTask): Promise<void> {
    try {
      const config = useRuntimeConfig()
      const timeoutMs = Number(config.quadriflow.taskTimeout) || 300000

      // 调用 QuadriFlow 可执行文件
      const result = await runQuadriFlow(task.inputPath, task.outputPath, task.params, timeoutMs)

      if (result.success) {
        task.status = 'completed'
        task.completedAt = Date.now()

        // 收集输出文件统计
        task.outputStats = (await getObjFileStats(task.outputPath)) ?? undefined

        console.log(
          `[TaskQueue] 任务完成: ${task.id}, 耗时: ${task.completedAt - (task.startedAt || 0)}ms`
        )
      } else {
        task.status = 'failed'
        task.completedAt = Date.now()
        task.error = result.stderr || `QuadriFlow 退出码: ${result.exitCode}`
        console.error(`[TaskQueue] 任务失败: ${task.id}, 错误: ${task.error}`)
      }
    } catch (err) {
      task.status = 'failed'
      task.completedAt = Date.now()
      task.error = err instanceof Error ? err.message : '未知执行错误'
      console.error(`[TaskQueue] 任务异常: ${task.id}, 错误: ${task.error}`)
    } finally {
      // 释放并发槽位
      this.processing.delete(task.id)

      // 通知 WebSocket 客户端（任务状态变更 + 队列变更）
      this.notifyTaskChange(task)
      this.notifyQueueChange()

      // 继续调度下一个任务
      this.processNext()
    }
  }

  /**
   * 查询任务信息
   * @param taskId - 任务 ID
   * @returns 任务信息（面向客户端），或 null（不存在）
   */
  getTask(taskId: string): TaskInfo | null {
    const task = this.tasks.get(taskId)
    if (!task) return null

    // 计算当前队列位置（仅排队状态有效）
    let queuePosition: number | undefined
    if (task.status === 'queued') {
      const idx = this.queue.indexOf(taskId)
      queuePosition = idx >= 0 ? idx + 1 : undefined
    }

    // 映射为面向客户端的数据结构（隐藏内部路径等敏感信息）
    return {
      id: task.id,
      status: task.status,
      originalFileName: task.originalFileName,
      params: task.params,
      createdAt: task.createdAt,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      error: task.error,
      queuePosition,
      inputStats: task.inputStats,
      outputStats: task.outputStats,
      originalFormat: task.originalFormat
    }
  }

  /**
   * 获取任务的输出文件路径
   * @param taskId - 任务 ID
   * @returns 输出文件路径，或 null（任务不存在或未完成）
   */
  getOutputPath(taskId: string): string | null {
    const task = this.tasks.get(taskId)
    if (!task || task.status !== 'completed') return null

    // 确认输出文件存在
    if (!existsSync(task.outputPath)) return null

    return task.outputPath
  }

  /**
   * 获取任务的原始输入文件路径（用于前端预览）
   * GLB 上传时返回 .glb 文件，OBJ 上传时返回 .obj 文件
   * @param taskId - 任务 ID
   * @returns 文件路径和格式，或 null
   */
  getOriginalInputPath(taskId: string): { path: string; format: ModelFormat } | null {
    const task = this.tasks.get(taskId)
    if (!task) return null

    // 优先返回原始格式文件
    if (existsSync(task.originalInputPath)) {
      return { path: task.originalInputPath, format: task.originalFormat }
    }

    // 回退到 OBJ（始终存在）
    if (existsSync(task.inputPath)) {
      return { path: task.inputPath, format: 'obj' }
    }

    return null
  }

  /**
   * 获取任务的输入文件路径（OBJ 格式，用于 QuadriFlow 处理）
   * @param taskId - 任务 ID
   * @returns 输入文件路径，或 null（任务不存在）
   */
  getInputPath(taskId: string): string | null {
    const task = this.tasks.get(taskId)
    if (!task) return null

    if (!existsSync(task.inputPath)) return null

    return task.inputPath
  }

  /**
   * 取消指定任务
   * 仅允许取消排队中（queued）的任务，处理中的任务不可取消
   * @param taskId - 任务 ID
   * @returns 操作结果
   */
  cancelTask(taskId: string): { success: boolean; message: string; statusCode: number } {
    const task = this.tasks.get(taskId)

    if (!task) {
      return { success: false, message: '任务不存在或已过期', statusCode: 404 }
    }

    if (task.status === 'completed' || task.status === 'failed' || task.status === 'cancelled') {
      return {
        success: false,
        message: `任务已结束（状态: ${task.status}），无法取消`,
        statusCode: 409
      }
    }

    if (task.status === 'processing') {
      return { success: false, message: '任务正在处理中，暂不支持取消', statusCode: 409 }
    }

    // 从队列中移除
    const idx = this.queue.indexOf(taskId)
    if (idx >= 0) {
      this.queue.splice(idx, 1)
    }

    task.status = 'cancelled'
    task.completedAt = Date.now()

    console.log(`[TaskQueue] 任务已取消: ${taskId}`)

    // 通知 WebSocket 客户端（任务取消 + 队列变更）
    this.notifyTaskChange(task)
    this.notifyQueueChange()

    return { success: true, message: '任务已成功取消', statusCode: 200 }
  }

  /**
   * 获取队列整体状态信息
   * @returns 队列状态
   */
  getQueueInfo(): QueueInfo {
    return {
      queuedCount: this.queue.length,
      processingCount: this.processing.size,
      maxConcurrency: this.maxConcurrency,
      maxQueueLength: this.maxQueueLength
    }
  }

  /**
   * 清理过期任务和对应的文件
   * 删除超过 dataExpiry 时间的已完成/已失败任务
   */
  private async cleanupExpiredTasks(): Promise<void> {
    const now = Date.now()
    const expiredIds: string[] = []

    for (const [id, task] of this.tasks) {
      // 只清理已结束的任务（completed / failed / cancelled）
      if (task.status !== 'completed' && task.status !== 'failed' && task.status !== 'cancelled')
        continue

      const completedTime = task.completedAt || task.createdAt
      if (now - completedTime > this.dataExpiry) {
        expiredIds.push(id)
      }
    }

    for (const id of expiredIds) {
      const task = this.tasks.get(id)
      if (!task) continue

      // 尝试删除输入文件（OBJ）
      try {
        if (existsSync(task.inputPath)) {
          await unlink(task.inputPath)
        }
      } catch {
        console.warn(`[TaskQueue] 清理输入文件失败: ${task.inputPath}`)
      }

      // 尝试删除原始输入文件（GLB 上传时可能与 inputPath 不同）
      if (task.originalInputPath !== task.inputPath) {
        try {
          if (existsSync(task.originalInputPath)) {
            await unlink(task.originalInputPath)
          }
        } catch {
          console.warn(`[TaskQueue] 清理原始输入文件失败: ${task.originalInputPath}`)
        }
      }

      // 尝试删除输出文件
      try {
        if (existsSync(task.outputPath)) {
          await unlink(task.outputPath)
        }
      } catch {
        console.warn(`[TaskQueue] 清理输出文件失败: ${task.outputPath}`)
      }

      this.tasks.delete(id)
    }

    if (expiredIds.length > 0) {
      console.log(`[TaskQueue] 已清理 ${expiredIds.length} 个过期任务`)
    }
  }

  /** 销毁队列（清理定时器） */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
  }

  // ===== WebSocket 通知 =====

  /**
   * 通知订阅者任务状态已变更
   * @param task - 发生变更的内部任务对象
   */
  private notifyTaskChange(task: InternalTask): void {
    const taskInfo = this.getTask(task.id)
    if (taskInfo) {
      wsManager.notifyTaskUpdate(task.id, taskInfo)
    }
  }

  /**
   * 广播队列状态变更给所有连接的客户端
   */
  private notifyQueueChange(): void {
    wsManager.broadcastQueueUpdate(this.getQueueInfo())
  }
}

/** 全局单例任务队列实例 */
export const taskQueue = new TaskQueue()
