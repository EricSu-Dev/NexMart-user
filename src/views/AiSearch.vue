<template>
  <div class="ai-search-page">
    <section class="search-heading" :class="{ compact: plan }">
      <h1><AiMark />AI 搜索</h1>
      <p v-if="!plan">说说你要找的商品，可以带上预算、库存或排序要求。</p>
      <form class="query-form" @submit.prevent="submit()">
        <el-input
          v-model="question"
          aria-label="AI 搜索需求"
          :placeholder="plan ? '追问或修改条件，比如调整预算' : '输入商品名称、预算或筛选条件'"
          size="large"
          maxlength="500"
          clearable
        />
        <el-button class="ai-primary" size="large" type="primary" native-type="submit" :loading="interpreting" :disabled="paging">
          <el-icon v-if="!interpreting"><Search /></el-icon>
          <span>{{ interpreting ? '正在筛选…' : plan ? '继续筛选' : 'AI 搜索' }}</span>
        </el-button>
      </form>
      <div class="search-links">
        <el-button v-if="plan" link type="primary" :disabled="interpreting || paging" @click="clearSearch">
          <el-icon><RefreshLeft /></el-icon>开始新搜索
        </el-button>
        <RouterLink :to="{ name: 'Search' }" class="back-link"><el-icon><Switch /></el-icon>普通搜索</RouterLink>
      </div>
      <div v-if="plan && conditionLabels.length" class="conditions" aria-label="生效的筛选条件">
        <span v-for="condition in conditionLabels" :key="condition">{{ condition }}</span>
      </div>
      <ul v-if="plan && unsupportedNotices.length" class="unsupported-notices" role="status" aria-label="未生效的筛选要求">
        <li v-for="notice in unsupportedNotices" :key="notice.key">{{ notice.message }}</li>
      </ul>
      <p class="price-policy">按当前促销价筛选，无促销按标价，不含个人优惠券。</p>
      <p v-if="plan?.filters?.sortBy === 'sales'" class="price-policy">销量排序使用演示销量，包含模拟历史数据，不代表真实成交。</p>
      <div v-if="!plan && !error && !interpreting && examples.length" class="examples" aria-label="搜索示例">
        <span>试试这样搜</span>
        <button v-for="example in examples" :key="example" type="button" @click="question = example">
          {{ example }}
        </button>
      </div>
      <p v-if="error" class="search-error ai-alert" role="alert">{{ error }}</p>
    </section>

    <section v-if="plan" class="results" aria-label="商品搜索结果">
      <h2 :title="appliedQuestion">搜索结果 <span>共 {{ total }} 件</span></h2>

      <AiSearchRecommendations
        v-if="products.length"
        :key="recommendationVersion"
        :question="appliedQuestion"
        :filters="plan.filters"
        :page="currentPage"
        :page-size="pageSize"
        :visible-ids="products.map(product => product.id)"
        :disabled="interpreting || paging"
      />

      <div v-loading="paging" class="result-content">
        <el-empty v-if="products.length === 0" :description="emptyDescription" />
        <div v-else class="product-grid">
          <RouterLink
            v-for="product in products"
            :key="product.id"
            :to="{ name: 'ProductDetail', params: { id: product.id } }"
            class="product-card"
          >
            <ProductImage class="product-image" :src="product.coverUrl" :alt="product.name" fit="contain" loading="lazy" />
            <div class="product-body">
              <h3 :title="product.name">{{ product.name }}</h3>
              <div class="product-prices">
                <span class="current-price">¥{{ product.discountedPrice ?? product.price }}</span>
                <span
                  v-if="product.discountedPrice != null && Number(product.discountedPrice) < Number(product.price)"
                  class="original-price"
                >¥{{ product.price }}</span>
              </div>
              <span class="product-stock">{{ product.stock > 0 ? '有货' : '暂时缺货' }}</span>
            </div>
            <span v-if="products.length === 1" class="view-detail">查看商品 <el-icon><ArrowRight /></el-icon></span>
          </RouterLink>
        </div>
      </div>
      <el-pagination
        v-if="total > pageSize"
        class="pagination"
        :current-page="currentPage"
        :page-size="pageSize"
        :total="total"
        :disabled="interpreting || paging"
        layout="prev, pager, next"
        @current-change="loadPage"
      />
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { productApi } from '@/api/product'
import { searchApi } from '@/api/search'
import { useUserStore } from '@/stores/user'
import AiSearchRecommendations from '@/components/AiSearchRecommendations.vue'
import AiMark from '@/components/AiMark.vue'
import ProductImage from '@/components/ProductImage.vue'
import { aiSearchErrorMessage } from '@/utils/aiSearchError'
import { normalizeUnsupported, unsupportedHints } from '@/utils/aiSearchUnsupported'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const examples = ref([])
let mounted = true

