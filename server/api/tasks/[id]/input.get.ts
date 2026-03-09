/**
 * server/api/tasks/[id]/input.get.ts
 * 获取任务的输入模型文件接口
 * 返回用户上传的原始 OBJ 文件（供前端 Three.js 预览使用）
 */

import { createReadStream } from 'node:fs'

export default defineEventHandler((event) => {
  // 从路由参数获取任务 ID
  const taskId = getRouterParam(event, 'id')

  if (!taskId) {
    throw createError({
      statusCode: 400,
      statusMessage: '缺少任务 ID'
    })
  }

  // 获取任务信息
  const taskInfo = taskQueue.getTask(taskId)

  if (!taskInfo) {
    throw createError({
      statusCode: 404,
      statusMessage: '任务不存在或已过期'
    })
  }

  // 获取输入文件路径
  const inputPath = taskQueue.getInputPath(taskId)

  if (!inputPath) {
    throw createError({
      statusCode: 404,
      statusMessage: '输入文件不存在，可能已被清理'
    })
  }

  // 设置响应头（以文本形式提供给前端加载）
  setHeaders(event, {
    'Content-Type': 'text/plain',
    'Cache-Control': 'public, max-age=3600'
  })

  return sendStream(event, createReadStream(inputPath))
})
