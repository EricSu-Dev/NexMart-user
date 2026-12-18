<template>
  <div class="load-notice" role="status">
    <template v-if="loginRequired">
      <span>登录后查看{{ subject }}</span>
      <el-button type="primary" plain @click="$router.push({ name: 'Login', query: { redirect: $route.fullPath } })">去登录</el-button>
    </template>
    <template v-else>
      <span>{{ subject }}加载失败</span>
      <el-button plain @click="$emit('retry')">重新加载</el-button>
    </template>
  </div>
</template>

<script setup>
defineProps({ subject: String, loginRequired: Boolean })
defineEmits(['retry'])
</script>

<style scoped>
.load-notice {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 14px;
  padding: 24px 12px;
  color: var(--text-regular);
  font-size: 14px;
  background: var(--bg-white);
  border-radius: var(--border-radius-large);
}
</style>
