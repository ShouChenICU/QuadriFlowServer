/**
 * app/composables/useTaskWebSocket.ts
 * 任务状态 WebSocket 组合式函数
 * 提供 WebSocket 连接管理、任务订阅、消息解析能力
 * 自动处理重连、心跳保活，替代轮询方式实时获取任务状态
 */

import type { WsClientMessage, WsServerMessage, TaskInfo, QueueInfo } from '~~/shared/types/task'

/** WebSocket 连接状态 */
type WsStatus = 'connecting' | 'connected' | 'disconnected'

/** 事件回调接口 */
interface WsCallbacks {
  /** 任务状态更新回调 */
  onTaskUpdate?: (data: TaskInfo) => void
  /** 队列状态更新回调 */
  onQueueUpdate?: (data: QueueInfo) => void
  /** 连接状态变化回调 */
  onStatusChange?: (status: WsStatus) => void
}

/** WebSocket 配置 */
interface WsOptions {
  /** 心跳间隔（毫秒，默认 30s） */
  pingInterval?: number
  /** 重连延迟（毫秒，默认 3s） */
  reconnectDelay?: number
  /** 最大重连次数（默认 10 次） */
  maxReconnects?: number
}

/**
 * 任务 WebSocket 组合式函数
 * 管理 WebSocket 生命周期和消息转发
 *
 * @param callbacks - 事件回调
 * @param options - 连接配置
 */
export function useTaskWebSocket(callbacks: WsCallbacks = {}, options: WsOptions = {}) {
  const { pingInterval = 30000, reconnectDelay = 3000, maxReconnects = 10 } = options

  /** WebSocket 实例 */
  let ws: WebSocket | null = null

  /** 心跳定时器 */
  let pingTimer: ReturnType<typeof setInterval> | null = null

  /** 重连定时器 */
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  /** 当前重连次数 */
  let reconnectCount = 0

  /** 是否主动关闭（主动关闭不重连） */
  let intentionalClose = false

  /** 连接状态 */
  const status = ref<WsStatus>('disconnected')

  /**
   * 构建 WebSocket URL
   * 根据当前页面协议自动选择 ws/wss
   */
  function getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${window.location.host}/_ws`
  }

  /**
   * 发送消息到服务端
   * @param message - 要发送的消息
   */
  function send(message: WsClientMessage): void {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message))
    }
  }

  /** 启动心跳保活 */
  function startPing(): void {
    stopPing()
    pingTimer = setInterval(() => {
      send({ type: 'ping' })
    }, pingInterval)
  }

  /** 停止心跳 */
  function stopPing(): void {
    if (pingTimer) {
      clearInterval(pingTimer)
      pingTimer = null
    }
  }

  /**
   * 建立 WebSocket 连接
   * 自动处理 open/message/close/error 事件
   */
  function connect(): void {
    if (ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) {
      return
    }

    intentionalClose = false
    status.value = 'connecting'
    callbacks.onStatusChange?.('connecting')

    try {
      ws = new WebSocket(getWsUrl())
    } catch {
      status.value = 'disconnected'
      callbacks.onStatusChange?.('disconnected')
      scheduleReconnect()
      return
    }

    ws.onopen = () => {
      status.value = 'connected'
      reconnectCount = 0
      callbacks.onStatusChange?.('connected')
      startPing()
    }

    ws.onmessage = (event: MessageEvent) => {
      try {
        const message = JSON.parse(event.data as string) as WsServerMessage

        switch (message.type) {
          case 'task:update':
            callbacks.onTaskUpdate?.(message.data)
            break
          case 'queue:update':
            callbacks.onQueueUpdate?.(message.data)
            break
          case 'pong':
            // 心跳响应，无需处理
            break
          case 'error':
            console.warn('[WebSocket] 服务端错误:', message.message)
            break
        }
      } catch (err) {
        console.error('[WebSocket] 解析消息失败:', err)
      }
    }

    ws.onclose = () => {
      status.value = 'disconnected'
      callbacks.onStatusChange?.('disconnected')
      stopPing()

      if (!intentionalClose) {
        scheduleReconnect()
      }
    }

    ws.onerror = () => {
      // onclose 会在 onerror 之后触发，在那里处理重连
    }
  }

  /** 安排重连 */
  function scheduleReconnect(): void {
    if (reconnectCount >= maxReconnects) {
      console.warn(`[WebSocket] 已达最大重连次数 (${maxReconnects})，停止重连`)
      return
    }

    reconnectCount++
    const delay = reconnectDelay * Math.min(reconnectCount, 5) // 逐步增加延迟，最多5倍
    console.log(`[WebSocket] ${delay}ms 后尝试第 ${reconnectCount} 次重连...`)

    reconnectTimer = setTimeout(() => {
      connect()
    }, delay)
  }

  /**
   * 订阅任务状态更新
   * @param taskId - 要订阅的任务 ID
   */
  function subscribe(taskId: string): void {
    send({ type: 'subscribe', taskId })
  }

  /**
   * 取消订阅任务状态更新
   * @param taskId - 要取消订阅的任务 ID
   */
  function unsubscribe(taskId: string): void {
    send({ type: 'unsubscribe', taskId })
  }

  /** 断开 WebSocket 连接 */
  function disconnect(): void {
    intentionalClose = true
    stopPing()

    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }

    if (ws) {
      ws.close()
      ws = null
    }

    status.value = 'disconnected'
  }

  return {
    /** 当前连接状态 */
    status: readonly(status),
    /** 建立连接 */
    connect,
    /** 断开连接 */
    disconnect,
    /** 订阅任务 */
    subscribe,
    /** 取消订阅 */
    unsubscribe,
    /** 发送原始消息 */
    send
  }
}
