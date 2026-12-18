import request from '@/utils/request'

export const searchApi = {
  getHotKeywords: () => request.get('/user/search/hot'),
  getAiProductExamples: () => request.get('/ai/product-search/examples'),
  getAiProductFilters: (question, previous) =>
    request.post('/ai/product-search', { question, previous }, { timeout: 25000 }),
  getAiRecommendations: (payload) =>
    request.post('/ai/search-recommendations', payload, { timeout: 25000 }),
  findPersonalProduct: (source, question) =>
    request.post('/ai/personal-product-search', { source, question }, { timeout: 25000 })
}
