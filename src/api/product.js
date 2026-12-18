import request from '@/utils/request'

export const productApi = {
  getPage: (params) => request.get('/user/product/page', { params }),
  getDetail: (id) => request.get(`/user/product/${id}`),
  getPriceComparison: (id) => request.get(`/user/product/${id}/price-comparison`),
  analyzePrice: (id) => request.post(`/ai/product-price-comparison/${id}`, null, { timeout: 25000 })
}
