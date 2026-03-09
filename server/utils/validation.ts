/**
 * server/utils/validation.ts
 * Zod 校验模式定义
 * 集中管理所有 API 请求参数的校验规则
 */

import { z } from 'zod'

/** QuadriFlow 处理参数校验模式 */
export const quadriFlowParamsSchema = z.object({
  /** 目标四边形面数（正整数，可选） */
  faceCount: z
    .number()
    .int({ message: '目标面数必须为整数' })
    .positive({ message: '目标面数必须为正数' })
    .optional(),
  /** 保留尖锐边缘 */
  sharp: z.boolean().optional().default(false),
  /** 保持边界不变 */
  boundary: z.boolean().optional().default(false),
  /** 自适应尺度 */
  adaptive: z.boolean().optional().default(false),
  /** 最小费用流拓扑优化 */
  mcf: z.boolean().optional().default(false),
  /** SAT 求解器拓扑修复 */
  sat: z.boolean().optional().default(false),
  /** 随机种子（整数，可选） */
  seed: z.number().int({ message: '随机种子必须为整数' }).optional()
})

/** 提交任务请求体校验模式 */
export const submitTaskSchema = z.object({
  /** 上传文件 ID（UUID 格式） */
  fileId: z.string({ message: '文件 ID 不能为空' }).uuid({ message: '文件 ID 格式无效' }),
  /** QuadriFlow 处理参数 */
  params: quadriFlowParamsSchema.optional().default({
    sharp: false,
    boundary: false,
    adaptive: false,
    mcf: false,
    sat: false
  })
})

/** 任务 ID 路由参数校验模式 */
export const taskIdSchema = z
  .string({ message: '任务 ID 不能为空' })
  .uuid({ message: '任务 ID 格式无效' })

/**
 * 格式化 Zod 校验错误为可读的中文信息
 * @param error - Zod 错误对象
 * @returns 格式化后的错误信息字符串
 */
export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `[${issue.path.join('.')}] ` : ''
      return `${path}${issue.message}`
    })
    .join('; ')
}
