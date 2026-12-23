<template>
  <el-button class="reason-trigger ai-inline" link type="primary" @click.stop="open">
    <el-icon><Opportunity /></el-icon>推荐理由
  </el-button>
  <el-dialog
    class="ai-dialog"
    v-model="visible"
    title="为什么推荐这款"
    width="min(540px, calc(100% - 32px))"
    append-to-body
    :show-close="!submitting"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    @close="reset"
  >
    <p v-if="loading" class="reason-note" role="status"><el-icon class="is-loading"><Loading /></el-icon> 正在读取推荐依据…</p>
    <div v-else-if="reason" aria-live="polite">
      <h3 class="reason-product">{{ reason.productName }}</h3>
      <p class="sales-note" role="note">推荐依据及 AI 解读中涉及的商品累计销量为演示销量，包含模拟历史数据，不代表真实成交。</p>
      <ul class="reason-facts">
        <li v-for="fact in reason.facts" :key="fact">{{ fact }}</li>
      </ul>
      <section class="reason-explanation" aria-label="AI 解读">
        <template v-if="reason.explanation">
          <h4><el-icon><MagicStick /></el-icon> AI 解读</h4>
          <p>{{ reason.explanation }}</p>
        </template>
        <template v-else>
          <el-button class="ai-action" :loading="analyzing" @click="analyze">
            <el-icon class="ai-decor"><MagicStick /></el-icon>{{ analyzing ? '解读中…' : 'AI 解读' }}
          </el-button>
          <p v-if="analysisError" class="reason-note" role="status">暂时无法生成解读，可以查看上面的推荐依据。</p>
        </template>
      </section>
    </div>
    <div v-else-if="error" class="reason-note" role="alert">
      <p>{{ error }}</p>
      <el-button link type="primary" @click="loadReason">重试</el-button>
      <el-button link type="primary" @click="refreshHome">刷新首页推荐</el-button>
    </div>
    <template v-if="reason" #footer>
      <el-button v-if="!choosingFeedback" @click="choosingFeedback = true">不喜欢这款</el-button>
      <div v-else class="feedback-form">
        <el-radio-group v-model="selectedReason" :disabled="submitting" aria-label="不喜欢这款商品的原因">
          <el-radio v-for="option in feedbackOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </el-radio>
        </el-radio-group>
        <p v-if="feedbackError" class="reason-note" role="alert">
          {{ feedbackError }}
          <el-button link type="primary" @click="refreshHome">刷新首页推荐</el-button>
        </p>
        <div class="feedback-actions">
          <el-button :disabled="submitting" @click="choosingFeedback = false">取消</el-button>
          <el-button type="primary" :disabled="!selectedReason" :loading="submitting" @click="submitFeedback">
            提交反馈
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { homeApi } from '@/api/home'
import { useUserStore } from '@/stores/user'

const props = defineProps({ productId: { type: [Number, String], required: true } })
const emit = defineEmits(['feedback', 'refresh'])
const userStore = useUserStore()
const feedbackOptions = [
  { value: 'NOT_INTERESTED', label: '对这类商品不感兴趣' },
  { value: 'PRICE_TOO_HIGH', label: '价格太贵' },
  { value: 'ALREADY_OWNED', label: '已经买过类似商品' },
  { value: 'NOT_NEEDED_NOW', label: '暂时不需要' },
  { value: 'OTHER', label: '其他原因' }
]
const choosingFeedback = ref(false)
const selectedReason = ref('')
const submitting = ref(false)
const visible = ref(false)
const loading = ref(false)
const analyzing = ref(false)
const analysisError = ref(false)
const reason = ref(null)
const error = ref('')
const feedbackError = ref('')
let requestVersion = 0
let mounted = true
const isCurrent = version => mounted && visible.value && userStore.isLoggedIn && requestVersion === version

function reset() {
  requestVersion++
  choosingFeedback.value = false
  selectedReason.value = ''
  analyzing.value = false
  analysisError.value = false
  loading.value = false
  reason.value = null
  error.value = ''
  feedbackError.value = ''
  submitting.value = false
}

function open() {
  if (!userStore.isLoggedIn) return
  reset()
  visible.value = true
  loadReason()
}

async function loadReason() {
  if (loading.value || !userStore.isLoggedIn) return
  const version = ++requestVersion
  loading.value = true
  error.value = ''
  try {
    const { data } = await homeApi.getRecommendationReason(props.productId)
    if (isCurrent(version)) reason.value = data
  } catch (cause) {
    if (isCurrent(version)) {
      error.value = cause.response?.data?.msg || (cause.code
        ? '暂时无法读取推荐依据，请稍后重试。' : cause.message)
    }
  } finally {
    if (isCurrent(version)) loading.value = false
  }
}

async function analyze() {
  if (analyzing.value || !reason.value || !userStore.isLoggedIn) return
  const version = requestVersion
  analyzing.value = true
  analysisError.value = false
  try {
    const { data } = await homeApi.explainRecommendation(props.productId)
    if (isCurrent(version)) {
      reason.value = data
      analysisError.value = !data.explanation
    }
  } catch {
    if (isCurrent(version)) analysisError.value = true
  } finally {
    if (isCurrent(version)) analyzing.value = false
  }
}
async function submitFeedback() {
  if (!selectedReason.value || submitting.value || !userStore.isLoggedIn) return
  const version = requestVersion
  submitting.value = true
  feedbackError.value = ''
  try {
    await homeApi.submitRecommendationFeedback(props.productId, selectedReason.value)
    if (!isCurrent(version)) return
    visible.value = false
    ElMessage.success('已减少这款商品的推荐')
    emit('feedback', props.productId)
  } catch (cause) {
    if (isCurrent(version)) {
      feedbackError.value = cause.response?.data?.msg || cause.message || '反馈提交失败，请重试'
    }
  } finally {
    if (isCurrent(version)) submitting.value = false
  }
}

function refreshHome() {
  visible.value = false
  emit('refresh')
}

watch(() => [userStore.token, userStore.userInfo?.id], () => {
  visible.value = false
  reset()
}, { flush: 'sync' })

onUnmounted(() => {
  mounted = false
  visible.value = false
  reset()
})
</script>

<style scoped>
.feedback-form {
  border-top: 1px solid var(--el-border-color-lighter);
  padding-top: 10px;
  text-align: left;
}
.feedback-form .el-radio-group {
  display: grid;
}
.feedback-form .el-radio {
  margin: 0;
}
.feedback-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.reason-trigger {
  margin-top: 8px;
}
.reason-product {
  margin: 0 0 10px;
  color: var(--el-text-color-primary);
  font-size: 17px;
  overflow-wrap: anywhere;
}
.sales-note {
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #f7f9fc;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.reason-facts {
  margin: 0;
  padding-left: 20px;
  line-height: 1.65;
}
.reason-facts li + li {
  margin-top: 5px;
}
.reason-explanation {
  margin-top: 16px;
  padding: 12px;
  border-radius: 8px;
  background: var(--ai-soft);
  line-height: 1.7;
  color: var(--ai-ink);
}
.reason-explanation h4,
.reason-note p {
  margin: 0;
}
.reason-explanation p {
  margin: 6px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.reason-note {
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}
</style>
