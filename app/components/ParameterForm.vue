<!--
  app/components/ParameterForm.vue
  QuadriFlow 参数配置表单组件
  提供目标面数、尖锐边缘保持、边界约束等参数的可视化配置
-->
<script setup lang="ts">
import type { QuadriFlowParams } from '~~/shared/types/task'

const taskStore = useTaskStore()

/** 表单参数（响应式） */
const params = reactive<QuadriFlowParams>({
  faceCount: undefined,
  sharp: false,
  boundary: false,
  adaptive: false,
  mcf: false,
  sat: false,
  seed: undefined
})

/** 是否显示高级选项 */
const showAdvanced = ref(false)

/** 提交任务 */
async function handleSubmit(): Promise<void> {
  // 清理未填写的可选参数
  const cleanParams: QuadriFlowParams = { ...params }
  if (!cleanParams.faceCount) delete cleanParams.faceCount
  if (!cleanParams.seed) delete cleanParams.seed

  try {
    await taskStore.submitTask(cleanParams)
  } catch {
    // Store 已处理错误
  }
}

/** 是否可以提交（已上传文件 且 无活跃任务） */
const canSubmit = computed(
  () => taskStore.hasFile && !taskStore.hasActiveTask && !taskStore.submitting
)
</script>

<template>
  <div class="card bg-base-100 shadow-lg">
    <div class="card-body">
      <h2 class="card-title text-lg">
        <Icon name="fluent:options-24-filled" class="h-5 w-5" />
        处理参数
      </h2>

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <!-- 目标四边形面数 -->
        <div class="form-control">
          <label class="label">
            <span class="label-text font-medium">目标四边形面数</span>
            <span class="label-text-alt text-base-content/50">留空则自动计算</span>
          </label>
          <input
            v-model.number="params.faceCount"
            type="number"
            min="1"
            placeholder="例如: 1000"
            class="input input-bordered w-full"
          />
        </div>

        <!-- 常用开关选项 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="label cursor-pointer justify-start gap-3 p-3 rounded-lg bg-base-200">
            <input
              v-model="params.sharp"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm"
            />
            <div>
              <span class="label-text font-medium">保留尖锐边缘</span>
              <p class="text-xs text-base-content/50">-sharp</p>
            </div>
          </label>

          <label class="label cursor-pointer justify-start gap-3 p-3 rounded-lg bg-base-200">
            <input
              v-model="params.boundary"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm"
            />
            <div>
              <span class="label-text font-medium">保持边界不变</span>
              <p class="text-xs text-base-content/50">-boundary</p>
            </div>
          </label>

          <label class="label cursor-pointer justify-start gap-3 p-3 rounded-lg bg-base-200">
            <input
              v-model="params.adaptive"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm"
            />
            <div>
              <span class="label-text font-medium">自适应尺度</span>
              <p class="text-xs text-base-content/50">-adaptive</p>
            </div>
          </label>

          <label class="label cursor-pointer justify-start gap-3 p-3 rounded-lg bg-base-200">
            <input
              v-model="params.mcf"
              type="checkbox"
              class="checkbox checkbox-primary checkbox-sm"
            />
            <div>
              <span class="label-text font-medium">最小费用流优化</span>
              <p class="text-xs text-base-content/50">-mcf</p>
            </div>
          </label>
        </div>

        <!-- 高级选项折叠 -->
        <div class="collapse collapse-arrow bg-base-200 rounded-lg">
          <input v-model="showAdvanced" type="checkbox" />
          <div class="collapse-title text-sm font-medium">高级选项</div>
          <div class="collapse-content space-y-3">
            <label class="label cursor-pointer justify-start gap-3">
              <input
                v-model="params.sat"
                type="checkbox"
                class="checkbox checkbox-primary checkbox-sm"
              />
              <div>
                <span class="label-text font-medium">SAT 拓扑修复</span>
                <p class="text-xs text-base-content/50">使用 SAT 求解器修复奇异点拓扑</p>
              </div>
            </label>

            <div class="form-control">
              <label class="label">
                <span class="label-text font-medium">随机种子</span>
                <span class="label-text-alt text-base-content/50">默认: 42</span>
              </label>
              <input
                v-model.number="params.seed"
                type="number"
                placeholder="42"
                class="input input-bordered input-sm w-full"
              />
            </div>
          </div>
        </div>

        <!-- 提交按钮 -->
        <button type="submit" class="btn btn-primary w-full" :disabled="!canSubmit">
          <span v-if="taskStore.submitting" class="loading loading-spinner loading-sm" />
          <template v-else>
            <Icon name="solar:bolt-circle-bold" class="h-5 w-5" />
            开始处理
          </template>
        </button>
      </form>
    </div>
  </div>
</template>
