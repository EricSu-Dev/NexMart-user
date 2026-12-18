// Buffer SSE lines across network chunks. Only a blank line dispatches an event.
export function createChatSseParser() {
  let lineBuffer = ''
  let skipLineFeed = false
  let type = 'message'
  let data = []

  return function push(chunk) {
    if (!chunk) return []
    if (skipLineFeed && chunk.startsWith('\n')) chunk = chunk.slice(1)
    skipLineFeed = chunk.endsWith('\r')
    const events = []
    let start = 0
    for (const ending of chunk.matchAll(/\r\n|\r|\n/g)) {
      const line = lineBuffer + chunk.slice(start, ending.index)
      start = ending.index + ending[0].length
      lineBuffer = ''
      if (!line) {
        if (data.length) events.push({ type: type || 'message', data: data.join('\n') })
        type = 'message'
        data = []
        continue
      }
      const colon = line.indexOf(':')
      const field = colon < 0 ? line : line.slice(0, colon)
      const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '')
      if (field === 'event') type = value
      if (field === 'data') data.push(value)
    }
    lineBuffer += chunk.slice(start)
    return events
  }
}

export function parseToolStatus(data) {
  try {
    const event = JSON.parse(data)
    if (typeof event?.callId !== 'string' || !event.callId.trim() ||
        typeof event.label !== 'string' || !event.label.trim() ||
        !['running', 'success', 'error'].includes(event.status)) return null
    return { callId: event.callId, label: event.label.trim(), status: event.status }
  } catch {
    return null
  }
}
