<template>
  <div class="cart-page">
    <div class="page-container">
      <div class="cart-heading">
        <div>
          <h1>购物车</h1>
          <p>{{ cartItems.length ? '共 ' + cartItems.length + ' 件商品，勾选后可合并结算' : '选购心仪商品后，可在这里统一结算' }}</p>
        </div>
      </div>

      <div v-loading="loading">
        <template v-if="cartItems.length > 0">
          <!-- 购物车列表 -->
          <div class="cart-list">
            <div class="list-header">
              <div class="col-check">
                <el-checkbox :model-value="checkAll" :disabled="selectableItems.length === 0" @change="toggleAll" />
                <span class="label">全选</span>
              </div>
              <div class="col-info">商品信息</div>
              <div class="col-price">单价</div>
              <div class="col-qty">数量</div>
              <div class="col-subtotal">小计</div>
              <div class="col-action">操作</div>
            </div>

            <div v-for="item in cartItems" :key="item.id" class="cart-item">
              <div class="col-check">
                <el-checkbox v-model="item.checked" :disabled="item.specMissing === true" />
              </div>
              <div class="col-info">
                <ProductImage
                  :src="item.coverUrl"
                  :alt="item.productName"
                  compact
                  class="item-img"
                  @click="$router.push(`/product/${item.productId}`)"
                />
                <div class="item-detail">
                  <div class="name-row">
                    <p class="item-name" @click="$router.push(`/product/${item.productId}`)">
                      {{ item.productName }}
                    </p>
                    <el-tag v-if="item.promotionName" type="danger" size="small" effect="light" class="promotion-tag" :title="item.promotionName">
                      {{ item.promotionName }}
                    </el-tag>
                  </div>
                  <p class="item-spec" v-if="item.specName">规格：{{ item.specName }}</p>
                  <template v-if="item.specMissing === true">
                    <el-tag type="danger" size="small">规格已失效</el-tag>
                    <el-button link type="primary" @click="$router.push('/product/' + item.productId)">重新选择规格</el-button>
                  </template>
                </div>
              </div>
              <div class="col-price">
                <template v-if="isPriceReduced(item.discountedPrice, item.price)">
                  <p class="discounted-price">¥{{ item.discountedPrice }}</p>
                  <del class="original-price">¥{{ item.price }}</del>
                </template>
                <template v-else>¥{{ item.discountedPrice ?? item.price }}</template>
              </div>
              <div class="col-qty">
                <el-input-number
                  v-model="item.quantity"
                  :min="1"
                  :max="item.stock"
                  :disabled="item.specMissing === true"
                  size="small"
                  @change="(val) => updateQuantity(item, val)"
                />
              </div>
              <div class="col-subtotal">
                <template v-if="isPriceReduced(effectiveSubtotal(item), item.subtotal)">
                  <p class="discounted-subtotal">¥{{ effectiveSubtotal(item) }}</p>
                  <del class="original-subtotal">¥{{ item.subtotal }}</del>
                </template>
                <template v-else>¥{{ effectiveSubtotal(item) }}</template>
              </div>
              <div class="col-action">
                <el-button
                  type="danger"
                  link
                  :icon="Delete"
                  @click="removeItem(item.id)"
                >删除</el-button>
              </div>
            </div>
          </div>

          <!-- 底部结算栏 -->
          <div class="checkout-bar">
            <div class="bar-left">
              <el-checkbox :model-value="checkAll" :disabled="selectableItems.length === 0" @change="toggleAll">全选</el-checkbox>
              <el-button type="danger" link @click="removeChecked">删除选中商品</el-button>
              <span class="selected-info">
                已选择 <strong>{{ checkedItems.length }}</strong> 件商品
              </span>
            </div>
            <div class="bar-right">
              <div class="price-summary">
                <span class="label">合计:</span>
                <div class="price-container">
                <span class="total-price" :class="{ 'is-muted': checkedItems.length === 0 }">¥{{ totalPrice }}</span>
                <span v-if="isPriceReduced(totalPrice, originalTotalPrice)" class="original-total-price">¥{{ originalTotalPrice }}</span>
              </div>
              </div>
              <el-button
                type="primary"
                size="large"
                class="checkout-btn"
                :disabled="checkedItems.length === 0"
                @click="goCheckout"
              >去结算</el-button>
            </div>
          </div>
        </template>

        <!-- 空状态 -->
        <el-empty v-else description="您的购物车还没有商品">
          <el-button type="primary" size="large" @click="$router.push('/')">立即去购物</el-button>
        </el-empty>
      </div>

      <section v-if="recommendations.length" class="cart-recommendations" aria-labelledby="cart-recommendation-title">
        <h2 id="cart-recommendation-title">为你推荐</h2>
        <div class="recommendation-grid">
          <RouterLink
            v-for="item in recommendations"
            :key="item.id"
            :to="{ name: 'ProductDetail', params: { id: item.id } }"
            class="recommendation-card"
          >
            <ProductImage :src="item.coverUrl" :alt="item.name" class="recommendation-image" loading="lazy" />
            <div class="recommendation-content">
              <h3>{{ item.name }}</h3>
              <div class="recommendation-prices">
                <span>¥{{ item.discountedPrice ?? item.price }}</span>
                <del v-if="isPriceReduced(item.discountedPrice, item.price)">
                  ¥{{ item.price }}
                </del>
              </div>
            </div>
          </RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import { cartApi } from '@/api/cart'
