<template>
  <div class="user-center-page">
    <div class="page-container">
      <!-- 用户头部 -->
      <div class="user-header clickable-header" @click="$router.push('/profile/edit')">
        <div class="avatar-wrapper">
          <el-avatar :size="86" class="hero-avatar" :src="userStore.userInfo?.avatarUrl">
            {{ userStore.userInfo?.username?.charAt(0)?.toUpperCase() || 'U' }}
          </el-avatar>
        </div>
        <div class="user-info">
          <div class="nickname-row">
            <h2 class="nickname">{{ userStore.userInfo?.username || '未登录用户' }}</h2>
          </div>
          <p class="user-desc">{{ userStore.userInfo?.profileSignature || '暂无个性签名' }}</p>
          <span class="edit-profile-btn">
            <el-icon><Edit /></el-icon>
            编辑个人资料
          </span>
        </div>
      </div>

      <!-- 我的服务 -->
      <section class="panel service-panel">
        <div class="panel-title">
          <span>我的服务</span>
          <em>常用功能</em>
        </div>
        <div class="service-grid">
          <div class="service-tile" @click="$router.push('/favorites')">
            <div class="tile-icon tone-blue"><el-icon :size="21"><Star /></el-icon></div>
            <div class="tile-text">
              <strong>商品收藏</strong>
              <span>查看喜欢的商品</span>
            </div>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>

          <div class="service-tile" @click="$router.push('/history')">
            <div class="tile-icon tone-violet"><el-icon :size="21"><Clock /></el-icon></div>
            <div class="tile-text">
              <strong>浏览记录</strong>
              <span>最近浏览过的商品</span>
            </div>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>

          <div class="service-tile" @click="$router.push('/coupon/my')">
            <div class="tile-icon tone-amber"><el-icon :size="21"><Ticket /></el-icon></div>
            <div class="tile-text">
              <strong>我的券包</strong>
              <span>优惠券与折扣权益</span>
            </div>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>

          <div class="service-tile" @click="$router.push('/points/mall')">
            <div class="tile-icon tone-green"><el-icon :size="21"><Shop /></el-icon></div>
            <div class="tile-text">
              <strong>积分商城</strong>
              <span>兑换积分好礼</span>
            </div>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>
        </div>
      </section>

      <!-- 账号设置 -->
      <section class="panel account-panel">
        <div class="panel-title">
          <span>账号设置</span>
          <em>安全与资料</em>
        </div>
        <div class="account-list">
          <div class="account-row" @click="$router.push('/address')">
            <div class="tile-icon tone-cyan"><el-icon :size="19"><Location /></el-icon></div>
            <span class="account-label">地址管理</span>
            <span class="account-hint">管理收货地址</span>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>

          <div class="account-row" @click="$router.push('/password')">
            <div class="tile-icon tone-slate"><el-icon :size="19"><Lock /></el-icon></div>
            <span class="account-label">密码管理</span>
            <span class="account-hint">修改登录密码</span>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>

          <div class="account-row" @click="$router.push('/about')">
            <div class="tile-icon tone-purple"><el-icon :size="19"><InfoFilled /></el-icon></div>
            <span class="account-label">关于我们</span>
            <span class="account-hint">了解 NexMart</span>
            <el-icon class="tile-arrow"><ArrowRight /></el-icon>
          </div>
        </div>
      </section>

      <!-- 退出登录 -->
      <el-button type="danger" plain class="logout-btn" @click="handleLogout">退出登录</el-button>
    </div>
  </div>
</template>

<script setup>
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import {
  Location, Star, Clock, Ticket, Shop,
  InfoFilled, ArrowRight, Edit, Lock
} from '@element-plus/icons-vue'

const router = useRouter()
const userStore = useUserStore()

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    userStore.logout()
    router.push('/login')
  } catch (error) {
    // 用户取消
  }
}
</script>

<style scoped>
.user-center-page {
  padding: 22px 0 60px;
}

.page-container {
  max-width: 920px;
  margin: 0 auto;
  padding: 0 20px;
}

