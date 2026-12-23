<template>
  <el-button class="ai-action" :disabled="disabled" title="对比已领和可领取的优惠券" @click="openComparison">
    <el-icon><Tickets /></el-icon>用券建议
  </el-button>

  <el-dialog class="ai-dialog" v-model="visible" title="结算用券对比" width="min(680px, calc(100% - 32px))" append-to-body>
    <div class="coupon-comparison" v-loading="loading">
      <div v-if="comparison">
        <p class="comparison-note comparison-intro">按当前结算商品试算，商品券可与订单券叠加；有促销活动时订单券不可叠加。</p>
        <dl class="amount-cards">
          <div class="primary">
            <dt>当前所选</dt>
            <dd>{{ money(comparison.current.finalAmount) }}</dd>
          </div>
          <div>
            <dt>不用券，保留促销</dt>
            <dd>{{ money(comparison.withoutCoupons.finalAmount) }}</dd>
          </div>
        </dl>
        <p v-if="zeroAmountMessage" class="ai-alert" role="alert">{{ zeroAmountMessage }}</p>
        <p v-if="comparison.current.orderCouponReason" class="comparison-note">{{ comparison.current.orderCouponReason }}</p>
        <p v-else-if="Number(comparison.current.promotionDiscount) > 0" class="comparison-note">当前促销与订单券不可叠加。</p>
        <p v-if="comparison.unappliedProductCoupons" class="comparison-note">
          有 {{ comparison.unappliedProductCoupons }} 张已选商品券未生效，可在结算页重新选择。
        </p>

        <div v-if="comparison.bestOwned" class="coupon-option coupon-option--owned">
          <div class="option-top">
            <span class="option-tag">已领券最优</span>
          </div>
          <div class="option-row">
            <div class="option-info">
              <div v-if="productCouponsOf(comparison.bestOwned).length || comparison.bestOwned.orderCoupon" class="plan-parts">
                <template v-for="(use, index) in productCouponsOf(comparison.bestOwned)"
                  :key="'best-product-' + (use.userCouponId || use.couponId) + '-' + index">
                  <div class="plan-part">
                    <span class="part-tag part-tag--product">商品券</span>
                    <div class="part-body">
                      <strong>{{ use.couponName }}</strong>
                      <span>
                        {{ use.terms }}
                        <template v-if="use.productName">
                          · {{ use.productName }}
                        </template>
                      </span>
                    </div>
                  </div>
                  <div v-if="index < productCouponsOf(comparison.bestOwned).length - 1"
                    class="plan-plus plan-plus--product" aria-hidden="true">+</div>
                </template>
                <div v-if="productCouponsOf(comparison.bestOwned).length && comparison.bestOwned.orderCoupon"
                  class="plan-plus" aria-hidden="true">+</div>
                <div v-if="comparison.bestOwned.orderCoupon" class="plan-part">
                  <span class="part-tag part-tag--order">订单券</span>
                  <div class="part-body">
                    <strong>{{ comparison.bestOwned.orderCoupon.couponName }}</strong>
                    <span>{{ comparison.bestOwned.orderCoupon.terms }}</span>
                  </div>
                </div>
              </div>
              <template v-else>
                <strong class="option-title">{{ comparison.bestOwned.couponName }}</strong>
                <p>{{ itemLabel(comparison.bestOwned) }}</p>
              </template>
            </div>
            <div class="owned-side">
              <span v-if="Number(comparison.bestOwned.savingsFromCurrent) > 0" class="option-save">
                可省 {{ money(comparison.bestOwned.savingsFromCurrent) }}
              </span>
              <span v-else class="option-best-current">当前已是最优</span>
              <div class="option-pay">
                <span>预计应付</span>
                <strong>{{ money(comparison.bestOwned.amounts.finalAmount) }}</strong>
              </div>
              <el-button
                v-if="canUseBestOwned"
                type="primary"
                size="small"
                class="use-btn"
                @click="applyBestOwned"
              >去使用</el-button>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h3>领券中心</h3>
          <span v-if="comparison.claimableOptions.length" class="section-meta">{{ comparison.claimableOptions.length }} 张可领</span>
        </div>
        <p v-if="comparison.claimableOptions.length > 1 || comparison.claimableOptions.some(option => option.upgradeFrom)" class="comparison-note">
          以下 {{ comparison.claimableOptions.length }} 张券可一起领取使用<template v-if="comparison.claimableOptions.some(option => option.upgradeFrom)">，标有“升级替换”的券会替换该商品原已领券</template>。
        </p>
        <div v-if="claimableShared.pay" class="section-summary">
          <div class="summary-main">
            <span>全部领取并使用后</span>
            <span>预计应付 <strong>{{ money(comparison.claimableOptions[0].amounts.finalAmount) }}</strong></span>
            <span class="summary-pill">比当前省 {{ money(comparison.claimableOptions[0].savingsFromCurrent) }}</span>
            <span v-if="comparison.bestOwned" class="summary-pill">
              比已领券最优再省 {{ money(comparison.claimableOptions[0].savingsFromBestOwned) }}
            </span>
          </div>
          <p v-if="claimableShared.order && comparison.claimableOptions[0].orderCoupon" class="summary-sub">
            可搭配已领订单券：{{ comparison.claimableOptions[0].orderCoupon.couponName }}（{{ comparison.claimableOptions[0].orderCoupon.terms }}）
          </p>
          <p v-if="claimableShared.owned && additionalOwnedProductCoupons(comparison.claimableOptions[0]).length" class="summary-sub">
            同时使用已领商品券：{{ formatProductCoupons(additionalOwnedProductCoupons(comparison.claimableOptions[0])) }}
          </p>
        </div>
        <template v-if="comparison.claimableOptions.length">
          <div v-for="option in comparison.claimableOptions" :key="'center-' + option.couponId" class="coupon-option">
            <div class="option-row">
              <div class="option-info">
                <div class="option-title-line">
                  <strong class="option-title">{{ option.couponName }}</strong>
                  <span v-if="option.upgradeFrom" class="upgrade-badge">升级替换</span>
                </div>
                <p>{{ option.terms }} · 用于 {{ itemLabel(option) }}</p>
                <p v-if="option.upgradeFrom" class="upgrade-note">
                  原已领：{{ option.upgradeFrom.couponName }}（{{ option.upgradeFrom.terms }}，原省 {{ money(option.upgradeFrom.discountAmount) }}）
                </p>
                <p v-if="!claimableShared.owned && additionalOwnedProductCoupons(option).length" class="combo-note">
                  同时使用已领商品券：{{ formatProductCoupons(additionalOwnedProductCoupons(option)) }}
                </p>
                <p v-if="!claimableShared.bundle && otherClaimableProductCoupons(option).length" class="combo-note">
                  同时领取并使用：{{ formatProductCoupons(otherClaimableProductCoupons(option)) }}
                </p>
                <p v-if="!claimableShared.order && option.orderCoupon" class="combo-note">
                  可搭配已领订单券：{{ option.orderCoupon.couponName }}（{{ option.orderCoupon.terms }}）
                </p>
                <div v-if="!claimableShared.pay" class="option-savings">
                  <span>比当前省 {{ money(option.savingsFromCurrent) }}</span>
                  <span v-if="comparison.bestOwned">比已领券最优再省 {{ money(option.savingsFromBestOwned) }}</span>
                </div>
              </div>
              <div class="option-side">
                <div v-if="!claimableShared.pay" class="option-pay">
                  <span>预计应付</span>
                  <strong>{{ money(option.amounts.finalAmount) }}</strong>
                </div>
                <RouterLink :to="{ name: 'CouponCenter', query: { couponId: option.couponId } }"
                  target="_blank" rel="noopener" class="claim-link" @click="couponCenterOpened = true">去领券</RouterLink>
              </div>
            </div>
          </div>
        </template>
        <p v-else-if="!zeroAmountMessage" class="empty-tip">按这次试算，领券中心暂无能进一步降低应付金额的可领券。</p>

        <template v-if="Number(comparison.current.promotionDiscount || 0) > 0">
          <p class="comparison-note order-coupon-blocked">当前订单有促销活动，订单券不可与促销叠加，暂不推荐秒杀和积分商城订单券。</p>
        </template>
        <template v-else>
          <div class="section-head">
            <h3>限时秒杀</h3>
            <span v-if="comparison.seckillOptions?.length" class="section-meta">{{ comparison.seckillOptions.length }} 张可抢</span>
          </div>
          <div v-if="seckillShared.pay" class="section-summary">
            <div class="summary-main">
              <span>使用其中一张后</span>
              <span>预计应付 <strong>{{ money(comparison.seckillOptions[0].amounts.finalAmount) }}</strong></span>
              <span class="summary-pill">比当前省 {{ money(comparison.seckillOptions[0].savingsFromCurrent) }}</span>
              <span v-if="comparison.bestOwned" class="summary-pill">
                比已领券最优再省 {{ money(comparison.seckillOptions[0].savingsFromBestOwned) }}
              </span>
            </div>
            <p v-if="seckillShared.combo && productCouponsOf(comparison.seckillOptions[0]).length" class="summary-sub">
              可搭配已领商品券：{{ formatProductCoupons(productCouponsOf(comparison.seckillOptions[0])) }}
            </p>
          </div>
          <template v-if="comparison.seckillOptions?.length">
            <div v-for="option in comparison.seckillOptions" :key="'seckill-' + option.couponId" class="coupon-option">
              <div class="option-row">
                <div class="option-info">
                  <strong class="option-title">{{ option.couponName }}</strong>
                  <p>
                    {{ option.terms }}
                    <template v-if="option.activityName"> · {{ option.activityName }}</template>
                    <template v-if="option.receiveEnd"> · 截止 {{ formatDeadline(option.receiveEnd) }}</template>
                  </p>
                  <p v-if="!seckillShared.combo && productCouponsOf(option).length" class="combo-note">
                    可搭配已领商品券：{{ formatProductCoupons(productCouponsOf(option)) }}
                  </p>
                  <div v-if="!seckillShared.pay" class="option-savings">
                    <span>比当前省 {{ money(option.savingsFromCurrent) }}</span>
                    <span v-if="comparison.bestOwned">比已领券最优再省 {{ money(option.savingsFromBestOwned) }}</span>
                  </div>
                </div>
                <div class="option-side">
                  <div v-if="!seckillShared.pay" class="option-pay">
                    <span>预计应付</span>
                    <strong>{{ money(option.amounts.finalAmount) }}</strong>
                  </div>
                  <RouterLink :to="{ name: 'Seckill', query: {
                      activityId: option.activityId,
                      couponId: option.couponId,
                      seckillItemId: option.seckillItemId
                    } }" target="_blank" rel="noopener" class="claim-link" @click="couponCenterOpened = true">去抢券</RouterLink>
                </div>
              </div>
            </div>
          </template>
          <p v-else-if="!zeroAmountMessage" class="empty-tip">当前暂无可抢且更省的秒杀订单券。</p>

          <div class="section-head">
            <h3>积分商城</h3>
            <span v-if="comparison.pointsOptions?.length" class="section-meta">{{ comparison.pointsOptions.length }} 张可兑</span>
          </div>
          <div v-if="pointsShared.pay" class="section-summary">
            <div class="summary-main">
              <span>兑换其中一张后</span>
              <span>预计应付 <strong>{{ money(comparison.pointsOptions[0].amounts.finalAmount) }}</strong></span>
              <span class="summary-pill">比当前省 {{ money(comparison.pointsOptions[0].savingsFromCurrent) }}</span>
              <span v-if="comparison.bestOwned" class="summary-pill">
                比已领券最优再省 {{ money(comparison.pointsOptions[0].savingsFromBestOwned) }}
              </span>
            </div>
            <p v-if="pointsShared.combo && productCouponsOf(comparison.pointsOptions[0]).length" class="summary-sub">
              可搭配已领商品券：{{ formatProductCoupons(productCouponsOf(comparison.pointsOptions[0])) }}
            </p>
          </div>
          <template v-if="comparison.pointsOptions?.length">
            <div v-for="option in comparison.pointsOptions" :key="'points-' + option.couponId" class="coupon-option">
              <div class="option-row">
                <div class="option-info">
                  <strong class="option-title">{{ option.couponName }}</strong>
                  <p>
                    {{ option.terms }} · 需 {{ option.pointsCost }} 积分
                    <template v-if="option.receiveEnd"> · 截止 {{ formatDeadline(option.receiveEnd) }}</template>
                  </p>
                  <p v-if="!pointsShared.combo && productCouponsOf(option).length" class="combo-note">
                    可搭配已领商品券：{{ formatProductCoupons(productCouponsOf(option)) }}
                  </p>
                  <div v-if="!pointsShared.pay" class="option-savings">
                    <span>比当前省 {{ money(option.savingsFromCurrent) }}</span>
                    <span v-if="comparison.bestOwned">比已领券最优再省 {{ money(option.savingsFromBestOwned) }}</span>
                  </div>
                </div>
                <div class="option-side">
                  <div v-if="!pointsShared.pay" class="option-pay">
                    <span>预计应付</span>
                    <strong>{{ money(option.amounts.finalAmount) }}</strong>
                  </div>
                  <RouterLink :to="{ name: 'PointsMall', query: {
                      couponId: option.couponId,
                      itemId: option.pointsMallItemId
                    } }" target="_blank" rel="noopener" class="claim-link" @click="couponCenterOpened = true">去兑换</RouterLink>
                </div>
              </div>
            </div>
          </template>
          <p v-else-if="!zeroAmountMessage" class="empty-tip">当前暂无可兑换且更省的积分商城订单券。</p>
        </template>

        <div v-if="!zeroAmountMessage" ref="aiPanelRef" class="ai-panel">
          <div class="ai-panel-head">
            <div class="ai-panel-title">
              <AiMark class="ai-badge" />
              <div>
                <strong>用券解读</strong>
                <p>结合当前试算，帮你快速总结最优方案</p>
              </div>
            </div>
            <el-button class="ai-action" :loading="analyzing" @click="explainComparison">
              <el-icon class="ai-decor"><MagicStick /></el-icon>{{ analyzing ? '解读中…' : 'AI 解读' }}
            </el-button>
          </div>
          <p v-if="explanation" class="ai-answer" role="status">{{ explanation }}</p>
          <p v-else-if="analysisError" class="ai-alert" role="status">暂时无法生成解读，可先查看上方试算结果。</p>
        </div>
      </div>
      <div v-else-if="comparisonError" class="comparison-error" role="alert">
        <span>用券试算暂不可用。</span>
        <el-button link type="primary" @click="openComparison">重试</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { orderApi } from '@/api/order'