import { homeApi } from '@/api/home'
import ProductImage from '@/components/ProductImage.vue'
import { isPriceReduced } from '@/utils/price'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const loading = ref(false)
const cartItems = ref([])
const userStore = useUserStore()
const cartReady = ref(false)
const homeRecommendations = ref([])
let activeSession = null

const isCurrentSession = (session) => session !== null && session === activeSession &&
  session.token === userStore.token && session.userId === userStore.userInfo?.id

const recommendations = computed(() => {
  if (!cartReady.value) return []
  const seen = new Set(cartItems.value.map(item => String(item.productId)))
  const items = []
  for (const item of homeRecommendations.value) {
    if (item?.id == null) continue
    const id = String(item.id)
    if (seen.has(id) || (item.status != null && [0, 2].includes(Number(item.status))) ||
        (item.stock != null && Number(item.stock) <= 0)) continue
    seen.add(id)
    items.push(item)
    if (items.length === 8) break
  }
  return items
})

const selectableItems = computed(() => cartItems.value.filter(item => item.specMissing !== true))
const checkedItems = computed(() => selectableItems.value.filter(item => item.checked))

const checkAll = computed(() => 
  selectableItems.value.length > 0 && selectableItems.value.every(item => item.checked)
)

function effectiveSubtotal(item) {
  return item.discountedAmount ?? (item.discountedPrice == null
    ? item.subtotal
    : (Number(item.discountedPrice) * item.quantity).toFixed(2))
}

const totalPrice = computed(() =>
  checkedItems.value.reduce((sum, item) => sum + Number(effectiveSubtotal(item)), 0).toFixed(2)
)

const originalTotalPrice = computed(() =>
  checkedItems.value.reduce((sum, i) => sum + Number(i.subtotal), 0).toFixed(2)
)

const toggleAll = (val) => {
  cartItems.value.forEach(item => { item.checked = item.specMissing !== true && val })
}

const loadCart = async (session) => {
  loading.value = true
  try {
    const res = await cartApi.getList()
    if (!isCurrentSession(session)) return false
    cartItems.value = (res.data || []).map(i => ({ ...i, checked: false }))
    cartReady.value = true
    return true
  } catch {
    if (isCurrentSession(session)) {
      ElMessage.error({ message: '获取购物车列表失败', duration: 1500 })
    }
    return false
  } finally {
    if (isCurrentSession(session)) loading.value = false
  }
}

const loadRecommendations = async (session) => {
  try {
    const res = await homeApi.getHomeSections()
    if (isCurrentSession(session)) {
      const items = res.data?.recommendations
      homeRecommendations.value = Array.isArray(items) ? items : []
    }
  } catch {
    if (isCurrentSession(session)) homeRecommendations.value = []
  }
}

const updateQuantity = async (item, val) => {
  const session = activeSession
  if (!isCurrentSession(session) || item.specMissing === true) return
  try {
    await cartApi.update(item.id, val)
    if (!isCurrentSession(session)) return
    // 1. 更新原始小计 (始终使用原价)
    item.subtotal = (Number(item.price) * val).toFixed(2)
    // 2. 更新折后小计 (如果存在活动价)
    if (item.discountedPrice != null) {
      item.discountedAmount = (Number(item.discountedPrice) * val).toFixed(2)
    }
    userStore.loadCartCount()
  } catch (error) {
    if (!isCurrentSession(session)) return
    console.error('更新数量失败:', error)
    loadCart(session)
  }
}

