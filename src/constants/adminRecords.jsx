/*
 * 后台 13 种“流水记录”页面的配置表。
 *
 * 这些页面（商城购买、占卜购买/翻牌、刮刮乐充值/刮卡/兑换、宝箱购买/开箱、轮回抽奖购买/中奖、点赞、CDKEY生成/兑换）
 * 长相几乎一模一样：顶部一排筛选条件 + 一张分页表格。
 * 所以只写一个通用页面组件 RecordsPage，差异部分（筛选项、表格列、文字颜色）全部写在这张配置表里。
 *
 * 每一项配置的结构：
 *   title    页面标题
 *   subtitle 标题下方的一句说明
 *   filters  筛选项数组，每个筛选项：
 *              field       传给后端接口的参数名
 *              label       界面上显示的中文名
 *              type        'text' 输入框（默认） | 'select' 下拉框 | 'date' 日期选择
 *              options     下拉框的选项（type 为 select 时必填，第一个一般是“全部”）
 *              placeholder 输入框的占位提示
 *              wide        是否加宽（选项文字很长时用）
 *   columns  antd Table 的列配置数组：{ title 列名, dataIndex 字段名, render 自定义显示函数 }
 *
 * 下划线开头的 renderXxx 是小工具函数，用来把单元格里的原始值变成好看的小标签。
 */
import { formatTime } from '../utils/format'

// ---------- 单元格渲染小工具 ----------

/** 记录 ID：灰色小号等宽数字 */
function renderId(value) {
  return <span className="admin-id num">#{value}</span>
}

/** 用户 ID：等宽数字 */
function renderUserid(value) {
  return <span className="admin-num num">{value}</span>
}

/** 用户名：加粗 */
function renderUsername(value) {
  return <span className="admin-username">{value}</span>
}

/** 时间：秒级时间戳 → “2026-12-19 03:53:20”（带秒，方便后台核对先后顺序） */
function renderTime(value) {
  return <span className="num admin-time">{formatTime(value, true)}</span>
}

/** 是否公告：1 → 红色“公告”标签；0 → 灰色“不公告” */
function renderGonggao(value) {
  return Number(value) === 1 ? (
    <span className="admin-pill is-gonggao">公告</span>
  ) : (
    <span className="admin-muted">不公告</span>
  )
}

/** 折扣：数据库存的是数字 10 / 9 / 8 */
function renderZhekou(value) {
  const zhe = Number(value)
  if (zhe === 9) return <span className="admin-pill is-zhe9">9折</span>
  if (zhe === 8) return <span className="admin-pill is-zhe8">8折</span>
  return <span className="admin-pill is-zhe10">原价</span>
}

/** 占卜翻牌结果：带“CF点”的是安慰奖（青色），否则是中奖武器名（金色） */
function renderFanpai(value) {
  const text = String(value)
  return <span className={`admin-pill ${text.includes('CF点') ? 'is-cf' : 'is-win'}`}>{text}</span>
}

/** 刮刮乐武器名（用来判断刮卡结果是不是中了武器） */
const GUA_WEAPONS = ['M4A1-死神', 'AK47-无影', 'AWM-天龙', '屠龙', '沙鹰-修罗', '王者之心']

/** 刮刮乐刮卡结果：以武器名开头的是中奖（金色）/ “无”（灰色）/ 其余积分（青色） */
function renderGuaka(value) {
  const text = String(value)
  if (GUA_WEAPONS.some((name) => text.startsWith(name))) return <span className="admin-pill is-win">{text}</span>
  if (text === '无') return <span className="admin-muted">无</span>
  return <span className="admin-pill is-cf">{text}</span>
}

