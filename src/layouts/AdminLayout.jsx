/*
 * 后台管理布局：
 *   ┌──────────┬────────────────────────────────────────────┐
 *   │ 侧边菜单  │  顶部栏（当前页面标题 + 管理员信息 + 注销）      │
 *   │ (Sider)  ├────────────────────────────────────────────┤
 *   │          │  <Outlet /> 后台页面内容                     │
 *   └──────────┴────────────────────────────────────────────┘
 *
 * 菜单用 antd 的 Menu 组件：type: 'group' 表示分组（分组标题不可点击，子项可点击）。
 * 每个菜单项的 key 就是它要跳转的路由地址，点击时 navigate(key) 即可。
 * 小屏幕下 Sider 会自动收起（breakpoint="lg" collapsedWidth="0"）。
 */
import { useRef } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Layout, Menu } from 'antd'
import {
  CommentOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  GiftOutlined,
  HistoryOutlined,
  HomeOutlined,
  KeyOutlined,
  LoginOutlined,
  LogoutOutlined,
  NotificationOutlined,
  PieChartOutlined,
  ShopOutlined,
  SmileOutlined,
  StarOutlined,
  SyncOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import { logoutAdmin } from '../store/authSlice'
import useMessageTop from '../hooks/useMessageTop'
import './AdminLayout.less'

const { Sider, Header, Content } = Layout

// 侧边菜单树（和旧版后台 menu.html 的功能一一对应）
const MENU_ITEMS = [
  { key: '/admin', icon: <DashboardOutlined />, label: '控制台' },
  {
    key: 'grp-user',
    type: 'group',
    label: '用户管理',
    children: [
      { key: '/admin/users', icon: <TeamOutlined />, label: '用户信息' },
      { key: '/admin/depots', icon: <DatabaseOutlined />, label: '仓库信息' },
      { key: '/admin/zhanbu', icon: <PieChartOutlined />, label: '占卜信息' },
      { key: '/admin/guaguale', icon: <SmileOutlined />, label: '刮刮乐信息' },
      { key: '/admin/baoxiang', icon: <GiftOutlined />, label: '生财宝箱信息' },
      { key: '/admin/lunhui', icon: <SyncOutlined />, label: '轮回抽奖信息' },
    ],
  },
  {
    key: 'grp-shop',
    type: 'group',
    label: '商城管理',
    children: [
      { key: '/admin/goods', icon: <ShopOutlined />, label: '商品信息' },
      { key: '/admin/goods/buy', icon: <UnorderedListOutlined />, label: '商城购买记录' },
    ],
  },
  {
    key: 'grp-cdkey',
    type: 'group',
    label: 'CDKEY管理',
    children: [
      { key: '/admin/cdkey', icon: <KeyOutlined />, label: '生成CDKEY' },
      { key: '/admin/cdkey/records', icon: <UnorderedListOutlined />, label: 'CDKEY生成记录' },
      { key: '/admin/cdkey/redeem', icon: <HistoryOutlined />, label: 'CDKEY兑换记录' },
    ],
  },
  {
    key: 'grp-records',
    type: 'group',
    label: '活动记录',
    children: [
      { key: '/admin/zhanbu/goumai', label: '占卜购买记录' },
      { key: '/admin/zhanbu/fanpai', label: '占卜翻牌记录' },
      { key: '/admin/guaguale/chongzhi', label: '刮刮乐充值记录' },
      { key: '/admin/guaguale/guaka', label: '刮刮乐刮卡记录' },
      { key: '/admin/guaguale/duihuan', label: '刮刮乐兑换记录' },
      { key: '/admin/baoxiang/goumai', label: '生财宝箱购买记录' },
      { key: '/admin/baoxiang/kaixiang', label: '生财宝箱开箱记录' },
      { key: '/admin/lunhui/goumai', label: '轮回抽奖购买记录' },
      { key: '/admin/lunhui/choujiang', label: '轮回抽奖中奖记录' },
    ],
  },
  {
    key: 'grp-other',
    type: 'group',
    label: '其他',
    children: [
      { key: '/admin/dianzan', icon: <StarOutlined />, label: '点赞记录' },
      { key: '/admin/notices', icon: <NotificationOutlined />, label: '公告设置' },
      { key: '/admin/chat', icon: <CommentOutlined />, label: '站长聊天室' },
    ],
  },
]

// 把菜单树拍平，得到 “路由 -> 页面名称” 的对照表，用来在顶栏显示当前页面标题
const TITLE_MAP = {}
MENU_ITEMS.forEach((item) => {
  if (item.children) {
    item.children.forEach((child) => {
      TITLE_MAP[child.key] = child.label
    })
  } else {
    TITLE_MAP[item.key] = item.label
  }
})

export default function AdminLayout() {
  const admin = useSelector((state) => state.auth.admin)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { message, modal } = App.useApp()
  // 实测后台顶栏高度并写到 --msg-top，让消息提示落在顶栏下方
  const headerRef = useRef(null)
  useMessageTop(headerRef)

  const pageTitle = TITLE_MAP[location.pathname] || '后台管理'

  const handleLogout = () => {
    modal.confirm({
      title: '确定要注销管理员吗?',
      okText: '注销',
      cancelText: '取消',
      onOk: async () => {
        await dispatch(logoutAdmin())
        message.success('注销成功!')
        navigate('/admin/login', { replace: true })
      },
    })
  }

  return (
    <Layout className="admin-layout">
      <Sider className="admin-sider" width={228} breakpoint="lg" collapsedWidth={0} theme="dark">
        <Link to="/admin" className="admin-brand">
          <img src="/images/logo.svg" alt="logo" />
          <div>
            <strong>CF 后台管理</strong>
            <small>火线基地 · 控制台</small>
          </div>
        </Link>
        <Menu
          className="admin-menu"
          theme="dark"
          mode="inline"
          items={MENU_ITEMS}
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout className="admin-main">
        <Header className="admin-header" ref={headerRef}>
          <div className="admin-page-title">{pageTitle}</div>
          <div className="admin-header-right">
            <span className="admin-user">
              <LoginOutlined /> {admin?.name || '站长'}
            </span>
            <Button type="text" icon={<HomeOutlined />} onClick={() => navigate('/')}>
              前台首页
            </Button>
            <Button type="text" danger icon={<LogoutOutlined />} onClick={handleLogout}>
              注销
            </Button>
          </div>
        </Header>
        <Content className="admin-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
