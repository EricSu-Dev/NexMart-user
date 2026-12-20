<template>
  <div class="points-page">
    <!-- Breadcrumb navigation -->
    <div class="breadcrumb-container">
      <el-breadcrumb separator="/">
        <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
        <el-breadcrumb-item>签到领积分</el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <div class="main-content">
      <!-- 顶部：签到卡 + 积分商城入口 -->
      <section class="hero-section">
        <!-- 签到卡 -->
        <div class="checkin-card">
          <div class="checkin-main">
            <div class="points-block">
              <span class="points-label">
                <el-icon><Coin /></el-icon>
                当前总积分
              </span>
              <div class="points-value">
                <span class="value">{{ state.totalPoints }}</span>
                <span class="unit">积分</span>
              </div>
              <span v-if="state.consecutiveDays > 0" class="streak-pill">
                连续签到 <strong>{{ state.consecutiveDays }}</strong> 天
              </span>
            </div>

            <div class="checkin-side">
              <el-button
                class="checkin-btn"
                :class="{ 'is-checked': state.todayChecked }"
                :disabled="state.todayChecked"
                :loading="loading.checkin"
                @click="doCheckin"
              >
                <el-icon v-if="state.todayChecked"><CircleCheckFilled /></el-icon>
                <el-icon v-else><Calendar /></el-icon>
                {{ state.todayChecked ? '今日已打卡' : '立即签到领积分' }}
              </el-button>
              <el-link class="logs-link" :underline="false" @click="$router.push('/points/logs')">
                查看积分明细 <el-icon><ArrowRight /></el-icon>
              </el-link>
            </div>
          </div>
        </div>

        <!-- 积分商城入口卡 -->
        <div class="mall-card" @click="$router.push('/points/mall')">
          <div class="mall-text">
            <h3>积分兑换好礼</h3>
            <p>小积分 · 抽大奖</p>
            <span class="mall-btn">进入积分商城 <el-icon><ArrowRight /></el-icon></span>
          </div>
          <div class="mall-icon">
            <el-icon><Present /></el-icon>
          </div>
        </div>
      </section>

      <!-- 签到日历 -->
      <section class="calendar-card">
        <div class="calendar-header">
          <div class="calendar-title-wrap">
            <h2 class="calendar-title">
              <el-icon><Calendar /></el-icon>
              签到日历
            </h2>
            <span class="month-count">本月已签 {{ monthCheckedCount }} 天</span>
          </div>
          <div class="month-selector">
            <button class="month-arrow" type="button" @click="prevMonth">
              <el-icon><ArrowLeft /></el-icon>
            </button>
            <span class="month-label">{{ currentYear }}年{{ currentMonth }}月</span>
            <button class="month-arrow" type="button" :disabled="isCurrentMonth" @click="nextMonth">
              <el-icon><ArrowRight /></el-icon>
            </button>
          </div>
        </div>

        <div class="weekdays">
          <div
            v-for="(day, idx) in weekdays"
            :key="day"
            class="weekday"
            :class="{ weekend: idx === 0 || idx === 6 }"
          >{{ day }}</div>
        </div>

        <div class="days-grid">
          <div
            v-for="empty in firstDayOffset"
            :key="'empty-' + empty"
            class="day-cell empty"
          ></div>
          <div
            v-for="day in daysInMonth"
            :key="'day-' + day"
            class="day-cell"
            :class="{
              'is-checked': state.checkedDays.includes(day),
              'is-today': isToday(day),
              'is-past': isPast(day) && !state.checkedDays.includes(day)
            }"
          >
            <span class="day-number">{{ day }}</span>
            <span v-if="state.checkedDays.includes(day)" class="day-tag">已签</span>
            <span v-else-if="isToday(day)" class="day-tag">今天</span>
          </div>
        </div>

        <div class="calendar-legend">
          <span class="legend-item"><i class="dot checked"></i>已签到</span>
          <span class="legend-item"><i class="dot today"></i>今天</span>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { reactive, computed, onMounted, ref } from 'vue'