/** 宝箱开箱结果：按 CF点 数额分档上色 */
function renderKaixiang(value) {
  const text = String(value)
  const num = parseInt(text, 10) || 0
  if (num >= 66600) return <span className="admin-pill is-gold">{text}</span> // 66600 / 88800 超级大奖
  if (num >= 5000) return <span className="admin-pill is-fire">{text}</span> // 5000
  if (num >= 2000) return <span className="admin-pill is-cf">{text}</span> // 2000
  return <span className="admin-pill">{text}</span> // 1000 / 1100 / 1200
}

/** 点赞结果：首赞金色，其余橙色 */
function renderDianzan(value) {
  const text = String(value)
  return <span className={`admin-pill ${text.startsWith('首赞') ? 'is-gold' : 'is-fire'}`}>{text}</span>
}

/** CDKEY 字符串：等宽加粗 */
function renderCdkey(value) {
  return <span className="admin-cdkey num">{value}</span>
}

/** 面额：橙色数字 + 灰色 QB 单位 */
function renderQb(value) {
  return (
    <span className="num admin-num-orange">
      {value}
      <span className="admin-unit">QB</span>
    </span>
  )
}

/** CDKEY 兑换状态：兑换时间有值 → 已兑换（绿色），没有 → 未兑换（灰色） */
function renderCdkeyStatus(value) {
  return value ? (
    <span className="admin-pill is-permit">已兑换</span>
  ) : (
    <span className="admin-pill">未兑换</span>
  )
}

/** 轮回抽奖奖品：CF点 和旧版点券类奖品（带“×”）是青色，其余是武器（金色） */
function renderLunhuiPrize(value) {
  const text = String(value)
  return <span className={`admin-pill ${text.includes('CF点') || text.includes('×') ? 'is-cf' : 'is-gold'}`}>{text}</span>
}

/** 钥匙数量：金色数字 + 灰色“把”单位 */
function renderYaoshi(value) {
  return (
    <span className="num admin-num-gold">
      {value ?? 0}
      <span className="admin-unit">把</span>
    </span>
  )
}

// ---------- 几个反复出现的筛选项 ----------

const ID_FILTER = { field: 'id', label: '记录ID', placeholder: '精确匹配' }
const USERNAME_FILTER = { field: 'username', label: '用户名', placeholder: '模糊搜索' }
const USERID_FILTER = { field: 'userid', label: '用户ID', placeholder: '精确匹配' }
const GONGGAO_FILTER = { field: 'is_gonggao', label: '是否公告', type: 'select', options: ['全部', '公告', '不公告'] }
const CDKEY_QB_OPTIONS = ['全部', '100QB', '200QB', '300QB', '400QB', '500QB', '600QB', '700QB', '800QB', '900QB', '1000QB']

// ---------- 13 种记录的配置 ----------

