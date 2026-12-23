<template>
  <div class="ai-assistant-container">
    <aside class="session-sidebar" aria-label="AI 对话">
      <el-button class="new-session ai-primary" type="primary" :icon="Plus" :disabled="workspaceBusy" @click="startNewConversation()">
        新建对话
      </el-button>
      <h2>最近对话 <span v-if="sessions.length">{{ sessions.length }}</span></h2>
      <nav v-if="sessions.length" class="session-list" aria-label="最近对话">
        <el-dropdown v-for="session in sessions" :key="session.id" class="session-dropdown"
          trigger="contextmenu" :trigger-keys="['ContextMenu']" placement="bottom-start" :disabled="workspaceBusy"
          @command="handleSessionCommand(session, $event)">
          <button type="button" class="session-button" :aria-current="activeSessionId === session.id ? 'true' : undefined"
            :disabled="workspaceBusy" :title="session.title" @click="openConversation(session)">
            <el-icon><ChatLineRound /></el-icon>
            <span class="session-name">{{ session.title || '新对话' }}</span>
            <span v-if="sessionKinds[session.contextType]" class="session-kind">{{ sessionKinds[session.contextType] }}</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="rename" :icon="EditPen">重命名</el-dropdown-item>
              <el-dropdown-item command="delete" :icon="Delete" divided>删除</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </nav>
      <p v-if="sessionsFailed" class="session-status ai-alert" role="alert">
        对话列表加载失败
        <el-button link type="primary" @click="refreshSessions">重试加载</el-button>
      </p>
      <p v-else-if="!sessions.length" class="session-status" role="status">
        {{ sessionLoading ? '正在加载最近对话…' : '暂无对话，发送消息后会保存在这里。' }}
      </p>
    </aside>
    <section class="chat-panel" aria-label="当前对话">
      <!-- 顶部标题栏 -->
      <header class="chat-header">
        <div class="header-content">
          <AiMark />
          <div class="header-titles">
            <strong>AI 导购助手</strong>
            <div class="session-name" :title="activeTitle">{{ activeTitle }}</div>
          </div>
        </div>
        <div class="chat-header-actions">
          <el-dropdown v-if="activeSession" class="mobile-session-actions" trigger="click" :disabled="workspaceBusy"
            @command="handleSessionCommand(activeSession, $event)">
            <el-button text :icon="MoreFilled" :disabled="workspaceBusy" aria-label="管理当前对话" />
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="rename" :icon="EditPen">重命名</el-dropdown-item>
                <el-dropdown-item command="delete" :icon="Delete" divided>删除</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <AiHandoffDialog :key="activeSessionId ?? 'draft'" :disabled="workspaceBusy" :session-id="activeSessionId" />
        </div>
      </header>

      <!-- 消息滚动区 -->
      <div class="chat-messages" ref="messageListRef" role="log" aria-label="聊天记录" :aria-busy="sessionLoading">
        <div v-if="sessionLoading" class="session-loading" role="status">
          <el-icon class="is-loading"><Loading /></el-icon> 正在加载对话…
        </div>
        <div v-else-if="messages.length === 0" class="welcome-section">
          <AiMark class="welcome-mark" />
          <h3>你好，我是 Nex</h3>
          <p>{{ chatContext ? '已关联' + contextTypeLabel + '，可以直接提问。' : '选商品、查订单、了解优惠，都可以问我。' }}</p>
          <div class="prompt-list" aria-label="示例问题">
            <button v-for="question in promptExamples" :key="question" type="button"
              :disabled="workspaceBusy || contextUnavailable" @click="inputText = question">
              {{ question }} <el-icon><TopRight /></el-icon>
            </button>
          </div>
        </div>

        <div
          v-for="(msg, index) in messages"
          :key="index"
          :class="['message-item', msg.role === 'user' ? 'user-message' : 'ai-message']"
        >
          <div class="avatar-wrap">
            <AiMark v-if="msg.role === 'ai'" />
            <el-avatar v-else :size="36" :src="userStore.userInfo?.avatarUrl" class="user-avatar">
              {{ userStore.userInfo?.username?.charAt(0)?.toUpperCase() || 'U' }}
            </el-avatar>
          </div>
          <div class="bubble-content">
            <details v-if="msg.toolCalls?.size" class="tool-progress" open>
              <summary>
                工具调用
                <span v-for="(count, state) in countToolStates(msg.toolCalls)" :key="state" :class="'tool-' + state">
                  {{ count }} 项{{ toolStateLabels[state] }}
                </span>
              </summary>
              <ul>
                <li v-for="call in msg.toolCalls.values()" :key="call.callId">
                  <span>{{ call.label }}</span>
                  <span :class="'tool-' + call.status">{{ toolStateLabels[call.status] }}</span>
                </li>
              </ul>
            </details>
            <div v-if="msg.content || msg.role === 'user'" class="bubble">
              <AiReplyMarkdown v-if="msg.role === 'ai'" :content="msg.content" />
              <div v-else class="text-inner">{{ msg.content }}</div>
            </div>
          </div>
        </div>

        <!-- 正在输入提示 -->
        <div v-if="isTyping" class="message-item ai-message typing-indicator">
          <div class="avatar-wrap">
            <AiMark />
          </div>
          <div class="bubble-content">
            <div class="bubble">
              <div class="typing-dots" role="status" aria-label="Nex 正在回复">
                <span></span><span></span><span></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer class="chat-footer">
        <div class="chat-context" aria-live="polite">
          <AiContextPicker :disabled="workspaceBusy" @select="selectContext" />
          <span v-if="!chatContext" class="context-hint">可关联浏览过的商品或我的订单</span>
          <template v-else>
            <div class="chat-context-caption">
              <span v-if="contextLoading">正在读取{{ contextTypeLabel }}信息</span>
              <template v-else-if="contextLabel">
                <span>{{ contextTypeLabel }}</span>
                <RouterLink :title="contextLabel" :to="{ name: chatContext.routeName, params: { id: chatContext.id } }">
                  {{ contextLabel }}
                </RouterLink>
              </template>
              <span v-else class="context-error">{{ contextTypeLabel }}资料暂不可用，请更换或取消关联</span>
            </div>
            <div class="chat-context-actions">
              <el-button v-if="chatContext.type === 'order' && contextLabel" link type="primary" :disabled="workspaceBusy"
                @click="handleSend('这单的收货地址是什么？')">查看收货地址</el-button>
              <el-button link type="info" :disabled="workspaceBusy" @click="removeContext"><el-icon><Close /></el-icon>取消关联</el-button>
            </div>
          </template>
        </div>

        <!-- 底部输入框区 -->
        <div class="input-area">
          <el-input
            v-model="inputText"
            :placeholder="inputPlaceholder"
            maxlength="500"
            :disabled="workspaceBusy"
            @keydown.enter="handleEnter"
            resize="none"
            type="textarea"
            aria-label="输入问题"
            :autosize="{ minRows: 2, maxRows: 4 }"
            class="custom-input"
          />
          <div class="input-tools">
            <span v-if="!isSending || !messages.at(-1)?.toolCalls?.size" class="send-hint">{{ isSending ? 'Nex 正在回复…' : '按 Enter 发送' }}</span>
            <span>{{ inputText.length }} / 500</span>
            <el-button v-if="streaming" class="send-btn" @click="activeController?.abort()">停止生成</el-button>
            <el-button v-else type="primary" :icon="Promotion" :loading="isSending"
              :disabled="!inputText.trim() || workspaceBusy || contextUnavailable"
              @click="handleSend()" class="send-btn ai-primary">
              {{ isSending ? '回复中' : '发送' }}
            </el-button>
          </div>
        </div>
      </footer>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChatLineRound, Promotion, Delete, EditPen, MoreFilled, Plus } from '@element-plus/icons-vue'
