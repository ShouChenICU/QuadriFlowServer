/**
 * server/utils/rateLimit.ts
 * 简单的内存级请求频率限制器
 * 基于 IP 地址的滑动窗口限流
 */

/** 单个 IP 的请求记录 */
interface RequestRecord {
  /** 请求时间戳数组 */
  timestamps: number[]
}

/** 频率限制器配置 */
interface RateLimitConfig {
  /** 时间窗口（毫秒） */
  windowMs: number
  /** 窗口内最大请求次数 */
  maxRequests: number
}

/** IP 请求记录映射 */
const records: Map<string, RequestRecord> = new Map()

/** 定期清理过期记录（每 5 分钟） */
setInterval(() => {
  const now = Date.now()
  for (const [ip, record] of records) {
    // 保留最近 10 分钟的记录
    record.timestamps = record.timestamps.filter((t) => now - t < 600000)
    if (record.timestamps.length === 0) {
      records.delete(ip)
    }
  }
}, 300000)

/**
 * 检查请求是否被限流
 * @param ip - 客户端 IP 地址
 * @param config - 限流配置
 * @returns true 表示允许请求，false 表示被限流
 */
export function checkRateLimit(ip: string, config: RateLimitConfig): boolean {
  const now = Date.now()

  // 获取或创建 IP 记录
  let record = records.get(ip)
  if (!record) {
    record = { timestamps: [] }
    records.set(ip, record)
  }

  // 移除窗口外的旧记录
  record.timestamps = record.timestamps.filter((t) => now - t < config.windowMs)

  // 检查是否超过限制
  if (record.timestamps.length >= config.maxRequests) {
    return false
  }

  // 记录本次请求
  record.timestamps.push(now)
  return true
}
