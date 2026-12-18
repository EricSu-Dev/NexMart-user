# NexMart 2.0.0 用户端 · AI 智能导购

在同一个购物流程里用自然语言找商品、看推荐理由、比较站内价格，再核对优惠与实付金额。用户端采用 Vue 3、Vite、Pinia 和 Element Plus，业务数据由 Spring Boot 后端提供。

[本次更新](CHANGELOG.md) · [后端与数据库配置](https://github.com/EricSu-Dev/NexMart) · [管理端](https://github.com/EricSu-Dev/NexMart-admin)

## 从一句话开始购物

| 入口 | 可以怎么试 | 应该看到什么 |
| --- | --- | --- |
| 首页 → AI 搜索 | 选择在售商品示例，再说“预算再降 500” | 查看条件标签，核对预算变化和保留的筛选项。候选不足时可取消预算 |
| 搜索结果 → 推荐 | 在当前页查看推荐理由 | 推荐卡片对应实际候选商品，点开可核对价格与库存 |
| 商品详情 | 查看站内比价、买家评价总结，选中商品咨询助手 | 价格比较基于本站样本，评价要点可追溯到样本评价 |
| 购物车 → 结算 | 选择优惠券，查看用券分析 | 对照预览金额、不可用原因和可领取的候选券，确认后自行下单 |
| 订单、售后 | 关联订单后问“这单还能退吗？” | 区分个人订单状态和商城通用规则，可确认摘要后转人工 |

首页的个性化推荐、收藏与浏览记录查找、积分建议及 AI 会话需要相应账号数据。普通搜索依然可用，按商品名称匹配。AI 搜索支持组合词和多轮条件调整。实际结果取决于库存、活动有效期和登录状态。

## 本地运行

先启动配套后端。建议使用 Node.js 22 和 npm，在本仓库根目录执行以下命令。

```bash
npm ci
npm run dev
```

打开 [首页](http://localhost:8085/user/)、[AI 搜索](http://localhost:8085/user/ai-search) 或 [AI 小助手](http://localhost:8085/user/ai-assistant)。开发服务器将 `/api` 和 `/ws` 转发至本机 8087。模型密钥只在后端配置。

执行 `npm run build` 生成 `dist/`。部署时使用 `/user/` 基路径，配置前端路由回退、API 与 WebSocket 代理，聊天 SSE 需关闭代理缓冲。支付宝使用沙箱，支付结果以服务端确认的订单状态为准。

## 维护入口

- [搜索页](src/views/AiSearch.vue) 管理条件追问、分页和推荐。
- [小助手](src/views/AIAssistant.vue) 管理会话和咨询对象，[SSE 解析](src/utils/chatSse.js) 区分工具状态、正文与结束标记。
- [结算页](src/views/Checkout.vue) 使用服务端预览，[用券分析](src/components/CheckoutCouponAdvice.vue) 展示方案差异。

[后端镜像](https://gitee.com/EricSu-Dev/NexMart) · [管理端镜像](https://gitee.com/EricSu-Dev/NexMart-admin)

## 项目截图

以下截图保留原有页面示例，部分界面早于本次改版。

![首页](docs/images/user-home.png)
![分类](docs/images/user-category.png)
![订单](docs/images/user-order.png)
![AI小助手](docs/images/user-ai-assistant.png)
![人工客服](docs/images/user-cs.png)
![积分商城](docs/images/user-points-mall.png)
![签到领积分](docs/images/user-checkin.png)
![领券中心](docs/images/user-coupon-center.png)
![秒杀](docs/images/user-seckill.png)
![订单结算页](docs/images/user-checkout.png)
![AI搜索](docs/images/user-ai-search.png)