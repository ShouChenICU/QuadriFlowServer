<!--
  app/components/ModelViewer.vue
  Three.js 3D 模型查看器组件
  支持加载 OBJ / GLB 模型、轨道控制、线框模式切换
-->
<script setup lang="ts">
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { ModelFormat } from '~~/shared/types/task'

/** 组件属性 */
interface Props {
  /** 模型文件 URL */
  modelUrl: string | null
  /** 模型格式（用于选择加载器） */
  format?: ModelFormat
  /** 查看器标题 */
  title?: string
  /** 是否默认显示线框模式 */
  wireframe?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  format: 'obj',
  title: '模型预览',
  wireframe: false
})

/** 容器 DOM 引用 */
const containerRef = ref<HTMLDivElement | null>(null)

/** 线框模式状态 */
const isWireframe = ref(props.wireframe)

/** 加载中状态 */
const loading = ref(false)

/** 错误信息 */
const errorMsg = ref('')

/** Three.js 核心对象（非响应式，避免代理性能问题） */
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let renderer: THREE.WebGLRenderer
let controls: OrbitControls
let currentModel: THREE.Group | null = null
let animationFrameId: number = 0

/** 初始化 Three.js 场景 */
function initScene(): void {
  if (!containerRef.value) return

  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight

  // 创建场景
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xf0f0f0)

  // 创建相机
  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
  camera.position.set(3, 2, 3)

  // 创建渲染器
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(width, height)
  renderer.setPixelRatio(window.devicePixelRatio)
  containerRef.value.appendChild(renderer.domElement)

  // 创建轨道控制器
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05

  // 添加灯光
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambientLight)

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
  directionalLight.position.set(5, 10, 7)
  scene.add(directionalLight)

  // 添加辅助网格
  const gridHelper = new THREE.GridHelper(10, 10, 0xcccccc, 0xe0e0e0)
  scene.add(gridHelper)

  // 渲染循环
  function animate(): void {
    animationFrameId = requestAnimationFrame(animate)
    controls.update()
    renderer.render(scene, camera)
  }
  animate()
}

/**
 * 加载 3D 模型（支持 OBJ 和 GLB 格式）
 * @param url - 模型文件 URL
 */
async function loadModel(url: string): Promise<void> {
  loading.value = true
  errorMsg.value = ''

  // 移除旧模型
  if (currentModel) {
    scene.remove(currentModel)
    currentModel.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose())
        } else {
          child.material.dispose()
        }
      }
    })
    currentModel = null
  }

  try {
    let object: THREE.Group

    if (props.format === 'glb') {
      // 使用 GLTFLoader 加载 GLB 模型
      const loader = new GLTFLoader()
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.load(
          url,
          (result) => resolve(result),
          undefined,
          (err) => reject(err)
        )
      })
      object = gltf.scene
    } else {
      // 使用 OBJLoader 加载 OBJ 模型
      const loader = new OBJLoader()
      object = await new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          url,
          (obj) => resolve(obj),
          undefined,
          (err) => reject(err)
        )
      })
    }

    // 设置材质（支持线框模式切换）
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = new THREE.MeshPhongMaterial({
          color: 0x4a90d9,
          wireframe: isWireframe.value,
          side: THREE.DoubleSide,
          flatShading: true
        })
      }
    })

    // 居中模型并自适应缩放
    const box = new THREE.Box3().setFromObject(object)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const maxDim = Math.max(size.x, size.y, size.z)
    const scale = 2 / maxDim
    object.scale.setScalar(scale)
    object.position.sub(center.multiplyScalar(scale))

    scene.add(object)
    currentModel = object

    // 调整相机位置以适配模型
    camera.position.set(2.5, 1.5, 2.5)
    controls.target.set(0, 0, 0)
    controls.update()
  } catch (err) {
    errorMsg.value = '模型加载失败'
    console.error('[ModelViewer] 加载模型失败:', err)
  } finally {
    loading.value = false
  }
}

/** 切换线框模式 */
function toggleWireframe(): void {
  isWireframe.value = !isWireframe.value
  if (currentModel) {
    currentModel.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshPhongMaterial) {
        child.material.wireframe = isWireframe.value
      }
    })
  }
}

/** 处理窗口大小变化 */
function handleResize(): void {
  if (!containerRef.value) return
  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

// 监听 modelUrl 变化自动加载
watch(
  () => props.modelUrl,
  (url) => {
    if (url) {
      loadModel(url)
    }
  }
)

onMounted(() => {
  initScene()
  window.addEventListener('resize', handleResize)

  // 如果初始就有 URL，立即加载
  if (props.modelUrl) {
    loadModel(props.modelUrl)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  cancelAnimationFrame(animationFrameId)
  renderer?.dispose()
  controls?.dispose()
})
</script>

<template>
  <div class="card bg-base-100 shadow-lg">
    <div class="card-body p-3">
      <!-- 标题栏 -->
      <div class="flex items-center justify-between">
        <h3 class="font-medium text-sm">{{ title }}</h3>
        <div class="flex gap-1">
          <!-- 线框模式切换按钮 -->
          <button
            class="btn btn-ghost btn-xs"
            :class="{ 'btn-active': isWireframe }"
            @click="toggleWireframe"
            title="线框模式"
          >
            <Icon name="fluent:grid-24-regular" class="h-4 w-4" />
          </button>
        </div>
      </div>

      <!-- 3D 渲染容器 -->
      <div ref="containerRef" class="w-full h-64 lg:h-80 rounded-lg overflow-hidden relative">
        <!-- 加载中遮罩 -->
        <div
          v-if="loading"
          class="absolute inset-0 flex items-center justify-center bg-base-200/80 z-10"
        >
          <span class="loading loading-spinner loading-lg text-primary" />
        </div>

        <!-- 错误提示 -->
        <div
          v-if="errorMsg"
          class="absolute inset-0 flex items-center justify-center bg-base-200/80 z-10"
        >
          <p class="text-error text-sm">{{ errorMsg }}</p>
        </div>

        <!-- 空状态提示 -->
        <div
          v-if="!modelUrl && !loading"
          class="absolute inset-0 flex items-center justify-center bg-base-200/50 z-10"
        >
          <p class="text-base-content/40 text-sm">暂无模型</p>
        </div>
      </div>
    </div>
  </div>
</template>
