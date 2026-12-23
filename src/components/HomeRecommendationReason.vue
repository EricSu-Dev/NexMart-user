<template>
  <el-button class="reason-trigger ai-inline" link type="primary" @click.stop="open">
    <el-icon><Opportunity /></el-icon>推荐理由
  </el-button>
  <el-dialog
    class="ai-dialog reason-dialog"
    v-model="visible"
    title="为什么推荐这款"
    width="min(540px, calc(100% - 32px))"
    append-to-body
    :show-close="!submitting"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    @close="reset"
  >
    <div v-if="loading" class="reason-loading" role="status">
      <el-icon class="is-loading"><Loading /></el-icon>
      <span>正在读取推荐依据…</span>
    </div>
    <div v-else-if="reason" class="reason-content" aria-live="polite">
      <div class="product-card">
        <span class="product-icon" aria-hidden="true"><el-icon><Goods /></el-icon></span>
        <div class="product-info">
          <span class="product-label">推荐商品</span>
          <h3 class="reason-product">{{ reason.productName }}</h3>
        </div>
      </div>

      <div class="section-head">
        <h4>推荐依据</h4>
        <span class="section-meta">{{ reason.facts.length }} 条</span>
      </div>
      <ul class="reason-facts">
        <li v-for="fact in reason.facts" :key="fact">
          <span class="fact-icon" aria-hidden="true">
            <el-icon><component :is="factIcon(fact)" /></el-icon>
          </span>
          <span class="fact-text">{{ fact }}</span>
        </li>
      </ul>

      <section ref="explanationRef" class="reason-explanation" aria-label="AI 解读">
        <div class="ai-panel-head">
          <div class="ai-panel-title">
            <AiMark class="ai-badge" />
            <div>
              <strong>AI 解读</strong>
              <p>{{ reason.explanation ? '以下内容由 AI 根据推荐依据生成' : '结合以上推荐依据，帮你快速理解推荐原因' }}</p>
            </div>
          </div>
          <el-button v-if="!reason.explanation" class="ai-action" :loading="analyzing" @click="analyze">
            <el-icon class="ai-decor"><MagicStick /></el-icon>{{ analyzing ? '解读中…' : 'AI 解读' }}
          </el-button>
        </div>
        <p v-if="reason.explanation" class="ai-answer" role="status">{{ reason.explanation }}</p>
        <p v-else-if="analysisError" class="ai-alert" role="status">暂时无法生成解读，可以查看上面的推荐依据。</p>
      </section>
    </div>
    <div v-else-if="error" class="reason-error" role="alert">
      <p class="reason-error-text">
        <el-icon aria-hidden="true"><WarningFilled /></el-icon>
        <span>{{ error }}</span>
      </p>
      <div class="reason-error-actions">
        <el-button size="small" type="primary" plain @click="loadReason">重试</el-button>
        <el-button size="small" @click="refreshHome">刷新首页推荐</el-button>
      </div>
    </div>
    <template v-if="reason" #footer>
      <div v-if="!choosingFeedback" class="reason-footer">
        <span class="footer-hint">推荐不太符合你的口味？</span>
        <el-button class="dislike-button" @click="choosingFeedback = true">
          <el-icon><CircleClose /></el-icon>不喜欢这款
        </el-button>
      </div>
      <div v-else class="feedback-form">
        <p class="feedback-title">告诉我不喜欢的原因，之后会减少这类推荐</p>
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
import { nextTick, ref, watch, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Box,
  Check,
  CircleClose,
  CollectionTag,
  Goods,
  PriceTag,
  Star,
  TrendCharts,
  WarningFilled
} from '@element-plus/icons-vue'
import AiMark from '@/components/AiMark.vue'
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
const explanationRef = ref(null)
const error = ref('')
const feedbackError = ref('')
let requestVersion = 0
let mounted = true
const isCurrent = version => mounted && visible.value && userStore.isLoggedIn && requestVersion === version

function factIcon(fact = '') {
  if (/分类|同类|类目/.test(fact)) return CollectionTag
  if (/价格|¥|￥/.test(fact)) return PriceTag
  if (/有货|缺货|库存/.test(fact)) return Box
  if (/已售|销量/.test(fact)) return TrendCharts
  if (/热门|推荐位/.test(fact)) return Star
  return Check
}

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

function scrollToExplanation() {
  nextTick(() => {
    const panel = explanationRef.value
    if (!panel) return
    const body = panel.closest('.el-dialog__body')
    if (!body) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      return
    }
    const bodyRect = body.getBoundingClientRect()
    const panelRect = panel.getBoundingClientRect()
    const maxTop = Math.max(0, body.scrollHeight - body.clientHeight)
    const top = panelRect.height <= body.clientHeight
      ? body.scrollTop + panelRect.top - bodyRect.top - 12
      : body.scrollTop + panelRect.bottom - bodyRect.bottom + 16
    body.scrollTo({ top: Math.min(maxTop, Math.max(0, top)), behavior: 'smooth' })
  })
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
      scrollToExplanation()
    }
  } catch {
    if (isCurrent(version)) {
      analysisError.value = true
      scrollToExplanation()
    }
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
.reason-trigger {
  margin-top: 8px;
}

.reason-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 120px;
  color: #6b7c92;
  font-size: 13px;
  line-height: 1.6;
}

