/**
 * server/plugins/init.ts
 * Nitro 服务端插件 - 服务初始化
 * 在服务启动时初始化任务队列和运行时数据目录
 */

import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineNitroPlugin(() => {
  // 确保数据目录存在
  const uploadsDir = resolve('data/uploads')
  const outputsDir = resolve('data/outputs')

  if (!existsSync(uploadsDir)) {
    mkdirSync(uploadsDir, { recursive: true })
    console.log(`[Init] 创建上传目录: ${uploadsDir}`)
  }
  if (!existsSync(outputsDir)) {
    mkdirSync(outputsDir, { recursive: true })
    console.log(`[Init] 创建输出目录: ${outputsDir}`)
  }

  // 初始化任务队列
  taskQueue.initialize()
  console.log('[Init] QuadriFlowServer 服务初始化完成')
})
