/**
 * server/api/tasks/[id]/cancel.post.ts
 * 取消任务接口
 * 允许取消排队中的任务（处理中的任务不可取消）
 */

export default defineEventHandler((event) => {
  // 校验任务 ID
  const rawId = getRouterParam(event, 'id')
  const parseResult = taskIdSchema.safeParse(rawId)

  if (!parseResult.success) {
    throw createError({
      statusCode: 400,
      statusMessage: formatZodError(parseResult.error)
    })
  }

  const result = taskQueue.cancelTask(parseResult.data)

  if (!result.success) {
    throw createError({
      statusCode: result.statusCode,
      statusMessage: result.message
    })
  }

  return { message: result.message }
})
