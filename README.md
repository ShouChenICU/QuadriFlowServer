# QuadriFlow Server

将 [QuadriFlow](https://github.com/hjwdzh/QuadriFlow)（三角网格四边形化工具）封装为带前后端的 Web 应用。  
上传 OBJ 三角网格模型，一键转换为高质量四边形网格，支持实时 3D 预览。

## 功能特性

- **文件上传** - 拖拽或点击上传 `.obj` 三角网格文件（最大 50MB）
- **参数配置** - 目标面数、尖锐边缘保持、边界约束、自适应尺度等
- **任务队列** - 内存级队列调度，可配置最大并发与队列长度
- **实时推送** - WebSocket 实时推送任务状态（自动降级为 HTTP 轮询）
- **3D 预览** - Three.js 模型查看器，支持轨道控制与线框模式
- **模型对比** - 原始模型与处理结果并排对比预览
- **任务取消** - 支持取消排队中的任务
- **暗色模式** - DaisyUI light/dark 主题一键切换
- **自动清理** - 过期任务和临时文件定时清理

## 技术栈

| 层级     | 技术                        |
| -------- | --------------------------- |
| 框架     | Nuxt 4 (Vue 3 + Nitro)      |
| 前端 UI  | TailwindCSS v4 + DaisyUI v5 |
| 图标     | @nuxt/icon (Solar / Fluent) |
| 状态管理 | Pinia                       |
| 3D 渲染  | Three.js                    |
| 实时通信 | Nitro WebSocket (crossws)   |
| 参数校验 | Zod v4                      |
| 包管理   | Bun                         |

## 快速开始

### 前提条件

- [Bun](https://bun.sh/) >= 1.0
- [QuadriFlow](https://github.com/hjwdzh/QuadriFlow) 可执行文件（已包含在 `tools/quadriflow`）

### 安装与启动

```bash
# 1. 安装依赖
bun install

# 2. 启动开发服务器（默认端口 3005）
bun run dev

# 3. 在浏览器中打开
open http://localhost:3005
```

### 生产构建

```bash
# 构建
bun run build

# 预览生产版本
bun run preview

# 或直接运行
node .output/server/index.mjs
```

## 目录结构

```
├── app/                      # 前端应用目录 (Nuxt 4 约定)
│   ├── app.vue               # 根组件
│   ├── assets/css/           # 样式文件
│   ├── components/           # Vue 组件
│   │   ├── ModelViewer.vue   #   Three.js 3D 模型查看器
│   │   ├── UploadPanel.vue   #   文件上传面板
│   │   ├── ParameterForm.vue #   QuadriFlow 参数配置表单
│   │   ├── TaskStatus.vue    #   任务状态实时显示
│   │   ├── QueueStatus.vue   #   队列状态概览
│   │   └── ThemeToggle.vue   #   主题切换组件
│   ├── composables/          # 组合式函数
│   │   └── useTaskWebSocket.ts # WebSocket 客户端管理
│   ├── layouts/              # 布局组件
│   ├── pages/                # 页面路由
│   └── stores/               # Pinia 状态仓库
├── server/                   # 后端服务目录 (Nitro)
│   ├── api/                  # REST API 路由
│   ├── routes/               # WebSocket 路由
│   ├── plugins/              # 服务端插件（初始化）
│   └── utils/                # 服务端工具
│       ├── taskQueue.ts      #   任务队列管理器
│       ├── quadriflow.ts     #   QuadriFlow 子进程封装
│       ├── wsManager.ts      #   WebSocket 连接管理器
│       ├── validation.ts     #   Zod 参数校验
│       ├── rateLimit.ts      #   IP 限速器
│       └── objStats.ts       #   OBJ 文件统计
├── shared/                   # 前后端共享代码
│   └── types/task.ts         #   共享类型定义
├── tools/                    # 外部工具
│   └── quadriflow            #   QuadriFlow 可执行文件
├── data/                     # 运行时数据（自动创建，已 gitignore）
│   ├── uploads/              #   上传文件存储
│   └── outputs/              #   处理结果存储
└── nuxt.config.ts            # Nuxt 配置
```

## API 文档

### 文件上传

```bash
POST /api/upload
Content-Type: multipart/form-data

# 示例
curl -F "file=@model.obj" http://localhost:3005/api/upload
```

**响应:**

```json
{
  "fileId": "a1b2c3d4-...",
  "fileName": "model.obj",
  "fileSize": 1048576
}
```

### 提交任务

```bash
POST /api/tasks/submit
Content-Type: application/json

# 示例
curl -X POST http://localhost:3005/api/tasks/submit \
  -H "Content-Type: application/json" \
  -d '{"fileId": "a1b2c3d4-...", "params": {"faceCount": 1000, "sharp": true}}'
```

**参数说明:**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `fileId` | string (UUID) | 是 | 上传文件 ID |
| `params.faceCount` | number | 否 | 目标四边形面数（默认自动） |
| `params.sharp` | boolean | 否 | 保留尖锐边缘 |
| `params.boundary` | boolean | 否 | 保持边界不变 |
| `params.adaptive` | boolean | 否 | 自适应尺度 |
| `params.mcf` | boolean | 否 | 最小费用流拓扑优化 |
| `params.sat` | boolean | 否 | SAT 求解器拓扑修复 |
| `params.seed` | number | 否 | 随机种子（默认 42） |

**响应:**

```json
{
  "taskId": "e5f6g7h8-...",
  "queuePosition": 1
}
```

### 查询任务状态

```bash
GET /api/tasks/:id

curl http://localhost:3005/api/tasks/e5f6g7h8-...
```

**响应:**

```json
{
  "id": "e5f6g7h8-...",
  "status": "completed",
  "originalFileName": "model.obj",
  "params": { "faceCount": 1000, "sharp": true },
  "createdAt": 1700000000000,
  "startedAt": 1700000001000,
  "completedAt": 1700000005000,
  "inputStats": { "fileSize": 1048576, "vertexCount": 5000, "faceCount": 10000 },
  "outputStats": { "fileSize": 524288, "vertexCount": 2000, "faceCount": 1000 }
}
```

### 下载结果

```bash
GET /api/tasks/:id/result

curl -O http://localhost:3005/api/tasks/e5f6g7h8-.../result
```

### 预览输入模型

```bash
GET /api/tasks/:id/input
```

### 取消任务

```bash
POST /api/tasks/:id/cancel

curl -X POST http://localhost:3005/api/tasks/e5f6g7h8-.../cancel
```

### 查询队列状态

```bash
GET /api/tasks/queue

curl http://localhost:3005/api/tasks/queue
```

**响应:**

```json
{
  "queuedCount": 2,
  "processingCount": 1,
  "maxConcurrency": 2,
  "maxQueueLength": 10
}
```

## WebSocket 协议

连接地址: `ws://localhost:3005/_ws`

### 客户端 → 服务端

```jsonc
// 订阅任务状态推送
{ "type": "subscribe", "taskId": "e5f6g7h8-..." }

// 取消订阅
{ "type": "unsubscribe", "taskId": "e5f6g7h8-..." }

// 心跳
{ "type": "ping" }
```

### 服务端 → 客户端

```jsonc
// 任务状态更新（仅推送已订阅的任务）
{ "type": "task:update", "data": { /* TaskInfo */ } }

// 队列状态更新（广播给所有连接）
{ "type": "queue:update", "data": { /* QueueInfo */ } }

// 心跳响应
{ "type": "pong" }

// 错误
{ "type": "error", "message": "任务不存在" }
```

## 配置

通过环境变量覆盖运行时配置：

| 环境变量                           | 默认值               | 说明                      |
| ---------------------------------- | -------------------- | ------------------------- |
| `PORT`                             | `3005`               | 服务端口                  |
| `NUXT_QUADRIFLOW_EXECUTABLE_PATH`  | `./tools/quadriflow` | QuadriFlow 可执行文件路径 |
| `NUXT_QUADRIFLOW_MAX_CONCURRENCY`  | `2`                  | 最大并发处理任务数        |
| `NUXT_QUADRIFLOW_MAX_QUEUE_LENGTH` | `10`                 | 最大排队任务数            |
| `NUXT_QUADRIFLOW_TASK_TIMEOUT`     | `300000`             | 任务超时时间（毫秒）      |
| `NUXT_QUADRIFLOW_DATA_EXPIRY`      | `3600000`            | 数据过期清理时间（毫秒）  |

## 架构概览

```
┌─────────────────────────────────────────────┐
│                  Browser                     │
│  ┌─────────┐  ┌──────────┐  ┌────────────┐ │
│  │  Pinia   │←→│ WebSocket │  │  Three.js  │ │
│  │  Store   │  │ Composable│  │  Viewer    │ │
│  └────┬─────┘  └────┬─────┘  └────────────┘ │
└───────┼──────────────┼───────────────────────┘
        │ HTTP         │ WS
┌───────┼──────────────┼───────────────────────┐
│       ▼              ▼          Nitro Server  │
│  ┌─────────┐  ┌──────────┐                   │
│  │ REST API │  │WsManager │                   │
│  │ (Zod)   │  │          │                   │
│  └────┬─────┘  └────┬─────┘                   │
│       │              │                        │
│       └──────┬───────┘                        │
│              ▼                                │
│       ┌──────────┐        ┌───────────────┐  │
│       │TaskQueue │───────→│  QuadriFlow   │  │
│       │(内存队列) │        │  (子进程)      │  │
│       └──────────┘        └───────────────┘  │
│              │                                │
│       ┌──────┴──────┐                        │
│       ▼             ▼                        │
│  data/uploads/ data/outputs/                 │
└──────────────────────────────────────────────┘
```

## License

MIT

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.