import {
  Calendar, CircleCheckFilled, Present, ArrowRight, ArrowLeft, Coin
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'

const loading = reactive({
  status: false,
  checkin: false
})

const state = reactive({
  checkedDays: [],
  consecutiveDays: 0,
  todayChecked: false,
  totalPoints: 0
})

const date = new Date()
const realYear = date.getFullYear()
const realMonth = date.getMonth() + 1
const realDay = date.getDate()

const currentYear = ref(realYear)
const currentMonth = ref(realMonth)

const weekdays = ['日', '一', '二', '三', '四', '五', '六']

const daysInMonth = computed(() => new Date(currentYear.value, currentMonth.value, 0).getDate())
const firstDayOffset = computed(() => new Date(currentYear.value, currentMonth.value - 1, 1).getDay())
const monthCheckedCount = computed(() => state.checkedDays.length)

const isToday = (day) => day === realDay && currentMonth.value === realMonth && currentYear.value === realYear
const isCurrentMonth = computed(() => currentYear.value === realYear && currentMonth.value === realMonth)

const isPast = (day) => {
  if (currentYear.value !== realYear) return currentYear.value < realYear
  if (currentMonth.value !== realMonth) return currentMonth.value < realMonth
  return day < realDay
}

const prevMonth = () => {
  if (currentMonth.value === 1) {
    currentMonth.value = 12
    currentYear.value--
  } else {
    currentMonth.value--
  }
  fetchStatus()
}

const nextMonth = () => {
  if (currentMonth.value === 12) {
    currentMonth.value = 1
    currentYear.value++
  } else {
    currentMonth.value++
  }
  fetchStatus()
}

const fetchStatus = async () => {
  loading.status = true
  try {
    // 强制把参数拼接到 URL 上，防止被自定义的 request 拦截器吞掉 params 对象
    const url = `/user/checkin/status?year=${currentYear.value}&month=${currentMonth.value}`
    const res = await request.get(url)

    if (res.code === 200 && res.data) {
      // 后端已支持按年月查询历史数据，直接赋值
      state.checkedDays = res.data.checkedDays || []

      // 保护顶部总览数据：只有在查看当前月时，才覆盖总览数据（防止用户看历史月份导致顶部总积分和打卡天数突变）
      if (isCurrentMonth.value) {
        state.consecutiveDays = res.data.consecutiveDays || 0
        state.todayChecked = res.data.todayChecked || false
        state.totalPoints = res.data.totalPoints || 0
      }
    }
  } catch (error) {
    console.error('Failed to get checkin status:', error)
  } finally {
    loading.status = false
  }
}

const doCheckin = async () => {
  if (state.todayChecked) return

  loading.checkin = true
  try {
    const res = await request.post('/user/checkin')
    if (res.code === 200 && res.data) {
      const data = res.data
      state.consecutiveDays = data.consecutiveDays || state.consecutiveDays + 1
      state.totalPoints = data.totalPoints || state.totalPoints
      state.todayChecked = true

      if (!state.checkedDays.includes(realDay)) {
        state.checkedDays.push(realDay)
      }

      let msg = `签到成功！获得 ${data.pointsEarned} 积分。`
      if (data.bonusRemark) msg += ` ${data.bonusRemark}`
      ElMessage.success({
        message: msg,
        type: 'success',
        duration: 3000
      })
    }
  } catch (error) {
    console.error('Checkin failed:', error)
  } finally {
    loading.checkin = false
  }
}

onMounted(() => {
  fetchStatus()
})
</script>

<style scoped>
.points-page {
  min-height: 100vh;
  background: #f6f7fb;
  padding-bottom: 60px;
}

.breadcrumb-container {
  max-width: 1000px;
  margin: 20px auto 0;
  padding: 0 20px;
}

.main-content {
  max-width: 1000px;
  margin: 22px auto 30px;
  padding: 0 20px;
}

/* ---------- 顶部卡片区 ---------- */
.hero-section {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 18px;
  margin-bottom: 22px;
}

.checkin-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px;
  padding: 26px 30px;
  background: linear-gradient(135deg, #ff6b5e 0%, #ff4d4f 55%, #ef3b3f 100%);
  color: #fff;
  box-shadow: 0 16px 30px -16px rgba(255, 77, 79, 0.6);
  display: flex;
  align-items: center;
}

.checkin-card::before,
.checkin-card::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.checkin-card::before {
  width: 220px;
  height: 220px;
  right: -70px;
  top: -90px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0) 70%);
}

