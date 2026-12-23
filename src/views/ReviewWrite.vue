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
              :rows="4"
              placeholder="说说你的使用感受..."
            />
            <div class="draft-toolbar">
              <el-button class="ai-action" :loading="generating"
                :disabled="!validRating || submitting"
                @click="generateReviewDraft">
                <el-icon class="ai-decor"><MagicStick /></el-icon>{{ generating ? '生成中…' : 'AI 写评价' }}
              </el-button>
              <span v-if="draftNotice" class="draft-note" role="status">{{ draftNotice }}</span>
            </div>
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
      <el-dialog class="ai-dialog" v-model="showDraftPreview" title="预览 AI 评价" width="min(540px, calc(100% - 32px))" append-to-body align-center>
        <section class="draft-preview">
          <h3>{{ generatedRating }} 星评价草稿</h3>
          <p>{{ generatedDraft }}</p>
        </section>
        <p class="draft-note">请确认草稿符合你的实际感受。填入后仍可编辑。</p>
        <template #footer>
          <el-button @click="showDraftPreview = false">取消</el-button>
          <el-button type="primary" class="ai-primary" @click="applyReviewDraft">填入评价框</el-button>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import { reviewApi } from '@/api/review'
import { uploadApi } from '@/api/upload'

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
const generating = ref(false)
const showDraftPreview = ref(false)
const generatedRating = ref(null)
const generatedDraft = ref('')
const originalContent = ref('')
const draftNotice = ref('')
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

const generateReviewDraft = async () => {
  if (!validRating.value || submitting.value || generating.value) return
  if (!orderItemId || !productId) {
    ElMessage.error('缺少订单项或商品信息')
    return
  }

  const rating = form.value.rating
  const contentBeforeRequest = form.value.content
  draftNotice.value = ''
  generating.value = true
  try {
    const { data } = await reviewApi.generateDraft({ orderItemId, productId, rating })
    if (!active || submitting.value) return
    if (form.value.rating !== rating || form.value.content !== contentBeforeRequest) {
      draftNotice.value = '评分或评价内容已修改，可以重新生成。'
      return
    }
    if (typeof data?.content !== 'string' || !data.content.trim()) {
      draftNotice.value = '暂时没有生成评价，可以重试。'
      return
    }
    generatedRating.value = rating
    generatedDraft.value = data.content
    originalContent.value = contentBeforeRequest
    showDraftPreview.value = true
  } catch {
    if (active) draftNotice.value = '评价草稿生成失败，可以重试。'
  } finally {
    generating.value = false
  }
}

const applyReviewDraft = () => {
  if (!showDraftPreview.value) return
  showDraftPreview.value = false
  if (form.value.rating !== generatedRating.value || form.value.content !== originalContent.value) {
    draftNotice.value = '评分或评价内容已修改，可以重新生成。'
    return
  }
  form.value.content = generatedDraft.value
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
.page-title { font-size: 22px; color: #303133; margin-bottom: 20px; }
.card { border-radius: 10px; }
.media-uploader { display: flex; flex-direction: column; gap: 10px; }
.media-list { display: flex; flex-wrap: wrap; gap: 12px; }
.media-item { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.video-tag { width:72px; height:72px; border-radius:6px; background:#f5f7fa; display:flex; align-items:center; justify-content:center; color:#909399; font-size:12px; }
.draft-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; width: 100%; margin-top: 10px; }
.draft-note { color: #606266; line-height: 1.5; }
.draft-preview { border: 1px solid #dfe7ef; padding: 12px; border-radius: 8px; background: var(--ai-soft); }
.draft-preview h3 { color: #176aca; font-size: 14px; margin: 0 0 8px; }
.draft-preview p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; }
</style>
