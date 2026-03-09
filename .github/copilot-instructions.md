# QuadriFlowServer - Agent 编程指令

## 项目概述

QuadriFlowServer 是一个基于 Nuxt 4 框架的 Web 服务，将 QuadriFlow（三角网格四边形化工具）封装为带前后端的 Web 应用。
后端通过 Nitro 提供 REST API + WebSocket 接口，支持上传 OBJ/GLB 模型、调用 QuadriFlow 处理、排队调度、实时推送。
前端使用 DaisyUI + TailwindCSS 构建 UI，Three.js 展示 3D 模型（OBJ/GLB），Pinia 管理状态。

**GitHub**: https://github.com/ShouChenICU/QuadriFlowServer
**License**: MIT

## 技术栈

- **框架**: Nuxt 4 (Vue 3.5 + Nitro)
- **前端 UI**: TailwindCSS v4 + DaisyUI v5（通过 `@tailwindcss/vite`，非 `@nuxtjs/tailwindcss`）
- **图标**: @nuxt/icon（Solar / Fluent 图标集，`serverBundle: 'remote'`）
- **状态管理**: Pinia v3 (`@pinia/nuxt`)
- **3D 渲染**: Three.js（OBJLoader + GLTFLoader + OrbitControls）
- **实时通信**: Nitro WebSocket (crossws)，`nitro.experimental.websocket: true`
- **参数校验**: Zod v4（服务端请求校验）
- **GLB 解析**: @gltf-transform/core（服务端 GLB→OBJ 转换）
- **后端**: Nitro (Nuxt 内置服务端引擎)
- **工具**: QuadriFlow 可执行文件 (`tools/quadriflow`)
- **包管理**: Bun
- **格式化**: Prettier（无分号, 单引号, 2 空格缩进, 100 字符行宽）

## 目录结构约定

```
├── app/                      # 前端应用目录 (Nuxt 4 约定)
│   ├── app.vue               # 根组件
│   ├── assets/css/           # 样式文件 (@import 'tailwindcss'; @plugin 'daisyui')
│   ├── components/           # Vue 组件
│   │   ├── ModelViewer.vue   #   Three.js 3D 查看器 (OBJ + GLB)
│   │   ├── UploadPanel.vue   #   文件上传面板 (拖拽, .obj/.glb)
│   │   ├── ParameterForm.vue #   QuadriFlow 参数表单
│   │   ├── TaskStatus.vue    #   任务状态实时显示
│   │   ├── QueueStatus.vue   #   队列状态概览
│   │   └── ThemeToggle.vue   #   主题切换 (light/dark)
│   ├── composables/          # 组合式函数
│   │   └── useTaskWebSocket.ts # WebSocket 客户端（自动重连 + 心跳）
│   ├── layouts/              # 布局组件
│   ├── pages/                # 页面路由
│   └── stores/               # Pinia 状态仓库
│       └── task.ts           #   任务管理 Store（WS 优先 + HTTP 轮询降级）
├── server/                   # 后端服务目录 (Nitro)
│   ├── api/                  # REST API 路由
│   │   ├── upload.post.ts    #   文件上传（OBJ/GLB）
│   │   └── tasks/            #   任务相关接口
│   │       ├── submit.post.ts
│   │       ├── [id].get.ts
│   │       ├── [id]/input.get.ts
│   │       ├── [id]/result.get.ts
│   │       ├── [id]/cancel.post.ts
│   │       └── queue.get.ts
│   ├── routes/               # WebSocket 路由
│   │   └── _ws.ts            #   WebSocket 端点 (/_ws)
│   ├── plugins/              # 服务端插件
│   │   └── init.ts           #   初始化（创建目录、启动队列）
│   └── utils/                # 服务端工具/服务
│       ├── taskQueue.ts      #   任务队列管理器（内存级）
│       ├── quadriflow.ts     #   QuadriFlow 子进程封装
│       ├── glbToObj.ts       #   GLB → OBJ 格式转换器
│       ├── wsManager.ts      #   WebSocket 连接管理器
│       ├── validation.ts     #   Zod 参数校验 Schema
│       ├── rateLimit.ts      #   IP 滑动窗口限速器
│       └── objStats.ts       #   OBJ 文件统计（顶点/面数）
├── shared/                   # 前后端共享代码
│   └── types/task.ts         #   共享类型定义
├── public/                   # 静态资源
├── tools/                    # 外部工具 (QuadriFlow 可执行文件)
├── data/                     # 运行时数据 (上传/输出文件, gitignore)
│   ├── uploads/              #   上传文件（.obj / .glb）
│   └── outputs/              #   处理结果（.obj）
└── nuxt.config.ts            # Nuxt 配置
```

## 编码规范

### 通用规则

- **语言**: TypeScript，严格类型，禁止 `any`
- **注释**: 所有函数、接口、复杂逻辑必须有中文注释
- **命名**: 文件名 camelCase/kebab-case，组件 PascalCase，变量 camelCase，常量 UPPER_SNAKE_CASE
- **格式**: 遵循 `.prettierrc.json` (无分号, 单引号, 2 空格缩进, 100 字符行宽)
- **导入**: 使用 Nuxt 自动导入，不需手动导入 Vue/Nuxt API（ref, computed, watch, defineStore 等）
- **图标**: 使用 `<Icon name="solar:xxx" />` 或 `<Icon name="fluent:xxx" />`，不使用内联 SVG

### 前端规范

