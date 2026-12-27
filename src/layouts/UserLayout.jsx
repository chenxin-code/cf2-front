/*
 * 前台用户页面的整体布局：
 *   ┌───────────── 顶部导航（品牌 + 导航菜单 + QB/CF点余额 + 头像下拉）─────────────┐
 *   │                         <Outlet /> 当前页面内容                              │
 *   └──────────────────────────── 页脚 ─────────────────────────────────────────────┘
 *
 * 所有需要登录的前台页面都嵌套在这个布局里（见 App.jsx 的路由配置）。
 * 切换页面时只是中间的 <Outlet /> 变化，顶部导航不会重新挂载。
 */
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Dropdown } from 'antd'
import {
  DownOutlined,
  KeyOutlined,
  LeftOutlined,
  LogoutOutlined,
  PictureOutlined,
  RightOutlined,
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
  const { pathname } = useLocation()
  // App.useApp() 可以拿到带主题样式的 message / modal（antd v5 推荐用法）
  const { message, modal } = App.useApp()
  // 顶部导航的高度会随换行变化，实测后写到 --msg-top，让消息提示落在导航下方
  const headerRef = useRef(null)
  useMessageTop(headerRef)

  // 导航菜单放不下时（窗口变窄）显示左右箭头，点击滚动菜单，做法同 build-react 的 demo 导航
  const navWrapRef = useRef(null)
  const navRef = useRef(null)
  const [showArrows, setShowArrows] = useState(false)

  useEffect(() => {
    const wrap = navWrapRef.current
    const nav = navRef.current
    if (!wrap || !nav) return undefined
    const checkOverflow = () => {
      // 和 wrap 的总宽度比，而不是 nav.clientWidth：箭头出现后会占掉 nav 的宽度，拿它比较会来回抖动
      setShowArrows(nav.scrollWidth > wrap.clientWidth)
    }
    checkOverflow()
    // 窗口缩放、右侧余额位数变多都会改变导航可用宽度，用 ResizeObserver 统一监听
    const observer = new ResizeObserver(checkOverflow)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [])

  // 路由变化（点页面里的卡片、浏览器后退、直接打开深层链接）或箭头刚出现时，
  // 把高亮的当前菜单滚进可见区域，避免当前页被滚出视野
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('.nav-link.is-active')
    if (!active) return
    const left = active.offsetLeft
    const right = left + active.offsetWidth
    if (left < nav.scrollLeft || right > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: Math.max(left - 20, 0), behavior: 'smooth' })
    }
  }, [pathname, showArrows])

  // 左箭头：滚到当前被左边缘遮住的那一项；已经在最左就回到 0
  const scrollNavLeft = () => {
    const nav = navRef.current
    if (!nav) return
    let target = null
    nav.querySelectorAll('.nav-link').forEach((link) => {
      if (link.offsetLeft < nav.scrollLeft) target = link
    })
    nav.scrollTo({ left: target ? Math.max(target.offsetLeft - 20, 0) : 0, behavior: 'smooth' })
  }

  // 右箭头：滚到当前被右边缘遮住的那一项，最多滚到最右端
  const scrollNavRight = () => {
    const nav = navRef.current
    if (!nav) return
    const rightEdge = nav.scrollLeft + nav.clientWidth
    let left = nav.scrollWidth
    for (const link of nav.querySelectorAll('.nav-link')) {
      if (link.offsetLeft + link.offsetWidth > rightEdge) {
        left = link.offsetLeft - 20
        break
      }
    }
    nav.scrollTo({ left: Math.min(left, nav.scrollWidth - nav.clientWidth), behavior: 'smooth' })
  }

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

          {/* 导航菜单：点击切换页面；当前页高亮；放不下时出现左右箭头滚动 */}
          <div className="nav-wrap" ref={navWrapRef}>
            {showArrows && (
              <button type="button" className="nav-arrow" aria-label="向左滚动菜单" onClick={scrollNavLeft}>
                <LeftOutlined />
              </button>
            )}
            <nav className="user-nav" ref={navRef}>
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
            {showArrows && (
              <button type="button" className="nav-arrow" aria-label="向右滚动菜单" onClick={scrollNavRight}>
                <RightOutlined />
              </button>
            )}
          </div>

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