import AiMark from '@/components/AiMark.vue'

const props = defineProps({
  request: { type: Object, required: true },
  orderItems: { type: Array, required: true },
  disabled: Boolean
})
const emit = defineEmits(['coupon-center-return', 'apply-plan'])
const visible = ref(false)
const loading = ref(false)
const comparison = ref(null)
const comparisonError = ref(false)
const analyzing = ref(false)
const analysisError = ref(false)
const explanation = ref('')
const couponCenterOpened = ref(false)
const aiPanelRef = ref(null)
let requestVersion = 0

const scrollToAiPanel = () => {
  nextTick(() => {
    const panel = aiPanelRef.value
    if (!panel) return
    const body = panel.closest('.el-dialog__body')
    if (!body) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      return
    }
    const bodyRect = body.getBoundingClientRect()
    const panelRect = panel.getBoundingClientRect()
    const target = body.scrollTop + panelRect.top - bodyRect.top - 12
    body.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
  })
}

const zeroAmountMessage = computed(() => {
  if (!comparison.value || Number(comparison.value.current.finalAmount) > 0) return ''
  return Number(comparison.value.withoutCoupons.finalAmount) <= 0
    ? '当前商品金额为零，商城暂不支持零元订单，请调整商品或核对促销后重新结算。'
    : '当前优惠已抵扣全部金额，商城暂不支持零元订单，请取消部分优惠券后重新结算。'
})
const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const money = value => currency.format(value)
const itemLabel = option => {
  if (!option.cartItemId) return '订单券'
  const item = props.orderItems.find(item => String(item.id) === String(option.cartItemId))
  return item?.specName ? `${option.productName} · ${item.specName}` : option.productName
}
const formatDeadline = value => dayjs(value).format('MM-DD HH:mm')
const productCouponsOf = option => {
  if (!option) return []
  if (Array.isArray(option.productCoupons) && option.productCoupons.length) return option.productCoupons
  return option.productCoupon ? [option.productCoupon] : []
}
const additionalOwnedProductCoupons = option =>
  productCouponsOf(option).filter(use => use.userCouponId)