- 组件使用 `<script setup lang="ts">` 语法
- 样式优先使用 TailwindCSS 工具类 + DaisyUI 组件类
- 3D 相关逻辑封装在 composable 或独立模块中
- 使用 Pinia store 管理跨组件状态，组件内状态用 `ref`/`reactive`
- composable 函数以 `use` 前缀命名
- WebSocket 连接通过 `useTaskWebSocket` composable 管理

### 后端规范

- API 路由根据 HTTP 方法命名 (如 `submit.post.ts`, `[id].get.ts`)
- 使用 `server/utils/` 放置可复用的服务逻辑（Nitro 自动导入）
- 所有 API 需做 Zod 参数校验和错误处理
- 使用 `createError` 抛出 HTTP 错误
- 使用 `checkRateLimit()` 做 IP 频率限制
- 任务队列和 QuadriFlow 调用封装为独立服务
- WebSocket 消息通过 `wsManager` 推送

### 共享类型

- 前后端共享的类型定义放在 `shared/types/` 目录
- 接口请求/响应类型需明确定义
- 关键类型: `TaskInfo`, `UploadResponse`, `SubmitTaskRequest`, `QueueInfo`, `ModelFormat`

## QuadriFlow 工具说明

可执行文件路径: `tools/quadriflow`（仅接受 OBJ 格式输入/输出）

```bash
# 基本用法
./tools/quadriflow -i input.obj -o output.obj -f 1000

# 支持参数
-i <文件>       输入三角网格 (.obj)       [必填]
-o <文件>       输出四边网格 (.obj)       [必填]
-f <整数>       目标四边形面数             [可选，默认自动]
-sharp          保留尖锐边缘              [可选]
-boundary       保持边界不变              [可选]
-adaptive       自适应尺度                [可选]
-mcf            最小费用流拓扑优化         [可选]
-sat            SAT 求解器拓扑修复         [可选]
-seed <整数>    随机种子 (默认: 42)        [可选]
```

## 后端架构要点

### 文件上传 & GLB 支持

- 上传接口接受 `.obj` 和 `.glb` 格式文件
- GLB 文件上传后：保存原始 `.glb` + 使用 `@gltf-transform/core` 转换为 `.obj`
- QuadriFlow 始终使用 OBJ 格式处理
- 前端预览优先使用原始格式（GLB 转换后网格无材质）
- `UploadResponse` 包含 `originalFormat` 字段标识原始格式

### 任务队列

- 内存级队列实现（单实例部署）
- 可配置：最大并发数 (`maxConcurrency`)、最大队列长度 (`maxQueueLength`)
- 任务状态机：`queued` → `processing` → `completed` / `failed` / `cancelled`
- 支持取消排队中的任务
- 自动清理：过期任务和临时文件（.obj + .glb）定期清理
- 通过 `wsManager` 实时推送任务状态变更和队列状态

### API 设计

- `POST /api/upload` - 上传 OBJ/GLB 文件（限速 10 次/分钟，最大 50MB）
- `POST /api/tasks/submit` - 提交处理任务（限速 5 次/分钟）
- `GET  /api/tasks/:id` - 查询任务状态
- `GET  /api/tasks/:id/input` - 获取输入模型（返回原始格式 OBJ/GLB）
- `GET  /api/tasks/:id/result` - 下载处理结果（OBJ）
- `POST /api/tasks/:id/cancel` - 取消排队中的任务
- `GET  /api/tasks/queue` - 查询队列状态

### WebSocket 协议

- 端点: `/_ws`
- 客户端消息: `subscribe`, `unsubscribe`, `ping`
- 服务端消息: `task:update`, `queue:update`, `pong`, `error`
- 支持订阅指定任务的状态推送

### 文件管理

- 上传文件存放 `data/uploads/`（OBJ/GLB，UUID 命名）
- 输出文件存放 `data/outputs/`（OBJ）
- 完成后定时清理过期文件

## 前端架构要点

### 页面结构

- 单页应用，首页包含完整的上传→配置→处理→预览流程
- 响应式布局，支持移动端
- DaisyUI light/dark 主题切换

### 核心组件

- `ModelViewer` - Three.js 3D 模型查看器（OBJLoader + GLTFLoader，轨道控制、线框模式）
- `UploadPanel` - 文件上传区域（拖拽上传，支持 .obj/.glb）
- `ParameterForm` - QuadriFlow 参数配置表单
- `TaskStatus` - 任务状态实时显示（支持取消）
- `QueueStatus` - 队列整体状态概览
- `ThemeToggle` - light/dark 主题切换

### 状态管理 (Pinia)

- `useTaskStore` - 管理文件上传、任务提交、状态获取、结果下载
  - WebSocket 优先接收推送，自动降级 HTTP 轮询
  - `inputModelFormat` getter 提供输入模型格式信息

### 实时通信

- `useTaskWebSocket` composable 管理 WebSocket 生命周期
- 自动重连 + 心跳保活
- Store 集成：连接成功自动订阅、断开自动降级轮询、重连恢复订阅

## 代码质量要求

1. **类型安全**: 所有函数参数和返回值必须有类型声明
2. **错误处理**: 前端展示友好错误信息，后端返回标准错误格式
3. **可维护性**: 逻辑分层清晰，单一职责原则
4. **注释完善**: 每个文件顶部说明用途，关键逻辑有行内注释
5. **增量迭代**: 改动尽量小且可测试，避免大规模重构
