/**
 * server/api/upload.post.ts
 * 文件上传接口
 * 接收 multipart/form-data 格式的 OBJ 或 GLB 文件，保存到 data/uploads/ 目录
 * GLB 文件会自动转换为 OBJ 格式供 QuadriFlow 处理
 * 返回文件 ID、原始文件名、文件大小和原始格式
 */

import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { v4 as uuidv4 } from 'uuid'
import type { UploadResponse, ModelFormat } from '~~/shared/types/task'

/** 允许的最大文件大小（50MB） */
const MAX_FILE_SIZE = 50 * 1024 * 1024

/** 允许的文件扩展名及对应格式 */
const ALLOWED_EXTENSIONS: Record<string, ModelFormat> = {
  '.obj': 'obj',
  '.glb': 'glb'
}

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
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf('.'))
  const originalFormat = ALLOWED_EXTENSIONS[ext]

  if (!originalFormat) {
    throw createError({
      statusCode: 400,
      statusMessage: '仅支持 .obj 和 .glb 格式的三角网格文件'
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

  // 生成唯一文件 ID
  const fileId = uuidv4()

  try {
    if (originalFormat === 'glb') {
      // GLB 文件：保存原始 GLB + 转换为 OBJ
      const glbPath = resolve(`data/uploads/${fileId}.glb`)
      const objPath = resolve(`data/uploads/${fileId}.obj`)

      await writeFile(glbPath, fileField.data)
      console.log(`[Upload] GLB 文件已保存: ${fileName} -> ${fileId}.glb (${fileSize} bytes)`)

      // 转换 GLB → OBJ（QuadriFlow 仅支持 OBJ 输入）
      await convertGlbToObj(glbPath, objPath)
      console.log(`[Upload] GLB → OBJ 转换完成: ${fileId}.obj`)
    } else {
      // OBJ 文件：直接保存
      const savePath = resolve(`data/uploads/${fileId}.obj`)
      await writeFile(savePath, fileField.data)
      console.log(`[Upload] OBJ 文件已保存: ${fileName} -> ${fileId}.obj (${fileSize} bytes)`)
    }
  } catch (err) {
    console.error(`[Upload] 文件处理失败:`, err)
    throw createError({
      statusCode: 500,
      statusMessage: err instanceof Error ? err.message : '文件保存失败，请重试'
    })
  }

  return {
    fileId,
    fileName,
    fileSize,
    originalFormat
  }
})
