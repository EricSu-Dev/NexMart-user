<template>
  <section class="recommend-panel" aria-label="从搜索结果挑选商品">
    <div class="recommend-header">
      <span v-if="!single && visibleIds.length > 3">从本页有货商品中选出最多 3 件</span>
      <el-button class="ai-action" :loading="loading" :disabled="disabled" @click="recommend">
        {{ buttonText }}
      </el-button>
    </div>
    <p v-if="!loading && notice" class="recommend-note" role="status">{{ notice }}</p>
    <div v-if="single && picks.length" class="match-info">
      <strong>匹配信息</strong>
      <span>{{ picks[0].facts.join(' · ') }}</span>
      <span v-if="picks[0].descriptionQuote">商品描述「{{ picks[0].descriptionQuote }}」</span>
    </div>
    <ul v-else-if="picks.length" class="recommend-list">
      <li v-for="pick in picks" :key="pick.productId">
        <RouterLink :to="{ name: 'ProductDetail', params: { id: pick.productId } }" class="recommend-pick">
          <div class="pick-heading">
            <strong>{{ pick.name }}</strong>
            <span class="pick-prices">
              <span class="pick-price">¥{{ pick.discountedPrice ?? pick.price }}</span>
              <span v-if="pick.discountedPrice != null && Number(pick.discountedPrice) < Number(pick.price)"
                class="pick-original-price">¥{{ pick.price }}</span>
            </span>
          </div>
          <p class="recommend-note">{{ pick.facts.join(' · ') }}</p>
          <p v-if="pick.descriptionQuote" class="recommend-note">商品描述「{{ pick.descriptionQuote }}」</p>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { searchApi } from '@/api/search'
import { aiSearchErrorMessage } from '@/utils/aiSearchError'

const props = defineProps({
  question: { type: String, required: true },
  filters: { type: Object, required: true },
  page: { type: Number, required: true },
  pageSize: { type: Number, required: true },
  visibleIds: { type: Array, required: true },
  disabled: Boolean
})

const loading = ref(false)
const notice = ref('')
const picks = ref([])
const single = computed(() => props.visibleIds.length === 1)
const buttonText = computed(() => {
  if (loading.value) return single.value ? '查询中…' : '挑选中…'
  if (single.value) return picks.value.length ? '刷新匹配信息' : '查看匹配信息'
  return picks.value.length ? '重新挑选' : 'AI 帮我挑'
})

async function recommend() {
  if (loading.value || props.disabled) return
  loading.value = true
  notice.value = ''
  try {
    const { question, filters, page, pageSize, visibleIds } = props
    const { data } = await searchApi.getAiRecommendations({ question, filters, page, pageSize, visibleIds })
    picks.value = data.picks
    notice.value = data.notice || (data.picks.length ? '' : '这页暂无合适的推荐，可以试试其他筛选条件。')
  } catch (err) {
    picks.value = []
    notice.value = aiSearchErrorMessage(err, 'recommend')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.recommend-panel { display: contents; }
.recommend-panel > :not(.recommend-header) { grid-column: 1 / -1; margin: 0; }
.match-info {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 12px 16px;
  background: var(--ai-soft);
  color: var(--ai-ink);
  font-size: 14px;
  line-height: 1.6;
  border-radius: 10px;
  overflow-wrap: anywhere;
}
.recommend-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  color: var(--ai-muted);
  font-size: 13px;
}
.recommend-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 238px), 1fr));
  gap: 10px;
  padding: 0;
  list-style: none;
}
.recommend-list li {
  display: flex;
}
.recommend-pick {
  background: #f8fbff;
  display: block;
  flex: 1;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  color: var(--el-text-color-primary);
  text-decoration: none;
}
.recommend-pick:hover {
  border-color: var(--el-color-primary);
}
.pick-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
  justify-content: space-between;
  overflow-wrap: anywhere;
}
.pick-price {
  color: var(--el-color-danger);
  white-space: nowrap;
}
.pick-prices { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 6px; }
.pick-original-price { text-decoration: line-through; color: var(--ai-muted); font-size: 12px; }
.recommend-note {
  margin: 7px 0 0;
  color: var(--ai-muted);
  line-height: 1.5;
  font-size: 13px;
  overflow-wrap: anywhere;
}

@media (max-width: 900px) {
  .recommend-header > span { display: none; }
}
</style>
