<template>
  <el-button class="ai-action" @click="visible = true"><el-icon><MagicStick /></el-icon>AI 找商品</el-button>
  <el-dialog
    class="ai-dialog"
    append-to-body
    v-model="visible"
    :title="isHistory ? '从浏览记录找商品' : '从收藏找商品'"
    width="min(600px, 92vw)"
    @close="reset"
  >
    <form class="find-form" @submit.prevent="search">
      <el-input
        v-model="question"
        :placeholder="isHistory ? '例如：帮我找昨天看过的耳机' : '例如：帮我找上周收藏的键盘'"
        aria-label="输入商品关键词或时间线索"
        maxlength="200"
      />
      <el-button class="ai-primary" native-type="submit" type="primary" :loading="loading" :disabled="!question.trim()">
        {{ loading ? '查找中…' : '查找' }}
      </el-button>
    </form>
    <p class="find-note">
      {{ isHistory
        ? '可用一句话描述时间和商品，例如「昨天看过的耳机」；只输入关键词时，效果与上方搜索框一致。'
        : '可用一句话描述时间和商品，例如「上周收藏的键盘」；只输入关键词时，效果与上方搜索框一致。' }}
    </p>
    <p v-if="error" class="find-error" role="alert">{{ error }}</p>
    <div v-if="result" class="find-results" aria-live="polite">
      <p class="find-note">{{ filterSummary }}</p>
      <el-empty v-if="!result.items.length" :image-size="72" description="没有匹配的商品，可以换个关键词或日期再试" />
      <template v-else>
        <p v-if="result.total > result.items.length" class="find-note">
          共 {{ result.total }} 条匹配，展示最近的 {{ result.items.length }} 条。
        </p>
        <ul class="find-list">
          <li v-for="item in result.items" :key="item.productId">
            <RouterLink :to="{ name: 'ProductDetail', params: { id: item.productId } }" class="find-item" @click="visible = false">
              <el-image :src="item.coverUrl" class="find-image" fit="cover" />
              <span class="find-details">
                <strong>{{ item.name }}</strong>
                <span class="find-note">{{ isHistory ? '最后浏览' : '收藏于' }} {{ formatDate(item.recordedAt) }}</span>
              </span>
              <span class="find-price">¥{{ item.discountedPrice ?? item.price }}</span>
            </RouterLink>
          </li>
        </ul>
      </template>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import dayjs from 'dayjs'
import { searchApi } from '@/api/search'

const props = defineProps({ source: { type: String, required: true } })
const isHistory = computed(() => props.source === 'HISTORY')
const visible = ref(false)
const question = ref('')
const loading = ref(false)
const result = ref(null)
const error = ref('')
let requestId = 0

const filterSummary = computed(() => {
  const { keyword, fromDate, throughDate } = result.value.filters
  const date = fromDate === throughDate ? fromDate
    : fromDate && throughDate ? `${fromDate} 至 ${throughDate}`
      : fromDate ? `${fromDate} 起` : `截至 ${throughDate}`
  return [keyword && `关键词「${keyword}」`, (fromDate || throughDate) && date].filter(Boolean).join(' · ')
})

const formatDate = value => value ? dayjs(value).format('YYYY-MM-DD HH:mm') : ''

function reset() {
  requestId++
  question.value = ''
  loading.value = false
  error.value = ''
  result.value = null
}

async function search() {
  const query = question.value.trim()
  if (!query || loading.value) return
  const id = ++requestId
  loading.value = true
  error.value = ''
  result.value = null
  try {
    const response = await searchApi.findPersonalProduct(props.source, query)
    if (requestId === id) result.value = response.data
  } catch (cause) {
    if (requestId === id) {
      error.value = cause.response?.data?.msg || (cause.response || cause.code
        ? '查找失败，请稍后重试。' : cause.message)
    }
  } finally {
    if (requestId === id) loading.value = false
  }
}
</script>

<style scoped>
.find-form,
.find-item {
  display: flex;
  align-items: center;
  gap: 12px;
}
.find-note {
  color: var(--ai-muted);
  font-size: 13px;
}
.find-results {
  margin-top: 14px;
}
.find-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: min(48vh, 380px);
  overflow-y: auto;
}
.find-item {
  padding: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  color: var(--el-text-color-primary);
  text-decoration: none;
}
.find-item:hover {
  border-color: var(--el-color-primary-light-5);
}
.find-image {
  flex: 0 0 48px;
  height: 48px;
  border-radius: 6px;
}
.find-details {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.find-price {
  color: var(--el-color-danger);
  white-space: nowrap;
}
</style>
