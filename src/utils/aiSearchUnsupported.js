const TERM_PATTERN = /^[\p{Script=Han}A-Za-z0-9·+\- ]{1,12}$/u
const MAX_NOTICES = 3
const MAX_TERM_LENGTH = 12

const MESSAGES = {
  brand_exclusion: term => term
    ? `暂未应用：排除品牌「${term}」。结果中仍可能包含该品牌。`
    : '暂未应用：排除指定品牌。结果中仍可能包含该品牌。',
  product_choice: term => term
    ? `暂未应用：在「${term}」中任选其一。当前一次只能搜索一个商品或类别，请分别搜索或明确选择其中一个。`
    : '暂未应用：多个候选商品任选其一。当前一次只能搜索一个商品或类别，请分别搜索或明确选择其中一个。',
  color: term => term
    ? `暂未应用：颜色要求「${term}」。结果未按颜色筛选，无法确认该颜色有货。`
    : '暂未应用：颜色要求。结果未按颜色筛选，无法确认对应颜色有货。',
  spec: term => term
    ? `暂未应用：规格要求「${term}」。无法确认对应规格或库存。`
    : '暂未应用：规格要求。无法确认对应规格或库存。'
}

function safeTerm(value) {
  if (typeof value !== 'string') return null
  const term = value.trim()
  if (!term || [...term].length > MAX_TERM_LENGTH || !TERM_PATTERN.test(term)) return null
  return term
}

// 只信任有限类型编码，并从固定中文模板生成提示；旧响应缺少字段视为空。
export function normalizeUnsupported(list) {
  if (!Array.isArray(list)) return []
  const notices = []
  const seen = new Set()
  for (const item of list) {
    if (notices.length >= MAX_NOTICES) break
    if (!item || typeof item !== 'object') continue
    const code = typeof item.code === 'string' ? item.code.trim().toLowerCase() : ''
    if (!Object.prototype.hasOwnProperty.call(MESSAGES, code)) continue
    let term = null
    if (item.term != null && item.term !== '') {
      term = safeTerm(item.term)
      if (!term) continue
    }
    const key = `${code}:${term ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    notices.push({ key, code, term, message: MESSAGES[code](term) })
  }
  return notices
}

export function unsupportedHints(plan) {
  return normalizeUnsupported(plan?.unsupported).map(({ code, term }) => (term ? { code, term } : { code }))
}