async function loadExamples() {
  try {
    const { data } = await searchApi.getAiProductExamples()
    if (!mounted || !Array.isArray(data)) return
    examples.value = [...new Set(data.filter(item => typeof item === 'string' && item.trim())
      .map(item => item.trim()))].slice(0, 3)
  } catch {
    // The input guidance remains available when examples cannot be loaded.
  }
}
const question = ref('')
const appliedQuestion = ref('')
const interpreting = ref(false)
const paging = ref(false)
const error = ref('')
const plan = ref(null)
const products = ref([])
const total = ref(0)
const currentPage = ref(1)
const recommendationVersion = ref(0)
const pageSize = 12
let requestSeq = 0

const unsupportedNotices = computed(() => normalizeUnsupported(plan.value?.unsupported))

const conditionLabels = computed(() => {
  const filters = plan.value?.filters
  if (!filters) return []
  const labels = []
  if (filters.keyword) labels.push(filters.keyword)
  if (plan.value.categoryName && plan.value.categoryName !== filters.keyword) labels.push(plan.value.categoryName)
  if (filters.minPrice != null) labels.push('预算至少 ¥' + filters.minPrice)
  if (filters.maxPrice != null) labels.push('预算不超过 ¥' + filters.maxPrice)
  if (filters.inStock) labels.push('只看有货')
  const sortLabels = { price: '价格', sales: '销量', time: '上架时间' }
  if (sortLabels[filters.sortBy]) {
    labels.push(sortLabels[filters.sortBy] + (filters.sortOrder === 'asc' ? '从低到高' : '从高到低'))
  }
  return labels
})

const emptyDescription = computed(() => {
  const filters = plan.value?.filters
  if (filters && (filters.minPrice != null || filters.maxPrice != null)) {
    return '没有商品满足当前条件，可以调整预算或放宽筛选。'
  }
  return '没有商品满足当前条件，请尝试更换关键词或放宽筛选。'
})

async function fetchProducts(filters, page) {
  const res = await productApi.getPage(
    { ...filters, current: page, size: pageSize, usePromotionPrice: true },
    { silent: true }
  )
  return res.data
}

function displayPage(data, page) {
  recommendationVersion.value++
  products.value = data?.records ?? []
  total.value = Number(data?.total ?? 0)
  currentPage.value = page
}

async function submit() {
  const text = question.value.trim()
  if (interpreting.value || paging.value) return
  error.value = ''
  if (!text) {
    error.value = '请输入你要找的商品或筛选条件。'
    return
  }
  if (!userStore.isLoggedIn) {
    const redirect = router.resolve({ name: 'AiSearch', query: { q: text } }).fullPath
    await router.push({ name: 'Login', query: { redirect } })
    return
  }

  const seq = ++requestSeq
  let stage = 'interpret'
  interpreting.value = true
  try {
    const previous = plan.value?.filters ?? null
    const previousUnsupported = previous ? unsupportedHints(plan.value) : null
    const res = await searchApi.getAiProductFilters(text, previous, previousUnsupported)
    if (seq !== requestSeq) return
    if (!res?.data?.filters) throw new Error('invalid response')
    stage = 'products'
    const data = await fetchProducts(res.data.filters, 1)
    if (seq !== requestSeq) return
    plan.value = res.data
    appliedQuestion.value = text
    displayPage(data, 1)
    error.value = ''
    if (question.value.trim() === text) question.value = ''
  } catch (err) {
    if (seq !== requestSeq) return
    const message = aiSearchErrorMessage(err, stage === 'products' ? 'products' : 'interpret')
    error.value = plan.value ? `${message} 下方仍显示上次成功的结果。` : message
  } finally {
    if (seq === requestSeq) interpreting.value = false
  }
}

function resolveLastPage(totalCount) {
  return Math.max(1, Math.ceil(totalCount / pageSize))
}

