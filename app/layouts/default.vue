<!--
  app/layouts/default.vue
  默认布局组件
  提供统一的页面框架：顶部导航栏 + 内容区域 + 页脚
-->
<template>
  <div class="min-h-screen flex flex-col bg-base-200">
    <!-- 顶部导航栏 -->
    <header class="navbar bg-base-100 shadow-md px-4 lg:px-8">
      <div class="navbar-start">
        <a href="/" class="btn btn-ghost text-xl font-bold gap-2">
          <Icon name="solar:box-minimalistic-bold" class="h-6 w-6" />
          QuadriFlow Server
        </a>
      </div>
      <div class="navbar-end flex flex-row items-center gap-2">
        <!-- 队列状态简要展示 -->
        <QueueStatus />
        <!-- 分隔线 -->
        <div class="divider divider-horizontal mx-0 h-6" />
        <!-- GitHub 链接 -->
        <a
          href="https://github.com"
          target="_blank"
          class="btn btn-ghost btn-sm btn-square"
          title="GitHub"
        >
          <Icon name="fluent:code-24-regular" class="h-5 w-5" />
        </a>
        <!-- 主题切换 -->
        <ThemeToggle />
      </div>
    </header>

    <!-- 主内容区域 -->
    <main class="flex-1 container mx-auto px-4 py-6 lg:px-8">
      <slot />
    </main>

    <!-- 页脚 -->
    <footer class="footer footer-center p-4 bg-base-100 text-base-content border-t">
      <aside>
        <p>QuadriFlow Server - 三角网格四边形化 Web 服务</p>
      </aside>
    </footer>
  </div>
</template>