const otherClaimableProductCoupons = option =>
  productCouponsOf(option).filter(use => !use.userCouponId && use.couponId !== option.couponId)
const formatProductCoupons = list => list
  .map(use => use.productName ? `${use.couponName}（${use.productName}）` : use.couponName)
  .join('、')
const optionList = value => Array.isArray(value) ? value : []
const sameAcross = (list, getter) => list.length > 1 && list.every(option => getter(option) === getter(list[0]))
const orderCouponKey = option => {
  const order = option?.orderCoupon
  return order ? [order.userCouponId ?? '', order.couponId ?? '', order.couponName ?? '', order.terms ?? ''].join('|') : ''
}
const productCouponsKey = list => (list || [])
  .map(use => [use.userCouponId ?? '', use.couponId ?? '', use.cartItemId ?? '', use.productName ?? ''].join(':'))
  .join('|')
const claimableShared = computed(() => {
  const list = optionList(comparison.value?.claimableOptions)
  const pay = sameAcross(list, option => String(option.amounts?.finalAmount ?? ''))
  const order = sameAcross(list, orderCouponKey)
  const owned = sameAcross(list, option => productCouponsKey(additionalOwnedProductCoupons(option)))
  return { pay, order, owned, bundle: pay && order && owned }
})
const seckillShared = computed(() => {
  const list = optionList(comparison.value?.seckillOptions)
  return {
    pay: sameAcross(list, option => String(option.amounts?.finalAmount ?? '')),
    combo: sameAcross(list, option => productCouponsKey(productCouponsOf(option)))
  }
})
const pointsShared = computed(() => {
  const list = optionList(comparison.value?.pointsOptions)
  return {
    pay: sameAcross(list, option => String(option.amounts?.finalAmount ?? '')),
    combo: sameAcross(list, option => productCouponsKey(productCouponsOf(option)))
  }
})
const canUseBestOwned = computed(() => {
  const best = comparison.value?.bestOwned
  if (!best || best.sameAsCurrent || Number(best.savingsFromCurrent) <= 0) return false
  return Boolean(productCouponsOf(best).some(use => use.userCouponId) || best.orderCoupon?.userCouponId)
})
const applyBestOwned = () => {
  const best = comparison.value?.bestOwned
  if (!best || !canUseBestOwned.value) return
  emit('apply-plan', best)
  visible.value = false
}

