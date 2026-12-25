/*
 * 前台用户页面的整体布局：
 *   ┌───────────── 顶部导航（品牌 + 导航菜单 + QB/CF点余额 + 头像下拉）─────────────┐
 *   │                         <Outlet /> 当前页面内容                              │
 *   └──────────────────────────── 页脚 ─────────────────────────────────────────────┘
 *
 * 所有需要登录的前台页面都嵌套在这个布局里（见 App.jsx 的路由配置）。
 * 切换页面时只是中间的 <Outlet /> 变化，顶部导航不会重新渲染。
 */
import { useRef } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Dropdown } from 'antd'
import {
  DownOutlined,
  KeyOutlined,
  LogoutOutlined,
  PictureOutlined,
} from '@ant-design/icons'
import { logoutUser } from '../store/authSlice'
import useMessageTop from '../hooks/useMessageTop'
import UserAvatar from '../components/UserAvatar'
import QbIcon from '../components/QbIcon'
import CfIcon from '../components/CfIcon'
import './UserLayout.less'

// 顶部导航菜单配置：end: true 表示只有完全匹配 "/" 时才高亮（否则所有页面都会把首页高亮）
const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/shop', label: '游戏商城' },
  { to: '/zhanbu', label: '占卜翻牌' },
  { to: '/guaguale', label: '刮刮乐' },
  { to: '/shengcaibaoxiang', label: '生财宝箱' },
  { to: '/lunhui', label: '轮回抽奖' },
  { to: '/cdkey', label: 'CDKEY兑换' },
  { to: '/chat', label: '聊天室' },
]

export default function UserLayout() {
  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  // App.useApp() 可以拿到带主题样式的 message / modal（antd v5 推荐用法）
  const { message, modal } = App.useApp()
  // 顶部导航的高度会随换行变化，实测后写到 --msg-top，让消息提示落在导航下方
  const headerRef = useRef(null)
  useMessageTop(headerRef)

  // 点击头像下拉菜单
  const handleMenuClick = ({ key }) => {
    if (key === 'avatar') navigate('/account/avatar')
    if (key === 'password') navigate('/account/password')
    if (key === 'logout') {
      modal.confirm({
        title: '确定要注销用户吗?',
        okText: '注销',
        cancelText: '取消',
        onOk: async () => {
          await dispatch(logoutUser())
          message.success('注销用户成功!')
          navigate('/login', { replace: true })
        },
      })
    }
  }

  const menuItems = [
    { key: 'avatar', icon: <PictureOutlined />, label: '设置头像' },
    { key: 'password', icon: <KeyOutlined />, label: '修改密码' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
  ]

  return (
    <div className="user-layout">
      <header className="user-header" ref={headerRef}>
        <div className="user-header-inner">
          {/* 品牌 Logo：点击回首页 */}
          <Link to="/" className="brand">
            <img src="/images/logo.svg" alt="logo" className="brand-logo" />
            <div className="brand-text">
              <strong>CF 火线基地</strong>
              <small>重制版 · 练手项目</small>
            </div>
          </Link>

          {/* 导航菜单：点击切换页面；当前页高亮 */}
          <nav className="user-nav">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="user-header-right">
            {/* QB / CF点 余额：来自 Redux 里的用户信息 */}
            <span className="qb-chip num" title="我的QB">
              <QbIcon />
              <span>{user?.qb ?? 0}</span>
              <em>QB</em>
            </span>
            <span className="cfdian-chip num" title="我的CF点">
              <CfIcon />
              <span>{user?.cfdian ?? 0}</span>
              <em>CF点</em>
            </span>

            {/* 头像 + 用户名，点击弹出下拉菜单（设置头像 / 修改密码 / 退出登录） */}
            <Dropdown menu={{ items: menuItems, onClick: handleMenuClick }} placement="bottomRight" trigger={['click']}>
              <button type="button" className="user-trigger">
                <UserAvatar head={user?.head} size={34} />
                <span className="user-name">{user?.username}</span>
                <DownOutlined className="user-caret" />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <main className="user-main">
        <Outlet />
      </main>

      <footer className="user-footer">
        CF 火线基地 · 前端 React + 后端 Spring Boot 练手项目 · 所有数据仅供娱乐
      </footer>
    </div>
  )
}
