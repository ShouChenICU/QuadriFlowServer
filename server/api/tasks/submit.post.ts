/**
 * server/api/tasks/submit.post.ts
 * 提交 QuadriFlow 处理任务接口
 * 接收上传文件 ID 和处理参数，使用 Zod 校验后创建任务并加入队列
 */

import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import type { SubmitTaskResponse } from '~~/shared/types/task'

export default defineEventHandler(async (event): Promise<SubmitTaskResponse> => {
  // IP 频率限制：每分钟最多 5 次提交
  const clientIp = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!checkRateLimit(clientIp, { windowMs: 60000, maxRequests: 5 })) {
    throw createError({
      statusCode: 429,
      statusMessage: '提交过于频繁，请稍后再试'
    })
  }

  // 解析并校验请求体（使用 Zod）
  const body = await readBody(event)
  const parseResult = submitTaskSchema.safeParse(body)

  if (!parseResult.success) {
    throw createError({
      statusCode: 400,
      statusMessage: formatZodError(parseResult.error)
    })
  }

  const { fileId, params } = parseResult.data

  // 校验上传文件是否存在（OBJ 始终存在，无论原始为 OBJ 还是 GLB 转换后）
  const objPath = resolve(`data/uploads/${fileId}.obj`)
  if (!existsSync(objPath)) {
    throw createError({
      statusCode: 404,
      statusMessage: '上传文件不存在或已过期，请重新上传'
    })
  }

  // 检测原始上传格式（GLB 上传时会同时保留 .glb 原始文件）
  const glbPath = resolve(`data/uploads/${fileId}.glb`)
  const originalFormat = existsSync(glbPath) ? 'glb' : 'obj'
  const originalFileName = originalFormat === 'glb' ? `${fileId}.glb` : `${fileId}.obj`

  // 提交任务到队列
  const result = taskQueue.submit(fileId, originalFileName, params, originalFormat)

  if (!result) {
    throw createError({
      statusCode: 503,
      statusMessage: '任务队列已满，请稍后再试'
    })
  }

  console.log(`[API] 任务已提交: ${result.taskId}, 队列位置: ${result.queuePosition}`)

  return {
    taskId: result.taskId,
    queuePosition: result.queuePosition
  }
})
