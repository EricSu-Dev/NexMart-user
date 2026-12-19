import request from '@/utils/request'

export const productApi = {
  getPage: (params) => request.get('/user/product/page', { params }),
  getDetail: (id) => request.get(`/user/product/${id}`),
  getPriceComparison: (id) => request.get(`/user/product/${id}/price-comparison`),
  // Includes search and model time; cancellation is silent and handled by the dialog.
  analyzePrice: (id, specId = null, signal) => request.post(
    `/ai/product-price-analysis/${id}`,
    specId === null || specId === undefined ? {} : { specId },
    { timeout: 20000, signal, silent: true }
  )
}
