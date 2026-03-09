/**
 * server/routes/_ws.ts
 * WebSocket 端点处理器
 * 处理客户端连接、消息路由、心跳响应
 * 路由路径: ws://host/_ws
 */

import type { WsClientMessage } from '~~/shared/types/task'

export default defineWebSocketHandler({
  /**
   * 客户端连接时调用
   * 注册连接并推送当前队列状态
   */
  open(peer) {
    wsManager.addConnection(peer)

    // 连接后立即推送当前队列状态
    const queueInfo = taskQueue.getQueueInfo()
    wsManager.sendTo(peer, { type: 'queue:update', data: queueInfo })
  },

  /**
   * 收到客户端消息时调用
   * 根据消息类型分发处理
   */
  message(peer, message) {
    let parsed: WsClientMessage

    try {
      const text = typeof message === 'string' ? message : message.text()
      parsed = JSON.parse(text) as WsClientMessage
    } catch {
      wsManager.sendTo(peer, { type: 'error', message: '无效的 JSON 消息格式' })
      return
    }

    switch (parsed.type) {
      case 'subscribe': {
        // 订阅任务状态更新
        wsManager.subscribe(peer, parsed.taskId)
        // 立即推送当前任务状态
        const taskInfo = taskQueue.getTask(parsed.taskId)
        if (taskInfo) {
          wsManager.sendTo(peer, { type: 'task:update', data: taskInfo })
        } else {
          wsManager.sendTo(peer, {
            type: 'error',
            message: `任务 ${parsed.taskId} 不存在`
          })
        }
        break
      }

      case 'unsubscribe': {
        wsManager.unsubscribe(peer, parsed.taskId)
        break
      }

      case 'ping': {
        wsManager.sendTo(peer, { type: 'pong' })
        break
      }

      default: {
        wsManager.sendTo(peer, { type: 'error', message: '未知的消息类型' })
      }
    }
  },

  /**
   * 客户端断开连接时调用
   * 清理连接和所有订阅关系
   */
  close(peer) {
    wsManager.removeConnection(peer)
  },

  /**
   * WebSocket 错误
   */
  error(peer, error) {
    console.error(`[WebSocket] 连接错误 (peer: ${peer.id}):`, error)
    wsManager.removeConnection(peer)
  }
})
