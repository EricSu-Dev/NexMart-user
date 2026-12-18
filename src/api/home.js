import request from '@/utils/request'

export const homeApi = {
  getPublicHomeSections: () => request.get('/user/home/section/public', { skipAuth: true, silent: true }),
  getHomeSections: () => request.get('/user/home/section', { silent: true }),
  submitRecommendationFeedback: (id, reason) => request.post('/user/home/section/recommendations/' + id + '/feedback', { reason }, { silent: true }),
  getRecommendationReason: (id) => request.get(`/ai/home-recommendation/${id}`, { silent: true }),
  explainRecommendation: (id) => request.post(`/ai/home-recommendation/${id}`, null, { timeout: 25000, silent: true })
}
