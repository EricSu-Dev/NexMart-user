import request from '@/utils/request'

export const customerServiceApi = {
  createOrGetSession: () => request.post('/user/cs/session/create'),
  getHandoffDraft: (payload) => request.post('/ai/handoff-draft', payload, { timeout: 25000 }),
  getWebSocketTicket: () => request.post('/common/ws-ticket?channel=cs'),
  getMessages: (sessionId) => request.get(`/user/cs/session/${sessionId}/history`),
  getOrderCards: (params) => request.get('/user/cs/session/orderCards', { params }),
  getUnreadCount: (sessionId) => request.get('/user/cs/unreadCount', { params: { sessionId } })
}
