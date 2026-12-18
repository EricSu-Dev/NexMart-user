<template>
  <el-dialog
    class="ai-dialog"
    v-model="visible"
    title="AI 积分助手"
    width="min(620px, calc(100% - 32px))"
    append-to-body
    @close="reset"
  >
    <template #header="{ titleId, titleClass }">
      <div class="points-heading">
        <span :id="titleId" :class="titleClass">AI 积分助手</span>
        <span v-if="advice" class="points-balance">可用积分 <strong>{{ advice.balance }}</strong></span>
      </div>
    </template>
    <form class="points-question" @submit.prevent="ask">
      <el-input
        v-model="question"
        placeholder="例如：换一张 10 元券还差多少积分？"
        aria-label="积分兑换问题"
        maxlength="200"
        clearable
        @clear="showAvailable"
      />
      <el-button class="ai-primary" type="primary" native-type="submit" :loading="loading" :disabled="!question.trim()">
        提问
      </el-button>
    </form>

    <p v-if="loading" class="points-muted" role="status">正在查询兑换条件…</p>
    <p v-else-if="failed" class="points-muted" role="alert">兑换条件暂时查询失败，请重试。</p>
    <div v-else-if="advice" aria-live="polite">
      <p v-if="advice.notice" class="points-muted">{{ advice.notice }}</p>
      <ul v-if="advice.options.length" class="points-options">
        <li v-for="option in advice.options" :key="option.itemId" class="points-option">
          <div class="points-option-heading">
            <strong>{{ option.couponName }}</strong>
            <el-tag v-if="option.redeemable" type="success" size="small">当前可兑换</el-tag>
          </div>
          <div class="points-muted">
            需 {{ option.pointsCost }} 积分
            <span v-if="option.missingPoints > 0">，还差 {{ option.missingPoints }} 积分</span>
          </div>
          <div v-if="option.couponBlocker" class="points-muted">
            {{ option.couponBlocker }}
            <span v-if="option.couponBlocker === '尚未开始兑换' && option.receiveStart">
              ，{{ formatDate(option.receiveStart) }} 开放
            </span>
          </div>
        </li>
      </ul>
      <el-empty v-else-if="!advice.notice" :image-size="64" description="暂无符合条件的兑换建议" />
    </div>
  </el-dialog>
</template>

<script setup>
import { ref } from 'vue'
import dayjs from 'dayjs'
import { pointsApi } from '@/api/points'

const visible = ref(false)
const question = ref('')
const loading = ref(false)
const failed = ref(false)
const advice = ref(null)
let requestVersion = 0

const formatDate = value => dayjs(value).format('YYYY-MM-DD HH:mm')

function reset() {
  requestVersion++
  question.value = ''
  advice.value = null
  failed.value = false
  loading.value = false
}

async function loadAdvice(request) {
  const version = ++requestVersion
  loading.value = true
  failed.value = false
  try {
    const { data } = await pointsApi.getMallAdvice(request)
    if (requestVersion === version) advice.value = data
  } catch {
    if (requestVersion === version) failed.value = true
  } finally {
    if (requestVersion === version) loading.value = false
  }
}

function open(itemId = null) {
  reset()
  visible.value = true
  loadAdvice(itemId ? { itemId } : {})
}

function showAvailable() {
  question.value = ''
  loadAdvice({})
}

function ask() {
  const text = question.value.trim()
  if (text && !loading.value) loadAdvice({ question: text })
}

defineExpose({ open })
</script>

<style scoped>
.points-question {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}
.points-heading {
  display: flex;
  align-items: center;
  gap: 16px;
}
.points-balance {
  padding-left: 16px;
  border-left: 1px solid var(--ai-line);
  color: var(--ai-muted);
  font-size: 14px;
}
.points-balance strong {
  color: var(--ai-blue);
  font-size: 16px;
  margin-left: 3px;
}
.points-options {
  display: grid;
  gap: 8px;
  max-height: min(44vh, 340px);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
.points-option {
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}
.points-option-heading {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}
.points-muted {
  color: var(--ai-muted);
}
p.points-muted { margin: 0 0 10px; line-height: 1.6; }
p.points-muted:last-child { margin-bottom: 0; }
</style>

