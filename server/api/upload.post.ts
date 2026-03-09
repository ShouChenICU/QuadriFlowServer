/**
 * server/api/upload.post.ts
 * 文件上传接口
 * 接收 multipart/form-data 格式的 OBJ 文件，保存到 data/uploads/ 目录
 * 返回文件 ID、原始文件名和文件大小
 */

import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { v4 as uuidv4 } from 'uuid'
import type { UploadResponse } from '~~/shared/types/task'

/** 允许的最大文件大小（50MB） */
const MAX_FILE_SIZE = 50 * 1024 * 1024

export default defineEventHandler(async (event): Promise<UploadResponse> => {
  // IP 频率限制：每分钟最多 10 次上传
  const clientIp = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!checkRateLimit(clientIp, { windowMs: 60000, maxRequests: 10 })) {
    throw createError({
      statusCode: 429,
      statusMessage: '请求过于频繁，请稍后再试'
    })
  }

  // 读取 multipart 表单数据
  const formData = await readMultipartFormData(event)

  if (!formData || formData.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: '请上传文件'
    })
  }

  // 从表单中查找文件字段（支持 field name 为 "file" 或 "model"）
  const fileField = formData.find((f) => f.name === 'file' || f.name === 'model')

  if (!fileField || !fileField.data || !fileField.filename) {
    throw createError({
      statusCode: 400,
      statusMessage: '未找到有效的文件字段（字段名应为 "file" 或 "model"）'
    })
  }

  // 校验文件扩展名
  const fileName = fileField.filename
  if (!fileName.toLowerCase().endsWith('.obj')) {
    throw createError({
      statusCode: 400,
      statusMessage: '仅支持 .obj 格式的三角网格文件'
    })
  }

  // 校验文件大小
  const fileSize = fileField.data.length
  if (fileSize > MAX_FILE_SIZE) {
    throw createError({
      statusCode: 400,
      statusMessage: `文件大小超过限制（最大 ${MAX_FILE_SIZE / 1024 / 1024}MB）`
    })
  }

  if (fileSize === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: '文件内容为空'
    })
  }

  // 生成唯一文件 ID 并保存文件
  const fileId = uuidv4()
  const savePath = resolve(`data/uploads/${fileId}.obj`)

  try {
    await writeFile(savePath, fileField.data)
    console.log(`[Upload] 文件已保存: ${fileName} -> ${fileId}.obj (${fileSize} bytes)`)
  } catch (err) {
    console.error(`[Upload] 文件保存失败:`, err)
    throw createError({
      statusCode: 500,
      statusMessage: '文件保存失败，请重试'
    })
  }

  return {
    fileId,
    fileName,
    fileSize
  }
})
