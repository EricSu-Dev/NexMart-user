<template>
  <div class="category-page">
    <div class="category-layout">
      
      <!-- 左侧分类栏 -->
      <aside class="sidebar">
        <ul class="category-list">
          <li
            v-for="cat in categoryOptions"
            :key="cat.id"
            class="cat-item"
            :class="{ active: selectedCategory?.id === cat.id }"
            @click="selectCategory(cat)"
          >
            {{ cat.name }}
          </li>
        </ul>
      </aside>

      <!-- 右侧商品网格 -->
      <main class="content-area" ref="contentAreaRef" v-loading="loading">
        <div class="content-header" ref="contentHeaderRef">
          <div class="header-row header-main">
            <div class="title-group">
              <h2 class="current-cat-name">{{ selectedCategory?.name || '全部商品' }}</h2>
              <span class="product-count">共 {{ total }} 件商品</span>
            </div>
          </div>

          <div class="header-row header-filters">
            <div class="sort-group" role="group" aria-label="排序">
              <span class="filter-caption">排序</span>
              <div class="sort-pills">
                <button
                  v-for="opt in sortOptions"
                  :key="opt.value"
                  type="button"
                  class="sort-pill"
                  :class="{ active: sortBy === opt.value }"
                  @click="toggleSort(opt.value)"
                >
                  {{ opt.label }}
                  <span v-if="sortBy === opt.value" class="sort-arrow">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </button>
              </div>
            </div>

            <div class="search-box">
              <el-input
                v-model="keyword"
                class="search-input"
                placeholder="搜索商品名，输入后自动搜索"
                clearable
                :prefix-icon="Search"
                @keyup.enter="applyNow"
                @clear="applyNow"
              />
            </div>

            <div class="price-filter" role="group" aria-label="价格区间">
              <span class="filter-caption">价格区间</span>
              <div class="price-range" :class="{ 'is-active': minPrice !== '' || maxPrice !== '' }">
                <span class="price-symbol">¥</span>
                <el-input
                  v-model="minPrice"
                  class="price-input"
                  placeholder="最低价"
                  inputmode="decimal"
                  @input="onPriceInput('min', $event)"
                  @keyup.enter="applyNow"
                  @blur="applyNow"
                />
                <span class="price-separator">—</span>
                <span class="price-symbol">¥</span>
                <el-input
                  v-model="maxPrice"
                  class="price-input"
                  placeholder="最高价"
                  inputmode="decimal"
                  @input="onPriceInput('max', $event)"
                  @keyup.enter="applyNow"
                  @blur="applyNow"
                />
              </div>
              <button v-if="hasActiveFilters" type="button" class="reset-filter-btn" @click="resetFilters">清空筛选</button>
            </div>
          </div>
        </div>
        
        <div class="product-grid">
          <div 
            class="item-card" v-for="item in products" :key="item.id"
            @click="$router.push(`/product/${item.id}`)"
          >
            <div class="item-img">
              <ProductImage :src="item.coverUrl" :alt="item.name" loading="lazy" class="item-cover" />
              <div v-if="item.status === 2" class="sold-out-mask">已售空</div>
              <div v-if="item.promotionName" class="promotion-badge" :title="item.promotionName">{{ item.promotionName }}</div>
            </div>
            <div class="item-info">
              <h3 class="item-name" :title="item.name">{{ item.name }}</h3>
              <div class="item-sales">演示销量 {{ item.sales || 0 }} 件</div>
              <div class="item-footer">
                <div class="price-wrapper">
                  <p class="item-price">¥{{ item.discountedPrice ?? item.price }}</p>
                  <p v-if="isPriceReduced(item.discountedPrice, item.price)" class="original-price-small">¥{{ item.price }}</p>
                </div>
                <el-button
                  type="primary" :icon="ShoppingCart" circle size="small" aria-label="加入购物车"
                  :disabled="item.status === 2"
                  @click.stop="addToCart(item)"
                />
              </div>
            </div>
          </div>
        </div>
        <div v-if="totalPages > 1" class="pagination-bar">
          <el-pagination
            :current-page="currentPage"
            :page-size="PAGE_SIZE"
            :total="total"
            layout="prev, pager, next, jumper"
            background
            @current-change="handlePageChange"
          />
        </div>
        <LoadNotice v-if="categoryError" subject="商品分类" :login-required="categoryError === 401" @retry="loadCategories" />
        <el-empty v-else-if="!loading && !categoriesLoading && products.length === 0" description="该分类下暂无商品" />
      </main>

    </div>

    <el-dialog
      v-model="specDialogVisible"
      width="420px"
      :append-to-body="true"
      class="spec-dialog"
    >
      <template #header>
        <span class="spec-dialog-title">选择规格</span>
      </template>
      <div v-loading="specLoading">
        <template v-if="specProduct">
          <div class="spec-product-header">
            <ProductImage :src="specProduct.coverUrl" :alt="specProduct.name" class="spec-cover" compact />
            <div class="spec-product-info">
              <div class="spec-product-name">{{ specProduct.name }}</div>
              <div class="spec-product-price">
                <span>¥{{ specProduct.discountedPrice ?? specProduct.price }}</span>
                <del v-if="isPriceReduced(specProduct.discountedPrice, specProduct.price)" class="original-price-small">¥{{ specProduct.price }}</del>
              </div>
            </div>
          </div>

          <SpecSelector
            :specs="specProduct.productSpecList || []"
            v-model="selectedSpecId"
            v-model:quantity="specQuantity"
            :showQuantity="true"
            :showSpecStock="true"
            stock-label="总库存"
            :stockValue="specProduct.stock"
          />

          <div class="spec-actions">
            <el-button
              type="primary"
              :disabled="specAddDisabled"
              @click="confirmSpecAdd"
            >加入购物车</el-button>
          </div>
        </template>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import LoadNotice from '@/components/LoadNotice.vue'
