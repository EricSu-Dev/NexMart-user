<template>
  <div class="review-write">
    <div class="container">
      <div class="page-header">
        <el-breadcrumb separator="/">
          <el-breadcrumb-item :to="{ path: '/orders' }">我的订单</el-breadcrumb-item>
          <el-breadcrumb-item :to="{ path: '/orders', query: { status: 4 } }">已完成</el-breadcrumb-item>
          <el-breadcrumb-item>写评价</el-breadcrumb-item>
        </el-breadcrumb>
      </div>
      <h2 class="page-title">写评价</h2>

      <el-card class="card">
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
          <el-form-item label="评分" prop="rating">
            <el-rate v-model="form.rating" />
          </el-form-item>

          <el-form-item label="评价内容" prop="content">
            <el-input
              v-model="form.content"
              type="textarea"
              :rows="5"
              maxlength="500"
              show-word-limit
              placeholder="先写下你的真实使用感受..."
              @input="polishNotice = ''"
            />
            <div class="polish-toolbar">
              <el-button class="ai-action" :loading="polishing"
                :disabled="!canPolish || submitting || polishing"
                @click="polishReviewContent">
                <el-icon class="ai-decor"><MagicStick /></el-icon>{{ polishing ? '润色中…' : 'AI 润色' }}
              </el-button>
              <span v-if="polishNotice" class="polish-note" role="status">{{ polishNotice }}</span>
            </div>
            <p class="polish-tip">先写下至少 4 个字的真实感受，AI 会帮你把表达润色得更自然完整，不会编造没提到的细节。</p>
          </el-form-item>

          <el-form-item label="图片/视频（可选）">
            <div class="media-uploader">
              <el-upload
                :show-file-list="false"
                accept="image/*,video/*"
                :before-upload="handleUpload"
              >
                <el-button :loading="uploading" :icon="Upload">上传媒体</el-button>
              </el-upload>
              <div class="media-list" v-if="form.mediaUrls.length">
                <div v-for="(url, idx) in form.mediaUrls" :key="url" class="media-item">
                  <el-image
                    v-if="isImage(url)"
                    :src="url"
                    fit="cover"
                    style="width:72px;height:72px;border-radius:6px"
                  />
                  <div v-else class="video-tag">视频</div>
                  <el-button text type="danger" size="small" @click="removeMedia(idx)">移除</el-button>
                </div>
              </div>
            </div>
          </el-form-item>

          <el-form-item>
            <el-button type="primary" :loading="submitting" @click="handleSubmit">提交评价</el-button>
            <el-button @click="$router.back()">取消</el-button>
          </el-form-item>
        </el-form>
      </el-card>
      <el-dialog class="ai-dialog" v-model="showPolishPreview" title="AI 润色预览" width="min(600px, calc(100% - 32px))" append-to-body align-center>
        <div class="polish-compare">
          <section class="polish-block original">
            <h3>原文</h3>
            <p>{{ originalContent }}</p>
          </section>
          <section class="polish-block polished">
            <h3>润色后</h3>
            <p>{{ polishedContent }}</p>
          </section>
        </div>
        <p class="polish-note">请确认润色后的内容符合你的真实感受；采用后仍可继续修改。</p>
        <template #footer>
          <el-button @click="showPolishPreview = false">保留原文</el-button>
          <el-button type="primary" class="ai-primary" @click="applyPolishedContent">采用润色</el-button>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { MagicStick, Upload } from '@element-plus/icons-vue'
import { reviewApi } from '@/api/review'
import { uploadApi } from '@/api/upload'

const MIN_CONTENT_LENGTH = 4

const route = useRoute()
const router = useRouter()

const orderItemId = Number(route.query.orderItemId)
const productId = Number(route.query.productId)

const formRef = ref()
const uploading = ref(false)
const submitting = ref(false)
const form = ref({
  rating: 5,
  content: '',
  mediaUrls: []
})

const validRating = computed(() => Number.isInteger(form.value.rating) && form.value.rating >= 1 && form.value.rating <= 5)
const canPolish = computed(() => validRating.value && form.value.content.trim().length >= MIN_CONTENT_LENGTH)
const polishing = ref(false)
const showPolishPreview = ref(false)
const polishedRating = ref(null)
const polishedContent = ref('')
const originalContent = ref('')
const polishNotice = ref('')
let active = true

