<template>
  <div class="layout">
    <!-- 顶部导航栏 -->
    <header class="navbar">
      <div class="navbar-inner">
        <!-- Logo区 -->
        <router-link to="/" class="logo">NexMart</router-link>

        <!-- 主导航区 -->
        <nav class="main-nav">
          <router-link to="/" class="nav-item desktop-tab" exact-active-class="active">首页</router-link>
          <router-link to="/category" class="nav-item desktop-tab" active-class="active">分类</router-link>
          <router-link to="/cart" class="nav-item" active-class="active" aria-label="购物车" title="购物车">
            <el-badge :value="userStore.cartCount" :hidden="userStore.cartCount <= 0" :max="99" class="nav-badge">
              <span class="desktop-tab">购物车</span>
              <el-icon class="mobile-icon"><ShoppingCart /></el-icon>
            </el-badge>
          </router-link>
          <router-link to="/orders" class="nav-item desktop-tab" active-class="active">我的订单</router-link>
          <router-link to="/profile" class="nav-item desktop-tab" active-class="active">个人中心</router-link>
          <router-link to="/customer-service" class="nav-item service-link" active-class="active" aria-label="人工客服" title="人工客服">
            <el-badge :value="csStore.unreadCount" :hidden="csStore.unreadCount <= 0" :max="99" class="nav-badge">
              <span class="desktop-tab">人工客服</span>
              <el-icon class="mobile-icon"><Headset /></el-icon>
            </el-badge>
          </router-link>
          <router-link to="/ai-assistant" class="nav-item" active-class="active" aria-label="AI 导购助手" title="AI 导购助手">
            <el-icon class="assistant-icon desktop-tab"><ChatLineRound /></el-icon><span class="desktop-tab">AI 导购助手</span>
            <AiMark class="mobile-icon" />
          </router-link>
        </nav>

        <!-- 右侧操作区：登录注册 / 头像下拉 -->
        <div class="nav-actions">
          <!-- 未登录 -->
          <template v-if="!userStore.isLoggedIn">
            <el-button text class="login-text-btn" @click="$router.push('/login')">登录<span class="desktop-tab">&nbsp;/ 注册</span></el-button>
          </template>

          <!-- 已登录 -->
          <template v-else>
            <el-dropdown trigger="click" @command="handleCommand">
              <span class="user-info">
                <el-avatar :size="36" class="avatar-circle" :src="userStore.userInfo?.avatarUrl">
                  {{ userStore.userInfo?.username?.charAt(0)?.toUpperCase() || 'U' }}
                </el-avatar>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="logout">退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </div>
      </div>
    </header>

    <!-- 警告提示横幅 -->
    <div class="warning-banner">本平台仅用于毕业设计演示，商品销量包含模拟历史数据，不代表真实成交。交易均为模拟交易。</div>

    <!-- 页面内容 -->
    <main class="page-content">
      <router-view />
    </main>

    <nav class="mobile-tabs" aria-label="商城导航">
      <router-link to="/" exact-active-class="selected"><el-icon><HomeFilled /></el-icon>首页</router-link>
      <router-link to="/category" exact-active-class="selected"><el-icon><Grid /></el-icon>分类</router-link>
      <router-link to="/orders" exact-active-class="selected"><el-icon><List /></el-icon>订单</router-link>
      <router-link to="/profile" exact-active-class="selected"><el-icon><User /></el-icon>我的</router-link>
    </nav>

    <!-- 底部 (Placeholder) -->
    <footer class="footer">
      <p>© 2026 NexMart Demo Mockup. All rights reserved.</p>
    </footer>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useCustomerServiceStore } from '@/stores/customerService'
import AiMark from './AiMark.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const csStore = useCustomerServiceStore()

const syncCustomerServiceState = async () => {
  const isCustomerServicePage = route.name === 'CustomerService'
  csStore.setChatActive(isCustomerServicePage)

  if (!userStore.isLoggedIn) {
    csStore.disconnect()
    return
  }

  try {
    const session = await csStore.initSession()
    if (session?.id) {
      csStore.connectWebSocket(session.id)
    }
  } catch (error) {
    console.error('Failed to initialize customer service connection:', error)
  }
}

const handleCommand = (cmd) => {
  if (cmd === 'logout') {
    csStore.disconnect()
    userStore.logout()
    router.push('/')
  }
}

onMounted(() => {
  // We keep this to not crash the layout, even though API is mocked later
  userStore.loadCartCount && userStore.loadCartCount()
  csStore.checkPendingSeckillResult()
})

watch(
  () => userStore.isLoggedIn,
  () => {
    syncCustomerServiceState()
  },
  { immediate: true }
)

watch(
  () => route.name,
  () => {
    csStore.setChatActive(route.name === 'CustomerService')
  }
)

onUnmounted(() => {
  csStore.disconnect()
})
</script>