const removeItem = async (id) => {
  const session = activeSession
  if (!isCurrentSession(session)) return
  try {
    await ElMessageBox.confirm('确定将该商品从购物车中移除吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    if (!isCurrentSession(session)) return
    await cartApi.remove(id)
    if (!isCurrentSession(session)) return
    cartItems.value = cartItems.value.filter(i => i.id !== id)
    userStore.loadCartCount()
    ElMessage.success({ message: '已移除商品', duration: 1500, offset: 80 })
  } catch (error) {
    if (isCurrentSession(session) && error !== 'cancel') {
      ElMessage.error({ message: '删除失败', duration: 1500 })
    }
  }
}

const removeChecked = async () => {
  const session = activeSession
  if (!isCurrentSession(session) || checkedItems.value.length === 0) return
  try {
    await ElMessageBox.confirm(`确定删除选中的 ${checkedItems.value.length} 件商品吗？`, '提示', { type: 'warning' })
    const ids = checkedItems.value.map(i => i.id)
    // The backend might not have batch delete, so we do it one by one or explain why not
    // For simplicity with existing cartApi, we loop if batch is missing
    for (const id of ids) {
      if (!isCurrentSession(session)) return
      await cartApi.remove(id)
    }
    if (!isCurrentSession(session)) return
    cartItems.value = cartItems.value.filter(i => !i.checked)
    userStore.loadCartCount()
    ElMessage.success({ message: '批量删除成功', duration: 1500 })
  } catch (error) {
    if (isCurrentSession(session) && error !== 'cancel') ElMessage.error({ message: '批量删除过程中出错', duration: 1500 })
  }
}

const goCheckout = () => {
  const ids = checkedItems.value.map(i => i.id)
  if (!ids.length) return
  router.push({ path: '/checkout', query: { ids: ids.join(',') } })
}

watch([() => userStore.token, () => userStore.userInfo?.id], async ([token, userId], _, onCleanup) => {
  cartItems.value = []
  cartReady.value = false
  homeRecommendations.value = []
  loading.value = false
  if (!token) return

  const session = { token, userId }
  activeSession = session
  onCleanup(() => { activeSession = null })
  if (await loadCart(session) && isCurrentSession(session)) {
    loadRecommendations(session)
  }
}, { immediate: true })
</script>

<style scoped>
.cart-page {
  padding: 0 0 60px;
}

.page-container {
  max-width: 1200px;
  margin: 0 auto;
}

.page-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 3px;
  color: var(--text-primary);
  margin: 0 0 30px;
  text-align: center;
}

.page-title span {
  color: #2f80ed;
}

.page-title::before,
.page-title::after {
  content: '';
  flex: none;
  width: 48px;
  height: 3px;
  border-radius: 3px;
}