.reason-loading .el-icon {
  font-size: 16px;
  color: #247be5;
}

.reason-content {
  color: #1c3554;
}

.product-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid #e3edfb;
  border-radius: 12px;
  background: linear-gradient(135deg, #f3f9ff 0%, #f8fbff 100%);
}

.product-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: #e1efff;
  color: #176aca;
  font-size: 21px;
}

.product-info {
  min-width: 0;
}

.product-label {
  display: block;
  color: #7a8aa0;
  font-size: 11.5px;
  line-height: 1.3;
}

.reason-product {
  margin: 3px 0 0;
  color: #172033;
  font-size: 16.5px;
  font-weight: 650;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 16px 0 8px;
}

.section-head h4 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: #172033;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.4;
}

.section-head h4::before {
  content: '';
  flex: none;
  width: 4px;
  height: 13px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
}

.section-meta {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef7ff;
  color: #247be5;
  font-size: 11.5px;
  line-height: 1.5;
}

.reason-facts {
  margin: 0;
  padding: 4px 14px;
  list-style: none;
  border: 1px solid #e6eef8;
  border-radius: 12px;
  background: #fff;
}

.reason-facts li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
}

.reason-facts li + li {
  border-top: 1px dashed #e6eef8;
}

.fact-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  border-radius: 50%;
  background: #eef7ff;
  color: #247be5;
  font-size: 12px;
}

.fact-text {
  min-width: 0;
  color: #33475f;
  font-size: 13.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.reason-explanation {
  margin-top: 14px;
  padding: 13px 14px;
  border: 1px solid #dfeaff;
  border-radius: 14px;
  background: linear-gradient(135deg, #f5f9ff 0%, #f8fbff 100%);
}

.ai-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ai-panel-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ai-panel-title .ai-badge {
  flex: none;
  width: 32px;
  height: 32px;
}

.ai-panel-title strong {
  display: block;
  color: #172033;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.35;
}

.ai-panel-title p {
  margin: 2px 0 0;
  color: #7a8aa0;
  font-size: 11.5px;
  line-height: 1.45;
}

.ai-answer {
  margin: 12px 0 0;
  padding: 12px 14px;
  border: 1px solid #e3edfb;
  border-radius: 10px;
  background: #fff;
  color: #29425f;
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.reason-explanation .ai-alert {
  margin: 10px 0 0;
  font-size: 12.5px;
}

.reason-error {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.reason-error-text {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
}

.reason-error-text .el-icon {
  flex: none;
  margin-top: 2px;
  font-size: 15px;
}

.reason-error-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reason-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.footer-hint {
  color: #93a4b8;
  font-size: 12px;
  line-height: 1.5;
}

.el-button.dislike-button {
  flex: none;
  color: #60738a;
  border-color: #dfe6ee;
  background: #fff;
  transition: color 0.16s, border-color 0.16s, background 0.16s;
}

.el-button.dislike-button:hover,
.el-button.dislike-button:focus-visible {
  color: #d94848;
  border-color: #f7c9c9;
  background: #fff6f6;
}

.feedback-form {
  width: 100%;
  padding-top: 2px;
  text-align: left;
}

.feedback-title {
  margin: 0 0 10px;
  color: #33475f;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}

.feedback-form .el-radio-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
}

.feedback-form .el-radio {
  box-sizing: border-box;
  width: 100%;
  height: auto;
  margin: 0;
  padding: 9px 12px;
  border: 1px solid #e6eef8;
  border-radius: 10px;
  background: #fff;
  transition: border-color 0.16s, background 0.16s;
}

.feedback-form .el-radio:hover {
  border-color: #c9def8;
  background: #fafcff;
}

.feedback-form .el-radio.is-checked {
  border-color: #9cc9ff;
  background: #f0f7ff;
}

.feedback-form .el-radio :deep(.el-radio__label) {
  color: #33475f;
  font-size: 13px;
  line-height: 1.45;
}

.feedback-form .el-radio.is-checked :deep(.el-radio__label) {
  color: #176aca;
  font-weight: 500;
}

.feedback-form .reason-note {
  margin: 10px 0 0;
  padding: 8px 10px;
  font-size: 12.5px;
}

.feedback-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.reason-note {
  color: #6b7c92;
  line-height: 1.6;
}

@media (max-width: 520px) {
  .product-card {
    padding: 10px 12px;
  }

  .reason-facts {
    padding: 2px 12px;
  }

  .reason-explanation {
    padding: 12px;
  }

  .ai-panel-head {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .reason-footer {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .footer-hint {
    text-align: center;
  }

  .feedback-form .el-radio-group {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>