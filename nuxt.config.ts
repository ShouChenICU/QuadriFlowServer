// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // 注册 Nuxt 模块
  modules: ['@pinia/nuxt', '@nuxt/icon'],

  // 图标配置：优先使用 Solar 和 Fluent 图标集
  icon: {
    serverBundle: 'remote'
  },

  // Vite 配置：集成 Tailwind CSS v4
  vite: {
    // @tailwindcss/vite 与 Nuxt 内部 Vite 版本的 Plugin 类型存在细微差异
    // 运行时完全兼容，此处通过类型断言消除编译警告
    plugins: tailwindcss() as never[]
  },

  // 全局 CSS
  css: ['~/assets/css/main.css'],

  // Nitro 服务端配置
  nitro: {
    // 启用 WebSocket 支持（用于任务状态实时推送）
    experimental: {
      websocket: true
    }
  },

  // 运行时配置（可通过环境变量覆盖）
  runtimeConfig: {
    // 服务端私有配置
    quadriflow: {
      /** QuadriFlow 可执行文件路径 */
      executablePath: './tools/quadriflow',
      /** 最大并发处理任务数 */
      maxConcurrency: 2,
      /** 最大排队任务数 */
      maxQueueLength: 10,
      /** 任务超时时间（毫秒），默认 5 分钟 */
      taskTimeout: 300000,
      /** 任务数据过期清理时间（毫秒），默认 1 小时 */
      dataExpiry: 3600000
    }
  }
})
