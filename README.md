# cf2-front — CF 练手项目前端（React / Vite）

这是把老 PHP 项目（`D:/php/cf`）重做成前后端分离之后的**前端页面工程**。
页面功能和老项目一一对应，但界面样式全部重新设计（暗色战术风）；所有数据都通过 `/api/**` 从 Java 后端 `D:/web/cf2-back` 获取。

- 技术栈：**React 18 + Vite 6 + React Router 6 + Redux Toolkit + axios + Ant Design 5 + Less**
- 语言：纯 **JavaScript（.jsx）**，没有用 TypeScript
- 端口：**5173**（Vite 开发服务器），`/api` 请求自动代理到后端 `http://127.0.0.1:8081`
- 代码里写了大量中文注释，适合 React 萌新边看边学

---

## 一、目录结构

```
cf2-front/
├─ index.html                      页面模板（只有一个 <div id="root">，React 把页面渲染进去）
├─ vite.config.js                  Vite 配置：React 插件 + 5173 端口（监听 127.0.0.1）+ /api 代理到后端 8081 + 放行花生壳域名
├─ package.json                    依赖清单（相当于后端的 pom.xml）
├─ public/
│   └─ images/                     静态图片：logo、占卜/刮刮乐/宝箱的图片素材、默认头像等
└─ src/
   ├─ main.jsx                     ★ 入口文件：挂载 React、Redux、路由、antd 主题
   ├─ App.jsx                      ★ 路由表：地址 -> 页面组件
   ├─ styles/
   │   ├─ global.less              全局样式：CSS 变量（主题色）、重置、滚动条、通用类
   │   └─ mixins.less              Less 混入：.cf-panel() 面板、.cf-section-title() 标题等
   ├─ api/
   │   ├─ request.js               axios 实例：统一处理 code=401 跳登录、code!=0 抛错
   │   └─ index.js                 所有后端接口函数（一个函数对应一个接口）
   ├─ store/
   │   ├─ index.js                 Redux store 入口
   │   └─ authSlice.js             登录态：普通用户 user / 管理员 admin
   ├─ layouts/
   │   ├─ RequireAuth.jsx          路由守卫：没登录就跳登录页；已登录再进登录/注册页就跳回首页
   │   ├─ UserLayout.jsx (+.less)  前台外壳：顶部导航 + 页脚
   │   └─ AdminLayout.jsx (+.less) 后台外壳：左侧菜单 + 顶栏
   ├─ components/                  可复用小组件（每个组件配一个同名 .less）
   │   ├─ PageHeader.jsx           页面顶部标题区
   │   ├─ PageLoading.jsx          全屏加载中
   │   ├─ UserAvatar.jsx           用户头像（没有头像时显示默认图）
   │   ├─ AssetBar.jsx             资产数字条（QB / CF点 / 钥匙 ...）
   │   ├─ NoticeBanner.jsx         顶部公告/活动说明条
   │   ├─ GonggaoPanel.jsx         中奖公告面板
   │   ├─ WarehouseModal.jsx       游戏仓库弹窗
   │   └─ RecordsModal.jsx         我的记录弹窗（带标签页 + 分页）
   ├─ constants/
   │   └─ adminRecords.jsx         后台 13 种流水记录的筛选条件、表格列配置
   ├─ utils/format.js              时间戳格式化、图片地址转换等小工具
   └─ pages/
      ├─ auth/                     登录 / 注册 / 管理员登录 / 改密码 / 设置头像
      ├─ HomePage.jsx              首页（点赞、仓库概览、公告、中奖公告）
      ├─ ShopPage.jsx              游戏商城
      ├─ ZhanbuPage.jsx            占卜翻牌
      ├─ GuagualePage.jsx          刮刮乐
      ├─ BaoxiangPage.jsx          生财宝箱
      ├─ LunhuiPage.jsx            轮回抽奖（16 格奖池、自选武器、钥匙递增消耗）
      ├─ CdkeyPage.jsx             CDKEY 兑换（输入 CDKEY 兑换 QB）
      ├─ ChatPage.jsx              聊天室
      └─ admin/                    后台管理页面
         ├─ DashboardPage.jsx      控制台（数据概览）
         ├─ UsersPage.jsx          用户信息（看密码、改权限）
         ├─ DepotsPage.jsx         仓库信息
         ├─ ZhanbuUsersPage.jsx    占卜信息
         ├─ GuagualeUsersPage.jsx  刮刮乐信息
         ├─ BaoxiangUsersPage.jsx  生财宝箱信息
         ├─ LunhuiUsersPage.jsx    轮回抽奖信息
         ├─ GoodsPage.jsx          商品信息（商品增删改查、改折扣、进货）
         ├─ CdkeyPage.jsx (+.less) 生成 CDKEY（选面额，生成后自动发聊天室）
         ├─ RecordsPage.jsx        13 种流水记录通用页（配合 constants/adminRecords.jsx）
         ├─ NoticesPage.jsx        公告设置
         ├─ AdminChatPage.jsx      站长聊天室
         ├─ AdminFilterBar.jsx     后台筛选栏小组件
         └─ AdminPages.less        后台列表页共用样式
```

