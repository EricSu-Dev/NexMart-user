<template>
  <div class="review-insights">
    <el-button class="ai-action" :loading="loading" :aria-expanded="expanded" @click="toggleSummary">
      {{ loading ? '正在总结…' : 'AI 评价总结' }}
      <el-icon v-if="!loading"><ArrowUp v-if="expanded" /><ArrowDown v-else /></el-icon>
    </el-button>
    <div v-if="expanded" class="insights-body" aria-live="polite">
      <div v-if="loading" class="insights-loading" role="status">
        <el-icon class="is-loading"><Loading /></el-icon>
        <span>正在整理近期买家的文字评价…</span>
      </div>
      <template v-else-if="summary">
        <p v-if="!summary.sampleSize" class="insights-empty">暂无可总结的文字评价。</p>
        <template v-else>
          <div class="insights-heading">
            <div class="heading-main">
              <AiMark class="heading-mark" />
              <div class="heading-copy">
                <div class="heading-title">
                  <strong>{{ verdictLabel }}</strong>
                  <span v-if="verdictBadge" class="verdict-badge" :class="verdictTone">{{ verdictBadge }}</span>
                </div>
                <p>{{ coverageNote }}</p>
              </div>
            </div>
            <div v-if="ratingChips.length" class="rating-chips" aria-label="评分分布">
              <span v-for="chip in ratingChips" :key="chip.key" class="rating-chip" :class="chip.key"
                :title="`${chip.title}评价 ${chip.count} 条`">
                <i class="dot" aria-hidden="true"></i>{{ chip.label }} {{ chip.count }}
              </span>
            </div>
          </div>
          <ul v-if="summary.points?.length" class="insight-list">
            <li v-for="(point, index) in summary.points" :key="index" class="insight-item" :class="`is-${point.kind}`">
              <span class="point-label" :class="point.kind">{{ labels[point.kind] }}</span>
              <p class="point-copy">{{ point.text }}</p>
              <div v-if="point.reviewIds?.length" class="review-sources" aria-label="原评价出处">
                <RouterLink v-for="(reviewId, sourceIndex) in point.reviewIds" :key="reviewId"
                  :to="{ name: 'ReviewDetail', params: { id: reviewId } }" target="_blank" rel="noopener">
                  <el-icon aria-hidden="true"><View /></el-icon>
                  {{ point.reviewIds.length === 1 ? '查看原评价' : `原评价 ${sourceIndex + 1}` }}
                </RouterLink>
              </div>
            </li>
          </ul>
          <p v-if="summary.points && !hasDetailPoints" class="detail-note">暂无可归纳的使用细节。</p>
        </template>
      </template>
      <div v-if="!loading && (failed || summary?.points === null)" class="insights-error ai-alert">
        <span>暂时无法生成 AI 解读，可先查看评分和原评价。</span>
        <el-button link type="primary" @click="loadSummary">重试</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loading, View } from '@element-plus/icons-vue'
import AiMark from '@/components/AiMark.vue'
import { reviewApi } from '@/api/review'
import { useUserStore } from '@/stores/user'

const props = defineProps({ productId: { type: [Number, String], required: true } })
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const expanded = ref(false)
const loading = ref(false)
const failed = ref(false)
const summary = ref(null)

const labels = { overall: '总体结论', highlight: '优点', caution: '问题', mixed: '分歧' }
const hasDetailPoints = computed(() => summary.value?.points?.some(point => point.kind !== 'overall'))
const ratingChips = computed(() => {
  const ratings = summary.value?.ratings
  if (!ratings) return []
  return [
    { key: 'positive', label: '好评', title: '4–5 星', count: ratings.positive || 0 },
    { key: 'neutral', label: '中评', title: '3 星', count: ratings.neutral || 0 },
    { key: 'negative', label: '差评', title: '1–2 星', count: ratings.negative || 0 }
  ].filter(item => item.count > 0)
})
const ratingTotal = computed(() => {
  const result = summary.value
  if (!result) return 0
  const ratings = result.ratings || {}
  return result.ratingTotal ?? ((ratings.positive || 0) + (ratings.neutral || 0) + (ratings.negative || 0))
})
const percentOf = (count, total) => total > 0 ? Math.round(count * 100 / total) : 0
const inferVerdict = (ratings) => {
  const total = (ratings?.positive || 0) + (ratings?.neutral || 0) + (ratings?.negative || 0)
  if (!total) return 'balanced'
  if ((ratings.positive || 0) / total >= 0.8) return 'positive'
  if ((ratings.negative || 0) / total >= 0.5) return 'negative'
  return 'balanced'
}
const verdictTone = computed(() => {
  const verdict = summary.value?.verdict
  return ['positive', 'negative', 'balanced'].includes(verdict)
    ? verdict
    : inferVerdict(summary.value?.ratings)
})
const verdictLabel = computed(() => {
  if (verdictTone.value === 'positive') return '整体口碑很好'
  if (verdictTone.value === 'negative') return '整体口碑较差'
  const ratings = summary.value?.ratings || {}
  const total = ratingTotal.value
  const positiveRate = total ? (ratings.positive || 0) / total : 0
  const negativeRate = total ? (ratings.negative || 0) / total : 0
  if (positiveRate >= 0.6) return '整体偏正面，但存在不同意见'
  if (negativeRate >= 0.3) return '口碑中等，评价明显分化'
  return '整体口碑中等'
})
const verdictBadge = computed(() => {
  const ratings = summary.value?.ratings
  const total = ratingTotal.value
  if (!ratings || !total) return ''
  const positive = percentOf(ratings.positive || 0, total)
  const negative = percentOf(ratings.negative || 0, total)
  if (verdictTone.value === 'positive') return `好评 ${positive}%`
  if (verdictTone.value === 'negative') return `差评 ${negative}%`
  return `好评 ${positive}% · 差评 ${negative}%`
})
const coverageNote = computed(() => {
  const result = summary.value
  if (!result) return ''
  return `共 ${ratingTotal.value} 条评分，按实际评分占比抽取 ${result.sampleSize} 条文字评价`
})

