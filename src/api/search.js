import request from '@/utils/request'

function previousUnsupportedPayload(list) {
  if (!Array.isArray(list) || !list.length) return null
  return list
    .filter(item => item && typeof item.code === 'string' && item.code.trim())
    .slice(0, 5)
    .map(item => {
      const hint = { code: item.code.trim() }
      if (typeof item.term === 'string' && item.term.trim()) hint.term = item.term.trim()
      return hint
    })
}

export const searchApi = {
  getHotKeywords: () => request.get('/user/search/hot'),
  getAiProductExamples: () => request.get('/ai/product-search/examples', { silent: true }),
  getAiProductFilters: (question, previous, previousUnsupported) => {
    const payload = { question, previous }
    const hints = previousUnsupportedPayload(previousUnsupported)
    if (hints?.length) payload.previousUnsupported = hints
    return request.post('/ai/product-search', payload, { timeout: 25000, silent: true })
  },
  getAiRecommendations: (payload) =>
    request.post('/ai/search-recommendations', payload, { timeout: 25000, silent: true })
}