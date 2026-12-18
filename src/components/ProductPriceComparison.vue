<template>
  <el-button class="ai-action" @click="openComparison"><el-icon><PriceTag /></el-icon>站内比价</el-button>
  <el-dialog class="ai-dialog" v-model="visible" title="站内比价" width="min(560px, calc(100% - 32px))" append-to-body>
    <div v-loading="loading" class="comparison-content">
      <template v-if="comparison">
        <div class="current-price">
          <span>当前商品价</span>
          <strong>{{ money(comparison.currentPrice) }}</strong>
        </div>
        <p class="price-note">有商品促销时按促销价计算，优惠券、秒杀价和运费另计。</p>

        <template v-if="comparison.sampleSize">
          <p class="price-position">{{ pricePosition }}</p>
          <dl class="price-stats">
            <div><dt>最低价</dt><dd>{{ money(comparison.lowestPrice) }}</dd></div>
            <div><dt>中位价</dt><dd>{{ money(comparison.medianPrice) }}</dd></div>
            <div><dt>最高价</dt><dd>{{ money(comparison.highestPrice) }}</dd></div>
          </dl>
          <p class="price-note">参考同分类按销量选取的 {{ comparison.sampleSize }} 件在售有货商品，规格可能不同。</p>

          <h4>价格接近的商品</h4>
          <ul class="reference-list">
            <li v-for="item in comparison.references" :key="item.id">
              <RouterLink :to="{ name: 'ProductDetail', params: { id: item.id } }" target="_blank" rel="noopener">
                {{ item.name }}
              </RouterLink>
              <span>{{ money(item.price) }}</span>
            </li>
          </ul>

          <div class="analysis">
            <el-button class="ai-action" :loading="analyzing" @click="analyzePrice">
              <el-icon class="ai-decor"><MagicStick /></el-icon>
              {{ userStore.isLoggedIn ? 'AI 解读' : '登录后 AI 解读' }}
            </el-button>
            <p v-if="explanation" class="ai-answer" aria-live="polite">{{ explanation }}</p>
            <p v-else-if="analysisFailed" class="ai-alert" role="status">暂时无法生成 AI 解读，可先查看上方比价结果。</p>
          </div>
        </template>
        <el-empty v-else :image-size="64" description="暂无可比较的同类商品" />
      </template>
      <div v-else-if="loadFailed" class="comparison-error" role="alert">
        <p>暂时无法加载价格参考。</p>
        <el-button plain @click="openComparison">重试</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { productApi } from '@/api/product'
import { useUserStore } from '@/stores/user'

const props = defineProps({ productId: { type: [Number, String], required: true } })
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const visible = ref(false)
const loading = ref(false)
const loadFailed = ref(false)
const comparison = ref(null)
const analyzing = ref(false)
const analysisFailed = ref(false)
const explanation = ref('')

const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const money = value => currency.format(value)
const pricePosition = computed(() => {
  const difference = Number(comparison.value?.differenceFromMedian)
  if (difference === 0) return '当前价与样本中位价相同'
  return `当前价比样本中位价${difference > 0 ? '高' : '低'} ${money(Math.abs(difference))}`
})

const openComparison = async () => {
  visible.value = true
  if (loading.value || analyzing.value) return

  loading.value = true
  loadFailed.value = false
  comparison.value = null
  explanation.value = ''
  analysisFailed.value = false
  try {
    const response = await productApi.getPriceComparison(props.productId)
    comparison.value = response.data
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

const analyzePrice = async () => {
  if (!userStore.isLoggedIn) {
    visible.value = false
    router.push({ name: 'Login', query: { redirect: route.fullPath } })
    return
  }
  if (analyzing.value) return

  analyzing.value = true
  analysisFailed.value = false
  explanation.value = ''
  try {
    const { data } = await productApi.analyzePrice(props.productId)
    comparison.value = data.comparison
    explanation.value = data.explanation || ''
    analysisFailed.value = Boolean(data.comparison.sampleSize && !explanation.value)
  } catch {
    analysisFailed.value = true
  } finally {
    analyzing.value = false
  }
}
</script>

<style scoped>
.comparison-content { min-height: 110px; }
.current-price { display: flex; align-items: baseline; gap: 12px; }
.current-price strong { color: #e65151; font-size: 25px; }
.price-position { margin: 18px 0 10px; font-size: 15px; font-weight: 600; }
.price-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; }
.price-stats div { background: #f5f7fa; padding: 10px; border-radius: 6px; }
.price-stats dt, .price-note { color: #606266; font-size: 13px; line-height: 1.5; }
.price-stats dd { margin: 4px 0 0; font-weight: 600; overflow-wrap: anywhere; }
h4 { margin: 18px 0 6px; }
.reference-list { padding: 0; margin: 0; list-style: none; }
.reference-list li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; }
.reference-list a { color: var(--el-color-primary); overflow-wrap: anywhere; }
.reference-list span { white-space: nowrap; }
.analysis { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--el-border-color-lighter); }
</style>
