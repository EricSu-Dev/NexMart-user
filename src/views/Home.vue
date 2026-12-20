<template>
  <div class="home-page">
    
    <!-- 1. 置顶搜索区 -->
    <div class="search-section">
      <div class="search-wrapper">
        <el-input
          v-model="keyword"
          placeholder="探索你感兴趣的商品..."
          size="large"
          clearable
          class="home-search"
          @keyup.enter="goSearch"
        >
          <template #append>
            <el-button :icon="Search" @click="goSearch">搜索</el-button>
          </template>
        </el-input>
        <AiSearchEntry :input="keyword" />
      </div>

      <div v-if="hotKeywords.length" class="hot-keywords">
        <span class="hot-label">热门搜索：</span>
        <el-tag
          v-for="word in hotKeywords"
          :key="word"
          class="hot-tag"
          @click="searchWithKeyword(word)"
        >{{ word }}</el-tag>
      </div>
    </div>

    <!-- 2. 快捷入口 + 轮播图 -->
    <div class="hero-row" :class="{ 'is-single': !showCarousel }">
      <!-- 2.1 推荐功能卡片 -->
      <div class="quick-navs">
        <div class="nav-card coupon-card" @click="$router.push('/coupon/center')">
          <div class="icon-box">
            <el-icon :size="32"><Ticket /></el-icon>
          </div>
          <div class="nav-info">
            <span class="nav-title">领券中心</span>
            <span class="nav-subtitle">大额优惠券限时领</span>
          </div>
        </div>

        <div class="nav-card seckill-card" @click="$router.push('/seckill')">
          <div class="icon-box">
            <el-icon :size="32"><Timer /></el-icon>
          </div>
          <div class="nav-info">
            <span class="nav-title">秒杀</span>
            <span class="nav-subtitle">爆款尖货整点抢</span>
          </div>
        </div>

        <div class="nav-card points-card" @click="openCheckin">
          <div class="icon-box">
            <el-icon :size="32"><Calendar /></el-icon>
          </div>
          <div class="nav-info">
            <span class="nav-title">签到领积分</span>
            <span class="nav-subtitle">每日签到换好礼</span>
          </div>
        </div>
      </div>

      <!-- 2.2 轮播图 -->
      <div v-if="showCarousel" class="carousel-section">
        <LoadNotice v-if="bannerError" subject="商城活动" :login-required="bannerError === 401" @retry="loadBanners" />
        <el-skeleton v-else-if="bannerLoading" :rows="3" animated />
        <el-carousel v-else height="auto" trigger="click" arrow="always">
          <el-carousel-item v-for="banner in banners" :key="banner.id">
            <div class="carousel-link" @click="handleBannerClick(banner)">
              <div v-if="!banner.imageUrl" class="carousel-placeholder bg-color-1">
                <h2 class="banner-title">{{ banner.title || '活动推广' }}</h2>
              </div>
              <div v-else-if="isBannerImageFailed(banner.imageUrl)" class="carousel-placeholder carousel-failed-placeholder">
                <el-icon :size="36"><Picture /></el-icon>
                <span>暂无图片</span>
              </div>
              <img v-else :key="banner.imageUrl" :src="banner.imageUrl" :alt="banner.title" class="carousel-image" @error="markBannerImageFailed(banner)" />
            </div>
          </el-carousel-item>
        </el-carousel>
      </div>
    </div>

    <p v-if="homeLoading" class="home-status" role="status">正在加载首页商品…</p>
    <div v-else-if="homeError" class="home-status" role="alert">
      首页商品暂时加载失败，请重试。
      <el-button link type="primary" @click="loadHomeSections">重新加载</el-button>
    </div>

    <!-- 4. 各类模块：热销商品 -->
    <section v-if="hotSales.length > 0" class="product-block">
      <h2 class="section-title">热销商品</h2>
      <div class="product-grid">
        <div class="item-card" v-for="item in hotSales" :key="item.id" @click="goToProductDetail(item)">
          <div class="item-img">
            <ProductImage :src="item.coverUrl" :alt="item.name" loading="lazy" class="item-cover" />
            <div v-if="item.promotionName" class="promotion-badge">{{ item.promotionName }}</div>
          </div>
          <div class="item-info">
            <h3 class="item-name">{{ item.name }}</h3>
            <p class="item-desc" v-if="item.description">{{ item.description }}</p>
            <div class="item-meta">
              <div class="price-wrapper">
                <p class="item-price">¥{{ item.discountedPrice ?? item.price }}</p>
                <p v-if="item.discountedPrice != null && Number(item.discountedPrice) < Number(item.price)" class="original-price-small">¥{{ item.price }}</p>
              </div>
              <p class="item-sales" v-if="item.sales">已售 {{ item.sales }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. 各类模块：新品上市 -->
    <section v-if="newArrivals.length > 0" class="product-block">
      <h2 class="section-title">新品上市</h2>
      <div class="product-grid">
        <div class="item-card" v-for="item in newArrivals" :key="item.id" @click="goToProductDetail(item)">
          <div class="item-img">
            <ProductImage :src="item.coverUrl" :alt="item.name" loading="lazy" class="item-cover" />
            <div v-if="item.promotionName" class="promotion-badge">{{ item.promotionName }}</div>
          </div>
          <div class="item-info">
            <h3 class="item-name">{{ item.name }}</h3>
            <p class="item-desc" v-if="item.description">{{ item.description }}</p>
            <div class="item-meta">
              <div class="price-wrapper">
                <p class="item-price">¥{{ item.discountedPrice ?? item.price }}</p>
                <p v-if="item.discountedPrice != null && Number(item.discountedPrice) < Number(item.price)" class="original-price-small">¥{{ item.price }}</p>
              </div>
              <p class="item-sales" v-if="item.sales">已售 {{ item.sales }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. 各类模块：为你推荐 -->
    <section v-if="recommendations.length > 0" class="product-block">
      <h2 class="section-title">为你推荐</h2>
      <p v-if="userStore.isLoggedIn && personalizedRecommendations" class="recommendation-note">结合你的购物偏好与热门商品</p>
      <div class="product-grid">
        <div class="item-card" v-for="item in recommendations" :key="item.id" @click="goToProductDetail(item)">
          <div class="item-img">
            <ProductImage :src="item.coverUrl" :alt="item.name" loading="lazy" class="item-cover" />
            <div v-if="item.promotionName" class="promotion-badge">{{ item.promotionName }}</div>
          </div>
          <div class="item-info">
            <h3 class="item-name">{{ item.name }}</h3>
            <p class="item-desc" v-if="item.description">{{ item.description }}</p>
            <div class="item-meta">
              <div class="price-wrapper">
                <p class="item-price">¥{{ item.discountedPrice ?? item.price }}</p>
                <p v-if="item.discountedPrice != null && Number(item.discountedPrice) < Number(item.price)" class="original-price-small">¥{{ item.price }}</p>
              </div>
              <p class="item-sales" v-if="item.sales">已售 {{ item.sales }}</p>
            </div>
            <p v-if="item.stock != null" class="item-stock">{{ item.stock > 0 ? '有货' : '暂时缺货' }}</p>
            <HomeRecommendationReason v-if="userStore.isLoggedIn" :key="homeIdentityVersion + ':' + item.id"
              :product-id="item.id" @feedback="hideRecommendation" @refresh="loadHomeSections" />
          </div>
        </div>
      </div>
    </section>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search, Ticket, Timer, Calendar, Picture } from '@element-plus/icons-vue'
import { productApi } from '@/api/product'
import { bannerApi } from '@/api/banner'
import LoadNotice from '@/components/LoadNotice.vue'
import { homeApi } from '@/api/home'
import { searchApi } from '@/api/search'
import { useUserStore } from '@/stores/user'
import AiSearchEntry from '@/components/AiSearchEntry.vue'
import HomeRecommendationReason from '@/components/HomeRecommendationReason.vue'
import ProductImage from '@/components/ProductImage.vue'

/* =========================================
   NOTE: ALL REAL API IMPORTS ARE COMMENTED OUT 
   PER USER REQUIREMENT FOR MOCK UI OVERHAUL.
   =========================================
// import { productApi } from '@/api/product'
// import { categoryApi } from '@/api/category'
// import { cartApi } from '@/api/cart'
*/

const keyword = ref('')
const router = useRouter()
const userStore = useUserStore()
const hotKeywords = ref([])
const banners = ref([])
const bannerLoading = ref(true)
const bannerError = ref(null)
const failedBannerUrls = ref(new Set())
const showCarousel = computed(() => banners.value.length > 0 || bannerLoading.value || !!bannerError.value)

const checkinDialogVisible = ref(false)
const openCheckin = () => {
  router.push('/points')
}

const fallbackHotKeywords = [
  '\u725b\u5976',
  '\u85af\u7247',
  '\u53ef\u4e50',
  '\u9762\u5305',
  '\u6c34\u679c',
  '\u8033\u673a',
  '\u997c\u5e72',
  '\u575a\u679c',
  '\u5496\u5561'
]

const loadHotKeywords = async () => {
  try {
    const res = await searchApi.getHotKeywords()
    const keywords = res.data || []
    // 后端已过滤无结果热词；成功返回空列表时隐藏热词区，避免回退到可能无结果的固定词。
    hotKeywords.value = Array.isArray(keywords) ? keywords : []
  } catch (error) {
    hotKeywords.value = fallbackHotKeywords
  }
}

const goSearch = () => {
  const value = (keyword.value || '').trim()
  router.push({ name: 'Search', query: value ? { keyword: value } : {} })
}

const searchWithKeyword = (word) => {
  keyword.value = word
  router.push({ path: '/search', query: { keyword: word } })
}

const loadBanners = async () => {
  bannerLoading.value = true
  bannerError.value = null
  try {
    const res = await bannerApi.getList()
    banners.value = res.data || []
    failedBannerUrls.value = new Set()
  } catch (error) {
    console.error('Failed to load banners:', error)
    banners.value = []
    failedBannerUrls.value = new Set()
    bannerError.value = error.response?.status || -1
  } finally {
    bannerLoading.value = false
  }
}

const isBannerImageFailed = (url) => !!url && failedBannerUrls.value.has(url)

const markBannerImageFailed = (banner) => {
  const url = banner?.imageUrl
  if (!url || failedBannerUrls.value.has(url)) return
  const next = new Set(failedBannerUrls.value)
  next.add(url)
  failedBannerUrls.value = next
}

const handleBannerClick = (banner) => {
  if (banner.productId) {
    router.push(`/product/${banner.productId}`)
  } else if (banner.link) {
    window.open(banner.link, '_blank')
  }
}


const hotSales = ref([])
const newArrivals = ref([])
const recommendations = ref([])
const personalizedRecommendations = ref(false)
const homeLoading = ref(false)
const homeError = ref(false)
const homeIdentityVersion = ref(0)
const hiddenRecommendationIds = new Set()
let homeSectionRequestVersion = 0
let mounted = true

const loadHomeSections = async () => {
  const identity = homeIdentityVersion.value
  const token = userStore.token
  const version = ++homeSectionRequestVersion
  homeLoading.value = true
  homeError.value = false
  const isCurrent = () => mounted && identity === homeIdentityVersion.value && version === homeSectionRequestVersion
  try {
    const res = await (token ? homeApi.getHomeSections() : homeApi.getPublicHomeSections())
    if (!isCurrent()) return
    const data = res.data || {}
    hotSales.value = data.hotSales || []
    newArrivals.value = data.newArrivals || []
    recommendations.value = (data.recommendations || []).filter(item => !hiddenRecommendationIds.has(item.id))
    personalizedRecommendations.value = !!token && data.personalizedRecommendations === true
  } catch {
    if (isCurrent()) homeError.value = true
  } finally {
    if (isCurrent()) homeLoading.value = false
  }
}

const goToProductDetail = (product) => {
  if (product.id) {
    router.push(`/product/${product.id}`)
  }
}

onMounted(() => {
  loadHotKeywords()
  loadBanners()
})

const hideRecommendation = (productId) => {
  hiddenRecommendationIds.add(productId)
  recommendations.value = recommendations.value.filter(item => item.id !== productId)
  loadHomeSections()
}

watch(() => [userStore.token, userStore.userInfo?.id], () => {
  homeIdentityVersion.value++
  hotSales.value = []
  newArrivals.value = []
  recommendations.value = []
  personalizedRecommendations.value = false
  hiddenRecommendationIds.clear()
  loadHomeSections()
}, { immediate: true, flush: 'sync' })

onUnmounted(() => {
  mounted = false
  homeSectionRequestVersion++
})

/* =========================================
   REAL METHODS COMMENTED OUT
   =========================================
// const loadProducts = async () => { ... }
// const loadCategories = async () => { ... }
// const selectCategory = (id) => { ... }
// const applyFilters = () => { ... }
// const resetFilters = () => { ... }
// const addToCart = async (product) => { ... }
*/
</script>

<style scoped>
.home-page {
  padding-bottom: 60px;
}

/* 1. Search Section */
.search-section {
  --sticky-pad-top: 12px;
  --sticky-gap: 18px;
  position: sticky;
  top: calc(var(--nav-height, 64px) + var(--notice-height, 28px));
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding-top: var(--sticky-pad-top);
  margin: calc(-1 * var(--sticky-pad-top)) 0 var(--sticky-gap);
  background: var(--bg-base);
}

.search-section::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  height: var(--sticky-gap);
  background: var(--bg-base);
  pointer-events: none;
}

