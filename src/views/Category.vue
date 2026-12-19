<template>
  <div class="category-page">
    <div class="category-layout">
      
      <!-- 左侧分类栏 -->
      <aside class="sidebar">
        <ul class="category-list">
          <li 
            v-for="cat in categories" 
            :key="cat.id"
            class="cat-item"
            :class="{ active: selectedCategory?.id === cat.id }"
            @click="selectedCategory = cat"
          >
            {{ cat.name }}
          </li>
        </ul>
      </aside>

      <!-- 右侧商品网格 -->
      <main class="content-area" v-loading="loading">
        <div class="content-header">
          <div class="header-row header-main">
            <div class="title-group">
              <h2 class="current-cat-name">{{ selectedCategory?.name || '全部分类' }}</h2>
              <span class="product-count">共 {{ products.length }} 件商品</span>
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
              <el-image :src="item.coverUrl" fit="cover" style="width:100%;height:100%">
                <template #placeholder>
                  <div class="mock-image" style="height:100%"><el-icon><Picture /></el-icon></div>
                </template>
              </el-image>
              <div v-if="item.status === 2" class="sold-out-mask">已售空</div>
              <div v-if="item.promotionName" class="promotion-badge">{{ item.promotionName }}</div>
            </div>
            <div class="item-info">
              <h3 class="item-name">{{ item.name }}</h3>
              <div class="item-sales">销量: {{ item.sales || 0 }}件</div>
              <div class="item-footer">
                <div class="price-wrapper">
                  <p class="item-price">¥{{ item.discountedPrice || item.price }}</p>
                  <p v-if="item.promotionName && item.discountedPrice" class="original-price-small">¥{{ item.price }}</p>
                </div>
                <el-button 
                  type="primary" :icon="ShoppingCart" circle size="small"
                  :disabled="item.status === 2"
                  @click.stop="addToCart(item)"
                />
              </div>
            </div>
          </div>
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
            <el-image :src="specProduct.coverUrl" fit="cover" class="spec-cover">
              <template #error>
                <div class="spec-cover placeholder">暂无图片</div>
              </template>
            </el-image>
            <div class="spec-product-info">
              <div class="spec-product-name">{{ specProduct.name }}</div>
              <div class="spec-product-price">¥{{ specProduct.price }}</div>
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
import { Picture, ShoppingCart, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { productApi } from '@/api/product'
import { categoryApi } from '@/api/category'
import { cartApi } from '@/api/cart'
import { useUserStore } from '@/stores/user'
import { useRoute, useRouter } from 'vue-router'
import SpecSelector from '@/components/SpecSelector.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const loading = ref(false)
const categories = ref([])
const categoryError = ref(null)
const categoriesLoading = ref(true)
const selectedCategory = ref(null)
const products = ref([])
const specDialogVisible = ref(false)
const specLoading = ref(false)
const specProduct = ref(null)
const selectedSpecId = ref(null)
const specQuantity = ref(1)

// 搜索和筛选相关
const keyword = ref('')
const minPrice = ref('')
const maxPrice = ref('')
const sortBy = ref('')
const sortOrder = ref('desc')
const sortOptions = [
  { label: '价格', value: 'price' },
  { label: '销量', value: 'sales' },
  { label: '新品', value: 'created_at' }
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
    if (categories.value.length > 0) {
      // Check for category ID in query param
      const queryId = route.query.id
      const target = categories.value.find(c => String(c.id) === String(queryId))
      selectedCategory.value = target || categories.value[0]
    }
  } catch (error) {
    categoryError.value = error.response?.status || -1
  } finally {
    categoriesLoading.value = false
  }
}

const normalizePrice = (value) => {
  const text = String(value ?? '').trim()
  if (text === '') return ''
  const num = Number(text)
  return Number.isFinite(num) && num >= 0 ? String(num) : ''
}

const buildQueryKey = () =>
  [keyword.value.trim(), normalizePrice(minPrice.value), normalizePrice(maxPrice.value)].join('|')

const loadProducts = async () => {
  if (!selectedCategory.value) return
  const seq = ++productRequestSeq
  lastQueryKey = buildQueryKey()
  loading.value = true
  try {
    const params = {
      current: 1,
      size: 100, // Fetch more for simpler view
      categoryId: selectedCategory.value.id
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
    products.value = res.data.records || []
  } catch (error) {
    if (seq === productRequestSeq) ElMessage.error('加载商品失败')
  } finally {
    if (seq === productRequestSeq) loading.value = false
  }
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
  loadProducts()
}

// 输入停顿后自动应用，避免每次按键都请求
const scheduleApply = (delay) => {
  clearFilterTimer()
  if (buildQueryKey() === lastQueryKey) return
  filterTimer = setTimeout(() => {
    filterTimer = null
    if (buildQueryKey() === lastQueryKey) return
    loadProducts()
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
  loadProducts()
}

watch(keyword, () => scheduleApply(350))
watch([minPrice, maxPrice], () => scheduleApply(650))

const toggleSort = (field) => {
  if (field === '') {
    // 默认排序
    sortBy.value = ''
    sortOrder.value = 'desc'
  } else if (sortBy.value === field) {
    // 切换当前排序的升序降序
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    // 切换到新的排序字段，默认降序
    sortBy.value = field
    sortOrder.value = 'desc'
  }
  loadProducts()
}

watch(selectedCategory, (newCategory) => {
  if (newCategory) {
    // 更新路由参数，保持当前分类
    router.push({
      path: '/category',
      query: { id: newCategory.id }
    })
    loadProducts()
  }
})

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
  padding: 30px;
  overflow-y: auto;
}

.content-header {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border-color-lighter);
}

.header-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 16px;
}

.header-main {
  justify-content: space-between;
}

.title-group {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}

.current-cat-name {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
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
  flex: 0 1 320px;
  min-width: 220px;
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
  justify-content: space-between;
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
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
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
  align-items: center;
  justify-content: space-between;
}

.price-wrapper {
  display: flex;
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

.spec-cover.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c0c4cc;
  height: 64px;
}

.spec-product-info {
  flex: 1;
  min-width: 0;
}

.spec-product-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.spec-product-price {
  font-size: 16px;
  color: var(--danger-color);
  font-weight: 700;
}

.spec-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 900px) {
  .category-page { height: auto; min-height: 0; background: transparent; box-shadow: none; }
  .category-layout { display: block; }
  .sidebar { width: auto; height: auto; overflow-x: auto; scrollbar-width: none; border: none; }
  .category-list { display: flex; gap: 8px; padding: 0 0 12px; }
  .cat-item { flex: none; font-size: 14px; background: white; border: none; border-radius: 18px; padding: 9px 14px; }
  .cat-item.active { background: var(--ai-blue); color: white; }
  .content-area { padding: 0; overflow: visible; }
  .content-header {
    gap: 10px;
    margin-bottom: 12px;
    padding: 12px;
    background: white;
    border: 0;
    border-radius: 12px;
  }
  .header-main {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  .title-group {
    justify-content: space-between;
    align-items: center;
  }
  .current-cat-name { font-size: 16px; }
  .search-box { flex: 1 1 auto; min-width: 0; }
  .header-filters {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  .sort-group { justify-content: space-between; }
  .price-filter { flex-wrap: wrap; }
  .price-range { flex: 1; min-width: 0; }
  .price-filter :deep(.price-input) { flex: 1; width: auto; min-width: 0; }
}
</style>