import { ShoppingCart, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { productApi } from '@/api/product'
import { categoryApi } from '@/api/category'
import { cartApi } from '@/api/cart'
import { useUserStore } from '@/stores/user'
import { useRoute, useRouter } from 'vue-router'
import SpecSelector from '@/components/SpecSelector.vue'
import ProductImage from '@/components/ProductImage.vue'
import { isPriceReduced } from '@/utils/price'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const loading = ref(false)
const ALL_CATEGORY = { id: 'all', name: '全部商品' }
const categories = ref([])
const categoryOptions = computed(() => [ALL_CATEGORY, ...categories.value])
const categoryError = ref(null)
const categoriesLoading = ref(true)
const selectedCategory = ref(null)
const products = ref([])
const total = ref(0)
const currentPage = ref(readInitialPage())
const PAGE_SIZE = 24
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const contentAreaRef = ref(null)
const contentHeaderRef = ref(null)
const specDialogVisible = ref(false)
const specLoading = ref(false)
const specProduct = ref(null)
const selectedSpecId = ref(null)
const specQuantity = ref(1)

// 搜索和筛选相关（从地址栏恢复，返回本页时保留状态）
const keyword = ref(readInitialKeyword())
const minPrice = ref(readInitialPrice('minPrice'))
const maxPrice = ref(readInitialPrice('maxPrice'))
const sortBy = ref(readInitialSortBy())
const sortOrder = ref(readInitialSortOrder())
const sortOptions = [
  { label: '价格', value: 'price' },
  { label: '销量', value: 'sales' },
  { label: '新品', value: 'time' }
]
const hasActiveFilters = computed(() =>
  keyword.value.trim() !== '' || minPrice.value !== '' || maxPrice.value !== ''
)
let filterTimer = null
let lastQueryKey = ''
let productRequestSeq = 0

const loadCategories = async () => {
  categoriesLoading.value = true
  categoryError.value = null
  try {
    const res = await categoryApi.getList()
    categories.value = res.data || []
    const queryId = route.query.id
    if (queryId === ALL_CATEGORY.id) {
      selectedCategory.value = ALL_CATEGORY
    } else if (queryId !== undefined && queryId !== '') {
      const target = categories.value.find(c => String(c.id) === String(queryId))
      selectedCategory.value = target || ALL_CATEGORY
    } else {
      selectedCategory.value = ALL_CATEGORY
    }
    loadProducts()
  } catch (error) {
    categoryError.value = error.response?.status || -1
  } finally {
    categoriesLoading.value = false
  }
}

function queryValue(value) {
  return Array.isArray(value) ? value[0] : value
}

function normalizePrice(value) {
  const text = String(value ?? '').trim()
  if (text === '') return ''
  const num = Number(text)
  return Number.isFinite(num) && num >= 0 ? String(num) : ''
}

function readInitialKeyword() {
  return String(queryValue(route.query.keyword) ?? '').trim()
}

function readInitialPrice(key) {
  return normalizePrice(queryValue(route.query[key]))
}

function readInitialSortBy() {
  const value = String(queryValue(route.query.sortBy) ?? '')
  if (value === 'created_at') return 'time'
  return ['price', 'sales', 'time'].includes(value) ? value : 'sales'
}

function readInitialSortOrder() {
  return queryValue(route.query.sortOrder) === 'asc' ? 'asc' : 'desc'
}

function readInitialPage() {
  const value = Number(queryValue(route.query.page))
  return Number.isInteger(value) && value > 0 ? value : 1
}

const buildQueryKey = () =>
  [keyword.value.trim(), normalizePrice(minPrice.value), normalizePrice(maxPrice.value)].join('|')

const buildRouteQuery = () => {
  const query = {}
  if (selectedCategory.value && selectedCategory.value.id !== ALL_CATEGORY.id) {
    query.id = String(selectedCategory.value.id)
  }
  const trimmedKeyword = keyword.value.trim()
  if (trimmedKeyword) query.keyword = trimmedKeyword
  const min = normalizePrice(minPrice.value)
  const max = normalizePrice(maxPrice.value)
  if (min !== '') query.minPrice = min
  if (max !== '') query.maxPrice = max
  if (sortBy.value && !(sortBy.value === 'sales' && sortOrder.value === 'desc')) {
    query.sortBy = sortBy.value
    query.sortOrder = sortOrder.value
  }
  if (currentPage.value > 1) query.page = String(currentPage.value)
  return query
}

const querySignature = (query) =>
  Object.keys(query).sort().map(key => `${key}=${query[key]}`).join('&')

const syncRouteQuery = () => {
  if (route.path !== '/category') return
  const query = buildRouteQuery()
  const currentQuery = Object.fromEntries(
    Object.entries(route.query).map(([key, value]) => [key, String(queryValue(value) ?? '')])
  )
  if (querySignature(query) === querySignature(currentQuery)) return
  router.replace({ path: '/category', query }).catch(() => {})
}

const loadProducts = async (resetPage = false) => {
  if (!selectedCategory.value) return
  if (resetPage) currentPage.value = 1
  syncRouteQuery()
  const seq = ++productRequestSeq
  lastQueryKey = buildQueryKey()
  loading.value = true
  try {
    const params = {
      current: currentPage.value,
      size: PAGE_SIZE
    }
    if (selectedCategory.value.id !== ALL_CATEGORY.id) {
      params.categoryId = selectedCategory.value.id
    }
    if (keyword.value.trim()) params.keyword = keyword.value.trim()
    const min = normalizePrice(minPrice.value)
    const max = normalizePrice(maxPrice.value)
    if (min !== '') params.minPrice = Number(min)
    if (max !== '') params.maxPrice = Number(max)
    if (sortBy.value) params.sortBy = sortBy.value
    if (sortOrder.value) params.sortOrder = sortOrder.value

    const res = await productApi.getPage(params)
    if (seq !== productRequestSeq) return
    const data = res.data || {}
    const nextTotal = Number(data.total) || 0
    const lastPage = Math.max(1, Math.ceil(nextTotal / PAGE_SIZE))
    // 商品下架等导致当前页超出总页数时，回退到最后一个有效页重新加载
    if (currentPage.value > lastPage) {
      currentPage.value = lastPage
      loadProducts()
      return
    }
    total.value = nextTotal
    products.value = data.records || []
  } catch (error) {
    if (seq === productRequestSeq) ElMessage.error('加载商品失败')
  } finally {
    if (seq === productRequestSeq) loading.value = false
  }
}

const scrollToProductTop = () => {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(max-width: 900px)').matches) {
    // 移动端由页面滚动：把商品网格顶部滚到吸顶筛选栏正下方
    const header = contentHeaderRef.value
    const grid = contentAreaRef.value?.querySelector('.product-grid')
    if (!header || !grid) return
    const stickyTop = parseFloat(window.getComputedStyle(header).top) || 0
    const headerHeight = header.offsetHeight
    const gridDocTop = grid.getBoundingClientRect().top + window.scrollY
    const target = gridDocTop - stickyTop - headerHeight
    window.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
  } else if (contentAreaRef.value) {
    // 桌面端由 .content-area 内部滚动
    contentAreaRef.value.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const handlePageChange = (page) => {
  const nextPage = Math.min(Math.max(1, Number(page) || 1), totalPages.value)
  if (nextPage === currentPage.value) return
  currentPage.value = nextPage
  loadProducts()
  scrollToProductTop()
}

const addToCart = async (product) => {
  if (!userStore.isLoggedIn) {
    return ElMessage.warning('请先登录')
  }
  if (product.hasSpec === 1) {
    await openSpecDialog(product)
    return
  }
  try {
    await cartApi.add({ productId: product.id, quantity: 1 })
    ElMessage.success({ 
      message: '已加入购物车', 
      duration: 1500,
      offset: 80
    })
    userStore.loadCartCount()
  } catch (error) {}
}

const openSpecDialog = async (product) => {
  specDialogVisible.value = true
  specLoading.value = true
  specProduct.value = null
  selectedSpecId.value = null
  specQuantity.value = 1
  try {
    const res = await productApi.getDetail(product.id)
    specProduct.value = res.data
  } catch (error) {
    ElMessage.error('加载规格失败')
    specDialogVisible.value = false
  } finally {
    specLoading.value = false
  }
}

const specCurrentStock = computed(() => {
  if (!specProduct.value) return 0
  const spec = specProduct.value.productSpecList?.find(item => String(item.id) === String(selectedSpecId.value))
  return Number(spec?.stock || 0)
})

const specAddDisabled = computed(() => {
  if (!specProduct.value) return true
  if (!selectedSpecId.value) return true
  if (specCurrentStock.value === 0) return true
  if (specProduct.value.status === 2) return true
  return false
})

const confirmSpecAdd = async () => {
  if (specAddDisabled.value) return
  try {
    await cartApi.add({
      productId: specProduct.value.id,
      quantity: specQuantity.value,
      specId: selectedSpecId.value
    })
    ElMessage.success({
      message: '已加入购物车',
      duration: 1500,
      offset: 80
    })
    specDialogVisible.value = false
    userStore.loadCartCount()
  } catch (error) {}
}

const clearFilterTimer = () => {
  if (filterTimer) {
    clearTimeout(filterTimer)
    filterTimer = null
  }
}

// 立即应用查询（回车、失焦、清空时调用）
const applyNow = () => {
  clearFilterTimer()
  if (buildQueryKey() === lastQueryKey) return
  loadProducts(true)
}

// 输入停顿后自动应用，避免每次按键都请求
const scheduleApply = (delay) => {
  clearFilterTimer()
  if (buildQueryKey() === lastQueryKey) return
  filterTimer = setTimeout(() => {
    filterTimer = null
    if (buildQueryKey() === lastQueryKey) return
    loadProducts(true)
  }, delay)
}

const onPriceInput = (which, value) => {
  let text = String(value ?? '').replace(/[^\d.]/g, '')
  const dotIndex = text.indexOf('.')
  if (dotIndex >= 0) {
    text = text.slice(0, dotIndex + 1) + text.slice(dotIndex + 1).replace(/\./g, '')
    const [intPart, decPart = ''] = text.split('.')
    text = `${intPart}.${decPart.slice(0, 2)}`
  }
  text = text.replace(/^0+(?=\d)/, '')
  if (which === 'min') minPrice.value = text
  else maxPrice.value = text
}

const resetFilters = () => {
  keyword.value = ''
  minPrice.value = ''
  maxPrice.value = ''
  clearFilterTimer()
  lastQueryKey = buildQueryKey()
  loadProducts(true)
}

watch(keyword, () => scheduleApply(350))
watch([minPrice, maxPrice], () => scheduleApply(650))

const toggleSort = (field) => {
  if (field === '') {
    // 默认按销量降序
    sortBy.value = 'sales'
    sortOrder.value = 'desc'
  } else if (sortBy.value === field) {
    // 切换当前排序的升序降序
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    // 切换到新的排序字段，默认降序
    sortBy.value = field
    sortOrder.value = 'desc'
  }
  loadProducts(true)
}

const selectCategory = (category) => {
  if (selectedCategory.value?.id === category.id) return
  selectedCategory.value = category
  loadProducts(true)
}

onMounted(() => {
  loadCategories()
})

onBeforeUnmount(() => {
  clearFilterTimer()
})
</script>

<style scoped>
.category-page {
  height: calc(100vh - var(--nav-height, 64px) - 100px); /* Fill space between nav and footer roughly */
  min-height: 600px;
  background: var(--bg-white, #fff);
  border-radius: var(--border-radius-large);
  box-shadow: var(--box-shadow-base);
  overflow: hidden;
}

.category-layout {
  display: flex;
  height: 100%;
}

/* Sidebar */
.sidebar {
  width: 200px;
  background: var(--bg-base, #f5f7fa);
  border-right: 1px solid var(--border-color-lighter);
  height: 100%;
  overflow-y: auto;
}

/* Hide scrollbar for sidebar but allow scroll */
.sidebar::-webkit-scrollbar {
  width: 6px;
}
.sidebar::-webkit-scrollbar-thumb {
  background-color: var(--border-color-light);
  border-radius: 4px;
}

.category-list {
  list-style: none;
  margin: 0;
  padding: 10px 0;
}

.cat-item {
  padding: 16px 20px;
  font-size: 15px;
  color: var(--text-primary);
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  border-left: 3px solid transparent;
}

.cat-item:hover {
  background: #eef1f6;
}

.cat-item.active {
  background: #fff;
  color: var(--primary-color);
  font-weight: 600;
  border-left-color: var(--primary-color);
}

/* Main Content area */
.content-area {
  flex: 1;
  padding: 16px 30px 30px;
  overflow-y: auto;
}

.content-header {
  --sticky-gap: 24px;
  position: sticky;
  top: -16px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0 0 var(--sticky-gap);
  padding: 14px 0 18px;
  border-bottom: 1px solid var(--border-color-lighter);
  background: var(--bg-white, #fff);
}

.content-header::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  height: var(--sticky-gap);
  background: var(--bg-white, #fff);
  pointer-events: none;
}

.header-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 16px;
}

.header-main {
  justify-content: flex-start;
}

.title-group {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}

.current-cat-name {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
}

.current-cat-name::before {
  content: '';
  width: 4px;
  height: 20px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
  flex-shrink: 0;
}

.product-count {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
  white-space: nowrap;
}

.search-box {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
}

.search-input :deep(.el-input__wrapper) {
  border-radius: 999px;
  padding: 2px 14px;
  background: var(--bg-base, #f5f7fa);
  box-shadow: 0 0 0 1px transparent inset;
  transition: background-color 0.2s, box-shadow 0.2s;
}

.search-input :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--border-color-light, #dcdfe6) inset;
}

.search-input :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1px var(--primary-color, #409eff) inset, 0 2px 8px rgba(64, 158, 255, 0.12);
}

.search-input :deep(.el-input__inner) {
  font-size: 13px;
}

.search-input :deep(.el-input__prefix) {
  color: var(--text-secondary);
}

.header-filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 300px) minmax(0, 1fr);
  align-items: center;
  column-gap: 16px;
}

.sort-group {
  justify-self: start;
}

.price-filter {
  justify-self: end;
  justify-content: flex-end;
}

.filter-caption {
  font-size: 13px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.sort-group,
.price-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sort-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--bg-base, #f5f7fa);
}

.sort-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 6px 14px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: all 0.2s;
}

.sort-pill:hover {
  color: var(--primary-color, #409eff);
}

.sort-pill.active {
  background: #fff;
  color: var(--primary-color, #409eff);
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.sort-arrow {
  font-size: 12px;
}

.price-range {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--bg-base, #f5f7fa);
  border: 1px solid transparent;
  transition: all 0.2s;
}

.price-range:hover {
  border-color: var(--border-color-light, #dcdfe6);
}

.price-range.is-active {
  background: #fff;
  border-color: var(--primary-color, #409eff);
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.12);
}

.price-symbol {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.price-filter :deep(.price-input) {
  width: 68px;
}

.price-input :deep(.el-input__wrapper) {
  padding: 0 2px;
  background: transparent !important;
  box-shadow: none !important;
}

.price-input :deep(.el-input__inner) {
  height: 26px;
  line-height: 26px;
  font-size: 13px;
  text-align: center;
  color: var(--text-primary);
}

.price-input :deep(.el-input__inner::placeholder) {
  color: #b0b3bb;
}

.price-separator {
  color: #c0c4cc;
  font-size: 13px;
}

.reset-filter-btn {
  padding: 4px 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.2s;
}

.reset-filter-btn:hover {
  color: var(--primary-color, #409eff);
}

/* Product Grid */
.product-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

.pagination-bar {
  display: flex;
  justify-content: center;
  padding: 24px 0 4px;
}

.pagination-bar :deep(.el-pagination) {
  flex-wrap: wrap;
  justify-content: center;
  row-gap: 8px;
}

.item-card {
  background: var(--bg-white);
  border-radius: var(--border-radius-base);
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  transition: var(--transition-base);
  border: 1px solid var(--border-color-lighter);
  cursor: pointer;
}
.item-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--box-shadow-hover);
}

.item-img {
  height: 270px;
  width: 100%;
  position: relative;
}

.item-cover { width: 100%; height: 100%; }

.sold-out-mask {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-weight: bold;
}

.promotion-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  box-sizing: border-box;
  max-width: calc(100% - 16px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: linear-gradient(135deg, #ff6b6b 0%, #ff8e53 100%);
  color: #fff;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(255, 107, 107, 0.4);
  z-index: 1;
}

.item-info {
  padding: 12px;
}

.item-name {
  font-size: 14px;
  color: var(--text-primary);
  margin: 0 0 4px;
  font-weight: 500;
  line-height: 1.4;
  height: 40px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.item-sales {
  font-size: 12px;
  color: var(--text-secondary);
  margin: 0 0 8px;
}

.item-footer {
  display: flex;
  min-height: 40px;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.price-wrapper {
  display: flex;
  align-self: flex-start;
  flex-direction: column;
  gap: 2px;
}

.item-price {
  font-size: 18px;
  color: var(--danger-color);
  font-weight: 700;
  margin: 0;
}

.original-price-small {
  font-size: 12px;
  color: #909399;
  text-decoration: line-through;
  margin: 0;
  font-weight: 400;
}

.spec-dialog :deep(.el-dialog__body) {
  padding-top: 8px;
}

.spec-dialog-title {
  font-weight: 600;
  color: var(--text-primary);
}

.spec-product-header {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}

.spec-cover {
  width: 64px;
  height: 64px;
  border-radius: 8px;
  background: #f5f7fa;
  overflow: hidden;
  flex-shrink: 0;
}

.spec-product-info {
  flex: 1;
  min-width: 0;
}

.spec-product-name {
  overflow-wrap: anywhere;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.spec-product-price {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 16px;
  color: var(--danger-color);
  font-weight: 700;
}

.spec-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 1280px) and (min-width: 901px) {
  .header-filters {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "search search"
      "sort price";
    row-gap: 12px;
  }
  .sort-group { grid-area: sort; }
  .price-filter { grid-area: price; }
  .search-box {
    grid-area: search;
    max-width: 420px;
    justify-self: center;
  }
}

@media (max-width: 900px) {
  .category-page { height: auto; min-height: 0; overflow: visible; background: transparent; box-shadow: none; }
  .category-layout { display: block; }
  .sidebar { width: auto; height: auto; overflow-x: auto; scrollbar-width: none; border: none; }
  .category-list { display: flex; gap: 8px; padding: 0 0 12px; }
  .cat-item { flex: none; font-size: 14px; background: white; border: none; border-radius: 18px; padding: 9px 14px; }
  .cat-item.active { background: var(--ai-blue); color: white; }
  .content-area { padding: 0; overflow: visible; }
  .content-header {
    --sticky-gap: 12px;
    top: calc(var(--nav-height, 64px) + var(--notice-height, 28px));
    z-index: 30;
    gap: 10px;
    margin: 0 0 var(--sticky-gap);
    padding: 12px;
    background: white;
    border: 0;
    border-radius: 12px;
  }
  .content-header::after { background: var(--bg-base); }
  .header-main {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  .title-group {
    justify-content: flex-start;
    align-items: baseline;
  }
  .current-cat-name { font-size: 16px; gap: 8px; }
  .current-cat-name::before { width: 3px; height: 16px; }
  .search-box { order: -1; flex: 1 1 auto; width: 100%; }
  .header-filters {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  .sort-group { justify-content: space-between; }
  .price-filter { flex-wrap: wrap; }
  .price-range { flex: 1; min-width: 0; }
  .price-filter :deep(.price-input) { flex: 1; width: auto; min-width: 0; }
  .pagination-bar { padding: 16px 0 0; }
  .pagination-bar :deep(.el-pagination) {
    --el-pagination-button-width: 28px;
    row-gap: 10px;
  }
}
</style>
