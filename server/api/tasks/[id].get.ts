/**
 * server/api/tasks/[id].get.ts
 * 查询单个任务状态接口
 * 根据任务 ID 返回任务详细信息（状态、参数、时间戳、文件统计等）
 */

import type { TaskInfo } from '~~/shared/types/task'

export default defineEventHandler((event): TaskInfo => {
  // 从路由参数获取并校验任务 ID
  const rawId = getRouterParam(event, 'id')
  const parseResult = taskIdSchema.safeParse(rawId)

  if (!parseResult.success) {
    throw createError({
      statusCode: 400,
      statusMessage: formatZodError(parseResult.error)
    })
  }

  // 从队列中查询任务信息
  const taskInfo = taskQueue.getTask(parseResult.data)

  if (!taskInfo) {
    throw createError({
      statusCode: 404,
      statusMessage: '任务不存在或已过期'
    })
  }

  return taskInfo
})
