/**
 * server/utils/objStats.ts
 * OBJ 文件统计分析工具
 * 读取 OBJ 文件并统计顶点数、面数、文件大小
 */

import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import type { FileStats } from '~~/shared/types/task'

/**
 * 分析 OBJ 文件，返回统计信息
 * @param filePath - OBJ 文件路径
 * @returns 文件统计信息，若文件不存在则返回 null
 */
export async function getObjFileStats(filePath: string): Promise<FileStats | null> {
  if (!existsSync(filePath)) return null

  try {
    // 获取文件大小
    const fileStat = await stat(filePath)
    const fileSize = fileStat.size

    // 读取文件内容并按行统计
    const content = await readFile(filePath, 'utf-8')
    const lines = content.split('\n')

    let vertexCount = 0
    let faceCount = 0

    for (const line of lines) {
      const trimmed = line.trim()
      // 顶点行以 "v " 开头（注意区分 vt, vn）
      if (trimmed.startsWith('v ')) {
        vertexCount++
      }
      // 面行以 "f " 开头
      else if (trimmed.startsWith('f ')) {
        faceCount++
      }
    }

    return { fileSize, vertexCount, faceCount }
  } catch (err) {
    console.error(`[ObjStats] 分析文件失败: ${filePath}`, err)
    return null
  }
}
