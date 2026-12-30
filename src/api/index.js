/*
 * 所有后端接口的“函数清单”。
 * 页面里不要直接写 axios，而是 import { api } 后调用这里的方法，
 * 例如：const res = await api.getZhanbu()  →  res.data 就是页面数据，res.message 是提示语。
 *
 * 每个方法名都尽量和功能对应，参数就是后端接口需要的字段。
 */
import request from './request'

// 小助手：GET 请求把参数放到 URL 查询串里；POST 请求把参数以 JSON 放到请求体里
const get = (url, params) => request.get(url, { params })
const post = (url, data) => request.post(url, data)

export const api = {
  // ===================== 认证（用户） =====================
  /** 登录 { username, password } */
  login: (data) => post('/auth/login', data),
  /** 注销当前登录用户 */
  logout: () => post('/auth/logout'),
  /** 获取当前登录用户信息（刷新页面后用它恢复登录态） */
  getMe: () => get('/auth/me'),
  /** 注册 { username, password1, password2 } */
  register: (data) => post('/auth/register', data),
  /** 检查用户名是否可用 */
  checkUsername: (username) => get('/auth/checkusername', { username }),
  /** 修改密码 { password0, password1, password2 } */
  updatePassword: (data) => post('/auth/updatePassword', data),
  /** 上传头像（文件字段名必须是 file） */
  uploadAvatar: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return request.post('/auth/avatar', formData)
  },

  // ===================== 首页 / 仓库 / 聊天室 =====================
  /** 首页数据：用户、仓库、公告、全站点赞数 */
  getHomeIndex: () => get('/home/index'),
  /** 点赞领 QB */
  dianzan: () => post('/home/dianzan'),
  /** 我的点赞记录（分页） */
  getDianzanRecords: (page = 1) => get('/home/dianzan/records', { page }),
  /** 我的游戏仓库 */
  getMyDepot: () => get('/depot/me'),
  /** 查看指定用户的游戏仓库（聊天室点头像时用） */
  getUserDepot: (userid) => get(`/depot/user/${userid}`),
  /** 聊天室说明 */
  getChatInfo: () => get('/chat/info'),
  /** 拉取 id 大于 maxId 的聊天消息 */
  getChatMessages: (maxId = 0) => get('/chat/messages', { maxId }),
  /** 已兑换的 CDKEY 状态（聊天室轮询同步「已兑换」标记） */
  getChatCdkeyStatus: () => get('/chat/cdkey-status'),
  /** 发送聊天消息 */
  sendChatMessage: (msg) => post('/chat/send', { msg }),

  // ===================== 游戏商城 =====================
  /** 商城首页：商品列表 + 我的 QB/CF点 + 告示 */
  getShop: () => get('/shop'),
  /** 购买商品 { goodsid, payType: 'qb' | 'cfdian' } */
  buyGoods: (goodsid, payType) => post('/shop/buy', { goodsid, payType }),
  /** 我的购买记录（分页） */
  getShopRecords: (page = 1) => get('/shop/records', { page }),

  // ===================== 占卜翻牌 =====================
  /** 占卜页面初始化数据 */
  getZhanbu: () => get('/zhanbu'),
  /** 购买占卜球 { qb: 10 | 100 } */
  buyZhanbu: (qb) => post('/zhanbu/buy', { qb }),
  /** 翻牌 { weapon, card } */
  fanpai: (weapon, card) => post('/zhanbu/fanpai', { weapon, card }),
  /** 我的翻牌记录 */
  getZhanbuRecords: (page = 1) => get('/zhanbu/records', { page }),
  /** 我的购买占卜球记录 */
  getZhanbuBuyRecords: (page = 1) => get('/zhanbu/buyRecords', { page }),
  /** 占卜中奖公告 */
  getZhanbuGonggao: () => get('/zhanbu/gonggao'),

  // ===================== 刮刮乐 =====================
  /** 刮刮乐页面初始化数据 */
  getGuaguale: () => get('/guaguale'),
  /** 充值 { qb: 10 | 100 } */
  payGuaguale: (qb) => post('/guaguale/pay', { qb }),
  /** 刮卡 { obj: 武器key } */
  guaka: (obj) => post('/guaguale/guaka', { obj }),
  /** 积分兑换 { key: 武器key } */
  exchangeGuaguale: (key) => post('/guaguale/exchange', { key }),
  /** 我的充值记录 */
  getGuagualeChongzhi: (page = 1) => get('/guaguale/records/chongzhi', { page }),
  /** 我的刮卡记录 */
  getGuagualeGuaka: (page = 1) => get('/guaguale/records/guaka', { page }),
  /** 我的兑换记录 */
  getGuagualeDuihuan: (page = 1) => get('/guaguale/records/duihuan', { page }),
  /** 刮刮乐中奖公告 */
  getGuagualeGonggao: () => get('/guaguale/gonggao'),

  // ===================== 生财宝箱 =====================
  /** 生财宝箱页面初始化数据 */
  getBaoxiang: () => get('/baoxiang'),
  /** 购买钥匙 { qb: 10 | 100 } */
  buyBaoxiang: (qb) => post('/baoxiang/buy', { qb }),
  /** 开箱（消耗 1 把钥匙） */
  openBaoxiang: () => post('/baoxiang/open'),
  /** 我的购买钥匙记录 */
  getBaoxiangGoumai: (page = 1) => get('/baoxiang/records/goumai', { page }),
  /** 我的开箱记录 */
  getBaoxiangKaixiang: (page = 1) => get('/baoxiang/records/kaixiang', { page }),
  /** 宝箱中奖公告 */
  getBaoxiangGonggao: () => get('/baoxiang/gonggao'),

  // ===================== 轮回抽奖 =====================
  /** 轮回抽奖页面初始化数据（奖池、钥匙、消耗表、公告） */
  getLunhui: () => get('/lunhui'),
  /** 购买钥匙 { qb: 10 | 100 } */
  buyLunhui: (qb) => post('/lunhui/buy', { qb }),
  /** 自选格选武器 { slot: 1 | 2, pickId: 武器ID } */
  pickLunhui: (slot, pickId) => post('/lunhui/pick', { slot, pickId }),
  /** 抽奖（消耗钥匙，奖品由后端直接存入游戏仓库） */
  drawLunhui: () => post('/lunhui/draw'),
  /** 16 格全部抽完后开启新一轮 */
  resetLunhui: () => post('/lunhui/reset'),
  /** 我的购买钥匙记录 */
  getLunhuiGoumai: (page = 1) => get('/lunhui/records/goumai', { page }),
  /** 我的轮回中奖记录 */
  getLunhuiChoujiang: (page = 1) => get('/lunhui/records/choujiang', { page }),
  /** 轮回中奖公告 */
  getLunhuiGonggao: () => get('/lunhui/gonggao'),

  // ===================== CDKEY 兑换 =====================
  /** 凭 CDKEY 兑换 QB { cdkey }（需要登录） */
  redeemCdkey: (data) => post('/cdkey/redeem', data),

  // ===================== 后台管理：登录 =====================
  /** 管理员登录 { password } */
  adminLogin: (data) => post('/admin/login', data),
  /** 管理员注销 */
  adminLogout: () => post('/admin/logout'),
  /** 当前登录的管理员 */
  adminMe: () => get('/admin/me'),

  // ===================== 后台管理：统计 / 用户 / 仓库 / 活动数据 =====================
  /** 后台首页统计 */
  adminDashboard: () => get('/admin/dashboard'),
  /** 用户列表（params 里是筛选条件：username、userid、loginroot、registertime1、registertime2、page...） */
  adminUsers: (params) => get('/admin/users', params),
  /** 切换用户权限开关 { userid, field: 'loginroot' | 'dianzanroot' | 'chatroot' } */
  adminToggleRoot: (userid, field) => post('/admin/users/toggle', { userid, field }),
  /** 仓库列表（筛选：username、userid、item、page） */
  adminDepots: (params) => get('/admin/depots', params),
  /** 某个用户的完整仓库 */
  adminDepot: (userid) => get(`/admin/depots/${userid}`),
  /** 占卜用户数据（筛选：username、userid、is_zhongjiang、page） */
  adminZhanbu: (params) => get('/admin/zhanbu', params),
  /** 刮刮乐用户数据（筛选：username、userid、page） */
  adminGuaguale: (params) => get('/admin/guaguale', params),
  /** 生财宝箱用户数据（筛选：username、userid、is_zhongjiang、page） */
  adminBaoxiang: (params) => get('/admin/baoxiang', params),
  /** 轮回抽奖用户数据（筛选：username、userid、status=进行中|已抽完、page） */
  adminLunhui: (params) => get('/admin/lunhui', params),

  // ===================== 后台管理：商品 =====================
  /** 商品列表（params 可带筛选：keyword 按商品名称模糊搜索） */
  adminGoods: (params) => get('/admin/goods', params),
  /** 新增商品 { goodsname, qb, cfdian, zhekou, desc, logo, number } */
  adminCreateGoods: (data) => post('/admin/goods/create', data),
  /** 编辑商品 { goodsid, goodsname, qb, cfdian, zhekou, desc, logo, number } */
  adminUpdateGoods: (data) => post('/admin/goods/update', data),
  /** 删除商品 { goodsid } */
  adminDeleteGoods: (goodsid) => post('/admin/goods/delete', { goodsid }),
  /** 修改商品折扣 { goodsid, zhekou: 8 | 9 | 10 } */
  adminUpdateZhekou: (goodsid, zhekou) => post('/admin/goods/zhekou', { goodsid, zhekou }),
  /** 进货 { goodsid, x } */
  adminJinhuo: (goodsid, x) => post('/admin/goods/jinhuo', { goodsid, x }),
  /** 查询商品名称（进货前确认用） */
  adminGoodsName: (goodsid) => get('/admin/goods/name', { goodsid }),

  // ===================== 后台管理：CDKEY =====================
  /** 生成一枚 CDKEY { qb }（面额 100~1000，100 的整数倍；生成后自动以站长身份发到聊天室） */
  adminGenerateCdkey: (qb) => post('/admin/cdkey/generate', { qb }),

  // ===================== 后台管理：各类记录 =====================
  /**
   * 各类流水记录的分页查询（共 13 种）。
   * @param {string} type   记录类型：goodsBuy / zhanbuGoumai / zhanbuFanpai / guagualeChongzhi /
   *                        guagualeGuaka / guagualeDuihuan / baoxiangGoumai / baoxiangKaixiang /
   *                        lunhuiGoumai / lunhuiChoujiang / dianzan / cdkeyGenerate / cdkeyRedeem
   * @param {object} params 筛选条件 + page，例如 { username: '张', page: 1 }
   */
  adminRecords: (type, params) => get(`/admin/records/${type}`, params),

  // ===================== 后台管理：聊天室 / 公告 =====================
  /** 后台拉取聊天消息 */
  adminChatMessages: (maxId = 0) => get('/admin/chat/messages', { maxId }),
  /** 后台已兑换的 CDKEY 状态（同步「已兑换」标记） */
  adminChatCdkeyStatus: () => get('/admin/chat/cdkey-status'),
  /** 站长发送聊天消息 */
  adminSendChat: (msg) => post('/admin/chat/send', { msg }),
  /** 公告列表 */
  adminNotices: () => get('/admin/notices'),
  /** 修改公告 { noticeid, content } */
  adminUpdateNotice: (noticeid, content) => post('/admin/notices/update', { noticeid, content }),
}

export default request
