/**
 * server/utils/glbToObj.ts
 * GLB → OBJ 格式转换工具
 * 读取 GLB 二进制文件，提取所有网格的顶点和面数据，写入 OBJ 文本格式
 * 用于将用户上传的 GLB 模型转换为 QuadriFlow 可处理的 OBJ 格式
 */

import { readFile, writeFile } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'

/**
 * 将 GLB 文件转换为 OBJ 文件
 * 提取所有网格的几何数据（顶点位置 + 面索引），合并输出为单个 OBJ
 *
 * @param glbPath - 输入 GLB 文件路径
 * @param objPath - 输出 OBJ 文件路径
 * @throws 转换失败时抛出异常
 */
export async function convertGlbToObj(glbPath: string, objPath: string): Promise<void> {
  console.log(`[GLB→OBJ] 开始转换: ${glbPath} → ${objPath}`)

  // 读取 GLB 二进制数据
  const glbBuffer = await readFile(glbPath)

  // 使用 gltf-transform 解析 GLB（注册所有标准扩展以支持 KHR_mesh_quantization 等）
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  const doc: Document = await io.readBinary(new Uint8Array(glbBuffer))

  const lines: string[] = ['# Converted from GLB by QuadriFlow Server']

  /** 全局顶点偏移量（多网格合并时递增） */
  let vertexOffset = 0

  // 遍历文档中的所有网格
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      // 获取顶点位置属性
      const positionAccessor = primitive.getAttribute('POSITION')
      if (!positionAccessor) continue

      const positionArray = positionAccessor.getArray()
      if (!positionArray) continue

      const vertexCount = positionAccessor.getCount()

      // 写入顶点数据（v x y z）
      for (let i = 0; i < vertexCount; i++) {
        const x = positionArray[i * 3]
        const y = positionArray[i * 3 + 1]
        const z = positionArray[i * 3 + 2]
        lines.push(`v ${x} ${y} ${z}`)
      }

      // 获取面索引
      const indicesAccessor = primitive.getIndices()

      if (indicesAccessor) {
        // 有索引的网格：按三角形面写入（f v1 v2 v3，OBJ 索引从 1 开始）
        const indicesArray = indicesAccessor.getArray()
        if (indicesArray) {
          const indicesLen = indicesArray.length
          for (let i = 0; i + 2 < indicesLen; i += 3) {
            const a = (indicesArray[i] ?? 0) + vertexOffset + 1
            const b = (indicesArray[i + 1] ?? 0) + vertexOffset + 1
            const c = (indicesArray[i + 2] ?? 0) + vertexOffset + 1
            lines.push(`f ${a} ${b} ${c}`)
          }
        }
      } else {
        // 无索引的网格：每3个连续顶点构成一个三角形
        for (let i = 0; i < vertexCount; i += 3) {
          const a = i + vertexOffset + 1
          const b = i + 1 + vertexOffset + 1
          const c = i + 2 + vertexOffset + 1
          lines.push(`f ${a} ${b} ${c}`)
        }
      }

      vertexOffset += vertexCount
    }
  }

  if (vertexOffset === 0) {
    throw new Error('GLB 文件中未找到有效的网格数据')
  }

  // 写入 OBJ 文件
  await writeFile(objPath, lines.join('\n'), 'utf-8')

  console.log(`[GLB→OBJ] 转换完成: ${vertexOffset} 个顶点`)
}