.checkin-card::after {
  width: 160px;
  height: 160px;
  left: -50px;
  bottom: -90px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 70%);
}

.checkin-main {
  position: relative;
  z-index: 1;
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 28px;
}

.points-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 0;
}

.points-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.5px;
  color: rgba(255, 255, 255, 0.88);
}

.points-label .el-icon {
  font-size: 15px;
}

.points-value {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: 8px;
}

.value {
  font-size: 58px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -1px;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
}

.unit {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
}

.checkin-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-width: 176px;
  padding-left: 28px;
  border-left: 1px solid rgba(255, 255, 255, 0.22);
}

.checkin-btn {
  width: 100%;
  height: 46px;
  padding: 0 24px;
  border-radius: 23px;
  border: none;
  background: #fff;
  color: #ff4d4f;
  font-size: 15px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 10px 20px -8px rgba(0, 0, 0, 0.25);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.checkin-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  background: #fff7f7;
  box-shadow: 0 14px 24px -10px rgba(0, 0, 0, 0.3);
}

.checkin-btn.is-checked,
.checkin-btn.is-checked.is-disabled,
.checkin-btn.is-checked:disabled {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
  box-shadow: none;
  opacity: 1;
  border: 1px solid rgba(255, 255, 255, 0.35);
}

.checkin-btn.is-loading {
  background: #fff;
  color: #ff4d4f;
  opacity: 1;
}

.streak-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
  font-size: 12px;
  color: #fff;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.28);
  padding: 4px 12px;
  border-radius: 999px;
  white-space: nowrap;
}

.streak-pill strong {
  font-size: 14px;
  font-weight: 800;
  color: #fff3bf;
  margin: 0 1px;
}

.logs-link {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9) !important;
}

.logs-link :deep(.el-link__inner) {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.logs-link:hover {
  color: #fff !important;
}

/* 商城入口卡 */
.mall-card {
  position: relative;
  overflow: hidden;
  cursor: pointer;
  border-radius: 22px;
  padding: 24px 24px;
  background: linear-gradient(135deg, #fffaf0 0%, #ffeccf 100%);
  border: 1px solid #ffe3ba;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  transition: all 0.3s ease;
}

.mall-card::after {
  content: '';
  position: absolute;
  right: -36px;
  bottom: -46px;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: rgba(255, 183, 77, 0.2);
  pointer-events: none;
}

.mall-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 16px 28px -16px rgba(255, 159, 67, 0.65);
}

.mall-text {
  position: relative;
  z-index: 1;
}

.mall-text h3 {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 800;
  color: #8a4b08;
}

.mall-text p {
  margin: 0 0 14px;
  font-size: 13px;
  color: #b07a3a;
}

.mall-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #ffa940, #ff7a18);
  padding: 7px 14px;
  border-radius: 999px;
  box-shadow: 0 8px 14px -6px rgba(255, 122, 24, 0.65);
}

.mall-icon {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.9), 0 12px 20px -12px rgba(255, 159, 67, 0.7);
}

.mall-icon .el-icon {
  font-size: 36px;
  color: #ff8a1f;
}

/* ---------- 签到日历 ---------- */
.calendar-card {
  background: #fff;
  border-radius: 22px;
  padding: 24px 28px 20px;
  box-shadow: 0 12px 30px -20px rgba(15, 23, 42, 0.22);
  border: 1px solid #eef0f4;
}

.calendar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.calendar-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.calendar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #1f2937;
}