import AiReplyMarkdown from '@/components/AiReplyMarkdown.vue'
import { useUserStore } from '@/stores/user'
import { ElMessage, ElMessageBox } from 'element-plus'
import request from '@/utils/request'
import { createChatSseParser, parseToolStatus } from '@/utils/chatSse'
import { productApi } from '@/api/product'
import { orderApi } from '@/api/order'
import AiHandoffDialog from '@/components/AiHandoffDialog.vue'
import AiContextPicker from '@/components/AiContextPicker.vue'
import AiMark from '@/components/AiMark.vue'

const router = useRouter()
const userStore = useUserStore()
const route = useRoute()
const contextLabel = ref('')
const contextLoading = ref(false)
const contextTypes = [
  {
    type: 'refund',
    queryKey: 'refundId',
    routeName: 'ReturnDetail',
    label: '退款',
    placeholder: '试试问：这笔退款到哪一步了？',
    async loadLabel(id) {
      const { data } = await orderApi.getReturnDetail(id)
      if (!data) return ''
      return data.orderItemVO?.productName ? ['#' + id, data.orderItemVO.productName].join(' · ') : '#' + id
    }
  },
  {
    type: 'order',
    queryKey: 'orderId',
    routeName: 'OrderDetail',
    label: '订单',
    placeholder: '试试问：这单发货了吗？',
    async loadLabel(id) {
      const { data } = await orderApi.getDetail(id)
      return data ? data.orderNo || String(id) : ''
    }
  },
  {
    type: 'product',
    queryKey: 'productId',
    routeName: 'ProductDetail',
    label: '商品',
    placeholder: '试试问：这款还有哪些规格？',
    async loadLabel(id) {
      const { data } = await productApi.getDetail(id)
      return data?.status === 1 || data?.status === 2 ? data.name || String(id) : ''
    }
  }
]
const sessions = ref([])
const activeSessionId = ref(null)
const sessionKinds = Object.fromEntries(contextTypes.map(item => [item.type.toUpperCase(), item.label]))
const activeSession = computed(() => sessions.value.find(item => item.id === activeSessionId.value))
const activeTitle = computed(() => activeSession.value?.title || '新对话')
const sessionLoading = ref(true)
const sessionsFailed = ref(false)
const isSending = ref(false)
const workspaceBusy = computed(() => isSending.value || sessionLoading.value)
const chatContext = ref(null)
const prompts = {
  product: ['这款还有哪些规格？', '现在有什么优惠？'],
  order: ['这单发货了吗？', '这单用了哪些优惠？'],
  refund: ['这笔退款到哪一步了？', '退款一般多久到账？'],
  general: ['我有哪些可用的优惠券？', '积分可以怎么用？', '如何申请退货？']
}
const promptExamples = computed(() => prompts[chatContext.value?.type] || prompts.general)
const routeContext = computed(() => {
  for (const context of contextTypes) {
    const id = readContextId(route.query[context.queryKey])
    if (id) return { ...context, id }
  }
  return null
})
const contextUnavailable = computed(() => Boolean(chatContext.value && !contextLabel.value))
const contextTypeLabel = computed(() => chatContext.value?.label)
const inputPlaceholder = computed(() => contextLabel.value ? chatContext.value?.placeholder : '输入您的问题...')

