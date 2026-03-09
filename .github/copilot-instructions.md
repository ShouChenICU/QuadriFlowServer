# QuadriFlowServer - Agent 编程指令

## 项目概述

QuadriFlowServer 是一个基于 Nuxt 4 框架的 Web 服务，将 QuadriFlow（三角网格四边形化工具）封装为带前后端的 Web 应用。
后端通过 Nitro 提供 API 接口，支持上传 OBJ 模型、调用 QuadriFlow 处理、排队调度。
前端使用 DaisyUI + TailwindCSS 构建 UI，Three.js 展示 3D 模型，Pinia 管理状态。

## 技术栈

- **框架**: Nuxt 4 (Vue 3 + Nitro)
- **前端 UI**: TailwindCSS + DaisyUI
- **状态管理**: Pinia (`@pinia/nuxt`)
- **3D 渲染**: Three.js
- **后端**: Nitro (Nuxt 内置服务端引擎)
- **工具**: QuadriFlow 可执行文件 (`tools/quadriflow`)
- **包管理**: Bun

## 目录结构约定

```
├── app/                      # 前端应用目录 (Nuxt 4 约定)
│   ├── app.vue               # 根组件
│   ├── assets/css/           # 样式文件
│   ├── components/           # Vue 组件
│   ├── composables/          # 组合式函数
│   ├── layouts/              # 布局组件
│   ├── pages/                # 页面路由
│   └── stores/               # Pinia 状态仓库
├── server/                   # 后端服务目录 (Nitro)
│   ├── api/                  # API 路由
│   ├── utils/                # 服务端工具/服务
│   └── types/                # 服务端类型定义
├── shared/                   # 前后端共享代码
│   └── types/                # 共享类型定义
├── public/                   # 静态资源
├── tools/                    # 外部工具 (QuadriFlow 可执行文件)
├── data/                     # 运行时数据 (上传/输出文件, gitignore)
└── nuxt.config.ts            # Nuxt 配置
```

## 编码规范

### 通用规则

- **语言**: TypeScript，严格类型，禁止 `any`
- **注释**: 所有函数、接口、复杂逻辑必须有中文注释
- **命名**: 文件名 camelCase/kebab-case，组件 PascalCase，变量 camelCase，常量 UPPER_SNAKE_CASE
- **格式**: 遵循 `.prettierrc.json` (无分号, 单引号, 2 空格缩进, 100 字符行宽)
- **导入**: 使用 Nuxt 自动导入，不需手动导入 Vue/Nuxt API

### 前端规范

- 组件使用 `<script setup lang="ts">` 语法
- 样式优先使用 TailwindCSS 工具类 + DaisyUI 组件类
- 3D 相关逻辑封装在 composable 或独立模块中
- 使用 Pinia store 管理跨组件状态，组件内状态用 `ref`/`reactive`
- composable 函数以 `use` 前缀命名

### 后端规范

- API 路由根据 HTTP 方法命名 (如 `submit.post.ts`, `[id].get.ts`)
- 使用 `server/utils/` 放置可复用的服务逻辑
- 所有 API 需做参数校验和错误处理
- 使用 `createError` 抛出 HTTP 错误
- 任务队列和 QuadriFlow 调用封装为独立服务

### 共享类型

- 前后端共享的类型定义放在 `shared/types/` 目录
- 接口请求/响应类型需明确定义

## QuadriFlow 工具说明

可执行文件路径: `tools/quadriflow`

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

### 任务队列

- 内存级队列实现（单实例部署）
- 可配置：最大并发数 (`maxConcurrency`)、最大队列长度 (`maxQueueLength`)
- 任务状态机：`queued` → `processing` → `completed` / `failed`
- 自动清理：过期任务和临时文件定期清理

### API 设计

- `POST /api/upload` - 上传 OBJ 文件
- `POST /api/tasks/submit` - 提交处理任务
- `GET  /api/tasks/:id` - 查询任务状态
- `GET  /api/tasks/:id/result` - 下载处理结果
- `GET  /api/tasks/queue` - 查询队列状态

### 文件管理

- 上传文件存放 `data/uploads/`
- 输出文件存放 `data/outputs/`
- 使用 UUID 命名避免冲突
- 完成后定时清理过期文件

## 前端架构要点

### 页面结构

- 单页应用，首页包含完整的上传→配置→处理→预览流程
- 响应式布局，支持移动端

### 核心组件

- `ModelViewer` - Three.js 3D 模型查看器（支持 OBJ 加载、轨道控制、线框模式）
- `UploadPanel` - 文件上传区域（拖拽上传）
- `ParameterForm` - QuadriFlow 参数配置表单
- `TaskStatus` - 任务状态实时显示
- `QueueStatus` - 队列整体状态概览

### 状态管理 (Pinia)

- `useTaskStore` - 管理任务提交、状态轮询、结果获取

## 代码质量要求

1. **类型安全**: 所有函数参数和返回值必须有类型声明
2. **错误处理**: 前端展示友好错误信息，后端返回标准错误格式
3. **可维护性**: 逻辑分层清晰，单一职责原则
4. **注释完善**: 每个文件顶部说明用途，关键逻辑有行内注释
5. **增量迭代**: 改动尽量小且可测试，避免大规模重构
