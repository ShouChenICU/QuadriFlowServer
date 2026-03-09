/**
 * server/api/tasks/[id]/input.get.ts
 * 获取任务的输入模型文件接口
 * 返回用户上传的原始模型文件（OBJ 或 GLB，供前端 Three.js 预览使用）
 */

import { createReadStream } from 'node:fs'

/** Content-Type 映射表 */
const CONTENT_TYPE_MAP: Record<string, string> = {
  obj: 'text/plain',
  glb: 'model/gltf-binary'
}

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

  // 获取原始输入文件路径（优先返回原始格式文件用于前端预览）
  const originalInput = taskQueue.getOriginalInputPath(taskId)

  if (!originalInput) {
    throw createError({
      statusCode: 404,
      statusMessage: '输入文件不存在，可能已被清理'
    })
  }

  // 根据文件格式设置正确的 Content-Type
  const contentType = CONTENT_TYPE_MAP[originalInput.format] || 'application/octet-stream'

  setHeaders(event, {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=3600'
  })

  return sendStream(event, createReadStream(originalInput.path))
})
