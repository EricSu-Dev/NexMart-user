<template>
  <el-button class="ai-action" :loading="loading" @click="openAnalysis">
    <el-icon v-if="!loading"><PriceTag /></el-icon>AI 选购分析
  </el-button>
  <el-dialog class="ai-dialog" v-model="visible" title="AI 选购分析"
    width="min(600px, calc(100% - 32px))" append-to-body>
    <div class="comparison-content" :aria-busy="loading" aria-live="polite">
      <p class="selection">{{ hasSpec ? `已选规格：${specName || '未命名规格'}` : '商品规格：标准款（无规格）' }}</p>
      <div v-if="loading" class="loading-state" role="status">
        <el-skeleton :rows="3" animated />
        <p class="price-note">正在分析商品信息和可用报价…</p>
      </div>
      <div v-else-if="loadFailed" class="comparison-error" role="alert">
        <p>AI 选购分析请求失败，请稍后重试。</p>
        <el-button class="ai-action" @click="openAnalysis">重试</el-button>
      </div>
      <template v-else-if="result">
        <div class="current-price">
          <span>当前价</span><strong>{{ money(result.currentPrice) }}</strong>
          <del v-if="showOriginal" aria-label="原价">{{ money(result.originalPrice) }}</del>
        </div>
        <p class="price-note">当前价不含个人优惠券，实际支付金额以结算页为准。</p>
        <section v-if="rangeText" class="market-range">
          <span>同款参考区间</span>
          <strong>{{ rangeText }}</strong>
        </section>
        <section v-if="analysisText" class="analysis-section">
          <h4>选购分析</h4>
          <p class="ai-answer">{{ analysisText }}</p>
        </section>
        <p v-if="statusMessage" class="price-note" role="status">{{ statusMessage }}</p>
        <section v-if="adviceText" class="analysis-section">
          <h4>购买建议</h4><p class="advice">{{ adviceText }}</p>
        </section>
        <section v-if="sources.length" class="analysis-section">
          <h4>来源报价 <span class="source-count">{{ sources.length }} 条</span></h4>
          <ul class="reference-list">
            <li v-for="(item, index) in sources" :key="index">
              <div class="source-info">
                <a v-if="item.href" :href="item.href" target="_blank" rel="noopener noreferrer">{{ text(item.title) || '查看报价来源' }} ↗</a>
                <span v-else>{{ text(item.title) || '未提供来源标题' }}</span>
              </div>
              <strong>{{ money(item.price) }}</strong>
            </li>
          </ul>
          <p class="price-note">外部报价来自搜索摘要，实际售价以来源页为准。</p>
        </section>
        <section v-if="isWebContext" class="analysis-section">
          <h4>参考资料</h4>
          <ul class="reference-list">
            <li v-for="item in references" :key="item.href">
              <div class="source-info">
                <a :href="item.href" target="_blank" rel="noopener noreferrer">{{ text(item.title) || '查看参考资料' }} ↗</a>
              </div>
            </li>
          </ul>
        </section>
        <p v-if="searchTime" class="search-time">检索时间：{{ searchTime }}</p>
      </template>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { PriceTag } from '@element-plus/icons-vue'
import { productApi } from '@/api/product'
import { useUserStore } from '@/stores/user'

const props = defineProps({
  productId: { type: [Number, String], required: true },
  hasSpec: Boolean,
  specId: { type: [Number, String], default: null },
  specName: { type: String, default: '' }
})
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const visible = ref(false)
const loading = ref(false)
const loadFailed = ref(false)
const result = ref(null)
let generation = 0
let controller