.search-wrapper {
  display: flex;
  gap: 9px;
  width: 100%;
  max-width: 600px;
}

.home-search { flex: 1; min-width: 0; }

:deep(.home-search .el-input__wrapper) {
  border-radius: 24px 0 0 24px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  padding-left: 20px;
}
:deep(.home-search .el-input-group__append) {
  border-radius: 0 24px 24px 0;
  background-color: var(--primary-color);
  color: #fff;
  border: none;
  font-weight: 600;
}

/* 2. Hero Row */
.hero-row {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 12px 24px;
  align-items: stretch;
  max-width: 1200px;
  margin: 0 auto 30px;
  padding: 0 20px;
  box-sizing: border-box;
}

/* 2.1 Quick Navs */
.quick-navs {
  display: grid;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}

.nav-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  min-width: 0;
  box-sizing: border-box;
  background: var(--bg-white);
  padding: 0 16px;
  border-radius: 20px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.05);
  transition: all 0.4s cubic-bezier(0.165, 0.84, 0.44, 1);
  cursor: pointer;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.8);
}

.nav-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, rgba(255,255,255,0.1), transparent);
  z-index: 1;
}

.icon-box {
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  transition: all 0.3s ease;
  z-index: 2;
}

.coupon-card .icon-box { background: #fff5f6; color: #ff6b81; }
.seckill-card .icon-box { background: #fff9ed; color: #feca57; }
.points-card .icon-box { background: #f0faff; color: #48dbfb; }

.nav-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
  z-index: 2;
}

.nav-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.nav-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  opacity: 0.8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-card:hover {
  z-index: 3;
  transform: translateY(-8px);
  box-shadow: 0 20px 40px rgba(0,0,0,0.1);
}

.nav-card:hover .icon-box {
  transform: scale(1.1) rotate(5deg);
}

.coupon-card:hover { border-color: rgba(255, 107, 129, 0.3); }
.seckill-card:hover { border-color: rgba(254, 202, 87, 0.3); }
.points-card:hover { border-color: rgba(72, 219, 251, 0.3); }

.nav-card.disabled-feature {
  cursor: default;
}
.nav-card.disabled-feature:hover {
  transform: none;
  box-shadow: 0 10px 30px rgba(0,0,0,0.05);
}

/* 2.2 Carousel */
.carousel-section {
  border-radius: var(--border-radius-large);
  overflow: hidden;
  box-shadow: var(--box-shadow-base);
  width: 100%;
  min-width: 0;
  aspect-ratio: 8 / 3;
  box-sizing: border-box;
}

.carousel-section :deep(.el-carousel__container) {
  height: auto !important;
  aspect-ratio: 8 / 3;
}

.carousel-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  text-align: center;
}

.carousel-placeholder h2 { font-size: 28px; margin: 0 0 8px; font-weight: 800; letter-spacing: 2px;}
.carousel-placeholder p { font-size: 16px; opacity: 0.9; }
.carousel-failed-placeholder {
  gap: 8px;
  background: var(--bg-base, #f5f7fa);
  color: var(--text-secondary, #909399);
  font-size: 14px;
}

.bg-color-1 { background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 99%, #fecfef 100%); }
.bg-color-2 { background: linear-gradient(120deg, #84fab0 0%, #8fd3f4 100%); }
.bg-color-3 { background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); }
.bg-color-4 { background: linear-gradient(to right, #fa709a 0%, #fee140 100%); }

.carousel-link {
  display: block;
  width: 100%;
  height: 100%;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.carousel-link:hover {
  transform: scale(1.02);
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: var(--border-radius-large);
}

.banner-title {
  font-size: 28px;
  font-weight: 800;
  margin: 0;
  text-align: center;
  color: #fff;
  letter-spacing: 2px;
}

/* Product Modules */
.product-block {
  margin-bottom: 50px;
}

.section-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 24px;
  position: relative;
  padding-bottom: 12px;
  max-width: 1200px;
  margin-left: auto;
  margin-right: auto;
}
.recommendation-note, .home-status {
  max-width: 1200px;
  margin: 0 auto 16px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.6;
}
.recommendation-note { margin-top: -12px; }
.item-stock { margin: 6px 0 0; color: var(--text-secondary); font-size: 13px; }

.section-title::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 88px;
  height: 5px;
  background: linear-gradient(90deg, var(--primary-color) 0%, transparent 100%);
  border-radius: 3px;
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.item-card {
  background: var(--bg-white);
  border-radius: var(--border-radius-base);
  overflow: hidden;
  box-shadow: var(--box-shadow-base);
  transition: var(--transition-base);
  cursor: pointer;
}
.item-card:hover {
  transform: translateY(-6px);
  box-shadow: var(--box-shadow-hover);
}

.item-img {
  height: 270px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f5f5;
  overflow: hidden;
  position: relative;
}

.item-cover {
  width: 100%;
  height: 100%;
  flex: 0 0 100%;
}

.item-img :deep(img) {
  transition: transform 0.3s ease;
}

.item-card:hover .item-img :deep(img) {
  transform: scale(1.05);
}

.promotion-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  background: linear-gradient(135deg, #ff6b6b 0%, #ff8e53 100%);
  color: #fff;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(255, 107, 107, 0.4);
  z-index: 1;
}

.mock-image {
  flex-direction: column;
  gap: 10px;
  color: #999;
}

.item-info {
  padding: 16px;
}

.item-name {
  font-size: 15px;
  color: var(--text-primary);
  margin: 0 0 8px;
  font-weight: 500;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.item-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0 0 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}

.item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.price-wrapper {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-price {
  font-size: 18px;
  color: var(--danger-color);
  font-weight: 700;
  margin: 0;
}

.original-price-small {
  font-size: 12px;
  color: #909399;
  text-decoration: line-through;
  margin: 0;
  font-weight: 400;
}

.item-sales {
  font-size: 12px;
  color: var(--text-secondary);
  margin: 0;
}


.hot-keywords {
  margin: 12px auto 0;
  display: flex;
  align-items: center;
  width: fit-content;
  max-width: min(100%, 880px);
  justify-content: flex-start;
  gap: 8px;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
}

.hot-keywords::-webkit-scrollbar {
  display: none;
}

.hot-keywords > * {
  flex-shrink: 0;
}

.hot-label {
  color: var(--text-secondary);
  font-size: 13px;
  white-space: nowrap;
}

.hot-tag {
  cursor: pointer;
  white-space: nowrap;
}


@media (min-width: 1024px) {
  .hero-row.is-single { grid-template-columns: minmax(0, 1fr); }
  .hero-row.is-single .quick-navs { display: flex; gap: 24px; }
  .hero-row.is-single .nav-card { flex: 1; gap: 20px; padding: 18px 28px; }
  .hero-row.is-single .icon-box { width: 60px; height: 60px; flex-basis: 60px; border-radius: 16px; }
  .hero-row.is-single .nav-title { font-size: 18px; }
  .hero-row.is-single .nav-subtitle { font-size: 13px; }
}

@media (max-width: 1023px) {
  .hero-row {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0;
    margin-bottom: 20px;
  }
  .quick-navs { display: flex; gap: 12px; }
  .nav-card { flex: 1; padding: 14px 16px; }
}

@media (max-width: 900px) {
  .search-section { --sticky-pad-top: 14px; --sticky-gap: 16px; }
  .hot-keywords { width: 100%; max-width: 600px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0; }
  .quick-navs { gap: 8px; }
  .nav-card { flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 12px 2px; border-radius: 12px; text-align: center; }
  .nav-info { align-items: center; }
  .nav-card:hover { transform: none; }
  .icon-box { width: 40px; height: 40px; flex-basis: 40px; border-radius: 12px; }
  .icon-box .el-icon { font-size: 24px !important; }
  .nav-title { font-size: 14px; }
  .nav-subtitle { display: none; }
  .carousel-section { margin-bottom: 0; }
  .carousel-placeholder h2 { font-size: 20px; }
  .carousel-placeholder p { margin: 0; font-size: 13px; }
  .section-title { font-size: 18px; margin: 0 0 12px; padding-bottom: 8px; }
  .product-block { margin-bottom: 22px; }
  .item-meta { flex-wrap: wrap; gap: 4px; }
}
</style>