<style scoped>
.layout {
  --notice-height: 28px;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* Navbar */
.navbar {
  position: sticky;
  top: 0;
  z-index: 1000;
  background: var(--bg-white, #fff);
  height: var(--nav-height, 64px);
  border-bottom: 1px solid var(--border-color-lighter, #ebeef5);
  box-shadow: var(--box-shadow-base);
}

.navbar-inner {
  max-width: var(--layout-max-width, 1440px);
  height: 100%;
  margin: 0 auto;
  padding: 0 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  font-size: 26px;
  font-weight: 800;
  color: var(--primary-color, #409eff);
  text-decoration: none;
  letter-spacing: 1px;
}

/* Main Navigation */
.main-nav {
  display: flex;
  gap: clamp(18px, 3vw, 40px);
  height: 100%;
}

.nav-item {
  white-space: nowrap;
  position: relative;
  display: flex;
  align-items: center;
  height: 100%;
  font-size: 16px;
  color: var(--text-primary);
  text-decoration: none;
  font-weight: 500;
  transition: var(--transition-base);
}

.assistant-icon { margin-right: 5px; font-size: 18px; color: var(--ai-blue); }

.nav-item:hover, .nav-item.active {
  color: var(--primary-color);
}

.nav-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 3px;
  background-color: var(--primary-color);
  border-radius: 2px 2px 0 0;
}

:deep(.nav-badge .el-badge__content) {
  top: 10px;
  right: -2px;
  transform: translateY(-50%) translateX(100%) scale(0.85);
}

/* Actions */
.nav-actions {
  display: flex;
  align-items: center;
}

.login-text-btn {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-regular, #606266);
}

.login-text-btn:hover {
  color: var(--primary-color, #409eff);
}

.user-info {
  cursor: pointer;
  display: flex;
  align-items: center;
}

.avatar-circle {
  background-color: var(--primary-color, #409eff);
  color: #fff;
  transition: transform 0.2s;
}

.user-info:hover .avatar-circle {
  transform: scale(1.05);
  box-shadow: 0 0 8px rgba(64, 158, 255, 0.5);
}

/* Content Area */
.page-content {
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  max-width: calc(var(--layout-max-width, 1440px) + 80px);
  margin: 0 auto;
  padding: 12px 40px 30px;
  background: var(--bg-base);
}

/* Warning Banner */
.warning-banner {
  position: sticky;
  top: var(--nav-height, 64px);
  z-index: 999;
  background: #fdf6ec;
  border-bottom: 1px solid #faecd8;
  box-sizing: border-box;
  min-height: var(--notice-height);
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px 10px;
  font-size: 12px;
  line-height: 1.45;
  color: #96550b;
  text-align: center;
}

.footer {
  text-align: center;
  padding: 22px 24px;
  color: #8a98ab;
  font-size: 13px;
  letter-spacing: 0.2px;
  background: var(--bg-white, #fff);
  border-top: 1px solid var(--border-color-lighter);
}

.footer p {
  margin: 0;
}
.mobile-tabs, .nav-item .mobile-icon { display: none; }

@media (min-width: 901px) and (max-width: 1199px) {
  .navbar-inner { padding-inline: 22px; gap: 20px; }
  .page-content { padding-inline: 24px; }
}

@media (max-width: 900px) {
  .layout {
    --nav-height: 50px;
    --notice-height: 48px;
    --mobile-chat-height: calc(100dvh - var(--nav-height) - var(--notice-height) - var(--mobile-tabs) - 1px);
    box-sizing: border-box;
    min-height: 100dvh;
    padding-bottom: var(--mobile-tabs);
  }
  .navbar { flex: none; }
  .navbar-inner { padding-inline: 14px; gap: 10px; }
  .logo { font-size: 20px; letter-spacing: 0; }
  .main-nav { margin-left: auto; gap: clamp(2px, 1.6vw, 14px); }
  .nav-item { width: 42px; justify-content: center; }
  .service-link { order: 1; }
  .nav-item .mobile-icon { display: inline-flex; width: 23px; height: 23px; font-size: 23px; }
  .nav-badge { display: flex; }
  .nav-badge :deep(.el-badge__content) { right: 4px; top: 1px; }
  .login-text-btn { padding: 4px; font-size: 14px; }
  .desktop-tab, .footer { display: none; }
  .page-content { padding: 14px 12px 24px; min-width: 0; }
  .mobile-tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    position: fixed;
    inset: auto 0 0;
    z-index: 1000;
    height: var(--mobile-tabs);
    padding-bottom: env(safe-area-inset-bottom, 0px);
    box-sizing: border-box;
    background: var(--bg-white);
    border-top: 1px solid var(--border-color-lighter);
    box-shadow: 0 -3px 16px #173d6408;
  }
  .mobile-tabs a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    color: #586b83;
    text-decoration: none;
    font-size: 12px;
  }
  .mobile-tabs .selected { color: var(--ai-blue); font-weight: 600; }
  .mobile-tabs .el-icon { font-size: 21px; }
}
</style>