> 每个页面 / 组件都是 `Xxx.jsx`（结构 + 逻辑）配一个 `Xxx.less`（样式）。
> 样式不是 CSS Modules，类名都是全局的，所以各页面都用了自己的前缀（如 `.chat-`、`.bx-`、`.admin-`）避免重名。

---

## 二、运行方式

### 1. 先把后端跑起来

后端工程在 `D:/web/cf2-back`，需要本机 MySQL80 的 `cf2` 库正常运行。启动命令见它的 `README.md`，简单说：

```bash
cd D:/web/cf2-back
"D:/Java/jdk1.8.0_191/bin/java" -Dfile.encoding=UTF-8 -jar target/cf2-back-1.0.0.jar
```

看到 `Tomcat started on port(s): 8081` 即成功。可以访问 <http://127.0.0.1:8081/api/auth/me> 确认（未登录时返回 `{"code":401,...}` 的 JSON）。

### 2. 再启动前端

```bash
cd D:/web/cf2-front
npm install        # 第一次运行需要装依赖（node_modules 不进版本库）
npm run dev        # 启动 Vite 开发服务器，默认 http://127.0.0.1:5173
```

打开浏览器访问 <http://127.0.0.1:5173> 即可。改代码保存后页面会自动热更新。

### 3. 打包上线（可选）

```bash
npm run build      # 产物输出到 dist/ 目录（静态文件，交给 Nginx 等托管）
npm run preview    # 本地预览打包结果
```

### 4. 公网访问（可选，花生壳内网穿透）

家里宽带没有公网 IP，所以用花生壳（hsk-cli）把本机 5173 端口映射到公网，长期映射：

- 公网地址：<https://741a58c8d6e8.eicp.fun> → 本机 `127.0.0.1:5173`（公网 https，内网 http）
- 映射由花生壳引擎提供（Windows 服务，开机自启）：`hsk-cli engine mapping list --format json` 查看，
  `hsk-cli engine mapping delete 1798376493720713` 删除
- 要让公网能打开，本机的 MySQL、后端 8081、前端 5173 都得在运行，缺一个都不行
- 只映射了 5173，MySQL 3306 没有暴露到公网

`vite.config.js` 里为此加了两项配置：

| 配置 | 为什么需要 |
|---|---|
| `server.host: '127.0.0.1'` | 强制监听 IPv4 回环。Vite 默认只监听 `[::1]`（IPv6），而花生壳引擎拨的是 `127.0.0.1:5173`，不设会连不上（引擎日志报 `dial target tcp://127.0.0.1:5173 failed`）。设了以后本机 `http://localhost:5173` 照常能开 |
| `server.allowedHosts: ['.eicp.fun']` | 放行花生壳域名。Vite 6 默认只认 localhost 等本机 Host，陌生域名请求会直接返回 `Blocked request. This host is not allowed.`，`.eicp.fun` 表示放行所有 `*.eicp.fun` 子域名 |