function readContextId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) ? id : null
}

watch(chatContext, async (context, previousContext, onCleanup) => {
  contextLabel.value = ''
  contextLoading.value = Boolean(context)
  if (!context) return

  let stale = false
  onCleanup(() => { stale = true })
  try {
    const label = await context.loadLabel(context.id)
    if (!stale) contextLabel.value = label
  } catch {
    // Keep the fallback in the context bar.
  } finally {
    if (!stale) contextLoading.value = false
  }
}, { immediate: true })

function selectContext(type, id) {
  const context = contextTypes.find(item => item.type === type)
  const parsedId = readContextId(String(id))
  if (context && parsedId) changeContext({ ...context, id: parsedId })
}

const removeContext = () => changeContext(null)
const inputText = ref('')
const isTyping = ref(false)
const streaming = ref(false)
const messages = ref([])
const messageListRef = ref(null)
const toolStateLabels = { running: '进行中', success: '完成', error: '失败', interrupted: '未完成' }

function countToolStates(toolCalls) {
  const counts = {}
  for (const { status } of toolCalls.values()) counts[status] = (counts[status] || 0) + 1
  return counts
}
let activeController = null
let historyVersion = 0
let mounted = false
let historyLoaded = false
let lastKnownHistoryId = 0

const scrollToBottom = async () => {
  await nextTick()
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight
  }
}

const showHistory = async (items, recoveredToolCalls) => {
  const ordered = [...items].sort((a, b) => Number(a.id) - Number(b.id))
  lastKnownHistoryId = ordered.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0)
  messages.value = ordered.map(item => ({
    role: item.role === 2 ? 'ai' : 'user',
    content: (item.content || '').replace(/\[DONE\]/g, '')
  }))
  if (recoveredToolCalls?.size) messages.value.at(-1).toolCalls = recoveredToolCalls
  await scrollToBottom()
}

