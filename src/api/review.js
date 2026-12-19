import request from '@/utils/request'

export const reviewApi = {
  create: (data) => request.post('/user/reviews', data),
  generateDraft: (data) => request.post('/ai/review-draft', data, { timeout: 25000 }),
  list: (params, config) => request.get('/user/reviews', { ...config, params }),
  summarize: (productId) => request.post(`/ai/review-summary/${productId}`, null, { timeout: 25000 }),
  detail: (id) => request.get(`/user/reviews/${id}`),
  toggleLike: (id) => request.post(`/user/reviews/${id}/like`),
  getComments: (id) => request.get(`/user/reviews/${id}/comments`),
  addComment: (id, data) => request.post(`/user/reviews/${id}/comments`, data),
  deleteReview: (id) => request.delete(`/user/reviews/${id}`),
  deleteComment: (reviewId, commentId) => request.delete(`/user/reviews/${reviewId}/comments/${commentId}`)
}
