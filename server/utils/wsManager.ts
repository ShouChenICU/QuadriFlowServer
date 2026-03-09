/**
 * server/utils/wsManager.ts
 * WebSocket 连接管理器
 * 管理客户端连接、任务订阅关系，提供消息推送能力
 * 当任务状态变化时，向订阅了该任务的所有客户端推送更新
 */

import type { Peer } from 'crossws'
import type { TaskInfo, QueueInfo, WsServerMessage } from '~~/shared/types/task'

/** 客户端连接信息 */
interface ClientConnection {
  /** WebSocket 对等端 */
  peer: Peer
  /** 该连接订阅的任务 ID 集合 */
  subscribedTasks: Set<string>
}

/** WebSocket 连接管理器 */
class WsManager {
  /** 所有活跃连接（peerId -> ClientConnection） */
  private connections: Map<string, ClientConnection> = new Map()

  /** 任务 → 订阅者映射（taskId -> Set<peerId>），用于快速查找 */
  private taskSubscribers: Map<string, Set<string>> = new Map()

  /**
   * 注册新的 WebSocket 连接
   * @param peer - WebSocket 对等端
   */
  addConnection(peer: Peer): void {
    const peerId = peer.id ?? peer.toString()
    this.connections.set(peerId, {
      peer,
      subscribedTasks: new Set()
    })
    console.log(`[WsManager] 新连接: ${peerId}, 当前总连接数: ${this.connections.size}`)
  }

  /**
   * 移除 WebSocket 连接并清理所有订阅
   * @param peer - WebSocket 对等端
   */
  removeConnection(peer: Peer): void {
    const peerId = peer.id ?? peer.toString()
    const conn = this.connections.get(peerId)
    if (!conn) return

    // 清理该连接的所有订阅关系
    for (const taskId of conn.subscribedTasks) {
      const subscribers = this.taskSubscribers.get(taskId)
      if (subscribers) {
        subscribers.delete(peerId)
        if (subscribers.size === 0) {
          this.taskSubscribers.delete(taskId)
        }
      }
    }

    this.connections.delete(peerId)
    console.log(`[WsManager] 连接断开: ${peerId}, 当前总连接数: ${this.connections.size}`)
  }

  /**
   * 订阅任务状态更新
   * @param peer - WebSocket 对等端
   * @param taskId - 要订阅的任务 ID
   */
  subscribe(peer: Peer, taskId: string): void {
    const peerId = peer.id ?? peer.toString()
    const conn = this.connections.get(peerId)
    if (!conn) return

    conn.subscribedTasks.add(taskId)

    if (!this.taskSubscribers.has(taskId)) {
      this.taskSubscribers.set(taskId, new Set())
    }
    this.taskSubscribers.get(taskId)!.add(peerId)

    console.log(`[WsManager] ${peerId} 订阅任务: ${taskId}`)
  }

  /**
   * 取消订阅任务状态更新
   * @param peer - WebSocket 对等端
   * @param taskId - 要取消订阅的任务 ID
   */
  unsubscribe(peer: Peer, taskId: string): void {
    const peerId = peer.id ?? peer.toString()
    const conn = this.connections.get(peerId)
    if (!conn) return

    conn.subscribedTasks.delete(taskId)

    const subscribers = this.taskSubscribers.get(taskId)
    if (subscribers) {
      subscribers.delete(peerId)
      if (subscribers.size === 0) {
        this.taskSubscribers.delete(taskId)
      }
    }
  }

  /**
   * 向订阅了指定任务的所有客户端推送任务状态更新
   * @param taskId - 任务 ID
   * @param taskInfo - 最新的任务信息
   */
  notifyTaskUpdate(taskId: string, taskInfo: TaskInfo): void {
    const subscribers = this.taskSubscribers.get(taskId)
    if (!subscribers || subscribers.size === 0) return

    const message: WsServerMessage = { type: 'task:update', data: taskInfo }
    const payload = JSON.stringify(message)

    for (const peerId of subscribers) {
      const conn = this.connections.get(peerId)
      if (conn) {
        try {
          conn.peer.send(payload)
        } catch (err) {
          console.warn(`[WsManager] 推送消息失败 (peer: ${peerId}):`, err)
        }
      }
    }
  }

  /**
   * 向所有已连接的客户端广播队列状态更新
   * @param queueInfo - 最新的队列信息
   */
  broadcastQueueUpdate(queueInfo: QueueInfo): void {
    if (this.connections.size === 0) return

    const message: WsServerMessage = { type: 'queue:update', data: queueInfo }
    const payload = JSON.stringify(message)

    for (const conn of this.connections.values()) {
      try {
        conn.peer.send(payload)
      } catch (err) {
        console.warn('[WsManager] 广播队列状态失败:', err)
      }
    }
  }

  /**
   * 向指定客户端发送消息
   * @param peer - WebSocket 对等端
   * @param message - 要发送的消息
   */
  sendTo(peer: Peer, message: WsServerMessage): void {
    try {
      peer.send(JSON.stringify(message))
    } catch (err) {
      console.warn('[WsManager] 发送消息失败:', err)
    }
  }

  /** 获取当前连接数 */
  get connectionCount(): number {
    return this.connections.size
  }
}

/** 全局单例 WebSocket 管理器 */
export const wsManager = new WsManager()
