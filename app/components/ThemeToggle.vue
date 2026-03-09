<!--
  app/components/ThemeToggle.vue
  主题切换组件
  在 DaisyUI light / dark 主题之间切换
-->
<script setup lang="ts">
/** 当前是否为深色主题 */
const isDark = ref(false)

/** 切换主题 */
function toggle(): void {
  isDark.value = !isDark.value
  document.documentElement.setAttribute('data-theme', isDark.value ? 'dark' : 'light')
  // 持久化到 localStorage
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

/** 初始化时读取已保存的主题首选项 */
onMounted(() => {
  const saved = localStorage.getItem('theme')
  if (saved === 'dark') {
    isDark.value = true
    document.documentElement.setAttribute('data-theme', 'dark')
  } else {
    document.documentElement.setAttribute('data-theme', 'light')
  }
})
</script>

<template>
  <label class="swap swap-rotate btn btn-ghost btn-sm">
    <input type="checkbox" :checked="isDark" @change="toggle" />
    <!-- 太阳图标（亮色模式） -->
    <Icon name="solar:sun-bold" class="swap-off h-5 w-5" />
    <!-- 月亮图标（深色模式） -->
    <Icon name="solar:moon-bold" class="swap-on h-5 w-5" />
  </label>
</template>
