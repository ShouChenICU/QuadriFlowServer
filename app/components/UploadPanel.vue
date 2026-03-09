<!--
  app/components/UploadPanel.vue
  文件上传面板组件
  支持拖拽上传和点击选择，允许 .obj 和 .glb 格式文件
-->
<script setup lang="ts">
const taskStore = useTaskStore()

/** 拖拽悬停状态 */
const isDragOver = ref(false)

/** 文件输入框引用 */
const fileInputRef = ref<HTMLInputElement | null>(null)

/** 点击触发文件选择 */
function triggerFileInput(): void {
  fileInputRef.value?.click()
}

/** 处理文件选择事件 */
function handleFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    uploadFile(file)
  }
  // 清空 input 以支持重复选择同一文件
  target.value = ''
}

/** 处理拖拽放下事件 */
function handleDrop(event: DragEvent): void {
  isDragOver.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    uploadFile(file)
  }
}

/** 允许的文件扩展名 */
const ALLOWED_EXTENSIONS = ['.obj', '.glb']

/** 执行文件上传 */
async function uploadFile(file: File): Promise<void> {
  // 校验文件格式
  const fileName = file.name.toLowerCase()
  if (!ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext))) {
    taskStore.errorMessage = '仅支持 .obj 或 .glb 格式的 3D 模型文件'
    return
  }

  try {
    await taskStore.uploadFile(file)
  } catch {
    // Store 内部已处理错误信息
  }
}

/** 格式化文件大小 */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>

<template>
  <div class="card bg-base-100 shadow-lg">
    <div class="card-body">
      <h2 class="card-title text-lg">
        <Icon name="solar:cloud-upload-bold" class="h-5 w-5" />
        上传模型
      </h2>

      <!-- 拖拽上传区域 -->
      <div
        class="border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200"
        :class="[
          isDragOver
            ? 'border-primary bg-primary/10'
            : 'border-base-300 hover:border-primary/50 hover:bg-base-200'
        ]"
        @click="triggerFileInput"
        @dragover.prevent="isDragOver = true"
        @dragleave="isDragOver = false"
        @drop.prevent="handleDrop"
      >
        <!-- 上传中状态 -->
        <div v-if="taskStore.uploading" class="flex flex-col items-center gap-3">
          <span class="loading loading-spinner loading-lg text-primary" />
          <p class="text-base-content/70">正在上传文件...</p>
        </div>

        <!-- 已上传状态 -->
        <div v-else-if="taskStore.uploadedFile" class="flex flex-col items-center gap-3">
          <Icon name="solar:check-circle-bold" class="h-12 w-12 text-success" />
          <div>
            <p class="font-medium">{{ taskStore.uploadedFile.fileName }}</p>
            <p class="text-sm text-base-content/60">
              {{ formatSize(taskStore.uploadedFile.fileSize) }}
            </p>
          </div>
          <p class="text-xs text-base-content/40">点击或拖拽可重新上传</p>
        </div>

        <!-- 默认等待上传状态 -->
        <div v-else class="flex flex-col items-center gap-3">
          <Icon name="solar:cloud-upload-line-duotone" class="h-12 w-12 text-base-content/30" />
          <div>
            <p class="font-medium">拖拽 OBJ / GLB 文件到此处</p>
            <p class="text-sm text-base-content/60">或点击选择文件</p>
          </div>
          <p class="text-xs text-base-content/40">支持 .obj 和 .glb 三角网格文件，最大 50MB</p>
        </div>
      </div>

      <!-- 隐藏的文件输入框 -->
      <input
        ref="fileInputRef"
        type="file"
        accept=".obj,.glb"
        class="hidden"
        @change="handleFileChange"
      />
    </div>
  </div>
</template>