export const ADMIN_RECORDS = {
  // 1. 商城购买记录（表 cf2_goods_buy）
  goodsBuy: {
    title: '商城购买记录',
    subtitle: '用户在游戏商城的每一笔购买（QB 或 CF点 支付）',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'buy', label: '购买内容', placeholder: '模糊搜索' },
      { field: 'zhekou', label: '折扣', type: 'select', options: ['全部', '原价', '9折', '8折'] },
      { field: 'buytime1', label: '购买开始日期', type: 'date' },
      { field: 'buytime2', label: '购买结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '购买内容', dataIndex: 'buy' },
      { title: '折扣', dataIndex: 'zhekou', render: renderZhekou },
      { title: '购买时间', dataIndex: 'buytime', render: renderTime },
    ],
  },

  // 2. 占卜购买记录（表 cf2_zhanbu_goumai）
  zhanbuGoumai: {
    title: '占卜购买记录',
    subtitle: '用户花费 QB 购买占卜球的流水',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'goumai', label: '购买内容', placeholder: '模糊搜索' },
      { field: 'goumaitime1', label: '购买开始日期', type: 'date' },
      { field: 'goumaitime2', label: '购买结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '购买内容', dataIndex: 'goumai' },
      { title: '购买时间', dataIndex: 'goumaitime', render: renderTime },
    ],
  },

  // 3. 占卜翻牌记录（表 cf2_zhanbu_fanpai）
  zhanbuFanpai: {
    title: '占卜翻牌记录',
    subtitle: '每次翻牌的结果、翻开的卡牌和选择的占卜目标',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      {
        field: 'fanpai',
        label: '翻牌结果',
        type: 'select',
        options: [
          '全部',
          'AK47-火麒麟',
          'AK47-黑武士',
          'M4A1-雷神',
          'M4A1-黑龙',
          'M4A1-黑骑士',
          'Barrett-毁灭',
          'Barrett-极光',
          '100CF点',
          '200CF点',
          '300CF点',
          '400CF点',
          '500CF点',
          '600CF点',
          '700CF点',
        ],
      },
      {
        field: 'fanpaimubiao',
        label: '占卜目标',
        type: 'select',
        options: [
          '全部',
          'AK47-火麒麟',
          'AK47-黑武士',
          'M4A1-雷神',
          'M4A1-黑龙',
          'M4A1-黑骑士',
          'Barrett-毁灭',
          'Barrett-极光',
        ],
      },
      { field: 'fanpaiobj', label: '翻开卡牌', type: 'select', options: ['全部', '卡牌1', '卡牌2', '卡牌3'] },
      GONGGAO_FILTER,
      { field: 'fanpaitime1', label: '翻牌开始日期', type: 'date' },
      { field: 'fanpaitime2', label: '翻牌结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '翻牌结果', dataIndex: 'fanpai', render: renderFanpai },
      {
        title: '翻开卡牌',
        dataIndex: 'fanpaiobj',
        render: (value) => <span className="admin-pill is-card">{value}</span>,
      },
      { title: '占卜目标', dataIndex: 'fanpaimubiao' },
      { title: '是否公告', dataIndex: 'is_gonggao', render: renderGonggao },
      { title: '翻牌时间', dataIndex: 'fanpaitime', render: renderTime },
    ],
  },

  // 4. 刮刮乐充值记录（表 cf2_guaguale_chongzhi）
  guagualeChongzhi: {
    title: '刮刮乐充值记录',
    subtitle: '用户花费 QB 充值 CF点 并领取刮刮卡的流水',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'chongzhi1', label: '充值内容', placeholder: '模糊搜索' },
      { field: 'chongzhi2', label: '获得刮刮卡', placeholder: '模糊搜索' },
      { field: 'chongzhitime1', label: '充值开始日期', type: 'date' },
      { field: 'chongzhitime2', label: '充值结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '充值内容', dataIndex: 'chongzhi1' },
      {
        title: '获得刮刮卡',
        dataIndex: 'chongzhi2',
        render: (value) => <span className="admin-pill is-fire">{value}</span>,
      },
      { title: '充值时间', dataIndex: 'chongzhitime', render: renderTime },
    ],
  },

  // 5. 刮刮乐刮卡记录（表 cf2_guaguale_guaka）
  guagualeGuaka: {
    title: '刮刮乐刮卡记录',
    subtitle: '用户每次刮卡的结果和所选的武器',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'guaka', label: '刮卡结果', placeholder: '模糊搜索' },
      {
        field: 'guakaobj',
        label: '刮的武器',
        type: 'select',
        options: ['全部', 'M4A1-死神', 'AK47-无影', 'AWM-天龙', '屠龙', '沙鹰-修罗', '王者之心'],
      },
      GONGGAO_FILTER,
      { field: 'guakatime1', label: '刮卡开始日期', type: 'date' },
      { field: 'guakatime2', label: '刮卡结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '刮卡结果', dataIndex: 'guaka', render: renderGuaka },
      { title: '刮的武器', dataIndex: 'guakaobj' },
      { title: '是否公告', dataIndex: 'is_gonggao', render: renderGonggao },
      { title: '刮卡时间', dataIndex: 'guakatime', render: renderTime },
    ],
  },

  // 6. 刮刮乐兑换记录（表 cf2_guaguale_duihuan）
  guagualeDuihuan: {
    title: '刮刮乐兑换记录',
    subtitle: '用户用积分兑换武器的记录',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      {
        field: 'duihuan',
        label: '兑换内容',
        type: 'select',
        wide: true,
        options: [
          '全部',
          '使用98积分兑换了M4A1-死神',
          '使用98积分兑换了AK47-无影',
          '使用80积分兑换了AWM-天龙',
          '使用60积分兑换了屠龙',
          '使用50积分兑换了沙鹰-修罗',
        ],
      },
      { field: 'duihuantime1', label: '兑换开始日期', type: 'date' },
      { field: 'duihuantime2', label: '兑换结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      {
        title: '兑换内容',
        dataIndex: 'duihuan',
        render: (value) => <span className="admin-pill is-win">{value}</span>,
      },
      { title: '兑换时间', dataIndex: 'duihuantime', render: renderTime },
    ],
  },

  // 7. 生财宝箱购买记录（表 cf2_shengcaibaoxiang_goumai）
  baoxiangGoumai: {
    title: '生财宝箱购买记录',
    subtitle: '用户花费 QB 购买宝箱钥匙的流水',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'goumai', label: '购买内容', placeholder: '模糊搜索' },
      { field: 'goumaitime1', label: '购买开始日期', type: 'date' },
      { field: 'goumaitime2', label: '购买结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '购买内容', dataIndex: 'goumai' },
      { title: '购买时间', dataIndex: 'goumaitime', render: renderTime },
    ],
  },

  // 8. 生财宝箱开箱记录（表 cf2_shengcaibaoxiang_kaixiang）
  baoxiangKaixiang: {
    title: '生财宝箱开箱记录',
    subtitle: '用户每次开箱获得的 CF点 奖励（66600 / 88800 CF点 为超级大奖）',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      {
        field: 'kaixiang',
        label: '开箱结果',
        type: 'select',
        options: ['全部', '1000CF点', '1100CF点', '1200CF点', '2000CF点', '5000CF点', '66600CF点', '88800CF点'],
      },
      GONGGAO_FILTER,
      { field: 'kaixiangtime1', label: '开箱开始日期', type: 'date' },
      { field: 'kaixiangtime2', label: '开箱结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '开箱结果', dataIndex: 'kaixiang', render: renderKaixiang },
      { title: '是否公告', dataIndex: 'is_gonggao', render: renderGonggao },
      { title: '开箱时间', dataIndex: 'kaixiangtime', render: renderTime },
    ],
  },

  // 9. 点赞记录（表 cf2_dianzan）
  dianzan: {
    title: '点赞记录',
    subtitle: '用户每次点赞获得的随机 QB 奖励（首次点赞固定 100QB）',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      {
        field: 'dianzan',
        label: '点赞结果',
        type: 'select',
        options: ['全部', '首赞+100QB', '+10QB', '+20QB', '+30QB', '+40QB', '+50QB', '+60QB', '+70QB', '+80QB', '+90QB', '+100QB'],
      },
      { field: 'dianzantime1', label: '点赞开始日期', type: 'date' },
      { field: 'dianzantime2', label: '点赞结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '点赞结果', dataIndex: 'dianzan', render: renderDianzan },
      { title: '点赞时间', dataIndex: 'dianzantime', render: renderTime },
    ],
  },

  // 10. CDKEY生成记录（表 cf2_cdkey 整张表：生成时插入一行，兑换后填上兑换人和兑换时间）
  cdkeyGenerate: {
    title: 'CDKEY生成记录',
    subtitle: '所有生成过的 CDKEY（含未兑换 / 已兑换状态和兑换人）',
    filters: [
      ID_FILTER,
      { field: 'cdkey', label: 'CDKEY', placeholder: '模糊搜索' },
      { field: 'qb', label: '面额', type: 'select', options: CDKEY_QB_OPTIONS },
      { field: 'status', label: '兑换状态', type: 'select', options: ['全部', '未兑换', '已兑换'] },
      USERNAME_FILTER,
      { field: 'generatetime1', label: '生成开始日期', type: 'date' },
      { field: 'generatetime2', label: '生成结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: 'CDKEY', dataIndex: 'cdkey', render: renderCdkey },
      { title: '面额', dataIndex: 'qb', render: renderQb },
      { title: '兑换状态', dataIndex: 'redeemtime', render: renderCdkeyStatus },
      {
        title: '兑换用户ID',
        dataIndex: 'userid',
        render: (value) => (value == null ? <span className="admin-muted">—</span> : renderUserid(value)),
      },
      {
        title: '兑换用户名',
        dataIndex: 'username',
        render: (value) => (value ? renderUsername(value) : <span className="admin-muted">—</span>),
      },
      { title: '生成时间', dataIndex: 'generatetime', render: renderTime },
      {
        title: '兑换时间',
        dataIndex: 'redeemtime',
        render: (value) => (value ? renderTime(value) : <span className="admin-muted">—</span>),
      },
    ],
  },

  // 11. CDKEY兑换记录（表 cf2_cdkey 中已经被兑换的那些行）
  cdkeyRedeem: {
    title: 'CDKEY兑换记录',
    subtitle: '被用户兑换成功的 CDKEY（每枚只能兑换一次）',
    filters: [
      ID_FILTER,
      { field: 'cdkey', label: 'CDKEY', placeholder: '模糊搜索' },
      { field: 'qb', label: '面额', type: 'select', options: CDKEY_QB_OPTIONS },
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'redeemtime1', label: '兑换开始日期', type: 'date' },
      { field: 'redeemtime2', label: '兑换结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: 'CDKEY', dataIndex: 'cdkey', render: renderCdkey },
      { title: '面额', dataIndex: 'qb', render: renderQb },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '兑换时间', dataIndex: 'redeemtime', render: renderTime },
    ],
  },

  // 12. 轮回抽奖购买记录（表 cf2_lunhui_goumai）
  lunhuiGoumai: {
    title: '轮回抽奖购买记录',
    subtitle: '用户花费 QB 购买轮回钥匙的流水',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'goumai', label: '购买内容', placeholder: '模糊搜索' },
      { field: 'goumaitime1', label: '购买开始日期', type: 'date' },
      { field: 'goumaitime2', label: '购买结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '购买内容', dataIndex: 'goumai' },
      { title: '购买时间', dataIndex: 'goumaitime', render: renderTime },
    ],
  },

  // 13. 轮回抽奖中奖记录（表 cf2_lunhui_choujiang）
  lunhuiChoujiang: {
    title: '轮回抽奖中奖记录',
    subtitle: '用户每次抽奖抽中的奖品和消耗的钥匙数量（武器存入游戏仓库，CF点直充账户）',
    filters: [
      ID_FILTER,
      USERNAME_FILTER,
      USERID_FILTER,
      { field: 'prize', label: '抽中奖品', placeholder: '模糊搜索' },
      GONGGAO_FILTER,
      { field: 'choujiangtime1', label: '抽奖开始日期', type: 'date' },
      { field: 'choujiangtime2', label: '抽奖结束日期', type: 'date' },
    ],
    columns: [
      { title: 'ID', dataIndex: 'id', render: renderId },
      { title: '用户ID', dataIndex: 'userid', render: renderUserid },
      { title: '用户名', dataIndex: 'username', render: renderUsername },
      { title: '抽中奖品', dataIndex: 'prize', render: renderLunhuiPrize },
      { title: '消耗钥匙', dataIndex: 'cost', render: renderYaoshi },
      { title: '是否公告', dataIndex: 'is_gonggao', render: renderGonggao },
      { title: '抽奖时间', dataIndex: 'choujiangtime', render: renderTime },
    ],
  },
}
