# NexMart 2.2.1 用户端 · AI 智能导购

在同一个购物流程里用自然语言找商品、看推荐理由、查看本站售价，再核对优惠与实付金额。用户端采用 Vue 3、Vite、Pinia 和 Element Plus，业务数据由 Spring Boot 后端提供。

[本次更新](CHANGELOG.md) · [后端与数据库配置](https://github.com/EricSu-Dev/NexMart) · [管理端](https://github.com/EricSu-Dev/NexMart-admin)

## 从一句话开始购物

| 入口 | 可以怎么试 | 应该看到什么 |
| --- | --- | --- |
| 首页 → AI 搜索 | 选择在售商品示例，再说“预算再降 500” | 查看条件标签，核对预算变化和保留的筛选项。候选不足时可取消预算 |
| 搜索结果 → 推荐 | 在当前页查看推荐理由 | 推荐卡片对应实际候选商品，点开可核对价格与库存 |
| 商品详情 | 选择规格、查看买家评价总结或咨询助手 | 核对本站促销价、规格和库存，评价总结基于近期评价 |
| 购物车 → 结算 | 选择优惠券，查看用券建议 | 对照预览金额、不可用原因和可领取的候选券，确认后自行下单 |
| 订单、售后 | 关联订单后问“这单还能退吗？” | 区分个人订单状态和商城通用规则，可确认摘要后转人工 |

首页的个性化推荐、收藏与浏览记录查找、AI 助手积分查询及 AI 会话需要相应账号数据。积分商城直接显示兑换资格和原因，原独立 AI 积分弹窗已移除，普通助手仍可查询余额、券差额及兑换建议。我的券包默认全部状态，支持类型与状态组合筛选。普通搜索依然可用，按商品名称匹配；未完全匹配时展示数据库相关商品并提供 AI 搜索入口。AI 搜索支持组合词和多轮条件调整。实际结果取决于库存、活动有效期和登录状态。

## 2.2.1 · 查看全部分类结果

分类页每页展示 24 件商品，顶部数量是符合当前条件的商品总数。切换分类、搜索、修改价格区间或排序后回到第一页。翻页后，列表从吸顶筛选栏下方开始显示。

配合 2.2.1 后端使用。销量、价格或更新时间相同时，后端按商品 ID 确定顺序，避免同一批数据跨页重复或遗漏。

## 2.2.0 · 浏览与查单

首页最多展示 9 个热词，轮播适配 8:3 素材。进入分类页可从“全部商品”开始，组合关键词、排序与价格条件。向下滚动时，首页搜索、分类筛选和订单查询控件在各自页面保持可见。

在“我的订单”输入完整订单号或商品名称片段，例如“耳机”，即可查看匹配订单的全部商品。商品名称以购买时的记录为准。商品名查单和热词扩容需要配套的 2.2.0 后端。

购物车和结算页保留有效的 0 元活动价。大屏结算页左侧核对明细，右侧查看金额并提交订单。积分商城的“问 AI 积分怎么用”会打开导购助手。

## 购物车与筛选

购物车底部的「为你推荐」复用首页排序，排除购物车已有商品和明确不可售的商品。空购物车也可浏览推荐。分类页支持输入后自动搜索和价格筛选，券包筛选栏居中。配套管理端新增订单状态分布和热销商品 Top 5。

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