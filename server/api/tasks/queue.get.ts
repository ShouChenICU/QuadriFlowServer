/**
 * server/api/tasks/queue.get.ts
 * 查询队列整体状态接口
 * 返回当前排队数、处理中数量、最大并发等信息
 */

import type { QueueInfo } from '~~/shared/types/task'

export default defineEventHandler((): QueueInfo => {
  return taskQueue.getQueueInfo()
})