async function loadPage(page) {
  if (!plan.value || page === currentPage.value || interpreting.value || paging.value) return
  const seq = requestSeq
  paging.value = true
  error.value = ''
  try {
    const filters = plan.value.filters
    let data = await fetchProducts(filters, page)
    if (seq !== requestSeq) return
    let targetPage = page
    const initialTotal = Number(data?.total ?? 0)
    const initialLastPage = resolveLastPage(initialTotal)
    if (initialTotal > 0 && page > initialLastPage) {
      targetPage = initialLastPage
      data = await fetchProducts(filters, targetPage)
      if (seq !== requestSeq) return
    }
    const finalTotal = Number(data?.total ?? 0)
    if (finalTotal === 0) {
      displayPage(data, 1)
      return
    }
    if (targetPage > resolveLastPage(finalTotal)) {
      error.value = '商品数量已变化，请重试。'
      return
    }
    displayPage(data, targetPage)
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = aiSearchErrorMessage(err, 'paging')
  } finally {
    if (seq === requestSeq) paging.value = false
  }
}

function clearSearch() {
  requestSeq++
  interpreting.value = false
  paging.value = false
  plan.value = null
  question.value = ''
  appliedQuestion.value = ''
  error.value = ''
  displayPage(null, 1)
  if (route.query.q) router.replace({ name: 'AiSearch' })
}

onMounted(() => {
  loadExamples()
  if (typeof route.query.q === 'string') {
    question.value = route.query.q.trim().slice(0, 500)
    if (question.value && userStore.isLoggedIn) submit()
  }
})

onUnmounted(() => { mounted = false })
</script>

