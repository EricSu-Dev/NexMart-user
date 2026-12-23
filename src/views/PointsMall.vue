<template>
  <div class="points-mall">
    <!-- Breadcrumb navigation -->
    <div class="top-nav-bar">
      <el-breadcrumb separator="/">
        <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
        <el-breadcrumb-item :to="{ path: '/points' }">签到领积分</el-breadcrumb-item>
        <el-breadcrumb-item>积分商城</el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <!-- Header Section -->
    <div class="page-header">
      <div class="header-content">
        <div class="title-box">
          <div class="title-icon">
            <el-icon><Present /></el-icon>
          </div>
          <div class="title-text">
            <h1 class="title">积分商城</h1>
            <p class="subtitle">签到攒积分，好券随心兑 · 共 {{ mallItems.length }} 款好券</p>
            <RouterLink :to="{ path: '/points' }" class="checkin-link">
              <el-icon><Calendar /></el-icon>
              去签到赚积分
              <el-icon class="arrow"><ArrowRight /></el-icon>
            </RouterLink>
          </div>
        </div>
        
        <!-- My Points Highlight -->
        <div class="my-points-card">
          <span class="label">可用积分</span>
          <div class="point-value">
            <span class="num">{{ totalPoints }}</span>
            <el-icon class="coin-icon"><Coin /></el-icon>
          </div>
          <el-button type="text" class="link-btn" @click="$router.push('/points/logs')">查看积分明细</el-button>
        </div>
      </div>
    </div>

    <!-- Mall Section -->
    <div v-loading="loading.mall" class="section-container">
      <div class="section-title">
        <el-icon><ShoppingBag /></el-icon>
        精选好券兑换
      </div>

      <div v-if="mallItems.length > 0" class="coupon-grid">
        <div 
          v-for="item in mallItems" 
          :key="item.id" 
          :id="'points-coupon-' + item.couponId"
          :class="['coupon-card', {
            'is-disabled': item.redeemable !== true,
            'is-linked': highlightedCouponId && String(item.couponId) === String(highlightedCouponId)
          }]"
        >
          <!-- Left: Coupon Value -->
          <div class="coupon-left">
            <div class="value-box">
              <template v-if="item.discountType === 1 || item.discountType === 3"> <!-- 满减 or 无门槛 -->
                <span class="unit">¥</span>
                <span class="value">{{ item.discountAmount }}</span>
              </template>
              <template v-else-if="item.discountType === 2"> <!-- 折扣 -->
                <span class="value">{{ parseFloat((item.discountRate * 10).toFixed(2)) }}</span>
                <span class="unit">折</span>
              </template>
            </div>
            <div class="condition">
              {{ getConditionText(item) }}
            </div>
            <div class="stock-info left-stock">
              {{ item.total === -1 ? '不限量' : '剩余 ' + item.remained + ' 份' }}
            </div>
          </div>

          <!-- Middle: Coupon Info -->
          <div class="coupon-info">
            <h3 class="name">{{ item.couponName }}</h3>
            <p class="scope">领取后全场通用</p>
            <p class="expiry">兑换截止：{{ formatDate(item.receiveEnd) }}</p>
            <div class="limit-info">
              每人限领：{{ item.perLimit ?? 1 }}张
            </div>
          </div>

          <!-- Right: Action Area -->
          <div class="coupon-action">
            <div class="action-wrapper">
              <div class="points-cost-hint">
                <el-icon><Coin /></el-icon>
                {{ item.pointsCost }} 积分兑换
              </div>
              <el-button
                type="primary"
                round
                :disabled="!mallReady || exchanging || item.redeemable !== true"
                @click="handleExchange(item)"
              >
                {{ item.redeemable === true ? (mallReady ? '立即兑换' : '暂不可兑换') : item.redemptionReason || '暂不可兑换' }}
              </el-button>
            </div>
          </div>
          
          <!-- Decoration -->
          <div class="decoration line"></div>
          <div class="decoration circle top"></div>
          <div class="decoration circle bottom"></div>
        </div>
      </div>
      <el-empty v-else-if="!loading.mall" description="暂无可兑换的券" />
    </div>

    <!-- Success Dialog -->
    <el-dialog
      v-model="successDialog.visible"
      title="兑换成功"
      width="360px"
      center
      custom-class="success-dialog"
    >
      <div class="success-result">
        <div class="icon-box">
          <el-icon color="#67C23A" size="64"><CircleCheckFilled /></el-icon>
        </div>
        <p class="success-msg">恭喜！兑换成功</p>
        <div class="result-details">
          <div class="detail-item">
            <span class="lbl">获得券：</span>
            <span class="val">{{ successDialog.data.couponName }}</span>
          </div>
          <div class="detail-item">
            <span class="lbl">扣除积分：</span>
            <span class="val highlight">-{{ successDialog.data.pointsUsed }}</span>
          </div>
          <div class="detail-item">
            <span class="lbl">剩余积分：</span>
            <span class="val">{{ successDialog.data.remainPoints }}</span>
          </div>
          <div class="detail-item">
            <span class="lbl">有效期至：</span>
            <span class="val">{{ formatDate(successDialog.data.expireAt) }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button type="primary" round @click="successDialog.visible = false">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { Coin, ShoppingBag, CircleCheckFilled, Present, Calendar, ArrowRight } from '@element-plus/icons-vue'
import { pointsApi } from '@/api/points'
import { ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'

const route = useRoute()
const loading = reactive({
  mall: false
})

const highlightedCouponId = ref('')

const mallReady = ref(false)
const exchanging = ref(false)
const totalPoints = ref(0)
const mallItems = ref([])


const successDialog = reactive({
  visible: false,
  data: {}
})

const loadMallData = async () => {
  loading.mall = true
  mallReady.value = false
  try {
    const res = await pointsApi.getMallList()
    if (res.code === 200) {
      totalPoints.value = res.data.totalPoints
      mallItems.value = res.data.items || []
      mallReady.value = true
    }
  } catch (error) {
    console.error('Failed to load points mall:', error)
  } finally {
    loading.mall = false
  }
}


const handleExchange = async (item) => {
  if (!mallReady.value || exchanging.value || item.redeemable !== true) return
  exchanging.value = true
  try {
    try {
      await ElMessageBox.confirm(`确定消耗 ${item.pointsCost} 积分兑换「${item.couponName}」吗？`, '积分兑换', {
        confirmButtonText: '立即兑换',
        cancelButtonText: '取消',
        type: 'info',
        roundButton: true
      })
    } catch {
      return
    }

    try {
      const { data } = await pointsApi.exchangePoints(item.id)
      successDialog.data = data
      successDialog.visible = true
      totalPoints.value = data.remainPoints
    } finally {
      await loadMallData()
    }
  } catch {
    // 请求拦截器已提示兑换失败。
  } finally {
    exchanging.value = false
  }
}

const getConditionText = (item) => {
  if (item.discountType === 1) return '满减券'
  if (item.discountType === 2) return '折扣券'
  if (item.discountType === 3) return '无门槛'
  return '优惠券'
}

const formatDate = (dateStr, format = 'YYYY-MM-DD HH:mm') => {
  if (!dateStr) return '-'
  return dayjs(dateStr).format(format)
}


const scrollToLinkedCoupon = async () => {
  const queryCouponId = typeof route.query.couponId === 'string' ? route.query.couponId : ''
  const queryItemId = typeof route.query.itemId === 'string' ? route.query.itemId : ''
  if (!queryCouponId && !queryItemId) return
  highlightedCouponId.value = queryCouponId
  await nextTick()
  const item = mallItems.value.find(i =>
    (queryItemId && String(i.id) === queryItemId) || (queryCouponId && String(i.couponId) === queryCouponId))
  if (item) document.getElementById('points-coupon-' + item.couponId)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

onMounted(async () => {
  await loadMallData()
  await scrollToLinkedCoupon()
})
</script>

<style scoped>
.points-mall {
  max-width: 1100px;
  margin: 0 auto;
  padding: 10px 20px 60px;
}

.top-nav-bar {
  margin-bottom: 20px;
}

/* Header styling similar to CouponCenter but with points card */
.page-header {
  margin-bottom: 40px;
}

.header-content {
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  background: linear-gradient(135deg, #fff8ec 0%, #fff1da 55%, #ffe7c4 100%);
  padding: 28px 32px;
  border-radius: 22px;
  box-shadow: 0 12px 30px -20px rgba(255, 159, 67, 0.65);
  border: 1px solid #ffe3ba;
}

.header-content::before,
.header-content::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.header-content::before {
  width: 220px;
  height: 220px;
  right: 120px;
  top: -110px;
  background: radial-gradient(circle, rgba(255, 183, 77, 0.26) 0%, rgba(255, 183, 77, 0) 70%);
}

.header-content::after {
  width: 160px;
  height: 160px;
  left: -50px;
  bottom: -90px;
  background: radial-gradient(circle, rgba(255, 107, 107, 0.14) 0%, rgba(255, 107, 107, 0) 70%);
}

.title-box {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;
}

.title-icon {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: linear-gradient(135deg, #ffa940, #ff7a18);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12px 20px -10px rgba(255, 122, 24, 0.7);
}

.title-icon .el-icon {
  font-size: 32px;
}

.title-text {
  min-width: 0;
}

.title {
  font-size: 30px;
  font-weight: 800;
  line-height: 1.2;
  margin: 0;
  background: linear-gradient(135deg, #ff6b6b, #ff8e53);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.subtitle {
  margin: 6px 0 10px;
  font-size: 13px;
  color: #a86a2c;
}

.checkin-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #ffa940, #ff7a18);
  padding: 6px 14px;
  border-radius: 999px;
  text-decoration: none;
  box-shadow: 0 8px 14px -6px rgba(255, 122, 24, 0.65);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.checkin-link:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 16px -6px rgba(255, 122, 24, 0.75);
}

.checkin-link .arrow {
  font-size: 12px;
}

.my-points-card {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 16px 26px;
  background: rgba(255, 255, 255, 0.86);
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 12px 22px -16px rgba(180, 110, 30, 0.45);
}

.my-points-card .label {
  font-size: 13px;
  color: #8a6a45;
}

.point-value {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: center;
}

.point-value .num {
  font-size: 36px;
  font-weight: 900;
  color: #ff8e53;
  line-height: 1;
}

.coin-icon {
  font-size: 24px;
  color: #ffb100;
}

.link-btn {
  padding: 0;
  font-size: 13px;
  color: #ff6b6b;
}

/* Section Title */
.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 24px;
}

.section-title .el-icon {
  color: #ff6b6b;
}

.section-container {
  margin-top: 40px;
}

/* Coupon Card Styling - Exact replica of CouponCenter.vue style */
.coupon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(500px, 1fr));
  gap: 24px;
}

@media (max-width: 600px) {
  .coupon-grid {
    grid-template-columns: 1fr;
  }
}

.coupon-card {
  position: relative;
  display: flex;
  background: #fff;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
  transition: all 0.4s cubic-bezier(0.165, 0.84, 0.44, 1);
  height: 170px;
  border: 1px solid rgba(0, 0, 0, 0.03);
}

.coupon-card:hover:not(.is-disabled) {
  transform: translateY(-6px) scale(1.01);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.08);
}

.coupon-left {
  width: 170px;
  background: linear-gradient(135deg, #ff6b6b, #ff8e53);
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 20px;
  flex-shrink: 0;
  position: relative;
}

.coupon-left::after {
  content: '';
  position: absolute;
  right: -1px;
  top: 0;
  bottom: 0;
  width: 1px;
  background-image: linear-gradient(to bottom, #fff 50%, transparent 50%);
  background-size: 1px 12px;
  background-repeat: repeat-y;
  opacity: 0.3;
}

.value-box {
  display: flex;
  align-items: baseline;
  margin-bottom: 8px;
}

.value {
  font-size: 40px;
  font-weight: 800;
  margin-right: 4px;
}

.unit {
  font-size: 14px;
  font-weight: 600;
}

.condition {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 4px;
}

.left-stock {
  font-size: 11px;
  opacity: 0.75;
  background: rgba(255, 255, 255, 0.15);
  padding: 1px 8px;
  border-radius: 10px;
  margin-top: 4px;
}

.coupon-info {
  flex: 1;
  padding: 20px 10px 20px 24px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
  min-width: 0;
}

.name {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 10px;
  color: #1e293b;
}

.scope, .expiry, .limit-info {
  font-size: 12px;
  color: #64748b;
  margin: 2px 0;
}

.limit-info {
  margin-top: 8px;
  color: #94a3b8;
}

.action-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.points-cost-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  color: #ff8e53;
}

.coupon-action {
  width: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-right: 15px;
}

.coupon-action :deep(.el-button--primary) {
  background: linear-gradient(135deg, #ff6b6b, #ff8e53);
  border: none;
  box-shadow: 0 4px 12px rgba(255, 107, 107, 0.2);
}

.coupon-action :deep(.el-button--primary.is-disabled) {
  background: #e2e8f0;
  color: #94a3b8;
  box-shadow: none;
}

/* Decorations */
.decoration.line {
  position: absolute;
  left: 170px;
  top: 10px;
  bottom: 10px;
  border-left: 2px dashed #f0f0f0;
  z-index: 1;
}

.decoration.circle {
  position: absolute;
  left: 162px;
  width: 16px;
  height: 16px;
  background: #f8fafc; /* Match page background */
  border-radius: 50%;
  z-index: 2;
}

.decoration.circle.top { top: -8px; }
.decoration.circle.bottom { bottom: -8px; }

/* Disabled state */
.coupon-card.is-disabled .coupon-left {
  background: #cbd5e1;
}

.coupon-card.is-disabled .name,
.coupon-card.is-disabled .value,
.coupon-card.is-disabled .unit {
  color: #94a3b8;
}

.coupon-card.is-linked {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
}

/* Log Section */
.log-section {
  background: #fff;
  padding: 30px;
  border-radius: 20px;
  box-shadow: 0 4px 15px rgba(0,0,0,0.02);
  border: 1px solid #f1f5f9;
}

.log-table-wrapper {
  margin-top: 20px;
}

.type-cell {
  display: flex;
  align-items: center;
}

.delta-text {
  font-size: 16px;
  font-weight: 700;
}

.plus { color: #10b981; }
.minus { color: #ef4444; }

.pagination-box {
  margin-top: 30px;
  display: flex;
  justify-content: center;
}

/* Success Dialog Styling */
.success-result {
  text-align: center;
  padding: 20px 0;
}

.success-msg {
  font-size: 20px;
  font-weight: 700;
  margin: 16px 0 24px;
  color: #1e293b;
}

.result-details {
  background: #f8fafc;
  padding: 20px;
  border-radius: 12px;
  text-align: left;
}

.detail-item {
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
}

.detail-item:last-child { margin-bottom: 0; }

.detail-item .lbl { color: #64748b; }
.detail-item .val { font-weight: 600; color: #1e293b; }
.detail-item .val.highlight { color: #ef4444; }

:deep(.log-header-cell) {
  background-color: #f8fafc !important;
  color: #475569;
  font-weight: 700;
}

@media (max-width: 640px) {
  .header-content {
    flex-direction: column;
    align-items: stretch;
    padding: 22px 20px;
    gap: 16px;
  }

  .title-icon {
    width: 52px;
    height: 52px;
    border-radius: 16px;
  }

  .title-icon .el-icon {
    font-size: 26px;
  }

  .title {
    font-size: 24px;
  }

  .my-points-card {
    align-self: stretch;
  }
}
</style>