.page-title::before {
  background: linear-gradient(90deg, rgba(116, 192, 255, 0) 0%, #74c0ff 100%);
}

.page-title::after {
  background: linear-gradient(270deg, rgba(116, 192, 255, 0) 0%, #74c0ff 100%);
}

/* Table Header */
.list-header {
  display: flex;
  align-items: center;
  padding: 16px 24px;
  background: #fdfdfd;
  border-radius: var(--border-radius-large) var(--border-radius-large) 0 0;
  border: 1px solid var(--border-color-lighter);
  font-size: 14px;
  color: var(--text-secondary);
  border-bottom: none;
}

/* Common Column Widths */
.col-check { width: 80px; }
.col-info { flex: 1; min-width: 0; display: flex; align-items: center; gap: 16px; }
.col-price { width: 120px; text-align: center; }
.col-qty { width: 160px; text-align: center; }
.col-subtotal { width: 120px; text-align: center; }
.col-action { width: 100px; text-align: center; }

.label { margin-left: 10px; }

/* Table Content */
.cart-list {
  background: var(--bg-white);
  box-shadow: var(--box-shadow-base);
  border-radius: var(--border-radius-large);
  margin-bottom: 30px;
  overflow: hidden;
}

.cart-item {
  display: flex;
  align-items: center;
  padding: 24px;
  border: 1px solid var(--border-color-lighter);
  border-top: none;
  transition: background-color 0.2s;
}

.cart-item:hover {
  background-color: #fafbfc;
}

.item-img {
  flex-shrink: 0;
  width: 100px;
  height: 100px;
  border-radius: 8px;
  cursor: pointer;
}

.item-detail {
  min-width: 0;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.promotion-tag { max-width: 100%; }
.promotion-tag :deep(.el-tag__content) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-name {
  font-size: 16px;
  color: var(--text-primary);
  font-weight: 600;
  margin: 0;
  cursor: pointer;
  line-height: 1.4;
}
.item-name:hover { color: var(--primary-color); }

.item-spec {
  color: var(--text-secondary);
  font-size: 13px;
  margin: 0;
}

.col-price { 
  font-size: 15px; 
  color: var(--text-regular); 
  font-weight: 500;
}

.col-price .discounted-price {
  color: var(--danger-color);
  font-weight: 700;
  margin: 0;
}

.col-price .original-price {
  color: #909399;
  text-decoration: line-through;
  font-size: 13px;
  margin: 2px 0 0;
}
.col-subtotal { font-size: 16px; color: var(--danger-color); font-weight: 700;}

.col-subtotal .discounted-subtotal {
  color: var(--danger-color);
  font-weight: 700;
  margin: 0;
}

.col-subtotal .original-subtotal {
  color: #909399;
  text-decoration: line-through;
  font-size: 13px;
  margin: 2px 0 0;
}

.price-container {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.original-total-price {
  color: #909399;
  text-decoration: line-through;
  font-size: 14px;
  font-weight: normal;
}

/* Checkout Bar */
.checkout-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-white);
  padding: 20px 30px;
  border-radius: var(--border-radius-large);
  box-shadow: var(--box-shadow-base);
  position: sticky;
  bottom: 0px;
  border: 1px solid var(--border-color-lighter);
  z-index: 10;
}

.bar-left {
  display: flex;
  align-items: center;
  gap: 24px;
  color: var(--text-regular);
}

.selected-info strong {
  color: var(--primary-color);
  font-size: 18px;
  margin: 0 4px;
}

.bar-right {
  display: flex;
  align-items: center;
  gap: 40px;
}

.price-summary {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.price-summary .label {
  font-size: 15px;
  color: var(--text-primary);
  font-weight: 500;
}

.total-price {
  font-size: 28px;
  color: var(--danger-color);
  font-weight: 800;
}

.checkout-btn {
  width: 160px;
  height: 50px;
  font-size: 18px;
  font-weight: 700;
  border-radius: 25px;
}

/* Recommendations sit outside the cart container that bounds the sticky checkout bar. */
.cart-recommendations {
  margin-top: 32px;
}

.cart-recommendations h2 {
  margin: 0 0 16px;
  color: var(--text-primary);
  font-size: 22px;
  font-weight: 700;
}

.recommendation-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.recommendation-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  background: var(--bg-white);
  border: 1px solid var(--border-color-lighter);
  border-radius: var(--border-radius-large);
  box-shadow: var(--box-shadow-base);
  transition: border-color 0.2s;
}

.recommendation-card:hover {
  border-color: var(--primary-color);
}

.recommendation-card:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.recommendation-image {
  width: 100%;
  aspect-ratio: 4 / 3;
  background: #f5f7fa;
}

.recommendation-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
}

.recommendation-content h3 {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  color: var(--text-primary);
  font-size: 15px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.recommendation-prices {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  color: var(--danger-color);
  font-size: 17px;
  font-weight: 700;
}

.recommendation-prices del {
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 400;
}

@media (max-width: 900px) {
  .cart-recommendations { margin-top: 24px; }
  .cart-recommendations h2 { margin-bottom: 12px; font-size: 19px; }
  .recommendation-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .recommendation-content { padding: 10px; }
  .list-header { display: none; }
  .cart-list { margin-bottom: 14px; }
  .cart-item {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) auto;
    grid-template-areas: "check info info" ". price qty" ". subtotal action";
    gap: 8px;
    padding: 14px 10px;
  }
  .cart-item > div { width: auto; min-width: 0; text-align: left; }
  .col-check { grid-area: check; }
  .col-info { grid-area: info; gap: 10px; }
  .col-price {
    grid-area: price;
    font-size: 15px;
  }
  .col-qty { grid-area: qty; }
  .col-subtotal { grid-area: subtotal; }
  .col-action { grid-area: action; justify-self: end; }
  .item-img { flex: 0 0 72px; height: 72px; }
  .item-detail { min-width: 0; overflow-wrap: anywhere; }
  .item-name { font-size: 14px; }
  .col-price::before, .col-subtotal::before { margin-right: 6px; color: #68798e; font-size: 12px; font-weight: 400; }
  .col-price::before { content: '单价'; }
  .col-subtotal::before { content: '小计'; }
  .checkout-bar { bottom: var(--mobile-tabs); flex-direction: column; gap: 8px; padding: 10px 12px; }
  .bar-left, .bar-right { width: 100%; justify-content: space-between; gap: 6px; flex-wrap: wrap; font-size: 12px; }
  .selected-info strong { font-size: 14px; }
  .price-summary { gap: 4px; }
  .price-summary .label { margin-left: 0; font-size: 14px; }
  .price-container { flex-wrap: wrap; gap: 4px; }
  .total-price { font-size: 21px; }
  .checkout-btn { width: auto; padding-inline: 18px; height: 40px; font-size: 15px; margin-left: auto; }
}

.cart-page {
  padding-top: 22px;
}

.cart-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin: 0 4px 18px;
}

.cart-heading h1 {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: #172033;
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.5px;
  line-height: 1.2;
}

.cart-heading h1::before {
  content: '';
  flex: none;
  width: 4px;
  height: 20px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
}

.cart-heading p {
  margin: 8px 0 0;
  color: #7c8aa0;
  font-size: 13px;
}

.cart-list {
  border: 1px solid #e7edf6;
  border-radius: 20px;
  box-shadow: 0 12px 34px rgba(31, 58, 95, 0.07);
}

.list-header {
  padding: 15px 26px;
  background: linear-gradient(180deg, #f8fbff 0%, #f3f7fd 100%);
  border-bottom: 1px solid #e7edf6;
  color: #7c8aa0;
  font-size: 13px;
  font-weight: 600;
}

.cart-item {
  padding: 20px 26px;
  border-color: #edf1f7;
  transition: background-color 0.2s ease, box-shadow 0.2s ease;
}

.cart-item:last-child {
  border-bottom: 0;
}

.cart-item:hover {
  background: linear-gradient(90deg, #f8fbff 0%, #ffffff 46%);
}

.col-check {
  width: 56px;
}

.col-info {
  gap: 16px;
}

.item-img {
  width: 88px;
  height: 88px;
  border: 1px solid #edf1f7;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 7px 18px rgba(31, 58, 95, 0.09);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.cart-item:hover .item-img {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(31, 58, 95, 0.14);
}

.item-detail {
  gap: 9px;
}

.item-name {
  color: #1f2937;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.5;
}

.item-spec {
  width: fit-content;
  margin: 0;
  padding: 4px 9px;
  border-radius: 8px;
  background: #f5f7fb;
  color: #718096;
  font-size: 12px;
  line-height: 1.4;
}

.promotion-tag {
  border: 0;
  border-radius: 999px;
  font-weight: 600;
}

.col-price,
.col-subtotal {
  font-variant-numeric: tabular-nums;
}

.col-price {
  width: 128px;
  color: #ef4444;
  font-size: 16px;
  font-weight: 750;
}

.col-price .discounted-price {
  color: #ef4444;
  font-size: 16px;
  font-weight: 750;
}

.col-price .original-price,
.col-subtotal .original-subtotal {
  margin-top: 3px;
  color: #a0aec0;
  font-size: 12px;
}

.col-qty {
  width: 150px;
}

.col-qty :deep(.el-input-number) {
  width: 112px;
}

.col-qty :deep(.el-input__wrapper) {
  border-radius: 11px;
  background: #fff;
  box-shadow: 0 0 0 1px #e2e8f0 inset;
  transition: box-shadow 0.2s ease;
}

.col-qty :deep(.el-input__wrapper:hover),
.col-qty :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #409eff inset, 0 0 0 3px rgba(64, 158, 255, 0.12);
}

.col-qty :deep(.el-input-number__decrease),
.col-qty :deep(.el-input-number__increase) {
  color: #64748b;
}

.col-subtotal {
  width: 132px;
  color: #ef4444;
  font-size: 17px;
  font-weight: 750;
}

.col-subtotal .discounted-subtotal {
  color: #ef4444;
  font-weight: 750;
}

.col-action {
  width: 88px;
}

.col-action :deep(.el-button) {
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  color: #94a3b8;
  font-weight: 500;
}

.col-action :deep(.el-button:hover) {
  background: #fff1f2;
  color: #ef4444;
}

.cart-list :deep(.el-checkbox__input.is-checked .el-checkbox__inner),
.checkout-bar :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  border-color: #1677ff;
  background: #1677ff;
}

.checkout-bar {
  bottom: 16px;
  margin-top: 18px;
  padding: 16px 24px;
  border: 1px solid #e7edf6;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 14px 38px rgba(31, 58, 95, 0.12);
  backdrop-filter: blur(14px);
}

.bar-left {
  gap: 16px;
}

.bar-left :deep(.el-button) {
  border-radius: 10px;
  padding: 7px 10px;
}

.bar-left :deep(.el-button:hover) {
  background: #fff1f2;
}

.selected-info {
  padding: 7px 12px;
  border-radius: 999px;
  background: #f1f6ff;
  color: #718096;
  font-size: 13px;
}

.selected-info strong {
  margin: 0 3px;
  color: #1677ff;
  font-size: 15px;
}

.bar-right {
  gap: 28px;
}

.price-summary {
  gap: 10px;
}

.price-summary .label {
  color: #64748b;
  font-size: 14px;
}

.total-price {
  color: #ef4444;
  font-size: 30px;
  font-weight: 850;
  letter-spacing: -0.8px;
  font-variant-numeric: tabular-nums;
}

.total-price.is-muted {
  color: #94a3b8;
}

.original-total-price {
  color: #a0aec0;
}

.checkout-btn {
  width: 168px;
  height: 52px;
  border: 0;
  border-radius: 16px;
  font-size: 17px;
  font-weight: 750;
  background: linear-gradient(135deg, #4aa3ff 0%, #1677ff 100%);
  box-shadow: 0 11px 24px rgba(22, 119, 255, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.checkout-btn:not(:disabled):hover,
.checkout-btn:not(.is-disabled):hover {
  transform: translateY(-1px);
  background: linear-gradient(135deg, #5badff 0%, #0f6ae8 100%);
  box-shadow: 0 14px 28px rgba(22, 119, 255, 0.34);
}

.checkout-btn.el-button--primary.is-disabled,
.checkout-btn:disabled {
  border: 0;
  background: #d8e0ec;
  color: #fff;
  box-shadow: none;
  cursor: not-allowed;
  opacity: 1;
}

.cart-recommendations {
  margin-top: 34px;
}

.cart-recommendations h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
  font-size: 21px;
  letter-spacing: -0.3px;
}

.cart-recommendations h2::before {
  content: '';
  width: 4px;
  height: 20px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
}

.recommendation-card {
  border-color: #e7edf6;
  border-radius: 18px;
  box-shadow: 0 8px 24px rgba(31, 58, 95, 0.06);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.recommendation-card:hover {
  transform: translateY(-4px);
  border-color: #cfe2ff;
  box-shadow: 0 16px 32px rgba(31, 58, 95, 0.12);
}

.recommendation-image {
  background: #f7f9fc;
}

.recommendation-content {
  padding: 14px 15px 16px;
}

.recommendation-content h3 {
  font-size: 14px;
  font-weight: 600;
}

@media (max-width: 900px) {
  .cart-page {
    padding-top: 14px;
  }

  .cart-heading {
    margin: 0 2px 12px;
  }

  .cart-heading h1 {
    gap: 8px;
    font-size: 22px;
  }

  .cart-heading h1::before {
    height: 18px;
  }

  .cart-heading p {
    margin-top: 5px;
    font-size: 12px;
  }

  .cart-list {
    border-radius: 16px;
  }

  .cart-item {
    padding: 14px 12px;
  }

  .item-img {
    width: 76px;
    height: 76px;
    border-radius: 13px;
  }

  .item-name {
    font-size: 14px;
  }

  .item-spec {
    padding: 3px 7px;
  }

  .col-price .discounted-price,
  .col-subtotal {
    font-size: 15px;
  }

  .checkout-bar {
    bottom: var(--mobile-tabs);
    margin-top: 12px;
    padding: 12px;
    border-radius: 16px;
    backdrop-filter: none;
  }

  .bar-left {
    gap: 10px;
  }

  .selected-info {
    padding: 5px 9px;
  }

  .bar-right {
    gap: 14px;
  }

  .total-price {
    font-size: 23px;
  }

  .checkout-btn {
    height: 42px;
    border-radius: 13px;
    font-size: 15px;
    box-shadow: 0 8px 18px rgba(22, 119, 255, 0.22);
  }

  .cart-recommendations {
    margin-top: 24px;
  }
}
</style>