/* Header */
.user-header {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 26px;
  padding: 34px 36px;
  border-radius: 22px;
  background: linear-gradient(135deg, #eef4ff 0%, #f2f5ff 52%, #f6f2ff 100%);
  border: 1px solid #dde7f8;
  box-shadow: 0 12px 30px rgba(70, 98, 160, 0.1);
  margin-bottom: 22px;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.user-header::before,
.user-header::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: rgba(102, 126, 234, 0.06);
  pointer-events: none;
}

.user-header::before {
  width: 210px;
  height: 210px;
  right: -60px;
  top: -105px;
}

.user-header::after {
  width: 130px;
  height: 130px;
  right: 120px;
  bottom: -85px;
  background: rgba(102, 126, 234, 0.04);
}

.clickable-header {
  cursor: pointer;
}

.clickable-header:hover {
  transform: translateY(-3px);
  box-shadow: 0 16px 34px rgba(70, 98, 160, 0.14);
}

.avatar-wrapper {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
}

.hero-avatar {
  background: #667eea;
  color: #fff;
  font-size: 34px;
  font-weight: 700;
  border: 3px solid #fff;
  box-shadow: 0 8px 20px rgba(70, 98, 160, 0.18);
}

.user-info {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
}

.nickname-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nickname {
  font-size: 28px;
  font-weight: 800;
  color: #172033;
  margin: 0;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.user-desc {
  font-size: 14px;
  color: #64748b;
  margin: 8px 0 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.edit-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid #d6e4ff;
  color: #3b6fe0;
  font-size: 12px;
  line-height: 1.2;
  box-shadow: 0 2px 8px rgba(59, 111, 224, 0.08);
  transition: background 0.2s ease, border-color 0.2s ease;
}

.clickable-header:hover .edit-profile-btn {
  background: #f4f8ff;
  border-color: #bcd4ff;
}

.edit-profile-btn .el-icon {
  font-size: 13px;
}

/* Panels */
.panel {
  background: #fff;
  border: 1px solid #e7edf6;
  border-radius: 20px;
  box-shadow: 0 10px 28px rgba(31, 58, 95, 0.06);
  padding: 22px 24px;
  margin-bottom: 18px;
}

.panel-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 16px;
}

.panel-title span {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-size: 17px;
  font-weight: 750;
  color: #172033;
}

.panel-title span::before {
  content: '';
  width: 4px;
  height: 17px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4aa3ff, #1677ff);
}

.panel-title em {
  font-style: normal;
  font-size: 12px;
  color: #94a3b8;
}

/* Service tiles */
.service-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.service-tile {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 13px 14px;
  border: 1px solid #eaf0f8;
  border-radius: 15px;
  background: #f9fbff;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.service-tile:hover {
  transform: translateY(-2px);
  border-color: #cfe2ff;
  background: #fff;
  box-shadow: 0 8px 20px rgba(31, 58, 95, 0.08);
}

.tile-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  flex-shrink: 0;
}

.tone-blue { color: #4f7cff; background: #edf3ff; }
.tone-violet { color: #7c5cfc; background: #f2efff; }
.tone-amber { color: #f59e0b; background: #fff6e5; }
.tone-green { color: #16a36a; background: #e9faf2; }
.tone-cyan { color: #0ea5b7; background: #e9f9fb; }
.tone-slate { color: #64748b; background: #f1f5f9; }
.tone-purple { color: #8b5cf6; background: #f5f0ff; }

.tile-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tile-text strong {
  font-size: 14px;
  font-weight: 650;
  color: #243044;
  line-height: 1.3;
}

.tile-text span {
  font-size: 12px;
  color: #8a98ab;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-arrow {
  margin-left: auto;
  flex-shrink: 0;
  color: #b7c3d4;
  font-size: 15px;
  transition: color 0.2s ease, transform 0.2s ease;
}

.service-tile:hover .tile-arrow,
.account-row:hover .tile-arrow {
  color: #409eff;
  transform: translateX(2px);
}

/* Account list */
.account-panel {
  padding-bottom: 8px;
}

.account-list {
  display: flex;
  flex-direction: column;
}

.account-row {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 11px 4px;
  border-bottom: 1px solid #eef3f8;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.account-row:last-child {
  border-bottom: none;
}

.account-row:hover {
  background: #f8fbff;
}

.account-row .tile-icon {
  width: 36px;
  height: 36px;
  border-radius: 11px;
}

.account-label {
  font-size: 14px;
  font-weight: 600;
  color: #243044;
}

.account-hint {
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
}

.account-row .tile-arrow {
  margin-left: 4px;
}

/* Logout */
.logout-btn {
  width: 100%;
  height: 46px;
  font-size: 14px;
  font-weight: 600;
  border-radius: 14px;
  margin-top: 4px;
  border-color: #f3c9c9;
  background: #fff;
  color: #ef4444;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.logout-btn:hover,
.logout-btn:focus {
  background: #fff5f5;
  border-color: #efb3b3;
  color: #dc2626;
  box-shadow: 0 6px 16px rgba(239, 68, 68, 0.1);
}

@media (max-width: 640px) {
  .user-center-page {
    padding: 14px 0 40px;
  }

  .page-container {
    padding: 0 12px;
  }

  .user-header {
    padding: 22px 18px;
    gap: 16px;
    border-radius: 18px;
    margin-bottom: 14px;
  }

  .hero-avatar {
    width: 68px !important;
    height: 68px !important;
    font-size: 26px;
  }

  .nickname {
    font-size: 22px;
  }

  .edit-profile-btn {
    margin-top: 10px;
  }

  .panel {
    padding: 16px 14px;
    border-radius: 16px;
    margin-bottom: 12px;
  }

  .service-grid {
    grid-template-columns: 1fr;
    gap: 9px;
  }

  .service-tile {
    padding: 11px 12px;
  }

  .account-hint {
    display: none;
  }

  .logout-btn {
    height: 44px;
  }
}
</style>