onUnmounted(() => { active = false })

const rules = {
  rating: [{ type: 'integer', min: 1, max: 5, required: true, message: '请选择 1 到 5 星', trigger: 'change' }],
  content: [{ required: true, message: '请输入评价内容', trigger: 'blur' }]
}

const isImage = (url) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)

const handleUpload = async (file) => {
  uploading.value = true
  try {
    const res = await uploadApi.image(file)
    form.value.mediaUrls.push(res.data)
    ElMessage.success('上传成功')
  } finally {
    uploading.value = false
  }
  return false
}

const removeMedia = (idx) => {
  form.value.mediaUrls.splice(idx, 1)
}

const polishReviewContent = async () => {
  if (!validRating.value || submitting.value || polishing.value) return
  const original = form.value.content.trim()
  if (original.length < MIN_CONTENT_LENGTH) {
    polishNotice.value = '请至少输入 4 个字的评价内容。'
    return
  }
  if (!orderItemId || !productId) {
    ElMessage.error('缺少订单项或商品信息')
    return
  }

  const rating = form.value.rating
  const contentBeforeRequest = form.value.content
  polishNotice.value = ''
  polishing.value = true
  try {
    const { data } = await reviewApi.polish({ orderItemId, productId, rating, content: original })
    if (!active || submitting.value) return
    if (form.value.rating !== rating || form.value.content !== contentBeforeRequest) {
      polishNotice.value = '评分或评价内容已修改，可以重新润色。'
      return
    }
    if (data?.applicable === false) {
      polishNotice.value = typeof data?.message === 'string' && data.message.trim()
        ? data.message.trim()
        : '这段内容看起来不是商品评价，请写下和商品相关的真实感受后再润色。'
      return
    }
    const result = typeof data?.content === 'string' ? data.content.trim() : ''
    if (!result) {
      polishNotice.value = '暂时没有润色结果，可以重试。'
      return
    }
    if (result === original) {
      polishNotice.value = '这段评价已经比较通顺，可以保持不变。'
      return
    }
    polishedRating.value = rating
    polishedContent.value = result
    originalContent.value = original
    showPolishPreview.value = true
  } catch {
    if (active) polishNotice.value = 'AI 润色失败，已保留原文，可以重试。'
  } finally {
    polishing.value = false
  }
}

const applyPolishedContent = () => {
  if (!showPolishPreview.value) return
  showPolishPreview.value = false
  if (form.value.rating !== polishedRating.value || form.value.content.trim() !== originalContent.value) {
    polishNotice.value = '评分或评价内容已修改，请重新润色。'
    return
  }
  form.value.content = polishedContent.value
  polishNotice.value = '已采用润色版本，可继续修改。'
}

const handleSubmit = async () => {
  if (!orderItemId || !productId) {
    ElMessage.error('缺少订单项或商品信息')
    return
  }
  await formRef.value.validate()
  submitting.value = true
  try {
    await reviewApi.create({
      orderItemId,
      productId,
      rating: form.value.rating,
      content: form.value.content.trim(),
      mediaUrls: form.value.mediaUrls
    })
    ElMessage.success('评价提交成功')
    router.back()
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.review-write { padding: 24px 0; }
.container { max-width: 900px; margin: 0 auto; padding: 0 20px; }
.page-header {
  margin-bottom: 24px;
}
.page-title { color: #303133; font-size: 22px; margin-bottom: 20px; }
.card { border-radius: 10px; }
.media-uploader { display: flex; flex-direction: column; gap: 10px; }
.media-list { display: flex; flex-wrap: wrap; gap: 12px; }
.media-item { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.video-tag { width:72px; height:72px; border-radius:6px; background:#f5f7fa; display:flex; align-items:center; justify-content:center; color:#909399; font-size:12px; }
.polish-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; width: 100%; margin-top: 10px; }
.polish-tip { margin: 6px 0 0; color: #909399; font-size: 12px; line-height: 1.5; }
.polish-note { color: #606266; line-height: 1.5; }
.polish-compare { display: grid; gap: 12px; }
.polish-block { border: 1px solid #dfe7ef; padding: 12px; border-radius: 8px; background: #fafcff; }
.polish-block:not(.original) { background: var(--ai-soft); }
.polish-block h3 { color: #176aca; font-size: 14px; margin: 0 0 8px; }
.polish-block p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; }
</style>