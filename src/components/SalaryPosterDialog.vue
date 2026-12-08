<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Download, Share2, X } from 'lucide-vue-next'
import { renderSalaryPoster } from '../utils/salaryPoster.js'

const props = defineProps({ model: { type: Object, required: true } })
const emit = defineEmits(['close'])
const dialog = ref(null)
const closeButton = ref(null)
const imageUrl = ref('')
const downloadUrl = ref('')
const busy = ref(true)
const error = ref('')
const notice = ref('')
const canShare = ref(false)
const sharing = ref(false)
const viewportHeight = ref(window.innerHeight)
const viewportTop = ref(0)
const isWeChat = /MicroMessenger/i.test(navigator.userAgent)
let imageFile
let disposed = false
let previousFocus
let previousBodyStyles
let scrollPosition
let objectUrl = ''

function updateViewport() {
  viewportHeight.value = window.visualViewport?.height || window.innerHeight
  viewportTop.value = window.visualViewport?.offsetTop || 0
}

function releaseDownload() {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = ''
  downloadUrl.value = ''
}

function readImage(blob) {
  // Inline image data avoids a temporary blob URL in the mobile long-press menu.
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    const timer = window.setTimeout(() => { reader.abort(); reject(new Error('图片读取超时，请重试。')) }, 10000)
    reader.onload = () => { clearTimeout(timer); resolve(reader.result) }
    reader.onerror = () => { clearTimeout(timer); reject(new Error('图片读取失败，请重试。')) }
    reader.readAsDataURL(blob)
  })
}

async function generate() {
  busy.value = true
  error.value = ''
  notice.value = ''
  releaseDownload()
  imageUrl.value = ''
  imageFile = undefined
  canShare.value = false
  try {
    const blob = await renderSalaryPoster(props.model)
    if (disposed) return
    const preview = await readImage(blob)
    if (disposed) return
    imageUrl.value = preview
    // Optional download/sharing APIs must never prevent preview or closing.
    try {
      objectUrl = URL.createObjectURL(blob)
      downloadUrl.value = objectUrl
    } catch {
      downloadUrl.value = preview
    }
    try {
      imageFile = new File([blob], props.model.filename, { type: 'image/png' })
      canShare.value = Boolean(navigator.share && navigator.canShare?.({ files: [imageFile] }))
    } catch {
      canShare.value = false
    }
  } catch (cause) {
    if (!disposed) error.value = cause.message || '图片生成失败，请重试。'
  } finally {
    if (!disposed) busy.value = false
  }
}

