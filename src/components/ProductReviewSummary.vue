<template>
  <div class="review-insights">
    <el-button class="ai-action" :loading="loading" :aria-expanded="expanded" @click="toggleSummary">
      {{ loading ? '正在总结…' : 'AI 评价总结' }}
      <el-icon v-if="!loading"><ArrowUp v-if="expanded" /><ArrowDown v-else /></el-icon>
    </el-button>
    <div v-if="expanded" class="insights-body" aria-live="polite">
      <p v-if="loading">正在整理近期买家的文字评价…</p>
      <template v-else-if="summary">
        <p v-if="!summary.sampleSize">暂无可总结的文字评价。</p>
        <template v-else>
          <div class="insights-heading">
            <strong>{{ ratingOverview || '买家反馈' }}</strong>
            <span>基于分类抽取的 {{ summary.sampleSize }} 条文字评价</span>
          </div>
          <ul v-if="summary.points?.length" class="insight-list">
            <li v-for="(point, index) in summary.points" :key="index">
              <span class="point-label" :class="point.kind">{{ labels[point.kind] }}</span>
              <div class="point-copy">
                <div>{{ point.text }}</div>
              </div>
              <div class="review-sources">
                <RouterLink v-for="(reviewId, sourceIndex) in point.reviewIds" :key="reviewId"
                  :to="{ name: 'ReviewDetail', params: { id: reviewId } }" target="_blank" rel="noopener">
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

const labels = { overall: '总体感受', highlight: '优点', caution: '问题', mixed: '分歧' }
const hasDetailPoints = computed(() => summary.value?.points?.some(point => point.kind !== 'overall'))
const ratingOverview = computed(() => {
  const result = summary.value
  const ratings = result?.ratings
  if (!ratings || !result.sampleSize) return ''
  const total = result.ratingTotal ?? result.sampleSize
  if (ratings.fiveStar === total) return '全部 ' + total + ' 条评价均为 5 星，整体反馈正面。'
  if (ratings.positive === total) return '全部 ' + total + ' 条评价均为 4–5 星，整体反馈正面。'
  if (ratings.negative === total) return '全部 ' + total + ' 条评价均为 1–2 星，整体评分偏低。'

  const parts = []
  if (ratings.positive) parts.push('4–5 星 ' + ratings.positive + ' 条')
  if (ratings.neutral) parts.push('3 星 ' + ratings.neutral + ' 条')
  if (ratings.negative) parts.push('1–2 星 ' + ratings.negative + ' 条')
  return parts.length ? parts.join('，') + '。' : ''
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
  padding: 16px 20px;
  background: #fff;
  border: 1px solid var(--ai-line);
  border-radius: 10px;
  color: var(--ai-ink);
  font-size: 14px;
}
.insights-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ai-line);
}
.insights-heading strong { font-size: 15px; }
.insights-heading span, .detail-note { color: var(--ai-muted); font-size: 13px; }
.insights-body p { margin: 0; line-height: 1.5; }
.insights-body .detail-note, .insights-heading + .insights-error { margin-top: 10px; }
.insight-list { list-style: none; padding: 0; margin: 0; }
.insight-list li { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; }
.insight-list li:last-child { padding-bottom: 0; }
.insight-list li + li { border-top: 1px solid #e5edf7; }
.point-label { flex-shrink: 0; border-radius: 4px; padding: 2px 6px; font-size: 12px; }
.point-label.overall { color: #334155; background: #e9eff6; }
.point-label.highlight { color: #166534; background: #e8f7eb; }
.point-label.caution { color: #9a3412; background: #fff1e6; }
.point-label.mixed { color: #1e40af; background: #e8f0ff; }
.point-copy { flex: 1; line-height: 1.65; min-width: 0; overflow-wrap: anywhere; }
.review-sources { display: flex; justify-content: flex-end; flex-wrap: wrap; max-width: 30%; gap: 4px 12px; line-height: 23px; font-size: 13px; }
.review-sources a { color: #176aca; text-decoration: none; white-space: nowrap; }
.review-sources a:hover { text-decoration: underline; }
.insights-error { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }

@media (max-width: 900px) {
  .insights-body { padding: 12px; }
  .insights-heading { flex-direction: column; align-items: start; gap: 6px; }
  .insight-list li { display: grid; grid-template-columns: auto 1fr; gap: 6px; }
  .review-sources { grid-column: 2; justify-content: start; max-width: none; }
}
</style>
