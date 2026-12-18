<template>
  <el-button class="ai-action" :disabled="disabled" @click="visible = true">
    <el-icon><Headset /></el-icon>转人工客服
  </el-button>
  <el-dialog
    v-model="visible"
    title="转人工客服"
    class="ai-dialog"
    width="min(580px, calc(100% - 32px))"
    append-to-body
    @close="reset"
  >
    <div class="handoff-controls">
      <template v-if="sessionId">
        <div>
          <strong>AI 对话摘要</strong>
          <div>只读取当前会话最近 5 轮已保存的消息。</div>
        </div>
        <el-button class="ai-action" :loading="loading" @click="generate">
          {{ loading ? '整理中…' : '生成摘要' }}
        </el-button>
      </template>
      <span v-else>当前还没有对话记录，可以直接填写问题。</span>
    </div>
    <p v-if="notice" class="ai-alert" role="status">{{ notice }}</p>
    <div class="draft-title">给客服的消息</div>
    <el-input
      v-model="draft"
      type="textarea"
      :autosize="{ minRows: 5, maxRows: 8 }"
      :maxlength="450"
      show-word-limit
      :disabled="loading"
      aria-label="要带给人工客服的摘要"
      placeholder="可以修改摘要，或直接填写希望客服核实的问题"
    />
    <p class="handoff-notice"><el-icon><InfoFilled /></el-icon>草稿不会自动发送，请在客服会话中确认后再发送。</p>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button class="ai-primary" type="primary" :disabled="loading || !draft.trim()" :loading="navigating" @click="openHumanChat">
        带上草稿
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { customerServiceApi } from '@/api/customerService'
import { useCustomerServiceStore } from '@/stores/customerService'
import { useUserStore } from '@/stores/user'

const props = defineProps({ disabled: Boolean, sessionId: [Number, String] })
const router = useRouter()
const userStore = useUserStore()
const csStore = useCustomerServiceStore()
const visible = ref(false)
const loading = ref(false)
const navigating = ref(false)
const draft = ref('')
const notice = ref('')
let requestVersion = 0

function reset() {
  requestVersion++
  draft.value = ''
  notice.value = ''
  loading.value = false
  navigating.value = false
}

async function generate() {
  if (loading.value || !props.sessionId) return
  const version = ++requestVersion
  const token = userStore.token
  loading.value = true
  notice.value = ''
  try {
    const { data } = await customerServiceApi.getHandoffDraft({ sessionId: props.sessionId })
    if (requestVersion === version && token === userStore.token) {
      draft.value = data.content || ''
      notice.value = data.notice || ''
    }
  } catch {
    if (requestVersion === version) notice.value = '暂时无法整理摘要，你可以手动填写问题。'
  } finally {
    if (requestVersion === version) loading.value = false
  }
}

async function openHumanChat() {
  if (navigating.value || !userStore.isLoggedIn) return
  const accountId = userStore.userInfo?.id
  const text = draft.value.trim()
  if (accountId == null || !text) return
  navigating.value = true
  csStore.handoffDraft = { accountId: String(accountId), text }
  try {
    const failed = await router.push({ name: 'CustomerService' })
    if (failed) throw failed
    visible.value = false
  } catch {
    csStore.handoffDraft = null
    notice.value = '暂时无法打开人工客服，请重试。'
  } finally {
    navigating.value = false
  }
}
</script>

<style scoped>
.handoff-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  background: var(--ai-soft);
  color: var(--ai-muted);
  padding: 14px 16px;
  border-radius: 10px;
  line-height: 1.7;
  font-size: 13px;
}
.handoff-controls strong, .draft-title { font-size: 15px; font-weight: 600; color: var(--ai-ink); }
.draft-title { margin: 20px 0 10px; }
.handoff-notice {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 12px 0 0;
  color: var(--ai-muted);
  font-size: 13px;
}
</style>
