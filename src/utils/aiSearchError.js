const KNOWN_MESSAGES = {
  '请补充要找的商品、预算或库存要求': '请补充要找的商品、预算或库存要求。',
  '当前只识别到暂未生效的要求，请补充要搜索的商品名称或选择一个商品类别':
    '当前只识别到暂未生效的要求，请补充要搜索的商品名称或选择一个商品类别。',
  '请先给出预算上限，再调整预算': '还没有预算上限，请先说明预算，例如“300 元以内”。',
  '调整后的预算低于 0 元，请设置新的预算或取消预算限制': '调整后的预算低于 0 元，请设置新的预算或取消预算限制。',
  '最低价不能高于最高价，请调整预算': '最低价不能高于最高价，请调整预算。',
  '价格须为有效金额，最多两位小数': '价格格式不正确，请填写有效金额，最多两位小数。',
  'AI 返回的搜索条件无效，请换一种说法': 'AI 没能准确理解这些条件，请换一种说法再试。',
  'AI 暂时无法解析搜索条件，请稍后重试': 'AI 暂时无法解析搜索条件，请稍后重试。',
  '请求过于频繁': '请求过于频繁，请稍等片刻再试。',
  '提问过于频繁，请稍后再试': '请求过于频繁，请稍等片刻再试。',
  '无权限访问': '当前账号无法使用这个功能，请确认登录状态后再试。',
  '登录已过期，请重新登录': '登录已过期，请重新登录。'
}

const FALLBACKS = {
  interpret: 'AI 搜索暂时不可用，请稍后重试，或改用普通搜索。',
  products: '商品列表加载失败，请稍后重试。',
  paging: '这一页加载失败，请重试。',
  recommend: '暂时无法挑选商品，可以稍后重试。'
}

// 仅返回固定的安全文案，不直接展示后端或异常中的任意字符串。
export function aiSearchErrorMessage(error, scene = 'interpret') {
  const status = error?.response?.status
  if (status === 401) return '登录已过期，请重新登录。'
  if (status === 403) return '当前账号无法使用这个功能，请确认登录状态后再试。'
  if (status === 429) return '请求过于频繁，请稍等片刻再试。'

  const message = typeof error?.message === 'string' ? error.message.trim() : ''
  if (Object.prototype.hasOwnProperty.call(KNOWN_MESSAGES, message)) return KNOWN_MESSAGES[message]

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' || /timeout/i.test(message)) {
    return '请求超时，请检查网络后重试。'
  }
  if (error?.code === 'ERR_NETWORK' || (error?.isAxiosError && !error.response)) {
    return '网络连接失败，请检查网络后重试。'
  }
  return FALLBACKS[scene] || FALLBACKS.interpret
}