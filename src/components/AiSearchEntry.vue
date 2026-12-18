<template>
  <RouterLink
    class="ai-search-entry ai-action"
    :to="{ name: 'AiSearch', query: input.trim() ? { q: input.trim() } : {} }"
  >
    <el-icon><MagicStick /></el-icon>AI 搜索
  </RouterLink>
</template>

<script setup>
defineProps({ input: { type: String, default: '' } })
</script>

<style scoped>
.ai-search-entry.ai-action { height: 40px; padding-inline: 16px; border-radius: 10px; font-weight: 600; }
.ai-search-entry:focus-visible { outline: 2px solid var(--ai-blue); outline-offset: 3px; }
</style>
