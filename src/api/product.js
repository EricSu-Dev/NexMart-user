import request from '@/utils/request'

export const productApi = {
  getPage: (params, config = {}) => request.get('/user/product/page', { params, ...config }),
  getDetail: (id) => request.get(`/user/product/${id}`)
}