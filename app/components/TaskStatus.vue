<!--
  app/components/TaskStatus.vue
  任务状态实时显示组件
  展示当前任务的状态、进度、耗时、错误信息、文件统计等
  支持取消排队中的任务
-->
<script setup lang="ts">
const taskStore = useTaskStore()

/** 格式化耗时（毫秒 → 可读文本） */
function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}秒`
  const minutes = Math.floor(seconds / 60)
  const remainSeconds = seconds % 60
  return `${minutes}分${remainSeconds}秒`
}

/** 格式化文件大小 */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** 计算已处理耗时 */
const elapsed = computed((): string => {
  const task = taskStore.currentTask
  if (!task?.startedAt) return '-'
  const end = task.completedAt || Date.now()
  return formatDuration(end - task.startedAt)
})

/** 状态对应的 badge 样式 */
const statusBadgeClass = computed((): string => {
  switch (taskStore.currentTask?.status) {
    case 'queued':
      return 'badge-warning'
    case 'processing':
      return 'badge-info'
    case 'completed':
      return 'badge-success'
    case 'failed':
      return 'badge-error'
    case 'cancelled':
      return 'badge-ghost'
    default:
      return 'badge-ghost'
  }
})

/** 状态中文标签 */
const statusLabel = computed((): string => {
  switch (taskStore.currentTask?.status) {
    case 'queued':
      return '排队中'
    case 'processing':
      return '处理中'
    case 'completed':
      return '已完成'
    case 'failed':
      return '处理失败'
    case 'cancelled':
      return '已取消'
    default:
      return '未知'
  }
})

/** 下载结果 */
function downloadResult(): void {
  if (taskStore.resultUrl) {
    window.open(taskStore.resultUrl, '_blank')
  }
}

/** 取消任务 */
async function cancelTask(): Promise<void> {
  await taskStore.cancelTask()
}

/** 重新开始 */
function startOver(): void {
  taskStore.reset()
}
</script>

<template>
  <div v-if="taskStore.currentTask" class="card bg-base-100 shadow-lg">
    <div class="card-body">
      <h2 class="card-title text-lg">
        <Icon name="solar:clipboard-list-bold" class="h-5 w-5" />
        任务状态
        <div :class="['badge', statusBadgeClass]">{{ statusLabel }}</div>
      </h2>

      <!-- 任务详情 -->
      <div class="space-y-2 text-sm">
        <div class="flex justify-between">
          <span class="text-base-content/60">任务 ID</span>
          <span class="font-mono text-xs">{{ taskStore.currentTask.id.slice(0, 12) }}...</span>
        </div>

        <!-- 排队位置 -->
        <div v-if="taskStore.currentTask.status === 'queued'" class="flex justify-between">
          <span class="text-base-content/60">队列位置</span>
          <span>第 {{ taskStore.currentTask.queuePosition }} 位</span>
        </div>

        <!-- 处理耗时 -->
        <div v-if="taskStore.currentTask.startedAt" class="flex justify-between">
          <span class="text-base-content/60">处理耗时</span>
          <span>{{ elapsed }}</span>
        </div>
      </div>

      <!-- 输入文件统计 -->
      <div v-if="taskStore.currentTask.inputStats" class="mt-3 p-3 bg-base-200 rounded-lg text-sm">
        <p class="font-medium mb-1 text-base-content/70">输入模型</p>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div>
            <p class="text-xs text-base-content/50">顶点</p>
            <p class="font-mono">
              {{ taskStore.currentTask.inputStats.vertexCount.toLocaleString() }}
            </p>
          </div>
          <div>
            <p class="text-xs text-base-content/50">面数</p>
            <p class="font-mono">
              {{ taskStore.currentTask.inputStats.faceCount.toLocaleString() }}
            </p>
          </div>
          <div>
            <p class="text-xs text-base-content/50">大小</p>
            <p class="font-mono">{{ formatSize(taskStore.currentTask.inputStats.fileSize) }}</p>
          </div>
        </div>
      </div>

      <!-- 输出文件统计（仅完成后显示） -->
      <div
        v-if="taskStore.currentTask.outputStats"
        class="mt-2 p-3 bg-success/10 rounded-lg text-sm"
      >
        <p class="font-medium mb-1 text-success">输出模型</p>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div>
            <p class="text-xs text-base-content/50">顶点</p>
            <p class="font-mono">
              {{ taskStore.currentTask.outputStats.vertexCount.toLocaleString() }}
            </p>
          </div>
          <div>
            <p class="text-xs text-base-content/50">面数</p>
            <p class="font-mono">
              {{ taskStore.currentTask.outputStats.faceCount.toLocaleString() }}
            </p>
          </div>
          <div>
            <p class="text-xs text-base-content/50">大小</p>
            <p class="font-mono">{{ formatSize(taskStore.currentTask.outputStats.fileSize) }}</p>
          </div>
        </div>
      </div>

      <!-- Processing 动画 -->
      <div
        v-if="taskStore.currentTask.status === 'processing'"
        class="flex items-center gap-2 mt-2"
      >
        <span class="loading loading-dots loading-md text-primary" />
        <span class="text-sm text-base-content/60">QuadriFlow 正在处理您的模型...</span>
      </div>

      <!-- 排队等待提示 -->
      <div v-if="taskStore.currentTask.status === 'queued'" class="flex items-center gap-2 mt-2">
        <span class="loading loading-ring loading-md text-warning" />
        <span class="text-sm text-base-content/60">正在排队等待处理...</span>
      </div>

      <!-- 已取消提示 -->
      <div v-if="taskStore.isCancelled" class="alert mt-2">
        <Icon name="solar:close-circle-linear" class="h-5 w-5 shrink-0" />
        <span class="text-sm">任务已取消</span>
      </div>

      <!-- 错误信息 -->
      <div v-if="taskStore.isFailed" class="alert alert-error mt-2">
        <Icon name="solar:danger-triangle-bold" class="h-5 w-5 shrink-0" />
        <span class="text-sm">{{ taskStore.currentTask.error }}</span>
      </div>

      <!-- 操作按钮 -->
      <div class="card-actions mt-3">
        <!-- 下载按钮（仅完成状态） -->
        <button v-if="taskStore.isCompleted" class="btn btn-success btn-sm" @click="downloadResult">
          <Icon name="fluent:arrow-download-24-filled" class="h-4 w-4" />
          下载结果
        </button>
        <!-- 取消按钮（仅排队状态） -->
        <button
          v-if="taskStore.currentTask.status === 'queued'"
          class="btn btn-warning btn-sm"
          @click="cancelTask"
        >
          取消任务
        </button>
        <!-- 重新开始 -->
        <button class="btn btn-ghost btn-sm" @click="startOver">重新开始</button>
      </div>
    </div>
  </div>
</template>