const fetchSavedHistory = async (sessionId, timeoutMs = 5000) => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch('/api/ai/chat/history?sessionId=' + encodeURIComponent(sessionId), {
      headers: { Authorization: `Bearer ${userStore.token}` },
      signal: controller.signal
    })
    if (!response.ok) return null
    const result = await response.json()
    return result.code === 200 && Array.isArray(result.data)
      ? result.data.sort((a, b) => Number(a.id) - Number(b.id)) : null
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
  }
}

const recoverSavedReply = async (sessionId, question, previousId, version, toolCalls) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!mounted || historyVersion !== version) return false
    const items = await fetchSavedHistory(sessionId)
    if (items?.length >= 2) {
      const [savedQuestion, savedAnswer] = items.slice(-2)
      if (savedQuestion.role === 1 && savedQuestion.content === question &&
          savedAnswer.role === 2 && Number(savedQuestion.id) > previousId) {
        if (!mounted || historyVersion !== version) return false
        await showHistory(items, toolCalls)
        return true
      }
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 750))
  }
  return false
}

function handleSessionCommand(session, command) {
  if (workspaceBusy.value) return
  if (command === 'rename') renameConversation(session)
  if (command === 'delete') deleteConversation(session)
}

async function renameConversation(session) {
  let title
  try {
    const { value } = await ElMessageBox.prompt('输入新的对话名称。', '重命名对话', {
      inputValue: session.title,
      inputValidator: value => {
        const text = value?.trim()
        return Boolean(text && text.length <= 80) || '请输入 1 到 80 字的对话名称'
      },
      confirmButtonText: '保存',
      cancelButtonText: '取消'
    })
    title = value.trim()
  } catch {
    return
  }
  if (!mounted || workspaceBusy.value || title === session.title) return
  sessionLoading.value = true
  try {
    const { data } = await request.patch('/ai/chat/sessions/' + session.id + '/title', { title })
    if (!mounted) return
    sessions.value = sessions.value.map(item => item.id === session.id ? data : item)
    ElMessage.success('对话已重命名')
  } catch {
    // 请求层会显示失败原因。
  } finally {
    sessionLoading.value = false
  }
}

async function deleteConversation(session) {
  try {
    await ElMessageBox.confirm('确认删除「' + session.title + '」及其聊天记录？此操作不可撤销。', '删除对话', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger',
      type: 'warning'
    })
  } catch {
    return
  }
  if (!mounted || workspaceBusy.value) return
  sessionLoading.value = true
  const deletingCurrent = session.id === activeSessionId.value
  try {
    await request.delete('/ai/chat/history', { params: { sessionId: session.id } })
    if (!mounted) return
    sessions.value = sessions.value.filter(item => item.id !== session.id)
    if (deletingCurrent) {
      resetConversation()
      clearContextLink()
    }
    ElMessage.success('对话已删除')
  } catch {
    // 请求层会显示失败原因。
  } finally {
    sessionLoading.value = false
  }
}

function handleEnter(event) {
  // 输入法确认候选词时，回车由输入法处理。
  if (event.isComposing || event.keyCode === 229 || event.shiftKey) return
  event.preventDefault()
  handleSend()
}

