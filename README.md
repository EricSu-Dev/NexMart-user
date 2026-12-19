# NexMart 2.1.0 用户端 · AI 智能导购

在同一个购物流程里用自然语言找商品、看推荐理由、分析同款价格，再核对优惠与实付金额。用户端采用 Vue 3、Vite、Pinia 和 Element Plus，业务数据由 Spring Boot 后端提供。

[本次更新](CHANGELOG.md) · [后端与数据库配置](https://github.com/EricSu-Dev/NexMart) · [管理端](https://github.com/EricSu-Dev/NexMart-admin)

## 从一句话开始购物

| 入口 | 可以怎么试 | 应该看到什么 |
| --- | --- | --- |
| 首页 → AI 搜索 | 选择在售商品示例，再说“预算再降 500” | 查看条件标签，核对预算变化和保留的筛选项。候选不足时可取消预算 |
| 搜索结果 → 推荐 | 在当前页查看推荐理由 | 推荐卡片对应实际候选商品，点开可核对价格与库存 |
| 商品详情 | 选规格后点击 AI 选购分析、查看买家评价总结，咨询助手 | 优先展示同款参考区间。报价不足时，按实际采用的公开资料或本站商品信息给选购建议，当前价不含个人券 |
| 购物车 → 结算 | 选择优惠券，查看用券分析 | 对照预览金额、不可用原因和可领取的候选券，确认后自行下单 |
| 订单、售后 | 关联订单后问“这单还能退吗？” | 区分个人订单状态和商城通用规则，可确认摘要后转人工 |

首页的个性化推荐、收藏与浏览记录查找、AI 助手积分查询及 AI 会话需要相应账号数据。积分商城直接显示兑换资格和原因，原独立 AI 积分弹窗已移除，普通助手仍可查询余额、券差额及兑换建议。我的券包默认全部状态，支持类型与状态组合筛选。普通搜索依然可用，按商品名称匹配；未完全匹配时展示数据库相关商品并提供 AI 搜索入口。AI 搜索支持组合词和多轮条件调整。实际结果取决于库存、活动有效期和登录状态。

## AI 选购分析的依据

登录后点击才请求分析，有规格时须显式选择。关闭弹窗或切换商品、规格后，旧响应不会回填。`SAME_PRODUCT` 展示后端核实的同款区间及报价来源。`WEB_CONTEXT` 单列实际采用的公开资料。`PRODUCT_ONLY` 根据本站商品事实、所选规格和当前价生成选购分析与购买建议。未配置 Tavily 或联网不可用时仍可使用。后两层只展示本站价。零元、缺字段和空文案可正常展示，网络失败可重试。

可选 `TAVILY_API_KEY` 仅配置在后端，前端无需密钥。后端未配置、外部查询失败或保护设施不可用时降级，限流返回业务错误；实际搜索及 DeepSeek 效果需要另外联调，不将固定响应测试视为真实报价质量验收。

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