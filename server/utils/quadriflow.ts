/**
 * server/utils/quadriflow.ts
 * QuadriFlow 可执行文件调用封装
 * 负责拼接命令行参数、启动子进程、处理执行结果
 */

import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import type { QuadriFlowParams } from '~~/shared/types/task'

/** QuadriFlow 执行结果 */
interface QuadriFlowResult {
  /** 是否成功 */
  success: boolean
  /** 标准输出内容 */
  stdout: string
  /** 标准错误内容 */
  stderr: string
  /** 进程退出码 */
  exitCode: number | null
}

/**
 * 根据参数构建 QuadriFlow 命令行参数数组
 * @param inputPath - 输入文件路径
 * @param outputPath - 输出文件路径
 * @param params - QuadriFlow 可选参数
 * @returns 命令行参数数组
 */
function buildArgs(inputPath: string, outputPath: string, params: QuadriFlowParams): string[] {
  const args: string[] = ['-i', inputPath, '-o', outputPath]

  // 可选：目标四边形面数
  if (params.faceCount !== undefined && params.faceCount > 0) {
    args.push('-f', String(params.faceCount))
  }
  // 可选：保留尖锐边缘
  if (params.sharp) {
    args.push('-sharp')
  }
  // 可选：保持边界不变
  if (params.boundary) {
    args.push('-boundary')
  }
  // 可选：自适应尺度
  if (params.adaptive) {
    args.push('-adaptive')
  }
  // 可选：最小费用流拓扑优化
  if (params.mcf) {
    args.push('-mcf')
  }
  // 可选：SAT 求解器拓扑修复
  if (params.sat) {
    args.push('-sat')
  }
  // 可选：随机种子
  if (params.seed !== undefined) {
    args.push('-seed', String(params.seed))
  }

  return args
}

/**
 * 调用 QuadriFlow 可执行文件进行网格四边形化处理
 * @param inputPath - 输入 OBJ 文件路径
 * @param outputPath - 输出 OBJ 文件路径
 * @param params - QuadriFlow 处理参数
 * @param timeoutMs - 超时时间（毫秒）
 * @returns 执行结果
 */
export function runQuadriFlow(
  inputPath: string,
  outputPath: string,
  params: QuadriFlowParams,
  timeoutMs: number = 300000
): Promise<QuadriFlowResult> {
  // 获取运行时配置中的可执行文件路径
  const config = useRuntimeConfig()
  const execPath = resolve(config.quadriflow.executablePath as string)
  const args = buildArgs(inputPath, outputPath, params)

  console.log(`[QuadriFlow] 执行命令: ${execPath} ${args.join(' ')}`)

  return new Promise((resolvePromise) => {
    let stdout = ''
    let stderr = ''
    let killed = false

    // 启动子进程
    const child = spawn(execPath, args, {
      cwd: resolve('.'),
      stdio: ['ignore', 'pipe', 'pipe']
    })

    // 设置超时自动终止
    const timer = setTimeout(() => {
      killed = true
      child.kill('SIGKILL')
      console.warn(`[QuadriFlow] 任务超时 (${timeoutMs}ms)，已强制终止`)
    }, timeoutMs)

    // 收集标准输出
    child.stdout.on('data', (data: Buffer) => {
      stdout += data.toString()
    })

    // 收集标准错误
    child.stderr.on('data', (data: Buffer) => {
      stderr += data.toString()
    })

    // 进程结束处理
    child.on('close', (code: number | null) => {
      clearTimeout(timer)

      if (killed) {
        resolvePromise({
          success: false,
          stdout,
          stderr: stderr + '\n[QuadriFlow] 进程因超时被终止',
          exitCode: code
        })
        return
      }

      const success = code === 0
      if (success) {
        console.log(`[QuadriFlow] 处理完成，退出码: ${code}`)
      } else {
        console.error(`[QuadriFlow] 处理失败，退出码: ${code}，错误: ${stderr}`)
      }

      resolvePromise({ success, stdout, stderr, exitCode: code })
    })

    // 进程启动错误处理
    child.on('error', (err: Error) => {
      clearTimeout(timer)
      console.error(`[QuadriFlow] 进程启动失败:`, err)
      resolvePromise({
        success: false,
        stdout,
        stderr: `进程启动失败: ${err.message}`,
        exitCode: null
      })
    })
  })
}