const handleSend = async (suggestedQuestion) => {
  const text = (suggestedQuestion ?? inputText.value).trim()
  if (!text || workspaceBusy.value || contextUnavailable.value) return
  if (!userStore.isLoggedIn) {
    router.push({ name: 'Login', query: { redirect: route.fullPath } })
    return
  }

  isSending.value = true
  let sessionId = activeSessionId.value
  if (!sessionId) {
    try {
      const { data } = await request.post('/ai/chat/sessions', contextPayload(chatContext.value))
      if (!mounted) return
      sessionId = data.id
      activeSessionId.value = sessionId
      setRecentSession(data)
      clearContextLink()
    } catch {
      isSending.value = false
      return
    }
  }
  const payload = { message: text, sessionId }
  const version = ++historyVersion
  const previousHistoryId = lastKnownHistoryId
  const canRecover = historyLoaded
  messages.value.push({ role: 'user', content: text })
  if (suggestedQuestion === undefined) inputText.value = ''
  isTyping.value = true
  await scrollToBottom()
  if (!mounted) return

  const controller = new AbortController()
  activeController = controller
  streaming.value = true
  let timeoutId = null
  let timedOut = false
  let aiMsgIndex = -1
  let completed = false
  let streamStarted = false
  let reader
  const toolCalls = ref(new Map())
  const isCurrent = () => mounted && historyVersion === version && activeController === controller
  const resetTimeout = (delay = 45000) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, delay)
  }

  const ensureReply = () => {
    if (aiMsgIndex === -1) {
      isTyping.value = false
      aiMsgIndex = messages.value.length
      messages.value.push({ role: 'ai', content: '', toolCalls: toolCalls.value })
    }
    return messages.value[aiMsgIndex]
  }

  const settleToolCalls = () => {
    for (const call of toolCalls.value.values()) {
      if (call.status === 'running') call.status = 'interrupted'
    }
  }

  const closeReader = () => {
    if (!reader) return
    reader.cancel().catch(() => {})
    reader.releaseLock()
    reader = undefined
  }

  const processEvent = ({ type, data: raw }) => {
    if (type === 'tool_status') {
      const call = parseToolStatus(raw)
      if (!call) return false
      const previous = toolCalls.value.get(call.callId)
      if (previous && (previous.status !== 'running' || call.status === 'running')) return false
      toolCalls.value.set(call.callId, call)
      ensureReply()
      resetTimeout()
      scrollToBottom()
      return false
    }
    if (type !== 'message') return false
    let content = raw
    try {
      const decoded = JSON.parse(raw)
      if (typeof decoded === 'string') content = decoded
    } catch {
      // Allow plain SSE text during a rolling backend update.
    }
    if (content === '[DONE]') return true
    if (content === '[ERROR]') throw new Error('AI 回复中断，请重试')
    if (!content) return false
    ensureReply().content += content
    resetTimeout()
    scrollToBottom()
    return false
  }

  try {
    resetTimeout(30000)
    const response = await fetch('/api/ai/chat?toolStatus=true', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userStore.token}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
    if (response.status === 401) {
      userStore.logout()
      router.push({ name: 'Login', query: { redirect: route.fullPath } })
      throw new Error('登录已过期，请重新登录')
    }
    if (response.status === 429) throw new Error('提问过于频繁，请稍后再试')
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
      throw new Error('AI 服务暂时不可用，请稍后重试')
    }
    streamStarted = true

    reader = response.body.getReader()
    const decoder = new TextDecoder()
    const push = createChatSseParser()
    while (true) {
      const { done, value } = await reader.read()
      controller.signal.throwIfAborted()
      if (!isCurrent()) return
      for (const event of push(decoder.decode(value, { stream: !done }))) {
        if (processEvent(event)) {
          completed = true
          break
        }
      }
      if (completed || done) break
    }
    if (!completed) throw new Error('AI 回复中断，请重试')
    closeReader()
    settleToolCalls()
    isTyping.value = false
    streaming.value = false
    clearTimeout(timeoutId)
    const savedHistory = await fetchSavedHistory(sessionId, 3000)
    if (!isCurrent()) return
    historyLoaded = Array.isArray(savedHistory)
    if (historyLoaded) {
      lastKnownHistoryId = savedHistory.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0)
    }
    if (mounted) await refreshSessions()
  } catch (error) {
    closeReader()
    if (isCurrent()) {
      settleToolCalls()
      clearTimeout(timeoutId)
      isTyping.value = false
      streaming.value = false
    }
    if (isCurrent() && (!controller.signal.aborted || timedOut)) {
      const recovered = streamStarted && canRecover &&
        await recoverSavedReply(sessionId, text, previousHistoryId, version, toolCalls.value)
      if (!isCurrent()) return
      if (recovered) await refreshSessions()
      if (!recovered) {
        ElMessage.error(timedOut ? 'AI 响应超时，请重试' : error.message || '获取 AI 回复失败')
        if (!messages.value[aiMsgIndex]?.content) {
          ensureReply().content = '抱歉，本次回复失败，请稍后重试。'
        } else if (!messages.value[aiMsgIndex].content.includes('[回复中断或历史保存失败')) {
          messages.value[aiMsgIndex].content += '\n\n[回复中断，请重试]'
        }
      }
    }
  } finally {
    clearTimeout(timeoutId)
    closeReader()
    if (isCurrent()) {
      activeController = null
      isTyping.value = false
      streaming.value = false
      isSending.value = false
      await scrollToBottom()
    }
  }
}

