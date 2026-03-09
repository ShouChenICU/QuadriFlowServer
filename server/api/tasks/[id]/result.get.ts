/**
 * server/api/tasks/[id]/result.get.ts
 * 下载任务处理结果接口
 * 返回 QuadriFlow 处理后的 OBJ 文件（仅在任务完成后可用）
 */

import { createReadStream } from 'node:fs'
import { basename } from 'node:path'

export default defineEventHandler((event) => {
  // 从路由参数获取任务 ID
  const taskId = getRouterParam(event, 'id')

  if (!taskId) {
    throw createError({
      statusCode: 400,
      statusMessage: '缺少任务 ID'
    })
  }

  // 获取任务信息以检查状态
  const taskInfo = taskQueue.getTask(taskId)

  if (!taskInfo) {
    throw createError({
      statusCode: 404,
      statusMessage: '任务不存在或已过期'
    })
  }

  if (taskInfo.status !== 'completed') {
    throw createError({
      statusCode: 409,
      statusMessage: `任务尚未完成，当前状态: ${taskInfo.status}`
    })
  }

  // 获取输出文件路径
  const outputPath = taskQueue.getOutputPath(taskId)

  if (!outputPath) {
    throw createError({
      statusCode: 404,
      statusMessage: '输出文件不存在，可能已被清理'
    })
  }

  // 设置响应头，触发文件下载
  const fileName = `quadriflow_${basename(taskInfo.originalFileName, '.obj')}_${taskId.slice(0, 8)}.obj`
  setHeaders(event, {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
    'Cache-Control': 'no-cache'
  })

  // 以流的方式返回文件内容
  return sendStream(event, createReadStream(outputPath))
})
