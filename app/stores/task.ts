/**
 * app/stores/task.ts
 * 任务状态管理 Store
 * 管理文件上传、任务提交、状态获取、结果下载等全流程
 * 优先使用 WebSocket 实时接收状态推送，自动降级为 HTTP 轮询
 */

import { defineStore } from 'pinia'
import type {
  UploadResponse,
  SubmitTaskResponse,
  TaskInfo,
  QueueInfo,
  QuadriFlowParams,
  ModelFormat
} from '~~/shared/types/task'

/** Store 内部状态类型 */
interface TaskState {
  /** 已上传文件信息 */
  uploadedFile: UploadResponse | null
  /** 当前任务信息 */
  currentTask: TaskInfo | null
  /** 队列状态 */
  queueInfo: QueueInfo | null
  /** 上传中 */
  uploading: boolean
  /** 提交中 */
  submitting: boolean
  /** 全局错误信息 */
  errorMessage: string
  /** 轮询定时器 ID（降级模式） */
  pollTimerId: ReturnType<typeof setInterval> | null
  /** WebSocket 连接状态 */
  wsConnected: boolean
}

export const useTaskStore = defineStore('task', {
  state: (): TaskState => ({
    uploadedFile: null,
    currentTask: null,
    queueInfo: null,
    uploading: false,
    submitting: false,
    errorMessage: '',
    pollTimerId: null,
    wsConnected: false
  }),

  getters: {
    /** 是否已上传文件 */
    hasFile: (state): boolean => state.uploadedFile !== null,

    /** 是否有活跃任务 */
    hasActiveTask: (state): boolean =>
      state.currentTask !== null &&
      (state.currentTask.status === 'queued' || state.currentTask.status === 'processing'),

    /** 任务是否完成 */
    isCompleted: (state): boolean => state.currentTask?.status === 'completed',

    /** 任务是否失败 */
    isFailed: (state): boolean => state.currentTask?.status === 'failed',

    /** 任务是否已取消 */
    isCancelled: (state): boolean => state.currentTask?.status === 'cancelled',

    /** 结果下载 URL */
    resultUrl: (state): string | null => {
      if (!state.currentTask || state.currentTask.status !== 'completed') return null
      return `/api/tasks/${state.currentTask.id}/result`
    },

    /** 输入模型预览 URL */
    inputModelUrl: (state): string | null => {
      if (!state.currentTask) return null
      return `/api/tasks/${state.currentTask.id}/input`
    },

    /** 输出模型预览 URL */
    outputModelUrl: (state): string | null => {
      if (!state.currentTask || state.currentTask.status !== 'completed') return null
      return `/api/tasks/${state.currentTask.id}/result`
    },

    /** 输入模型的原始格式（用于前端选择加载器） */
    inputModelFormat: (state): ModelFormat => {
      return state.currentTask?.originalFormat ?? state.uploadedFile?.originalFormat ?? 'obj'
    }
  },

  actions: {
    // ===== WebSocket 集成 =====

    /**
     * 初始化 WebSocket 连接
     * 连接成功后自动接收队列状态广播和任务推送
     */
    initWebSocket(): void {
      // 仅在客户端且未连接时初始化
      if (import.meta.server || (this as TaskStoreInstance)._ws) return

      const ws = useTaskWebSocket({
        onTaskUpdate: (taskInfo: TaskInfo) => {
          // 仅更新当前关注的任务
          if (this.currentTask && taskInfo.id === this.currentTask.id) {
            this.currentTask = taskInfo

            // 任务结束时停止轮询并断开 WebSocket
            if (
              taskInfo.status === 'completed' ||
              taskInfo.status === 'failed' ||
              taskInfo.status === 'cancelled'
            ) {
              this.stopPolling()
              this.destroyWebSocket()
            }
          }
        },
        onQueueUpdate: (queueInfo: QueueInfo) => {
          this.queueInfo = queueInfo
        },
        onStatusChange: (status) => {
          this.wsConnected = status === 'connected'

          // WebSocket 断开后，如果有活跃任务则降级为轮询
          if (status === 'disconnected' && this.hasActiveTask && this.currentTask) {
            this.startPolling(this.currentTask.id)
          }

          // WebSocket 重连成功后，停止轮询并重新订阅
          if (status === 'connected') {
            this.stopPolling()
            if (this.currentTask) {
              ;(this as TaskStoreInstance)._ws?.subscribe(this.currentTask.id)
            }
          }
        }
      })

      // 将 ws 实例存储为非响应式属性（避免 Proxy 开销）
      ;(this as TaskStoreInstance)._ws = ws
      ws.connect()
    },

    /**
     * 通过 WebSocket 订阅指定任务的状态更新
     * @param taskId - 任务 ID
     */
    subscribeTask(taskId: string): void {
      const ws = (this as TaskStoreInstance)._ws
      if (ws && this.wsConnected) {
        ws.subscribe(taskId)
      } else {
        // WebSocket 不可用时降级为轮询
        this.startPolling(taskId)
      }
    },

    /**
     * 取消 WebSocket 任务订阅
     * @param taskId - 任务 ID
     */
    unsubscribeTask(taskId: string): void {
      ;(this as TaskStoreInstance)._ws?.unsubscribe(taskId)
    },

    /** 断开 WebSocket 连接 */
    destroyWebSocket(): void {
      ;(this as TaskStoreInstance)._ws?.disconnect()
      ;(this as TaskStoreInstance)._ws = null
      this.wsConnected = false
    },

    // ===== 文件上传 =====

    /**
     * 上传 OBJ 文件
     * @param file - 用户选择的文件对象
     */
    async uploadFile(file: File): Promise<void> {
      this.uploading = true
      this.errorMessage = ''

      try {
        const formData = new FormData()
        formData.append('file', file)

        const response = await $fetch<UploadResponse>('/api/upload', {
          method: 'POST',
          body: formData
        })

        this.uploadedFile = response
        // 上传新文件后清除旧任务
        if (this.currentTask) {
          this.unsubscribeTask(this.currentTask.id)
        }
        this.currentTask = null
        this.stopPolling()
      } catch (err) {
        this.errorMessage = err instanceof Error ? err.message : '文件上传失败'
        throw err
      } finally {
        this.uploading = false
      }
    },

    // ===== 任务提交 =====

    /**
     * 提交 QuadriFlow 处理任务
     * @param params - QuadriFlow 处理参数
     */
    async submitTask(params: QuadriFlowParams): Promise<void> {
      if (!this.uploadedFile) {
        this.errorMessage = '请先上传文件'
        return
      }

      this.submitting = true
      this.errorMessage = ''

      try {
        const response = await $fetch<SubmitTaskResponse>('/api/tasks/submit', {
          method: 'POST',
          body: {
            fileId: this.uploadedFile.fileId,
            params
          }
        })

        // 提交后立即查询一次任务状态
        await this.fetchTaskStatus(response.taskId)

        // 提交时建立 WebSocket 连接并订阅任务更新
        this.initWebSocket()
        this.subscribeTask(response.taskId)
      } catch (err) {
        this.errorMessage = err instanceof Error ? err.message : '任务提交失败'
        throw err
      } finally {
        this.submitting = false
      }
    },

    // ===== 状态查询（HTTP 降级 + 初始加载） =====

    /**
     * 查询任务状态（HTTP 方式）
     * @param taskId - 任务 ID
     */
    async fetchTaskStatus(taskId: string): Promise<void> {
      try {
        const taskInfo = await $fetch<TaskInfo>(`/api/tasks/${taskId}`)
        this.currentTask = taskInfo

        // 任务结束后停止轮询
        if (
          taskInfo.status === 'completed' ||
          taskInfo.status === 'failed' ||
          taskInfo.status === 'cancelled'
        ) {
          this.stopPolling()
        }
      } catch (err) {
        console.error('[TaskStore] 查询任务状态失败:', err)
      }
    },

    /**
     * 查询队列状态（HTTP 方式）
     */
    async fetchQueueInfo(): Promise<void> {
      try {
        this.queueInfo = await $fetch<QueueInfo>('/api/tasks/queue')
      } catch (err) {
        console.error('[TaskStore] 查询队列状态失败:', err)
      }
    },

    // ===== 轮询降级机制 =====

    /**
     * 开始轮询任务状态（每 2 秒，仅在 WebSocket 不可用时使用）
     * @param taskId - 任务 ID
     */
    startPolling(taskId: string): void {
      this.stopPolling()
      this.pollTimerId = setInterval(async () => {
        await this.fetchTaskStatus(taskId)
        await this.fetchQueueInfo()
      }, 2000)
    },

    /** 停止轮询 */
    stopPolling(): void {
      if (this.pollTimerId) {
        clearInterval(this.pollTimerId)
        this.pollTimerId = null
      }
    },

    // ===== 任务操作 =====

    /** 重置所有状态（开始新的处理流程） */
    reset(): void {
      if (this.currentTask) {
        this.unsubscribeTask(this.currentTask.id)
      }
      this.stopPolling()
      this.uploadedFile = null
      this.currentTask = null
      this.queueInfo = null
      this.errorMessage = ''
    },

    /**
     * 取消当前排队中的任务
     */
    async cancelTask(): Promise<void> {
      if (!this.currentTask) return

      try {
        await $fetch(`/api/tasks/${this.currentTask.id}/cancel`, {
          method: 'POST'
        })
        // 取消后刷新状态
        await this.fetchTaskStatus(this.currentTask.id)
        this.stopPolling()
      } catch (err) {
        this.errorMessage = err instanceof Error ? err.message : '取消任务失败'
      }
    }
  }
})

/** Store 实例类型扩展（包含非响应式的 _ws 属性） */
type TaskStoreInstance = ReturnType<typeof useTaskStore> & {
  _ws: ReturnType<typeof useTaskWebSocket> | null
}