function resetConversation(sessionId = null, context = null) {
  historyVersion++
  activeController?.abort()
  activeController = null
  isSending.value = false
  isTyping.value = false
  streaming.value = false
  activeSessionId.value = sessionId
  chatContext.value = context
  inputText.value = ''
  messages.value = []
  lastKnownHistoryId = 0
  historyLoaded = true
}

function clearContextLink() {
  if (routeContext.value) router.replace({ name: 'AIAssistant' })
}

function startNewConversation(context = null) {
  if (workspaceBusy.value) return
  resetConversation(null, context)
  if (!context) clearContextLink()
}

function contextFromSession(session) {
  const type = contextTypes.find(item => item.type.toUpperCase() === session.contextType)
  return type && session.contextId ? { ...type, id: session.contextId } : null
}

function contextPayload(context) {
  return context ? { contextType: context.type.toUpperCase(), contextId: context.id } : {}
}

function setRecentSession(session) {
  sessions.value = [session, ...sessions.value.filter(item => item.id !== session.id)].slice(0, 50)
}

async function refreshSessions() {
  try {
    const { data } = await request.get('/ai/chat/sessions')
    if (mounted) {
      sessions.value = data
      const session = data.find(item => item.id === activeSessionId.value)
      if (session) {
        const context = contextFromSession(session)
        if (context?.type !== chatContext.value?.type || context?.id !== chatContext.value?.id) {
          chatContext.value = context
        }
      }
    }
    sessionsFailed.value = false
  } catch {
    sessionsFailed.value = true
  }
}

async function changeContext(context) {
  if (workspaceBusy.value) return
  const sessionId = activeSessionId.value
  if (!sessionId) {
    chatContext.value = context
    return
  }
  sessionLoading.value = true
  try {
    const { data } = await request.patch('/ai/chat/sessions/' + sessionId + '/context', contextPayload(context))
    if (!mounted) return
    setRecentSession(data)
    chatContext.value = contextFromSession(data)
  } catch {
    // 请求层会显示失败原因。
  } finally {
    sessionLoading.value = false
  }
}

async function openConversation(session) {
  if (workspaceBusy.value || activeSessionId.value === session.id) return
  sessionLoading.value = true
  try {
    const { data } = await request.get('/ai/chat/history', { params: { sessionId: session.id } })
    if (!mounted) return
    resetConversation(session.id, contextFromSession(session))
    clearContextLink()
    await showHistory(data)
  } catch {
    // 请求失败时保留当前对话。
  } finally {
    sessionLoading.value = false
  }
}

watch(routeContext, (context) => {
  if (context) startNewConversation(context)
})

onMounted(async () => {
  mounted = true
  await refreshSessions()
  if (!mounted) return
  sessionLoading.value = false
  if (routeContext.value) {
    startNewConversation(routeContext.value)
  } else if (sessions.value.length) {
    await openConversation(sessions.value[0])
  } else {
    resetConversation()
  }
})
onUnmounted(() => {
  mounted = false
  activeController?.abort()
})
</script>

