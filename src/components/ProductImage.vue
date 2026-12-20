<template>
  <div class="product-cover">
    <img v-if="src && !failed" :src="src" :alt="alt" :loading="loading" @error="failed = true" />
    <div v-else class="product-cover-fallback">
      <el-icon><Picture /></el-icon>
      <span v-if="!compact">暂无图片</span>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { Picture } from '@element-plus/icons-vue'

const props = defineProps({
  src: String,
  alt: { type: String, default: '' },
  fit: { type: String, default: 'cover' },
  loading: { type: String, default: 'eager' },
  compact: Boolean
})
const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
</script>

<style scoped>
.product-cover {
  overflow: hidden;
  background: var(--bg-base);
}

.product-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: v-bind(fit);
}

.product-cover-fallback {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  color: #64748b;
  font-size: 12px;
}

.product-cover-fallback .el-icon {
  font-size: 24px;
}
</style>