<style scoped>
.ai-search-page {
  max-width: 1100px;
  margin: 0 auto;
  color: var(--ai-ink);
}
.search-heading {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  padding: 26px 30px;
  border-radius: 16px;
  border: 1px solid var(--ai-line);
  background: linear-gradient(115deg, #f4f9ff, white 56%, #f5faff);
  box-shadow: var(--box-shadow-base);
}
.search-heading h1, .search-links, .back-link, .query-form, .examples, .conditions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.search-heading h1 { margin: 0; font-size: 24px; white-space: nowrap; }
.search-links { grid-area: 1 / -2; gap: 16px; }
.search-links .el-icon { margin-right: 4px; }
.back-link { color: var(--ai-muted); font-size: 14px; text-decoration: none; gap: 5px; }
.back-link:hover { color: var(--ai-blue); }
.search-heading > :is(p, .examples, .conditions, .unsupported-notices, .query-form) { grid-column: 1 / -1; }
.search-heading p { margin: 10px 0 0; color: var(--ai-muted); font-size: 14px; line-height: 1.65; overflow-wrap: anywhere; }
.search-heading .price-policy { margin-top: 8px; font-size: 12px; }
.query-form {
  margin: 20px 0 16px;
  padding: 6px;
  border: 1px solid #bdd8f9;
  border-radius: 14px;
  background: white;
  box-shadow: 0 4px 12px #1a68ce09;
}
.query-form:focus-within { border-color: var(--ai-blue); box-shadow: 0 0 0 3px #247be512; }
.query-form :deep(.el-input) { flex: 1; min-width: 0; }
.query-form :deep(.el-input__wrapper) { box-shadow: none; padding-inline: 12px; font-size: 15px; }
.query-form .el-button { height: 42px; padding-inline: 24px; }
.examples, .conditions { flex-wrap: wrap; font-size: 13px; color: var(--ai-muted); }
.examples button {
  padding: 8px 12px;
  color: #385776;
  background: white;
  border: 1px solid var(--ai-line);
  font: inherit;
  border-radius: 8px;
  overflow-wrap: anywhere;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.examples button:hover { color: var(--ai-blue); border-color: #a6ccf9; }
.search-heading .search-error { margin-top: 14px; color: #974510; }
.conditions { margin-top: 12px; color: #415b78; overflow-wrap: anywhere; }
.conditions span + span { border-left: 1px solid #cedbe9; padding-left: 10px; }
.conditions span:first-child { font-weight: 600; }
.unsupported-notices {
  display: grid;
  gap: 4px;
  margin: 10px 0 0;
  padding: 10px 12px;
  list-style: none;
  border: 1px solid #f0d7ab;
  border-radius: 8px;
  background: #fff8eb;
  color: #8a4b08;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
@media (min-width: 960px) {
  .compact .unsupported-notices { grid-column: 2 / -1; }
}
@media (min-width: 960px) {
  .search-heading.compact {
    grid-template-columns: auto minmax(0, 1fr) auto;
    column-gap: 22px;
    padding: 18px 22px;
    background: white;
    border-radius: 12px;
    box-shadow: none;
  }
  .compact h1 { font-size: 19px; }
  .compact .query-form { grid-area: 1 / 2; margin: 0; padding: 4px; border-radius: 11px; }
  .compact .query-form .el-button { height: 36px; padding-inline: 16px; }
  .compact .conditions { grid-column: 2 / -1; }
}
.results { display: grid; grid-template-columns: 1fr auto; align-items: center; row-gap: 14px; margin-top: 24px; }
.results h2 { margin: 0; font-size: 19px; }
.results h2 span { color: var(--ai-muted); margin-left: 6px; font-size: 14px; font-weight: 400; }
.result-content, .pagination { grid-column: 1 / -1; }
.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 212px), 1fr));
  gap: 14px;
}

.product-card {
  display: block;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #e7e9f3;
  border-radius: 12px;
  color: inherit;
  text-decoration: none;
  background: #fff;
}

.product-card:hover { border-color: var(--el-color-primary-light-5); box-shadow: var(--box-shadow-base); }
.product-card:focus-visible { outline: 2px solid var(--ai-blue); outline-offset: 2px; }

@media (min-width: 960px) {
  .product-card:only-child {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 18px 24px 18px 18px;
  }
  .product-card:only-child .product-image { width: 150px; aspect-ratio: 1; border-radius: 8px; flex: none; }
  .product-card:only-child .product-body { padding: 0; flex: 1; }
  .product-card:only-child h3 { font-size: 18px; margin-bottom: 16px; }
  .product-card:only-child .current-price { font-size: 22px; }
}
.view-detail { display: flex; align-items: center; gap: 4px; font-size: 14px; color: #176aca; }

.product-image {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: #f7f8fc;
}

.product-body { padding: 12px 14px 14px; }
.product-body h3 { margin: 0 0 9px; font-size: 15px; line-height: 1.4; overflow-wrap: anywhere; }
.product-prices { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
.current-price { color: #df4545; font-weight: 700; }
.original-price { text-decoration: line-through; color: var(--ai-muted); font-size: 13px; }
.product-stock { display: inline-block; margin-top: 5px; color: var(--ai-muted); font-size: 13px; }
.pagination { justify-content: center; margin-top: 22px; }

@media (min-width: 901px) {
  .product-body h3 {
    height: 2.8em;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

@media (max-width: 900px) {
  .ai-search-page { padding: 14px 12px 24px; }
  .search-heading { padding: 14px; border-radius: 12px; }
  .search-heading h1 { font-size: 19px; gap: 6px; }
  .search-heading .ai-mark { width: 28px; height: 28px; }
  .search-links, .back-link { gap: 2px; white-space: nowrap; }
  .search-links { gap: 12px; }
  .search-links .el-button, .back-link { font-size: 13px; }
  .query-form { gap: 4px; margin: 14px 0; padding: 4px; }
  .query-form :deep(.el-input__wrapper) { padding: 0 6px; }
  .query-form :deep(.el-button) { padding: 0 11px; }
  .conditions { margin: 0; gap: 6px 10px; }
  .unsupported-notices { margin-top: 8px; padding: 8px 10px; font-size: 12px; }
  .results { margin-top: 16px; gap: 10px; }
  .results h2 { font-size: 17px; }
  .results h2 span { font-size: 13px; }
  .product-body { padding: 10px; }
  .product-body h3 { font-size: 14px; }
  .product-card:only-child {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: min(30vw, 136px) 1fr;
    padding: 12px;
    gap: 6px 12px;
  }
  .product-card:only-child .product-image { grid-row: 1 / 3; aspect-ratio: 1; border-radius: 8px; align-self: center; }
  .product-card:only-child .product-body { padding: 0; }
  .view-detail { grid-column: 2; justify-self: end; }
}
@media (max-width: 360px) {
  .compact .search-links { flex-direction: column-reverse; gap: 5px; align-items: end; }
}
</style>