<style scoped>
.ai-assistant-container {
  display: flex;
  max-width: 1200px;
  height: calc(100dvh - var(--nav-height) - var(--notice-height) - 42px);
  min-height: 420px;
  margin: 0 auto;
  box-sizing: border-box;
  border: 1px solid var(--ai-line);
  border-radius: 16px;
  overflow: hidden;
  background: white;
  color: var(--ai-ink);
  box-shadow: 0 8px 28px #183f6d0a;
}
.session-sidebar, .chat-panel, .session-list, .chat-messages {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.session-sidebar {
  flex: 0 0 clamp(238px, 21vw, 282px);
  box-sizing: border-box;
  padding: 20px 14px;
  background: #f8fbff;
  border-right: 1px solid var(--ai-line);
}
.new-session { height: 40px; margin-inline: 4px; font-size: 15px; }
.session-sidebar h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 26px 10px 12px;
  font-size: 13px;
  color: var(--ai-muted);
}
.session-sidebar h2 span, .session-kind {
  color: var(--ai-muted);
  background: #ebf1f8;
  padding: 2px 6px;
  font-size: 12px;
  border-radius: 5px;
  font-weight: 400;
  flex: none;
}
.session-list, .chat-messages { overflow-y: auto; scrollbar-width: thin; overscroll-behavior: contain; }
.session-list { gap: 5px; }
.session-dropdown { display: flex; flex: none; min-width: 0; }
.session-button {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  flex: none;
  gap: 9px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 9px;
  padding: 12px 10px;
  font: inherit;
  font-size: 14px;
  color: #42556d;
  cursor: pointer;
  text-align: left;
}
.session-button .el-icon { font-size: 17px; color: #778ca6; }
.session-name, .chat-context-caption a { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.session-kind { margin-left: auto; }
.session-button:enabled:hover { background: #edf4fd; }
.session-button:focus-visible, .prompt-list button:focus-visible { outline: 2px solid var(--ai-blue); outline-offset: -2px; }
.session-button[aria-current="true"] {
  color: #105ebc;
  background: #e3f0ff;
  font-weight: 600;
  border-color: #cde3ff;
}
.session-button[aria-current="true"] .el-icon { color: var(--ai-blue); }
.session-button[aria-current="true"] .session-kind { background: #ffffffbd; color: #176aca; }
.session-button:disabled { cursor: default; }
.session-status { font-size: 13px; margin: 6px 10px; line-height: 1.7; }
.session-status:not(.ai-alert) { color: var(--ai-muted); }
.chat-panel { flex: 1; }
.chat-header, .header-content, .chat-header-actions, .input-tools,
.chat-context, .chat-context-caption, .chat-context-actions, .session-loading {
  display: flex;
  align-items: center;
  gap: 12px;
}
.chat-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 16px 26px;
  border-bottom: 1px solid var(--ai-line);
}
.header-content { grid-column: 2; justify-content: center; }
.chat-header-actions { grid-column: 3; justify-self: end; }
.header-content, .header-titles { min-width: 0; }
.header-titles strong { font-size: 18px; }
.header-titles strong span { font-size: 14px; margin-left: 4px; color: #176aca; }
.header-titles .session-name { font-size: 13px; margin-top: 4px; color: var(--ai-muted); }
.chat-header-actions, .chat-context-actions { flex: none; }
.chat-messages {
  flex: 1;
  position: relative;
  padding: 26px;
  gap: 24px;
  background: linear-gradient(180deg, #f7faff, #fbfdff);
}
.session-loading { margin: auto; color: var(--ai-muted); font-size: 14px; }
.session-loading .el-icon { color: var(--ai-blue); font-size: 20px; }
.welcome-section { text-align: center; margin: auto; }
.welcome-section .welcome-mark { width: 64px; height: 64px; filter: drop-shadow(0 7px 10px #247be525); }
.welcome-section h3 { font-size: 24px; margin: 14px 0 8px; }
.welcome-section p { color: var(--ai-muted); font-size: 15px; margin: 0; }
.prompt-list { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 24px; }
.prompt-list button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font: inherit;
  font-size: 14px;
  color: #355477;
  background: white;
  border: 1px solid var(--ai-line);
  border-radius: 10px;
  padding: 11px 12px;
  cursor: pointer;
}
.prompt-list button:enabled:hover { border-color: #92bffa; color: var(--ai-blue); }
.prompt-list button:disabled { opacity: .55; cursor: default; }
.prompt-list .el-icon { color: var(--ai-blue); }
.message-item { display: flex; align-items: flex-start; gap: 12px; flex: none; }
.user-message { flex-direction: row-reverse; }
.user-avatar { background: #dceaff; color: #175cab; font-weight: 600; }
.bubble-content { min-width: 0; max-width: 78%; }
.tool-progress {
  box-sizing: border-box;
  width: fit-content;
  min-width: min(220px, 100%);
  max-width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--ai-line);
  border-radius: 8px;
  background: var(--ai-soft);
  color: var(--ai-ink);
  font-size: 12px;
  line-height: 1.5;
  user-select: none;
}
.tool-progress + .bubble { margin-top: 6px; }
.tool-progress summary { cursor: pointer; font-weight: 600; }
.tool-progress summary span { display: inline-block; margin-inline-start: 7px; font-weight: 400; }
.tool-progress ul { list-style: none; margin: 4px 0 0; padding: 4px 0 0; border-top: 1px solid var(--ai-line); }
.tool-progress li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding-block: 2px; }
.tool-progress li > span:first-child { overflow-wrap: anywhere; }
.tool-progress li > span:last-child { flex: none; }
.tool-running { color: #176aca; }
.tool-success { color: #267145; }
.tool-error { color: #a83532; }
.tool-interrupted { color: var(--ai-muted); }
.bubble {
  font-size: 15px;
  line-height: 1.78;
  padding: 11px 16px;
  background: white;
  border: 1px solid var(--ai-line);
  border-radius: 4px 15px 15px;
  box-shadow: 0 3px 10px #21497306;
}
.text-inner { white-space: pre-wrap; overflow-wrap: anywhere; }
.user-message .bubble { border-radius: 15px 4px 15px 15px; background: #2175d7; color: white; border-color: transparent; }
.typing-dots { display: flex; gap: 5px; padding: 7px 0; }
.typing-dots span { width: 6px; height: 6px; border-radius: 50%; background: var(--ai-blue); animation: pulse 1.2s infinite; }
.typing-dots span:nth-child(2) { animation-delay: .15s; }
.typing-dots span:nth-child(3) { animation-delay: .3s; }
@keyframes pulse { 50% { transform: translateY(-4px); opacity: .45; } }
.chat-footer { padding: 14px 24px 20px; border-top: 1px solid var(--ai-line); }
.chat-context { margin-bottom: 12px; color: var(--ai-muted); font-size: 13px; }
.chat-context-caption { min-width: 0; gap: 8px; }
.chat-context-caption span { flex: none; }
.chat-context-caption a { text-decoration: none; font-weight: 500; color: #1664bd; font-size: 14px; }
.chat-context-caption a:hover { text-decoration: underline; }
.chat-context-caption .context-error { color: #a55622; flex-shrink: 1; }
.chat-context-actions { margin-left: auto; }
.chat-context-actions .el-button { margin: 0; font-size: 13px; }
.chat-context-actions .el-button--info:enabled { color: var(--ai-muted); }
.input-area { border: 1px solid #ccdaeb; border-radius: 13px; padding: 12px 14px; transition: border-color .15s, box-shadow .15s; }
.input-area:focus-within { border-color: #72aeff; box-shadow: 0 0 0 3px #247be512; }
.custom-input :deep(.el-textarea__inner) {
  box-shadow: none;
  background: transparent;
  padding: 0;
  font: inherit;
  font-size: 15px;
  line-height: 1.6;
}
.input-tools { margin-top: 6px; color: var(--ai-muted); font-size: 12px; }
.send-hint { margin-right: auto; }
.send-btn { min-width: 90px; height: 34px; }
.mobile-session-actions { display: none; }
@media (max-width: 900px) {
  .ai-assistant-container {
    min-height: 0;
    height: calc(var(--mobile-chat-height) - 38px);
    border-radius: 16px;
  }
  .mobile-session-actions { display: inline-flex; }
  .mobile-session-actions .el-button { width: 34px; font-size: 17px; }
  .input-area { padding: 8px 10px; }
  .custom-input :deep(.el-textarea__inner) { font-size: 16px; max-height: 14dvh; }
}
@media (max-width: 720px) {
  .ai-assistant-container { flex-direction: column; }
  .session-sidebar { flex-basis: auto; flex-direction: row; align-items: center; padding: 8px; border: 0; gap: 6px; }
  .new-session { height: 34px; margin: 0; padding-inline: 10px; font-size: 13px; }
  .session-sidebar h2, .context-hint, .session-kind, .header-content .ai-mark { display: none; }
  .session-list { flex-direction: row; overflow-x: auto; overflow-y: hidden; }
  .session-button { max-width: 164px; padding: 7px; }
  .chat-header, .chat-messages, .chat-footer { padding: 9px 12px; }
  .chat-context { margin-bottom: 8px; }
  .header-titles strong { font-size: 16px; }
  .send-hint { display: none; }
  .send-btn { margin-left: auto; }
  .chat-header-actions, .chat-context { gap: 6px; }
  .chat-context { flex-wrap: wrap; }
  .chat-context-caption { flex: 1 1 115px; }
  .chat-header-actions .el-button { padding: 6px; font-size: 13px; }
  .prompt-list { margin-top: 12px; gap: 6px; }
  .prompt-list button { padding: 7px; font-size: 13px; }
  .welcome-section .welcome-mark { width: 44px; height: 44px; }
  .welcome-section h3 { margin-top: 6px; font-size: 20px; }
}
</style>
