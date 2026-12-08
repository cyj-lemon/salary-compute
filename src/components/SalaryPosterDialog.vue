<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Download, Share2, X } from 'lucide-vue-next'
import { renderSalaryPoster } from '../utils/salaryPoster.js'

const props = defineProps({ model: { type: Object, required: true } })
const emit = defineEmits(['close'])
const dialog = ref(null)
const imageUrl = ref('')
const busy = ref(true)
const error = ref('')
const notice = ref('')
const canShare = ref(false)
const sharing = ref(false)
let imageFile
let disposed = false
let previousOverflow

async function generate() {
  busy.value = true
  error.value = ''
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = ''
  imageFile = undefined
  canShare.value = false
  try {
    const blob = await renderSalaryPoster(props.model)
    if (disposed) return
    imageUrl.value = URL.createObjectURL(blob)
    imageFile = new File([blob], props.model.filename, { type: 'image/png' })
    try {
      canShare.value = Boolean(navigator.share && navigator.canShare?.({ files: [imageFile] }))
    } catch {
      // A blocked sharing API must not prevent previewing or downloading the PNG.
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
    if (cause.name !== 'AbortError') notice.value = '系统分享暂不可用，可点击“下载 PNG”或长按海报保存。'
  } finally {
    sharing.value = false
  }
}

onMounted(async () => {
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  await nextTick()
  if (disposed) return
  dialog.value.showModal()
  generate()
})

onBeforeUnmount(() => {
  disposed = true
  dialog.value?.close()
  document.body.style.overflow = previousOverflow
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="poster-dialog" aria-labelledby="poster-title" aria-describedby="poster-description" @cancel.prevent="emit('close')" @click="event => event.target === dialog && emit('close')">
      <div class="poster-dialog-content">
        <header class="poster-dialog-header">
          <div>
            <h2 id="poster-title">我的薪酬海报</h2>
            <p id="poster-description">{{ model.city }} · {{ model.year }} 年度 · 当前已计算结果</p>
          </div>
          <button type="button" class="poster-close" aria-label="关闭海报预览" autofocus @click="emit('close')"><X :size="22" /></button>
        </header>
        <div class="poster-preview" :aria-busy="busy">
          <div v-if="busy" class="poster-placeholder" role="status">正在生成高清海报…</div>
          <div v-else-if="error" class="poster-placeholder" role="alert">
            <p>{{ error }}</p><button type="button" class="poster-primary" @click="generate">重新生成</button>
          </div>
          <img v-else :src="imageUrl" :alt="`${model.city} ${model.year} 年度薪酬海报`" />
        </div>
        <div class="poster-dialog-footer">
          <p>图片仅在本机生成。修改输入后，请先重新计算。</p>
          <div v-if="imageUrl" class="poster-save-actions">
            <a class="poster-primary" :href="imageUrl" :download="model.filename" @click="notice = '已发起下载；如浏览器未保存，可长按海报保存图片。'"><Download :size="18" />下载 PNG</a>
            <button v-if="canShare" type="button" class="poster-secondary" :disabled="sharing" @click="share"><Share2 :size="18" />{{ sharing ? '正在打开…' : '系统分享 / 存储' }}</button>
          </div>
          <p class="poster-save-hint">手机可长按上方海报保存；下载文件通常位于浏览器的“下载”中。</p>
          <p v-if="notice" role="status">{{ notice }}</p>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.poster-dialog { width: min(760px, calc(100% - 40px)); max-width: none; max-height: calc(100dvh - 40px); padding: 0; border: 1px solid #d8ded9; border-radius: 12px; color: #182321; background: white; overflow: hidden; box-shadow: 0 24px 100px #142b2840; }
.poster-dialog::backdrop { background: #0a211dcc; }
.poster-dialog-content { display: flex; flex-direction: column; max-height: calc(100dvh - 42px); }
.poster-dialog-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 24px; flex-shrink: 0; border-bottom: 1px solid #d8ded9; }
.poster-dialog-header h2 { margin: 0; font-size: 20px; }
.poster-dialog-header p { margin: 6px 0 0; color: #68736f; font-size: 13px; line-height: 1.5; }
.poster-close { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; border: 0; border-radius: 6px; background: #eef1ee; cursor: pointer; }
.poster-preview { min-height: 0; flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 24px; background: #e5eae5; }
.poster-preview img { display: block; width: 100%; max-width: 480px; height: auto; margin: 0 auto; box-shadow: 0 4px 20px #142b281a; -webkit-touch-callout: default; }
.poster-placeholder { min-height: 240px; display: grid; align-content: center; justify-items: center; gap: 16px; text-align: center; font-size: 16px; }
.poster-dialog-footer { flex-shrink: 0; padding: 16px 24px; border-top: 1px solid #d8ded9; }
.poster-dialog-footer p { margin: 0; font-size: 13px; line-height: 1.6; color: #68736f; }
.poster-save-actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 12px 0; }
.poster-primary, .poster-secondary { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 12px 20px; gap: 8px; font-size: 14px; font-weight: 700; border: 1px solid #16776d; border-radius: 5px; text-decoration: none; cursor: pointer; }
.poster-primary { background: #16776d; color: white; }
.poster-secondary { background: white; color: #16776d; }
.poster-secondary:disabled { opacity: 0.65; cursor: wait; }
.poster-dialog-footer .poster-save-hint { font-size: 12px; }
@media (max-width: 600px) {
  .poster-dialog { width: calc(100% - 16px); max-height: calc(100dvh - 16px); border-radius: 10px; }
  .poster-dialog-content { max-height: calc(100dvh - 18px); }
  .poster-dialog-header { padding: 14px 16px; }
  .poster-preview { padding: 12px; }
  .poster-dialog-footer { padding: 12px 16px max(12px, env(safe-area-inset-bottom)); }
  .poster-save-actions { gap: 8px; }
  .poster-save-actions > * { flex: 1; padding: 12px 8px; white-space: nowrap; }
}
@media (max-height: 480px) {
  .poster-dialog-header { padding: 8px 16px; }
  .poster-dialog-footer { padding: 8px 16px; }
  .poster-dialog-header p, .poster-save-hint, .poster-dialog-footer > p:first-child { display: none; }
  .poster-save-actions { margin: 0; }
}
</style>