const loadSummary = async () => {
  if (loading.value) return
  if (!userStore.isLoggedIn) {
    router.push({ name: 'Login', query: { redirect: route.fullPath } })
    return
  }

  expanded.value = true
  loading.value = true
  failed.value = false
  try {
    const { data } = await reviewApi.summarize(props.productId)
    if (Number.isInteger(data?.sampleSize)) {
      summary.value = data
    } else {
      failed.value = true
    }
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

const toggleSummary = () => {
  if (expanded.value || summary.value) {
    expanded.value = !expanded.value
    return
  }
  loadSummary()
}
</script>

<style scoped>
.review-insights { display: contents; }
.review-insights .ai-action { grid-area: 1 / 2; justify-self: start; height: 30px; font-size: 13px; }
.insights-body {
  grid-column: 1 / -1;
  padding: 16px 18px;
  border: 1px solid #dbe8fb;
  border-radius: 14px;
  background: linear-gradient(135deg, #f3f8ff 0%, #f8fbff 100%);
  box-shadow: 0 4px 14px rgba(36, 123, 229, 0.06);
  color: var(--ai-ink);
  font-size: 14px;
}
.insights-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: var(--ai-muted);
  font-size: 13px;
  line-height: 1.6;
}
.insights-loading .el-icon { font-size: 16px; color: var(--ai-blue); }
.insights-body p { margin: 0; line-height: 1.5; }
.insights-empty { padding: 6px 0; color: var(--ai-muted); font-size: 13px; }
.insights-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px dashed #d5e4f7;
}
.heading-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.heading-mark { flex: none; width: 32px; height: 32px; }
.heading-copy { min-width: 0; }
.heading-title { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.heading-copy strong {
  display: block;
  color: #172033;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.45;
}
.verdict-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid #d7e6f7;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.verdict-badge.positive { border-color: #cdebd6; background: #eaf8ee; color: #15803d; }
.verdict-badge.negative { border-color: #fde3c6; background: #fff6eb; color: #b45309; }
.verdict-badge.balanced { border-color: #d7e6f7; background: #edf4fc; color: #34506e; }
.heading-copy p { margin-top: 2px; color: var(--ai-muted); font-size: 12px; line-height: 1.45; }
.rating-chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; flex: none; }
.rating-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border: 1px solid #dfe9f5;
  border-radius: 999px;
  background: #fff;
  color: #52677f;
  font-size: 12px;
  line-height: 1.45;
  white-space: nowrap;
}
.rating-chip .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: 0.75; }
.rating-chip.positive { border-color: #cdebd6; background: #f2fbf4; color: #15803d; }
.rating-chip.neutral { border-color: #e2e8f0; background: #f8fafc; color: #64748b; }
.rating-chip.negative { border-color: #fde3c6; background: #fff8f0; color: #b45309; }
.insight-list { display: grid; gap: 8px; list-style: none; margin: 0; padding: 0; }
.insight-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid #e4eefb;
  border-left: 3px solid #94b8e6;
  border-radius: 10px;
  background: #fff;
}
.insight-item.is-highlight { border-left-color: #34a866; }
.insight-item.is-caution { border-left-color: #e08a3c; }
.insight-item.is-mixed { border-left-color: #7c8fe8; }
.point-label {
  flex: none;
  min-width: 56px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.45;
  text-align: center;
}
.point-label.overall { color: #334155; background: #e9eff6; }
.point-label.highlight { color: #166534; background: #e8f7eb; }
.point-label.caution { color: #9a3412; background: #fff1e6; }
.point-label.mixed { color: #1e40af; background: #e8f0ff; }
.point-copy {
  flex: 1;
  min-width: 0;
  margin: 0;
  color: #33475f;
  font-size: 13.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.review-sources {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  max-width: 36%;
}
.review-sources a {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border: 1px solid #d8e8fb;
  border-radius: 999px;
  background: #f4f9ff;
  color: #176aca;
  font-size: 12px;
  line-height: 1.55;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.16s, border-color 0.16s;
}
.review-sources a .el-icon { font-size: 12px; }
.review-sources a:hover,
.review-sources a:focus-visible { background: #e6f2ff; border-color: #aad4ff; text-decoration: none; }
.insights-body .detail-note { margin-top: 10px; color: var(--ai-muted); font-size: 12.5px; }
.insights-body .insights-heading + .insights-error { margin-top: 10px; }
.insights-error { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }

@media (max-width: 900px) {
  .insights-body { padding: 12px; }
  .insights-heading { flex-direction: column; align-items: flex-start; gap: 8px; }
  .rating-chips { justify-content: flex-start; }
  .insight-item { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; padding: 10px 12px; }
  .review-sources { grid-column: 1 / -1; justify-content: flex-start; max-width: none; }
}
</style>