以后换了花生壳域名，把 `.eicp.fun` 改成新域名的后缀即可。

本地测试账号（来自本机 `cf2` 库）：

| 身份 | 账号 | 密码 | 入口 |
|---|---|---|---|
| 普通用户 | 南部老6 | 123456 | <http://127.0.0.1:5173/login> |
| 管理员（站长） | 不需要账号 | 123456 | <http://127.0.0.1:5173/admin/login> |

---

## 三、页面与路由一览

### 前台（需要普通用户登录）

| 地址 | 页面 | 主要功能 |
|---|---|---|
| `/` | 首页 | 站长公告、点赞领 QB、仓库概览、中奖公告、我的宝箱/仓库入口、点赞记录 |
| `/shop` | 游戏商城 | 商品列表（QB / CF点 两种支付、折扣实时显示）、购买、我的购买记录 |
| `/zhanbu` | 占卜翻牌 | 买占卜球、选武器翻牌（3 张卡）、仓库、我的翻牌 / 购买记录、中奖公告 |
| `/guaguale` | 刮刮乐 | 充值得 CF点 + 刮刮卡、刮卡、积分兑换武器、三类记录、中奖公告 |
| `/shengcaibaoxiang` | 生财宝箱 | 买钥匙、开宝箱得 CF点（最高 88800）、开箱记录、购买记录、中奖公告 |
| `/lunhui` | 轮回抽奖 | 买钥匙（10QB=1 把，100QB=11 把）、5×5 棋盘外圈 16 格抽中即出池（含 2000~12000 CF点 六种奖品格）、两个自选格先选武器（王者 / 传说）、每抽消耗钥匙按 2~400 把递增（参考 CF 通行证轮回档位）、武器存入游戏仓库 / CF点直接充入账户、16 格抽完开启新一轮、购买 / 中奖记录（含是否公告）、中奖公告（抽中王者 / 传说武器上榜） |
| `/cdkey` | CDKEY兑换 | 输入站长在聊天室发放的 CDKEY 兑换 QB；每枚只能兑换一次，先到先得 |
| `/chat` | 聊天室 | 公共聊天（每 2 秒轮询新消息）、发言、点别人头像看 TA 的仓库 |
| `/account/password` | 修改密码 | 原密码 + 新密码 |
| `/account/avatar` | 设置头像 | 选择图片上传，后端裁剪成正方形头像 |

### 公开页面

| 地址 | 页面 |
|---|---|
| `/login` | 用户登录（用户名 + 密码） |
| `/register` | 用户注册（检查用户名是否可用） |
| `/admin/login` | 管理员登录（只需密码） |

### 后台（需要管理员登录，地址都以 `/admin` 开头）

