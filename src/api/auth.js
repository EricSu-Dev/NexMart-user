import request from '@/utils/request'

const publicRequest = { skipAuth: true }

export const authApi = {
  login: (data) => request.post('/common/auth/login', data, publicRequest),
  register: (data) => request.post('/common/auth/register', data, publicRequest),
  getInfo: () => request.get('/common/auth/info'),
  sendResetCode: (phone) => request.post('/common/auth/reset-code', null, { ...publicRequest, params: { phone } }),
  resetPassword: (data) => request.post('/common/auth/reset-password', data, publicRequest),
  sendChangePhoneCode: (originPhone, newPhone) => request.post('/common/profile/change-phone-code', null, { params: { originPhone, newPhone } }),
  changePhone: (data) => request.post('/common/profile/change-phone', data)
}
