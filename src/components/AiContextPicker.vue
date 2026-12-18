<template>
  <el-popover v-model:visible="menuOpen" placement="top-start" trigger="click" :width="152">
    <template #reference>
      <el-button plain class="picker-trigger ai-action" :icon="Plus" :disabled="disabled" aria-label="添加咨询对象">
        咨询对象
      </el-button>
    </template>
    <div class="picker-menu">
      <el-button text :icon="Goods" @click="openPicker('product')">选择商品</el-button>
      <el-button text :icon="Document" @click="openPicker('order')">选择订单</el-button>
    </div>
  </el-popover>

  <el-dialog v-model="dialogOpen" class="ai-dialog" :title="isProduct ? '选择商品' : '选择订单'"
    width="min(660px, calc(100% - 32px))" append-to-body @close="closePicker">
    <form class="picker-filters" @submit.prevent="search">
      <el-input v-model="keyword" :placeholder="isProduct ? '搜索浏览过的商品' : '输入完整订单号'"
        :aria-label="isProduct ? '商品名称' : '订单号'" :prefix-icon="Search" clearable @clear="search" />
      <el-select v-model="filter" :placeholder="isProduct ? '商品分类' : '订单状态'"
        :aria-label="isProduct ? '商品分类' : '订单状态'" clearable @change="search">
        <el-option v-for="option in options" :key="option.id" :label="option.name" :value="option.id" />
      </el-select>
      <el-button native-type="submit" type="primary" :loading="loading">查询</el-button>
    </form>
    <div class="picker-results" v-loading="loading">
      <div v-if="error" class="picker-error" role="alert">
        <span>{{ isProduct ? '暂时无法加载浏览记录。' : '暂时无法加载订单。' }}</span>
        <el-button link type="primary" @click="loadPage(page)">重试</el-button>
      </div>
      <div v-else-if="rows.length" class="picker-list">
        <button v-for="item in rows" :key="item.id" type="button" class="picker-card" @click="choose(item.id)">
          <el-image v-if="item.image" class="picker-image" :src="item.image" fit="cover">
            <template #error><el-icon><Picture /></el-icon></template>
          </el-image>
          <span v-else class="picker-image"><el-icon><Picture /></el-icon></span>
          <span class="picker-info">
            <strong>{{ item.title }}</strong>
            <span v-if="item.details" class="picker-muted">{{ item.details }}</span>
          </span>
          <span class="picker-meta">
            <el-tag v-if="item.status" size="small" type="info">{{ item.status }}</el-tag>
            <span v-if="item.price != null" class="picker-price">¥{{ item.price }}</span>
          </span>
        </button>
      </div>
      <el-empty v-else-if="!loading" :image-size="68" :description="emptyText" />
    </div>
    <el-pagination v-if="total > pageSize" class="picker-pagination" background layout="prev, pager, next"
      :total="total" :page-size="pageSize" :current-page="page" :disabled="loading" @current-change="loadPage" />
  </el-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Document, Goods, Picture, Plus, Search } from '@element-plus/icons-vue'
import { categoryApi } from '@/api/category'
import { customerServiceApi } from '@/api/customerService'
import { historyApi } from '@/api/history'

const props = defineProps({ disabled: Boolean })
const emit = defineEmits(['select'])
const orderStatuses = ['已取消', '待付款', '待发货', '待收货', '已完成'].map((name, id) => ({ id, name }))
const pageSize = 8
const menuOpen = ref(false)
const dialogOpen = ref(false)
const mode = ref('product')
const keyword = ref('')
const filter = ref(null)
const categories = ref([])
const page = ref(1)
const total = ref(0)
const rows = ref([])
const loading = ref(false)
const error = ref(false)
let requestVersion = 0

const isProduct = computed(() => mode.value === 'product')
const options = computed(() => isProduct.value ? categories.value : orderStatuses)
const emptyText = computed(() => {
  if (keyword.value.trim() || hasFilter()) return isProduct.value ? '没有匹配的浏览记录' : '没有匹配的订单'
  return isProduct.value ? '暂无浏览记录，可以先从商品详情页发起咨询' : '暂无订单'
})

function hasFilter() {
  return filter.value != null && filter.value !== ''
}

function openPicker(type) {
  if (props.disabled) return
  menuOpen.value = false
  mode.value = type
  keyword.value = ''
  filter.value = null
  total.value = 0
  dialogOpen.value = true
  if (type === 'product' && !categories.value.length) loadCategories()
  loadPage(1)
}

function closePicker() {
  requestVersion++
  loading.value = false
}

function choose(id) {
  if (props.disabled || loading.value || id == null) return
  emit('select', mode.value, id)
  dialogOpen.value = false
}

async function loadCategories() {
  try {
    const { data } = await categoryApi.getList()
    categories.value = data || []
  } catch {
    categories.value = []
  }
}

function search() {
  loadPage(1)
}

async function loadPage(current) {
  const version = ++requestVersion
  const productMode = isProduct.value
  const name = keyword.value.trim() || undefined
  const filterValue = hasFilter() ? filter.value : undefined
  loading.value = true
  error.value = false
  page.value = current
  rows.value = []
  try {
    const { data } = productMode
      ? await historyApi.getList({ page: current, size: pageSize, keyword: name, categoryId: filterValue })
      : await customerServiceApi.getOrderCards({ current, size: pageSize, keyword: name, status: filterValue })
    if (requestVersion !== version) return
    total.value = Number(data?.total || 0)
    rows.value = (data?.records || []).map(item => productMode
      ? { id: item.productId, title: item.name, image: item.coverUrl, price: item.discountedPrice ?? item.price }
      : { id: item.orderId, title: item.orderNo, image: item.firstItemImage, status: item.statusDesc,
        details: item.itemCount > 1 ? (item.firstItemName || '') + ' 等 ' + item.itemCount + ' 件商品' : item.firstItemName,
        price: item.actualTotalAmount ?? item.totalAmount })
  } catch {
    if (requestVersion === version) {
      error.value = true
      total.value = 0
    }
  } finally {
    if (requestVersion === version) loading.value = false
  }
}
</script>

<style scoped>
.picker-trigger.ai-action { height: 32px; gap: 0; padding: 0 10px; }
.picker-menu {
  display: grid;
  gap: 4px;
}
.picker-menu :deep(.el-button) {
  justify-content: flex-start;
  margin: 0;
}
.picker-filters {
  display: grid;
  grid-template-columns: minmax(120px, 1fr) minmax(105px, 145px) auto;
  gap: 8px;
  margin-bottom: 14px;
}
.picker-results {
  min-height: 110px;
  max-height: min(48vh, 402px);
  overflow: auto;
}
.picker-list {
  display: grid;
  gap: 8px;
}
.picker-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 9px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.picker-card:hover,
.picker-card:focus-visible {
  background: var(--ai-soft);
  border-color: var(--el-color-primary);
}
.picker-image {
  display: grid;
  place-items: center;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
}
.picker-info {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 4px;
  overflow-wrap: anywhere;
}
.picker-meta {
  display: grid;
  justify-items: end;
  flex: 0 0 auto;
  gap: 5px;
}
.picker-muted {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.picker-price {
  color: var(--el-color-danger);
}
.picker-error {
  display: flex;
  align-items: center;
  gap: 8px;
}
.picker-pagination {
  justify-content: center;
  margin-top: 12px;
}
@media (max-width: 470px) {
  .picker-filters {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .picker-filters :deep(.el-input) {
    grid-column: 1 / -1;
  }
}
</style>
