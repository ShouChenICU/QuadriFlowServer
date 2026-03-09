/**
 * shared/types/task.ts
 * 前后端共享的任务相关类型定义
 * 包含 QuadriFlow 参数、任务状态、API 请求/响应类型
 */

/** QuadriFlow 处理参数 */
export interface QuadriFlowParams {
  /** 目标四边形面数（不填则自动计算） */
  faceCount?: number
  /** 保留尖锐边缘 */
  sharp?: boolean
  /** 保持边界不变 */
  boundary?: boolean
  /** 自适应尺度 */
  adaptive?: boolean
  /** 最小费用流拓扑优化 */
  mcf?: boolean
  /** SAT 求解器拓扑修复 */
  sat?: boolean
  /** 随机种子 */
  seed?: number
}

/** 任务状态枚举 */
export type TaskStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled'

/** 文件统计信息 */
export interface FileStats {
  /** 文件大小（字节） */
  fileSize: number
  /** 顶点数量 */
  vertexCount: number
  /** 面数量 */
  faceCount: number
}

/** 任务信息（API 返回给客户端的数据结构） */
export interface TaskInfo {
  /** 任务唯一 ID */
  id: string
  /** 当前状态 */
  status: TaskStatus
  /** 原始文件名 */
  originalFileName: string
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
  /** 队列中的位置（仅 queued 状态有效） */
  queuePosition?: number
  /** 输入文件统计信息 */
  inputStats?: FileStats
  /** 输出文件统计信息（仅完成后可用） */
  outputStats?: FileStats
  /** 原始上传文件格式 */
  originalFormat?: ModelFormat
}

/** 支持的模型文件格式 */
export type ModelFormat = 'obj' | 'glb'

/** 上传文件响应 */
export interface UploadResponse {
  /** 上传后的文件 ID（UUID） */
  fileId: string
  /** 原始文件名 */
  fileName: string
  /** 文件大小（字节） */
  fileSize: number
  /** 原始文件格式 */
  originalFormat: ModelFormat
}

/** 提交任务请求体 */
export interface SubmitTaskRequest {
  /** 上传文件的 ID */
  fileId: string
  /** QuadriFlow 处理参数 */
  params: QuadriFlowParams
}

/** 提交任务响应 */
export interface SubmitTaskResponse {
  /** 任务 ID */
  taskId: string
  /** 队列位置 */
  queuePosition: number
}

/** 队列状态信息 */
export interface QueueInfo {
  /** 当前排队任务数 */
  queuedCount: number
  /** 当前处理中任务数 */
  processingCount: number
  /** 最大并发数 */
  maxConcurrency: number
  /** 最大队列长度 */
  maxQueueLength: number
}

// ===== WebSocket 消息协议 =====

/** 客户端发送的 WebSocket 消息类型 */
export type WsClientMessage =
  | { type: 'subscribe'; taskId: string }
  | { type: 'unsubscribe'; taskId: string }
  | { type: 'ping' }

/** 服务端推送的 WebSocket 消息类型 */
export type WsServerMessage =
  | { type: 'task:update'; data: TaskInfo }
  | { type: 'queue:update'; data: QueueInfo }
  | { type: 'pong' }
  | { type: 'error'; message: string }