| 地址 | 页面 | 主要功能 |
|---|---|---|
| `/admin` | 控制台 | 统计数字 + 四张最新中奖公告 |
| `/admin/users` | 用户信息 | 筛选、查看密码、切换登录/点赞/聊天权限 |
| `/admin/depots` | 仓库信息 | 筛选用户名 / 用户ID / 武器名称，查看任意用户仓库（武器总件数） |
| `/admin/zhanbu` | 占卜信息 | 占卜球、中奖次数、累计消费 |
| `/admin/guaguale` | 刮刮乐信息 | 积分、刮刮卡、刮卡次数、累计花费 |
| `/admin/baoxiang` | 生财宝箱信息 | 钥匙、中奖/开箱次数、累计消费、累计获得 CF点 |
| `/admin/lunhui` | 轮回抽奖信息 | 剩余钥匙、本轮已抽次数与状态（进行中 / 已抽完）、累计消费 |
| `/admin/goods` | 商品信息 | 商品增删改查（名称、QB/CF点 价格、折扣、库存、图片链接、描述，可按名称搜索；商品名称随便起，购买后按商品名称原样发到买家仓库）、调整折扣、进货、上下架状态 |
| `/admin/cdkey` | 生成CDKEY | 选择面额（100~1000QB，100 的整数倍）生成，自动以站长身份发到聊天室，可一键复制 |
| `/admin/goods/buy` | 商城购买记录 | 流水查询（13 种记录页之一） |
| `/admin/zhanbu/goumai` `/admin/zhanbu/fanpai` | 占卜购买 / 翻牌记录 | 同上 |
| `/admin/guaguale/chongzhi` `/admin/guaguale/guaka` `/admin/guaguale/duihuan` | 刮刮乐充值 / 刮卡 / 兑换记录 | 同上 |
| `/admin/baoxiang/goumai` `/admin/baoxiang/kaixiang` | 宝箱购买 / 开箱记录 | 同上 |
| `/admin/lunhui/goumai` `/admin/lunhui/choujiang` | 轮回抽奖购买 / 中奖记录 | 同上 |
| `/admin/dianzan` | 点赞记录 | 同上 |
| `/admin/cdkey/records` `/admin/cdkey/redeem` | CDKEY生成 / 兑换记录 | 同上（生成记录能看每枚 CDKEY 未兑换 / 已兑换状态和兑换人） |
| `/admin/notices` | 公告设置 | 修改 8 条公告/说明，保存后前台立刻生效 |
| `/admin/chat` | 站长聊天室 | 以站长身份发言、看消息、点用户头像看仓库 |

> 13 种流水记录页共用 `RecordsPage.jsx`，每种记录的筛选项和表格列都在 `src/constants/adminRecords.jsx` 里配置。

---

## 四、新手需要知道的几个关键点

1. **请求是怎么到后端的**
   浏览器请求 `/api/xxx` → Vite 开发服务器代理到 `http://127.0.0.1:8081/api/xxx`。
   对浏览器来说前后端是“同一个地址”，所以 Cookie（`JSESSIONID`）能正常带着走，登录态不会丢。
   上线时用 Nginx 把 `/api` 反向代理到后端即可，前端代码不用改。

2. **接口统一用 `api.xxx()` 调用**（见 `src/api/index.js`）
   后端返回统一是 `{ code, message, data }`：`code === 0` 成功，其他都是失败。
   `src/api/request.js` 已经帮你处理好了：成功时把整个结果返回（`res.data` 是业务数据、`res.message` 是提示语），
   失败时自动弹出错误提示；`code === 401`（没登录）会自动跳到登录页。

3. **登录态放在 Redux 里**（见 `src/store/authSlice.js`）
   页面刷新后 Redux 会清空，所以路由守卫 `RequireAuth.jsx` 会先调用 `loadUser()` / `loadAdmin()`
   向后端 `/auth/me` 问一次“我是谁”，确认已登录才放行，否则跳到登录页。
   反过来，`/login`、`/register`、`/admin/login` 也会先确认一次：已经登录的用户 / 管理员
   再打开它们，会被直接跳回首页 / 后台，不会出现“没退出登录还能重新登录”的情况。

4. **antd 5 的主题**
   在 `src/main.jsx` 的 `themeConfig` 里统一配置了暗色算法和主色（橙色 `#ff7a1a`）。
   全局颜色变量（`--orange`、`--cyan` 等）在 `src/styles/global.less` 里用 CSS 变量定义。

5. **聊天室为什么用轮询**
   没上 WebSocket，保持老项目的做法：每 2 秒请求一次“比手里最大 id 更新的消息”，
   有就追加到列表末尾并自动滚动到底部。离开页面会清掉定时器。

---

## 五、常见问题

- **页面能打开但所有接口都报错 / 一直转圈**：先确认后端 8081 已启动、MySQL80 服务在运行。
- **修改代码后页面没变化**：确认 `npm run dev` 还在运行，终端里有没有编译报错。
- **端口 5173 被占用**：Vite 会自动换下一个端口（5174...），看终端输出的地址即可；
  或者把 `vite.config.js` 里的 `server.port` 改成别的。
- **换电脑后 npm 装依赖很慢**：可以给 npm 配国内镜像，例如 `npm config set registry https://registry.npmmirror.com`。
