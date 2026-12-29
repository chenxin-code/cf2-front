/*
 * 后台 - 控制台（数据概览）首页。
 *
 * 数据来自 GET /api/admin/dashboard，分两块展示：
 * 1. 三组统计卡片：基础数据（用户/仓库武器/商品）、互动数据（点赞/聊天/购买）、活动数据（占卜/刮刮乐/宝箱/轮回）
 *    每张卡片都可点击，跳转到侧边菜单里对应的数据管理 / 流水记录页。
 * 2. 四张“最新中奖”公告面板（复用前台的 GonggaoPanel 组件，各展示最近 5 条全站公告；仅点头像可看仓库）
 */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { App, Tooltip } from 'antd'
import {
  AppstoreOutlined,
  CommentOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  GiftOutlined,
  RightOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  SmileOutlined,
  StarOutlined,
  SyncOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { api } from '../../api'
import PageLoading from '../../components/PageLoading'
import GonggaoPanel from '../../components/GonggaoPanel'
import './DashboardPage.less'

/*
 * 三组统计卡片的配置。
 * key 对应后端返回的字段名，tone 决定卡片颜色（见 DashboardPage.less 的 .tone-xxx），
 * to 是点击后要跳转的后台菜单路由（均取自 AdminLayout.jsx 的 MENU_ITEMS）。
 */
const STAT_GROUPS = [
  {
    key: 'base',
    title: '基础数据',
    items: [
      { key: 'userCount', label: '注册用户', icon: <TeamOutlined />, tone: 'cyan', unit: '人', to: '/admin/users', toLabel: '用户信息' },
      { key: 'depotCount', label: '仓库武器', icon: <DatabaseOutlined />, tone: 'blue', unit: '件', to: '/admin/depots', toLabel: '仓库信息' },
      { key: 'goodsCount', label: '商品种类', icon: <ShopOutlined />, tone: 'orange', unit: '种', to: '/admin/goods', toLabel: '商品信息' },
      { key: 'goodsStock', label: '商品库存', icon: <AppstoreOutlined />, tone: 'gold', unit: '件', to: '/admin/goods', toLabel: '商品信息' },
    ],
  },
  {
    key: 'interact',
    title: '互动数据',
    items: [
      { key: 'dianzanCount', label: '点赞记录', icon: <StarOutlined />, tone: 'gold', unit: '条', to: '/admin/dianzan', toLabel: '点赞记录' },
      { key: 'chatCount', label: '聊天消息', icon: <CommentOutlined />, tone: 'purple', unit: '条', to: '/admin/chat', toLabel: '站长聊天室' },
      { key: 'goodsBuyCount', label: '商城购买', icon: <ShoppingCartOutlined />, tone: 'orange', unit: '笔', to: '/admin/goods/buy', toLabel: '商城购买记录' },
    ],
  },
  {
    key: 'activity',
    title: '活动数据',
    items: [
      { key: 'zhanbuFanpaiCount', label: '占卜翻牌', icon: <ExperimentOutlined />, tone: 'cyan', unit: '次', to: '/admin/zhanbu/fanpai', toLabel: '占卜翻牌记录' },
      { key: 'guagualeGuakaCount', label: '刮刮乐刮卡', icon: <SmileOutlined />, tone: 'green', unit: '次', to: '/admin/guaguale/guaka', toLabel: '刮刮乐刮卡记录' },
      { key: 'baoxiangKaixiangCount', label: '宝箱开箱', icon: <GiftOutlined />, tone: 'purple', unit: '次', to: '/admin/baoxiang/kaixiang', toLabel: '生财宝箱开箱记录' },
      { key: 'lunhuiChoujiangCount', label: '轮回抽奖', icon: <SyncOutlined />, tone: 'orange', unit: '次', to: '/admin/lunhui/choujiang', toLabel: '轮回抽奖中奖记录' },
    ],
  },
]

// 四张“最新中奖”面板的配置：字段名、时间字段、文字格式都和前台中奖公告保持一致
const RECENT_PANELS = [
  {
    key: 'recentZhanbuGonggao',
    title: '最新占卜中奖',
    timeField: 'fanpaitime',
    formatText: (item) => `恭喜用户「${item.username}」获得了${item.fanpai}`,
  },
  {
    key: 'recentGuagualeGonggao',
    title: '最新刮刮乐中奖',
    timeField: 'guakatime',
    formatText: (item) => `恭喜用户「${item.username}」刮出了${item.guaka}`,
  },
  {
    key: 'recentBaoxiangGonggao',
    title: '最新宝箱中奖',
    timeField: 'kaixiangtime',
    formatText: (item) => `恭喜用户「${item.username}」开出了${item.kaixiang}`,
  },
  {
    key: 'recentLunhuiGonggao',
    title: '最新轮回中奖',
    timeField: 'choujiangtime',
    formatText: (item) => `恭喜用户「${item.username}」抽中了${item.prize}`,
  },
]

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const { message } = App.useApp()

  const loadData = useCallback(async () => {
    try {
      const res = await api.adminDashboard()
      setData(res.data || {})
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) {
    return <PageLoading tip="正在加载统计数据..." />
  }
  if (!data) {
    return (
      <div className="admin-page">
        <div className="admin-table-panel">
          <div className="admin-empty">统计数据加载失败，请确认后端服务已启动后刷新页面</div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-page dash-page">
      {/* ---------- 三组统计卡片 ---------- */}
      {STAT_GROUPS.map((group) => (
        <section className="dash-group" key={group.key}>
          <h2 className="dash-group-title">{group.title}</h2>
          <div className="dash-cards">
            {group.items.map((item) => (
              <Tooltip key={item.key} title={`前往「${item.toLabel}」`}>
                <Link className={`dash-card tone-${item.tone}`} to={item.to}>
                  <span className="dash-card-icon">{item.icon}</span>
                  <div className="dash-card-info">
                    <div className="dash-card-value num">
                      {data[item.key] ?? 0}
                      <em>{item.unit}</em>
                    </div>
                    <div className="dash-card-label">{item.label}</div>
                  </div>
                  <RightOutlined className="dash-card-arrow" />
                </Link>
              </Tooltip>
            ))}
          </div>
        </section>
      ))}

      {/* ---------- 最新中奖面板 ---------- */}
      <div className="dash-recent-grid">
        {RECENT_PANELS.map((panel) => (
          <GonggaoPanel
            key={panel.key}
            items={data[panel.key] || []}
            timeField={panel.timeField}
            formatText={panel.formatText}
            title={panel.title}
            adminView
          />
        ))}
      </div>
    </div>
  )
}