const reset = () => {
  requestVersion++
  comparison.value = null
  comparisonError.value = false
  explanation.value = ''
  analysisError.value = false
  loading.value = false
  analyzing.value = false
}
watch(() => props.request, () => {
  visible.value = false
  reset()
})

const openComparison = async () => {
  if (props.disabled || loading.value) return
  reset()
  const version = requestVersion
  visible.value = true
  loading.value = true
  try {
    const { data } = await orderApi.compareCoupons(props.request)
    if (version === requestVersion) comparison.value = data
  } catch {
    if (version === requestVersion) comparisonError.value = true
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

const explainComparison = async () => {
  if (analyzing.value || !comparison.value || zeroAmountMessage.value) return
  const version = requestVersion
  analyzing.value = true
  analysisError.value = false
  explanation.value = ''
  try {
    const { data } = await orderApi.explainCoupons(props.request)
    if (version !== requestVersion) return
    comparison.value = data.comparison
    explanation.value = data.explanation || ''
    analysisError.value = !explanation.value
  } catch {
    if (version === requestVersion) {
      analysisError.value = true
      scrollToAiPanel()
    }
  } finally {
    if (version === requestVersion) {
      analyzing.value = false
      if (explanation.value || analysisError.value) scrollToAiPanel()
    }
  }
}

const refreshAfterCouponCenter = () => {
  if (!couponCenterOpened.value) return
  couponCenterOpened.value = false
  visible.value = false
  reset()
  emit('coupon-center-return')
}
onMounted(() => window.addEventListener('focus', refreshAfterCouponCenter))
onUnmounted(() => {
  requestVersion++
  window.removeEventListener('focus', refreshAfterCouponCenter)
})
</script>

<style scoped>
.coupon-comparison {
  min-height: 110px;
  color: #1c3554;
  line-height: 1.55;
}

.comparison-note {
  color: #6b7c92;
  font-size: 12.5px;
  margin: 0 0 8px;
  line-height: 1.6;
}

.comparison-intro {
  margin-bottom: 14px;
}

.amount-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0 0 12px;
}

.amount-cards > div {
  padding: 14px 16px;
  border: 1px solid #e8eef6;
  border-radius: 12px;
  background: #f8fafc;
}

.amount-cards > div.primary {
  border-color: #cfe4ff;
  background: linear-gradient(135deg, #eef7ff 0%, #f6faff 100%);
  box-shadow: 0 4px 14px rgba(36, 123, 229, 0.08);
}

.amount-cards dt {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.4;
}

.amount-cards .primary dt {
  color: #247be5;
  font-weight: 600;
}

.amount-cards .primary dt::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #247be5;
}

.amount-cards dd {
  margin: 5px 0 0;
  color: #172033;
  font-size: 24px;
  font-weight: 750;
  letter-spacing: -0.3px;
  line-height: 1.2;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.amount-cards .primary dd {
  color: #176aca;
}

.coupon-option {
  margin: 10px 0;
  padding: 14px 16px;
  border: 1px solid #e6eef8;
  border-radius: 12px;
  background: #fff;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.coupon-option:hover {
  border-color: #c9def8;
  box-shadow: 0 6px 18px rgba(28, 53, 84, 0.06);
}

.coupon-option--owned {
  border-color: #cfe4ff;
  background: linear-gradient(135deg, #f3f9ff 0%, #f8fbff 100%);
}

.option-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.option-tag {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  background: #e3f0ff;
  color: #176aca;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
}

.option-save {
  color: #ef4444;
  font-size: 13px;
  font-weight: 700;
}

.option-best-current {
  color: #64748b;
  font-size: 12.5px;
  font-weight: 600;
}

.option-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.coupon-option--owned .option-row {
  align-items: center;
}

.plan-parts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.plan-part {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.plan-plus {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin: -12px 0 4px 16px;
  color: #ef4444;
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
}

.plan-plus--product {
  color: #176aca;
}

.part-tag {
  flex: none;
  margin-top: 1px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.5;
}

.part-tag--product {
  background: #e8f3ff;
  color: #176aca;
}

.part-tag--order {
  background: #fff1e6;
  color: #c65a12;
}

.part-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.part-body strong {
  color: #172033;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.part-body span {
  color: #6b7c92;
  font-size: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.owned-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 14px;
  flex-shrink: 0;
}

.use-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  font-weight: 600;
}

.option-info {
  flex: 1;
  min-width: 0;
}

.option-title {
  display: block;
  color: #172033;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.option-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.option-title-line .option-title {
  display: inline;
}

.upgrade-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  background: #fff3e6;
  color: #c25700;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
}

.option-info p.upgrade-note {
  display: inline-block;
  margin-top: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  background: #fff7ed;
  color: #b45309;
  font-size: 12px;
}

.option-info p {
  margin: 4px 0 0;
  color: #6b7c92;
  font-size: 12.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.option-info p.combo-note {
  display: inline-block;
  margin-top: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  background: #f1f7ff;
  color: #176aca;
  font-size: 12px;
}

.order-coupon-blocked {
  margin-top: 14px;
  margin-bottom: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
}

.option-savings {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.option-savings span {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 999px;
  background: #fff1f2;
  color: #e5484d;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
}

.option-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 9px;
  flex-shrink: 0;
}

.option-pay {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  white-space: nowrap;
}

.option-pay span {
  color: #8494a8;
  font-size: 11.5px;
  line-height: 1.3;
}

.option-pay strong {
  color: #ef4444;
  font-size: 17px;
  font-weight: 750;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}

.claim-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 14px;
  border-radius: 8px;
  background: #247be5;
  color: #fff !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
  white-space: nowrap;
  transition: background 0.2s ease;
}

.claim-link:hover {
  background: #146ccf;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 18px 0 10px;
}

.section-head h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: #172033;
  font-size: 14px;
  font-weight: 700;
}

.section-head h3::before {
  content: '';
  flex: none;
  width: 4px;
  height: 14px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
}

.section-meta {
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef7ff;
  color: #247be5;
  font-size: 12px;
  line-height: 1.5;
}

.section-summary {
  margin: 0 0 10px;
  padding: 10px 12px;
  border: 1px solid #dbeaff;
  border-radius: 10px;
  background: linear-gradient(135deg, #f5f9ff 0%, #f8fbff 100%);
}

.summary-main {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 10px;
  color: #334a66;
  font-size: 12.5px;
  line-height: 1.6;
}

.summary-main strong {
  color: #ef4444;
  font-size: 17px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.summary-pill {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 999px;
  background: #fff1f2;
  color: #e5484d;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
}

.summary-sub {
  margin: 6px 0 0;
  color: #176aca;
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.empty-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 0;
  padding: 11px 13px;
  border-radius: 10px;
  background: #f8fafc;
  color: #7a8aa0;
  font-size: 12.5px;
  line-height: 1.6;
  text-align: center;
}

.empty-tip::before {
  content: '';
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0ccda;
}

.ai-panel {
  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid #dfeaff;
  border-radius: 14px;
  background: linear-gradient(135deg, #f5f9ff 0%, #f8fbff 100%);
}

.ai-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ai-panel-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ai-panel-title .ai-badge {
  flex: none;
  width: 30px;
  height: 30px;
}

.ai-panel-title strong {
  display: block;
  color: #172033;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.35;
}

.ai-panel-title p {
  margin: 2px 0 0;
  color: #7a8aa0;
  font-size: 11.5px;
  line-height: 1.4;
}

.ai-answer {
  margin: 12px 0 0;
  padding: 12px 14px;
  border: 1px solid #e3edfb;
  border-radius: 10px;
  background: #fff;
  color: #29425f;
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.comparison-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 10px;
  background: #fff7ed;
}

@media (max-width: 520px) {
  .amount-cards {
    gap: 8px;
  }

  .amount-cards > div {
    padding: 12px;
  }

  .amount-cards dd {
    font-size: 20px;
  }

  .coupon-option {
    padding: 12px;
  }

  .option-row {
    flex-direction: column;
    gap: 10px;
  }

  .coupon-option--owned .option-row {
    align-items: stretch;
  }

  .option-side {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .owned-side {
    width: 100%;
    justify-content: flex-end;
  }

  .option-pay {
    align-items: flex-start;
  }

  .owned-side .option-pay {
    align-items: flex-end;
  }

  .ai-panel {
    padding: 12px;
  }

  .ai-panel-head {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .ai-panel-title p {
    display: none;
  }
}
</style>
