<!--
  app/pages/index.vue
  首页 - QuadriFlow 处理工作台
  包含完整的上传→配置→处理→预览流程
  左侧为操作面板，右侧为 3D 模型对比预览
-->
<script setup lang="ts">
const taskStore = useTaskStore()

/** 当前步骤（用于步骤指示器高亮） */
const currentStep = computed((): number => {
  if (taskStore.isCompleted) return 3
  if (taskStore.currentTask) return 2
  if (taskStore.hasFile) return 1
  return 0
})

// 页面卸载时停止轮询和 WebSocket
onBeforeUnmount(() => {
  taskStore.stopPolling()
  taskStore.destroyWebSocket()
})
</script>

<template>
  <div class="space-y-6">
    <!-- 页面标题区域 -->
    <div class="text-center">
      <h1 class="text-3xl font-bold">QuadriFlow 四边形化处理</h1>
      <p class="text-base-content/60 mt-2">
        上传三角网格 OBJ / GLB 模型，一键转换为高质量四边形网格
      </p>
    </div>

    <!-- 步骤指示器 -->
    <ul class="steps steps-horizontal w-full max-w-lg mx-auto text-sm">
      <li :class="['step', currentStep >= 0 ? 'step-primary' : '']">上传模型</li>
      <li :class="['step', currentStep >= 1 ? 'step-primary' : '']">配置参数</li>
      <li :class="['step', currentStep >= 2 ? 'step-primary' : '']">处理中</li>
      <li :class="['step', currentStep >= 3 ? 'step-primary' : '']">查看结果</li>
    </ul>

    <!-- 全局错误提示 -->
    <div v-if="taskStore.errorMessage" class="alert alert-error">
      <Icon name="solar:close-circle-bold" class="h-5 w-5 shrink-0" />
      <span>{{ taskStore.errorMessage }}</span>
      <button class="btn btn-ghost btn-sm" @click="taskStore.errorMessage = ''">关闭</button>
    </div>

    <!-- 主体内容：左侧操作 + 右侧预览 -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- 左侧操作面板 -->
      <div class="lg:col-span-1 space-y-4">
        <!-- 步骤1：上传文件 -->
        <UploadPanel />

        <!-- 步骤2：配置参数并提交 -->
        <ParameterForm />

        <!-- 步骤3：任务状态 -->
        <TaskStatus />
      </div>

      <!-- 右侧 3D 预览区域 -->
      <div class="lg:col-span-2 space-y-4">
        <!-- 输入模型预览 -->
        <ModelViewer
          :model-url="taskStore.inputModelUrl"
          :format="taskStore.inputModelFormat"
          title="原始模型（三角网格）"
        />

        <!-- 输出模型预览（仅任务完成后显示） -->
        <ModelViewer
          v-if="taskStore.isCompleted"
          :model-url="taskStore.outputModelUrl"
          title="处理结果（四边形网格）"
          :wireframe="true"
        />
      </div>
    </div>
  </div>
</template>