const text = value => typeof value === 'string' ? value.trim() : ''
const validPrice = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) && Number(value) >= 0
const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const money = value => validPrice(value) ? currency.format(Number(value)) : '暂未提供'
const safeUrl = value => {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
const showOriginal = computed(() => validPrice(result.value?.currentPrice) && validPrice(result.value?.originalPrice) && Number(result.value.originalPrice) > Number(result.value.currentPrice))
const isSupported = computed(() => result.value?.status === 'SUPPORTED')
const rangeText = computed(() => {
  const { marketLow, marketHigh } = result.value || {}
  return isSupported.value && validPrice(marketLow) && validPrice(marketHigh) && Number(marketLow) <= Number(marketHigh)
    ? money(marketLow) + ' – ' + money(marketHigh) : ''
})
const linkedItems = items => Array.isArray(items)
  ? items.filter(item => item && typeof item === 'object').map(item => ({ ...item, href: safeUrl(item.url) }))
  : []
const sources = computed(() => isSupported.value
  ? linkedItems(result.value.sources).filter(item => validPrice(item.price))
  : [])
const references = computed(() => linkedItems(result.value?.references).filter(item => item.href))
const legacyNotes = ['可核实的同款公开报价不足，暂无法给出参考区间。', '当前暂无法检索外部同款报价。']
const analysisText = computed(() => {
  const analysis = text(result.value?.analysis)
  return legacyNotes.includes(analysis) ? '' : analysis
})
const isWebContext = computed(() => result.value?.status === 'INSUFFICIENT'
  && result.value.analysisBasis === 'WEB_CONTEXT' && references.value.length > 0
  && Boolean(analysisText.value))
const adviceText = computed(() => {
  const advice = text(result.value?.advice).replace(/个人券后价以结算页为准。$/, '').trim()
  return advice !== analysisText.value ? advice : ''
})
const statusMessage = computed(() => {
  if (isSupported.value) {
    if (analysisText.value) return ''
    return sources.value.length ? 'AI 解读暂缺，可查看已取得的同款报价。' : '暂无 AI 解读。'
  }
  if (isWebContext.value) return '依据：本站商品信息及公开资料。'
  return result.value?.status === 'UNAVAILABLE'
    ? '依据：本站商品信息。联网暂不可用。'
    : '依据：本站商品信息。同款报价不足。'
})
const searchTime = computed(() => {
  const value = result.value?.searchedAt
  if (!text(value)) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN', { hour12: false })
})

const invalidate = () => {
  generation++
  controller?.abort()
  controller = undefined
  loading.value = false
  result.value = null
  loadFailed.value = false
}
// Synchronous invalidation also covers close/reopen and selection changes in the same tick.
watch(visible, value => { if (!value) invalidate() }, { flush: 'sync' })
watch(() => [props.productId, props.hasSpec, props.specId, route.params.id, userStore.isLoggedIn], () => {
  visible.value = false
  invalidate()
}, { flush: 'sync' })
onBeforeUnmount(invalidate)

const openAnalysis = async () => {
  if (loading.value) return
  if (!userStore.isLoggedIn) {
    router.push({ name: 'Login', query: { redirect: route.fullPath } })
    return
  }
  if (props.hasSpec && (props.specId === null || props.specId === undefined || props.specId === '')) {
    ElMessage.warning({ message: '请先选择商品规格', duration: 1500 })
    return
  }
  invalidate()
  visible.value = true
  loading.value = true
  const requestGeneration = generation
  controller = new AbortController()
  try {
    const { data } = await productApi.analyzePrice(props.productId, props.hasSpec ? props.specId : null, controller.signal)
    if (generation !== requestGeneration) return
    if (!data || !['SUPPORTED', 'INSUFFICIENT', 'UNAVAILABLE'].includes(data.status)) throw new Error('Invalid analysis response')
    result.value = data
  } catch {
    if (generation === requestGeneration) loadFailed.value = true
  } finally {
    if (generation === requestGeneration) {
      loading.value = false
      controller = undefined
    }
  }
}
</script>

<style scoped>
.comparison-content { min-height: 110px; }
.selection { margin: 0 0 16px; color: var(--ai-muted); overflow-wrap: anywhere; }
.current-price { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.current-price strong { color: #e65151; font-size: 28px; }
.current-price del { color: #909399; font-size: 14px; }
.price-note, .search-time { color: #606266; font-size: 13px; line-height: 1.6; }
.market-range { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px; border: 1px solid var(--ai-line); background: var(--ai-soft); border-radius: 10px; }
.market-range strong { overflow-wrap: anywhere; }
.analysis-section { margin-top: 18px; }
h4 { margin: 0 0 8px; font-size: 14px; }
.ai-answer { margin-top: 0; }
.advice { margin: 0; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.source-count { color: var(--ai-muted); font-size: 12px; font-weight: 400; margin-left: 6px; }
.reference-list { padding: 0; margin: 0; list-style: none; }
.reference-list li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--ai-line); }
.source-info { min-width: 0; overflow-wrap: anywhere; line-height: 1.6; }
.source-info a { color: var(--el-color-primary); }
.source-info small { display: block; color: var(--ai-muted); }
.reference-list strong { flex: none; }
.search-time { margin: 18px 0 0; padding-top: 12px; border-top: 1px solid var(--ai-line); }
.loading-state { padding: 8px 0; }
.comparison-error { padding-bottom: 8px; }
@media (max-width: 480px) {
  .current-price strong { font-size: 25px; }
  .market-range { flex-direction: column; gap: 6px; }
  .reference-list li { flex-wrap: wrap; gap: 4px; }
  .source-info { flex-basis: 100%; }
}
</style>