async function share() {
  if (!imageFile || sharing.value) return
  sharing.value = true
  notice.value = ''
  try {
    await navigator.share({ files: [imageFile], title: `${props.model.city} ${props.model.year} 年度薪酬` })
  } catch (cause) {
    if (cause.name !== 'AbortError') notice.value = '系统分享暂不可用，请长按海报保存图片。'
  } finally {
    sharing.value = false
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'Tab') {
    const items = [...dialog.value.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')].filter(item => item.getClientRects().length)
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
}

function keepFocusInside(event) {
  if (dialog.value && !dialog.value.contains(event.target)) closeButton.value?.focus({ preventScroll: true })
}

onMounted(async () => {
  previousFocus = document.activeElement
  scrollPosition = { x: window.scrollX, y: window.scrollY }
  const style = document.body.style
  previousBodyStyles = Object.fromEntries(['position', 'top', 'left', 'width', 'overflow'].map(key => [key, style[key]]))
  // Fixed positioning also prevents background touch scrolling on iOS.
  Object.assign(style, { position: 'fixed', top: `-${scrollPosition.y}px`, left: `-${scrollPosition.x}px`, width: '100%', overflow: 'hidden' })
  updateViewport()
  window.addEventListener('resize', updateViewport)
  window.visualViewport?.addEventListener('resize', updateViewport)
  window.visualViewport?.addEventListener('scroll', updateViewport)
  await nextTick()
  if (disposed) return
  closeButton.value?.focus({ preventScroll: true })
  document.addEventListener('focusin', keepFocusInside)
  generate()
})

onBeforeUnmount(() => {
  disposed = true
  document.removeEventListener('focusin', keepFocusInside)
  window.removeEventListener('resize', updateViewport)
  window.visualViewport?.removeEventListener('resize', updateViewport)
  window.visualViewport?.removeEventListener('scroll', updateViewport)
  if (previousBodyStyles) {
    Object.assign(document.body.style, previousBodyStyles)
    const rootStyle = document.documentElement.style
    const previousBehavior = rootStyle.scrollBehavior
    rootStyle.scrollBehavior = 'auto'
    window.scrollTo(scrollPosition.x, scrollPosition.y)
    previousFocus?.focus({ preventScroll: true })
    rootStyle.scrollBehavior = previousBehavior
  }
  releaseDownload()
})
</script>

<template>
  <Teleport to="body">
    <div class="poster-overlay" :style="{ height: `${viewportHeight}px`, top: `${viewportTop}px` }" @click.self="emit('close')" @keydown="onKeydown">
      <section ref="dialog" class="poster-dialog" role="dialog" aria-modal="true" aria-labelledby="poster-title" aria-describedby="poster-description">
        <header class="poster-dialog-header">
          <div>
            <h2 id="poster-title">我的薪酬海报</h2>
            <p id="poster-description">{{ model.city }} · {{ model.year }} 年度 · 当前已计算结果</p>
          </div>
          <button ref="closeButton" type="button" class="poster-close" aria-label="关闭海报预览" @click="emit('close')"><X :size="22" /></button>
        </header>
        <div class="poster-preview" role="region" aria-label="海报预览，可滚动" tabindex="0" :aria-busy="busy">
          <div v-if="busy" class="poster-placeholder" role="status">正在生成高清海报…</div>
          <div v-else-if="error" class="poster-placeholder" role="alert">
            <p>{{ error }}</p><button type="button" class="poster-primary" @click="generate">重新生成</button>
          </div>
          <img v-else :src="imageUrl" :alt="`${model.city} ${model.year} 年度薪酬海报`" @error="error = '海报预览加载失败，请重新生成。'" />
        </div>
        <div class="poster-dialog-footer">
          <p v-if="imageUrl && !error" class="poster-save-hint">{{ isWeChat ? '微信内请长按上方海报，选择“保存图片”。' : '手机可长按海报保存；下载文件通常位于“下载”中。' }}</p>
          <div class="poster-save-actions">
            <a v-if="downloadUrl && !error && !isWeChat" class="poster-primary" :href="downloadUrl" :download="model.filename" @click="notice = '已发起下载；也可长按海报保存图片。'"><Download :size="18" />下载 PNG</a>
            <button v-if="imageUrl && !error && canShare" type="button" class="poster-secondary" :disabled="sharing" @click="share"><Share2 :size="18" />{{ sharing ? '正在打开…' : '系统分享 / 存储' }}</button>
            <button type="button" class="poster-secondary" @click="emit('close')">返回计算器</button>
          </div>
          <p v-if="notice" role="status">{{ notice }}</p>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
/* Use a definite pixel viewport height; older WebViews can ignore dvh entirely. */
.poster-overlay { position: fixed; z-index: 1000; left: 0; right: 0; display: flex; align-items: center; justify-content: center; padding: 20px; overflow: hidden; background: #0a211dcc; }
.poster-dialog { display: flex; flex-direction: column; width: 100%; max-width: 760px; max-height: 100%; min-height: 0; padding: 0; border: 1px solid #d8ded9; border-radius: 12px; color: #182321; background: white; overflow: hidden; box-shadow: 0 24px 100px #142b2840; }
.poster-dialog-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 24px; flex-shrink: 0; border-bottom: 1px solid #d8ded9; }
.poster-dialog-header h2 { margin: 0; font-size: 20px; }
.poster-dialog-header p { margin: 6px 0 0; color: #68736f; font-size: 13px; line-height: 1.5; }
.poster-close { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; border: 0; border-radius: 6px; background: #eef1ee; cursor: pointer; }
.poster-preview { min-height: 0; flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 24px; background: #e5eae5; }
.poster-preview img { display: block; width: 100%; max-width: 480px; height: auto; margin: 0 auto; box-shadow: 0 4px 20px #142b281a; -webkit-touch-callout: default; }
.poster-placeholder { min-height: 200px; display: grid; align-content: center; justify-items: center; gap: 16px; text-align: center; font-size: 16px; }
.poster-dialog-footer { flex-shrink: 0; padding: 16px 24px; border-top: 1px solid #d8ded9; }
.poster-dialog-footer p { margin: 0; font-size: 13px; line-height: 1.6; color: #68736f; }
.poster-save-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px; }
.poster-primary, .poster-secondary { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 12px 20px; gap: 8px; font-size: 14px; font-weight: 700; border: 1px solid #16776d; border-radius: 5px; text-decoration: none; cursor: pointer; }
.poster-primary { background: #16776d; color: white; }
.poster-secondary { background: white; color: #16776d; }
.poster-secondary:disabled { opacity: 0.65; cursor: wait; }
.poster-dialog-footer .poster-save-hint { font-size: 12px; }
@media (max-width: 600px) {
  .poster-overlay { padding: 8px; }
  .poster-dialog { border-radius: 10px; }
  .poster-dialog-header { padding: 14px 16px; }
  .poster-preview { padding: 12px; }
  .poster-dialog-footer { padding: 12px 16px; padding-bottom: max(12px, env(safe-area-inset-bottom)); }
  .poster-save-actions { gap: 8px; }
  .poster-save-actions > * { flex: 1 1 auto; padding: 12px 8px; white-space: nowrap; }
}
@media (max-height: 480px) {
  .poster-overlay { padding: 8px; }
  .poster-dialog-header { padding: 8px 16px; }
  .poster-dialog-footer { padding: 8px 16px; }
  .poster-dialog-header p { display: none; }
  .poster-save-actions { margin-top: 6px; }
}
</style>
