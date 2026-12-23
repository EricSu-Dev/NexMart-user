<template>
  <el-button class="ai-action" :disabled="disabled" title="对比已领和可领取的优惠券" @click="openComparison">
    <el-icon><Tickets /></el-icon>用券建议
  </el-button>

  <el-dialog class="ai-dialog" v-model="visible" title="结算用券对比" width="min(680px, calc(100% - 32px))" append-to-body>
    <div class="coupon-comparison" v-loading="loading">
      <div v-if="comparison">
        <p class="comparison-note comparison-intro">按当前结算商品试算，每个备选方案只增加或替换一张券。</p>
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
            <span class="option-save">可省 {{ money(comparison.bestOwned.savingsFromCurrent) }}</span>
          </div>
          <div class="option-row">
            <div class="option-info">
              <strong class="option-title">{{ comparison.bestOwned.couponName }}</strong>
              <p>{{ itemLabel(comparison.bestOwned) }}</p>
            </div>
            <div class="option-pay">
              <span>预计应付</span>
              <strong>{{ money(comparison.bestOwned.amounts.finalAmount) }}</strong>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h3>领券中心</h3>
          <span v-if="comparison.claimableOptions.length" class="section-meta">{{ comparison.claimableOptions.length }} 张可领</span>
        </div>
        <template v-if="comparison.claimableOptions.length">
          <div v-for="option in comparison.claimableOptions" :key="option.couponId" class="coupon-option">
            <div class="option-row">
              <div class="option-info">
                <strong class="option-title">{{ option.couponName }}</strong>
                <p>{{ option.terms }} · 用于 {{ itemLabel(option) }}</p>
                <div class="option-savings">
                  <span>比当前省 {{ money(option.savingsFromCurrent) }}</span>
                  <span v-if="comparison.bestOwned">比已领券再省 {{ money(option.savingsFromBestOwned) }}</span>
                </div>
              </div>
              <div class="option-side">
                <div class="option-pay">
                  <span>预计应付</span>
                  <strong>{{ money(option.amounts.finalAmount) }}</strong>
                </div>
                <RouterLink :to="{ name: 'CouponCenter', query: { couponId: option.couponId } }"
                  target="_blank" rel="noopener" class="claim-link" @click="couponCenterOpened = true">去领券</RouterLink>
              </div>
            </div>
          </div>
        </template>
        <p v-else-if="!zeroAmountMessage" class="empty-tip">按这次试算，暂无能进一步降低应付金额的可领券。</p>

        <div v-if="!zeroAmountMessage" class="ai-panel">
          <div class="ai-panel-head">
            <div class="ai-panel-title">
              <span class="ai-badge">AI</span>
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

.option-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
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

.option-info p {
  margin: 4px 0 0;
  color: #6b7c92;
  font-size: 12.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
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

.empty-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  padding: 11px 13px;
  border-radius: 10px;
  background: #f8fafc;
  color: #7a8aa0;
  font-size: 12.5px;
  line-height: 1.6;
}

.empty-tip::before {
  content: '';
  flex: none;
  width: 6px;
  height: 6px;
  margin-top: 6px;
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

.ai-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: linear-gradient(135deg, #4aa3ff, #247be5);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.2px;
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

  .option-side {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .option-pay {
    align-items: flex-start;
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