.calendar-title .el-icon {
  font-size: 19px;
  color: #ff4d4f;
}

.month-count {
  font-size: 12px;
  font-weight: 600;
  color: #ff4d4f;
  background: #fff1f0;
  padding: 3px 10px;
  border-radius: 999px;
  white-space: nowrap;
}

.month-selector {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #f7f8fa;
  border-radius: 999px;
  padding: 4px;
}

.month-arrow {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.month-arrow:hover:not(:disabled) {
  background: #fff;
  color: #ff4d4f;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.month-arrow:disabled {
  color: #cbd5e1;
  cursor: not-allowed;
}

.month-label {
  min-width: 96px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: #334155;
  font-variant-numeric: tabular-nums;
}

.weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;
}

.weekday {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
}

.weekday.weekend {
  color: #f0a1a1;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 10px;
}

.day-cell {
  position: relative;
  height: 74px;
  border-radius: 14px;
  background: #f8f9fb;
  border: 1px solid transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  transition: all 0.25s ease;
}

.day-cell:hover:not(.is-checked):not(.empty) {
  background: #fff5f5;
  border-color: #ffe0e0;
}

.day-cell.empty {
  background: transparent;
  border-color: transparent;
  visibility: hidden;
}

.day-number {
  font-size: 15px;
  font-weight: 600;
  line-height: 1;
  color: #475569;
  font-variant-numeric: tabular-nums;
}

.day-tag {
  font-size: 10px;
  line-height: 1;
  font-weight: 600;
  color: #ff4d4f;
}

.day-cell.is-past .day-number {
  color: #a8b3c4;
}

.day-cell.is-today {
  background: #fff;
  border: 1.5px solid #ffb3b3;
}

.day-cell.is-today .day-number {
  color: #ff4d4f;
  font-weight: 700;
}

.day-cell.is-checked {
  background: linear-gradient(135deg, #ff7b72 0%, #ff4d4f 100%);
  border-color: transparent;
  box-shadow: 0 10px 18px -10px rgba(255, 77, 79, 0.6);
}

.day-cell.is-checked:hover {
  transform: translateY(-2px);
}

.day-cell.is-checked .day-number {
  color: #fff;
  font-weight: 700;
}

.day-cell.is-checked .day-tag {
  color: rgba(255, 255, 255, 0.92);
}

.calendar-legend {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  font-size: 12px;
  color: #94a3b8;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
}

.dot.checked {
  background: linear-gradient(135deg, #ff7b72, #ff4d4f);
}

.dot.today {
  background: #fff;
  border: 1.5px solid #ffb3b3;
}

/* ---------- 响应式 ---------- */
@media (max-width: 900px) {
  .breadcrumb-container,
  .main-content {
    padding: 0 14px;
  }

  .hero-section {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .checkin-card {
    padding: 22px 20px;
  }

  .checkin-main {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .checkin-side {
    align-items: flex-start;
    min-width: 0;
    padding-left: 0;
    padding-top: 16px;
    border-left: none;
    border-top: 1px solid rgba(255, 255, 255, 0.22);
  }

  .checkin-btn {
    width: auto;
    padding: 0 26px;
  }

  .value {
    font-size: 46px;
  }

  .mall-card {
    padding: 20px;
  }

  .mall-icon {
    width: 60px;
    height: 60px;
  }

  .mall-icon .el-icon {
    font-size: 30px;
  }

  .calendar-card {
    padding: 18px 14px 14px;
  }

  .calendar-title {
    font-size: 16px;
  }

  .days-grid {
    gap: 6px;
  }

  .day-cell {
    height: 58px;
    border-radius: 12px;
  }

  .day-number {
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .day-cell {
    height: 48px;
    border-radius: 10px;
  }

  .day-number {
    font-size: 13px;
  }

  .day-tag {
    display: none;
  }

  .month-count {
    display: none;
  }

  .month-label {
    min-width: 84px;
    font-size: 13px;
  }
}
</style>
