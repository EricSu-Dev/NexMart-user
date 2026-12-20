<template>
  <el-button class="ai-action" :disabled="disabled" title="对比已领和可领取的优惠券" @click="openComparison">
    <el-icon><Tickets /></el-icon>用券建议
  </el-button>

  <el-dialog class="ai-dialog" v-model="visible" title="结算用券对比" width="min(680px, calc(100% - 32px))" append-to-body>
    <div class="coupon-comparison" v-loading="loading">
      <div v-if="comparison">
        <p class="comparison-note">按当前结算商品试算，每个备选方案只增加或替换一张券。</p>
        <dl class="amount-cards">
          <div><dt>当前所选</dt><dd>{{ money(comparison.current.finalAmount) }}</dd></div>
          <div><dt>不用券，保留促销</dt><dd>{{ money(comparison.withoutCoupons.finalAmount) }}</dd></div>
        </dl>
        <p v-if="zeroAmountMessage" class="ai-alert" role="alert">{{ zeroAmountMessage }}</p>
        <p v-if="comparison.current.orderCouponReason" class="comparison-note">{{ comparison.current.orderCouponReason }}</p>
        <p v-else-if="Number(comparison.current.promotionDiscount) > 0" class="comparison-note">当前促销与订单券不可叠加。</p>
        <p v-if="comparison.unappliedProductCoupons" class="comparison-note">
          有 {{ comparison.unappliedProductCoupons }} 张已选商品券未生效，可在结算页重新选择。
        </p>

        <div v-if="comparison.bestOwned" class="coupon-option">
          <div>
            <strong>已领券可省 {{ money(comparison.bestOwned.savingsFromCurrent) }}</strong>
            <p>{{ comparison.bestOwned.couponName }} · {{ itemLabel(comparison.bestOwned) }}</p>
          </div>
          <span>预计应付 {{ money(comparison.bestOwned.amounts.finalAmount) }}</span>
        </div>

        <h3>领券中心</h3>
        <template v-if="comparison.claimableOptions.length">
          <div v-for="option in comparison.claimableOptions" :key="option.couponId" class="coupon-option">
            <div>
              <strong>{{ option.couponName }}</strong>
              <p>{{ option.terms }} · 用于 {{ itemLabel(option) }} · 预计应付 {{ money(option.amounts.finalAmount) }}</p>
              <p>比当前方案省 {{ money(option.savingsFromCurrent) }}
                <template v-if="comparison.bestOwned">，比已领券方案再省 {{ money(option.savingsFromBestOwned) }}</template>
              </p>
            </div>
            <RouterLink :to="{ name: 'CouponCenter', query: { couponId: option.couponId } }"
              target="_blank" rel="noopener" @click="couponCenterOpened = true">去领券</RouterLink>
          </div>
        </template>
        <p v-else-if="!zeroAmountMessage" class="comparison-note">按这次试算，暂无能进一步降低应付金额的可领券。</p>

        <div v-if="!zeroAmountMessage" class="ai-explanation">
          <el-button class="ai-action" :loading="analyzing" @click="explainComparison">
            <el-icon class="ai-decor"><MagicStick /></el-icon>{{ analyzing ? '解读中…' : 'AI 解读' }}
          </el-button>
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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { orderApi } from '@/api/order'

const props = defineProps({
  request: { type: Object, required: true },
  orderItems: { type: Array, required: true },
  disabled: Boolean
})
const emit = defineEmits(['coupon-center-return'])
const visible = ref(false)
const loading = ref(false)
const comparison = ref(null)
const comparisonError = ref(false)
const analyzing = ref(false)
const analysisError = ref(false)
const explanation = ref('')
const couponCenterOpened = ref(false)
let requestVersion = 0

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
    if (version === requestVersion) analysisError.value = true
  } finally {
    if (version === requestVersion) analyzing.value = false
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
.coupon-comparison { min-height: 110px; line-height: 1.55; }
.comparison-note { color: #606266; font-size: 13px; margin: 0 0 10px; }
.amount-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0 0 10px; }
.amount-cards div { padding: 11px; background: #f3f6fa; border-radius: 8px; }
.amount-cards dt { color: #526174; }
.amount-cards dd { font-size: 20px; font-weight: 600; margin: 2px 0 0; overflow-wrap: anywhere; }
.coupon-option { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; margin: 8px 0; padding: 12px; background: #f3f8ff; border-radius: 8px; }
.coupon-option p { color: #526174; margin: 3px 0 0; overflow-wrap: anywhere; }
.coupon-option a { color: var(--el-color-primary); text-decoration: underline; align-self: center; }
.ai-explanation { padding-top: 12px; margin-top: 14px; border-top: 1px solid #dfe7ef; }
.comparison-error { display: flex; align-items: center; gap: 8px; }
h3 { font-size: 15px; margin: 14px 0 5px; }
</style>
