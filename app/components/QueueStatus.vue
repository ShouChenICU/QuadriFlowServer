<!--
  app/components/QueueStatus.vue
  队列状态概览组件
  在导航栏中显示当前队列排队数和处理中数量
  包含 WebSocket 连接状态指示
-->
<script setup lang="ts">
const taskStore = useTaskStore()

/** 组件挂载时获取队列状态 */
onMounted(() => {
  taskStore.fetchQueueInfo()
})
</script>

<template>
  <div v-if="taskStore.queueInfo" class="flex items-center gap-2 text-sm">
    <!-- WebSocket 连接状态指示点 -->
    <div class="tooltip tooltip-bottom" :data-tip="taskStore.wsConnected ? '实时连接' : '轮询模式'">
      <span
        class="inline-block w-2 h-2 rounded-full"
        :class="taskStore.wsConnected ? 'bg-success' : 'bg-warning'"
      />
    </div>
    <!-- 处理中 -->
    <div class="badge badge-primary gap-1">
      <span
        class="loading loading-spinner loading-xs"
        v-if="taskStore.queueInfo.processingCount > 0"
      />
      处理中 {{ taskStore.queueInfo.processingCount }}/{{ taskStore.queueInfo.maxConcurrency }}
    </div>
    <!-- 排队中 -->
    <div class="badge badge-ghost gap-1">
      排队 {{ taskStore.queueInfo.queuedCount }}/{{ taskStore.queueInfo.maxQueueLength }}
    </div>
  </div>
</template>
