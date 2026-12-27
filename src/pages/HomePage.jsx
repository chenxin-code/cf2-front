/*
 * 首页（需要登录）。
 *
 * 页面上展示和能做的事：
 * 1. 欢迎区 + 站长公告 + 大大的“点赞领 QB”按钮
 *    点赞规则：首赞固定 +100QB，之后每分钟可点一次、随机 +10~100QB
 *    点完一次按钮会进入 60 秒冷却倒计时（冷却中不能点），刷新页面也会按上次点赞时间继续倒计时，
 *    防止连点器狂点（后端 UserService.dianzan 也有同样的 60 秒校验兜底）
 * 2. 资产统计条：我的QB / 我的CF点 / 累计获得QB / 已点赞次数 / 全站点赞总数
 * 3. 首页公告（后台“公告设置”里可以改）
 * 4. 我的游戏仓库概览（武器总件数），点“查看完整仓库”弹出已拥有的武器明细
 * 5. 活动快捷入口：商城、占卜翻牌、刮刮乐、生财宝箱、轮回抽奖、聊天室
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Tooltip } from 'antd'
import {
  CommentOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  GiftOutlined,
  HistoryOutlined,
  RightOutlined,
  ShopOutlined,
  SmileOutlined,
  SyncOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { formatTime, toNumber } from '../utils/format'
import PageLoading from '../components/PageLoading'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import UserAvatar from '../components/UserAvatar'
import QbIcon from '../components/QbIcon'
import HeartIcon from '../components/HeartIcon'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './HomePage.less'

// 两次点赞的最小间隔（秒），和后端 UserService.dianzan 里的 60 秒校验保持一致
const DIANZAN_COOLDOWN = 60

// 活动快捷入口配置：路径、名称、描述、图标（样式颜色用 className 区分）
const ENTRIES = [
  {
    to: '/shop',
    name: '游戏商城',
    desc: '用 QB 或 CF点 购买武器',
    icon: <ShopOutlined />,
    tone: 'orange',
  },
  {
    to: '/zhanbu',
    name: '占卜翻牌',
    desc: '十连占卜球更划算，翻牌赢英雄级武器',
    icon: <ExperimentOutlined />,
    tone: 'cyan',
  },
  {
    to: '/guaguale',
    name: '刮刮乐',
    desc: '充值送 CF点 和刮刮卡，积分还能兑武器',
    icon: <SmileOutlined />,
    tone: 'green',
  },
  {
    to: '/shengcaibaoxiang',
    name: '生财宝箱',
    desc: '开箱抽 CF点，最高 88800 CF点 超级大奖',
    icon: <GiftOutlined />,
    tone: 'gold',
  },
  {
    to: '/lunhui',
    name: '轮回抽奖',
    desc: '16 格奖池抽中即出池，钥匙消耗逐抽递增',
    icon: <SyncOutlined />,
    tone: 'red',
  },
  {
    to: '/chat',
    name: '聊天室',
    desc: '和站长、其他玩家同屏聊天',
    icon: <CommentOutlined />,
    tone: 'purple',
  },
]

export default function HomePage() {
  // home 就是后端 /api/home/index 返回的整包数据，加载完成前是 null
  const [home, setHome] = useState(null)
  const [loading, setLoading] = useState(true)
  const [liking, setLiking] = useState(false)
  // 点赞冷却结束的时间戳（毫秒）：剩余秒数每次都用“结束时间 - 当前时间”现算，不靠每秒减 1。
  // 切到后台标签页时浏览器会降频甚至暂停定时器，这样切回来数字依然准确
  const [cooldownEnd, setCooldownEnd] = useState(0)
  // 冷却期间每秒（以及切回前台时）自增一下，触发重新渲染来刷新剩余秒数
  const [, setClockTick] = useState(0)
  const [warehouseOpen, setWarehouseOpen] = useState(false)
  const [recordsOpen, setRecordsOpen] = useState(false)

  const cooling = cooldownEnd > Date.now()
  const cooldown = cooling ? Math.ceil((cooldownEnd - Date.now()) / 1000) : 0

  // 用 ref 同步记下“请求进行中”：state 要等重新渲染才生效，ref 能挡住同一瞬间的连续点击
  const likingRef = useRef(false)

  const dispatch = useDispatch()
  const { message } = App.useApp()
  // Redux 里的用户信息（点赞后也会同步更新，保证顶部导航余额和 CDKEY 兑换页的数字都跟着变）
  const reduxUser = useSelector((state) => state.auth.user)

  // 拉取首页数据（silent 为 true 时失败不弹提示，用于后台静默同步）
  const loadHome = useCallback(async (silent = false) => {
    try {
      const res = await api.getHomeIndex()
      setHome(res.data)
      // 同步最新用户数据到 Redux，顶部导航余额和 CDKEY 兑换页的“累计获得QB”跟着刷新（比如在别的标签页刚点过赞或花过钱）
      if (res.data?.user?.qb !== undefined) {
        const u = res.data.user
        dispatch(patchUser({
          qb: u.qb,
          leijihuode_qb: u.leijihuode_qb,
          dianzancount: u.dianzancount,
          cfdian: res.data.depot?.cfdian,
        }))
      }
      // 按服务器记录的上次点赞时间恢复冷却倒计时：刚点过赞就刷新/重进页面，按钮照样要等满 60 秒
      const last = toNumber(res.data?.user?.lastdianzantime)
      const now = toNumber(res.data?.serverTime) || Math.floor(Date.now() / 1000)
      const left = last > 0 ? DIANZAN_COOLDOWN - (now - last) : 0
      setCooldownEnd(left > 0 ? Date.now() + left * 1000 : 0)
    } catch (error) {
      if (!silent) message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [dispatch, message])

  // 页面打开时加载一次
  useEffect(() => {
    loadHome()
  }, [loadHome])

  // 冷却倒计时：定时器只负责触发重新渲染，剩余秒数始终按 cooldownEnd 现算。
  // 切到后台时浏览器会降频/暂停定时器，所以切回前台时立刻刷新一次，避免倒计时卡住
  useEffect(() => {
    if (!cooling) return undefined
    let timer = 0
    const schedule = () => {
      // 对齐到下一个整秒，让秒数刚好在整秒边界跳变
      timer = setTimeout(() => {
        setClockTick((n) => n + 1)
        if (Date.now() < cooldownEnd) schedule()
      }, Math.max(50, 1000 - (Date.now() % 1000)))
    }
    schedule()
    const onVisible = () => {
      if (!document.hidden) setClockTick((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [cooling, cooldownEnd])

  // 点击“点赞领 QB”
  const handleDianzan = async () => {
    // 冷却中或上一次请求还没回来，直接忽略（连点器点得再快也只会发一次请求）
    if (likingRef.current || cooldown > 0) return
    likingRef.current = true
    setLiking(true)
    try {
      const res = await api.dianzan()
      // res.data = { message: '点赞成功!获得xxqb', qbGained: 本次获得, qb: 最新余额 }
      const { message: tip, qbGained, qb } = res.data
      message.success(tip)
      setCooldownEnd(Date.now() + DIANZAN_COOLDOWN * 1000) // 点赞成功，进入 60 秒冷却

      // 首页本地数据和 Redux 用同一组新值，保证两处“累计获得QB”一致
      const curUser = home?.user || {}
      const nextLeijiQb = toNumber(curUser.leijihuode_qb) + toNumber(qbGained)
      const nextDianzanCount = toNumber(curUser.dianzancount) + 1

      // 更新页面本地数据：QB、累计获得QB、点赞次数、全站点赞总数
      setHome((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          user: {
            ...(prev.user || {}),
            qb,
            leijihuode_qb: nextLeijiQb,
            dianzancount: nextDianzanCount,
          },
          totalDianzanCount: toNumber(prev.totalDianzanCount) + 1,
        }
      })
      // 同步到 Redux：顶部导航的 QB 余额、CDKEY 兑换页的累计获得QB 立刻更新
      dispatch(patchUser({ qb, leijihuode_qb: nextLeijiQb, dianzancount: nextDianzanCount }))
    } catch (error) {
      // 例如“每分钟只能点赞1次!”“对不起 你没有点赞权限...”
      message.error(error.message)
      // 后端判定还没满 60 秒（比如在别的标签页刚点过）：静默重拉首页数据，按服务器记录恢复倒计时
      loadHome(true)
    } finally {
      likingRef.current = false
      setLiking(false)
    }
  }

  if (loading) {
    return <PageLoading tip="正在加载首页数据..." />
  }
  if (!home) {
    return (
      <div className="page-wrap">
        <div className="home-empty">
          首页数据加载失败，请确认后端服务已启动后刷新页面
        </div>
      </div>
    )
  }

  const user = home.user || {}
  const depot = home.depot || {}

  // 点赞按钮文案：请求中 / 冷却倒计时 / 正常可点
  // 正常可点时是“点赞领 [金币]”；冷却时把剩余秒数放在同一行（完整规则在 Tooltip 里）
  let likeText = (
    <>
      点赞领
      <QbIcon className="like-btn-text-icon" />
    </>
  )
  if (liking) {
    likeText = '点赞中...'
  } else if (cooling) {
    likeText = `冷却中 ${cooldown}s`
  }

  const assetItems = [
    { label: '我的QB', value: toNumber(user.qb), unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(depot.cfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '累计获得QB', value: toNumber(user.leijihuode_qb), unit: 'QB', tone: 'gold' },
    { label: '已点赞次数', value: toNumber(user.dianzancount), unit: '次', tone: 'green' },
    { label: '全站点赞总数', value: toNumber(home.totalDianzanCount), unit: '次', tone: 'purple' },
  ]

  // 点赞记录弹窗的列定义（antd Table 写法）
  const dianzanColumns = [
    {
      title: '点赞结果',
      dataIndex: 'dianzan',
      render: (value) => (
        <span className={`home-record-tag ${String(value).startsWith('首赞') ? 'is-first' : ''}`}>
          {value}
        </span>
      ),
    },
    {
      title: '获得时间',
      dataIndex: 'dianzantime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  return (
    <div className="page-wrap home-page">
      {/* ---------- 欢迎区 + 站长公告 + 点赞按钮 ---------- */}
      <section className="home-hero">
        <div className="home-hero-left">
          <div className="home-hero-eyebrow">CF 火线基地 · 重制版</div>
          <h1 className="home-hero-title">
            欢迎回来，<span>{user.username || reduxUser?.username}</span>
          </h1>
          {home.zhanzhangNotice ? (
            <div className="home-hero-notice">
              <span className="home-hero-notice-label">站长公告</span>
              <span className="home-hero-notice-text">{home.zhanzhangNotice}</span>
            </div>
          ) : null}
          <div className="home-hero-actions">
            <Link to="/shop" className="home-hero-link">
              <ShopOutlined /> 去商城逛逛 <RightOutlined />
            </Link>
            <Link to="/account/avatar" className="home-hero-link">
              <UserOutlined /> 设置头像 <RightOutlined />
            </Link>
          </div>
        </div>

        <div className="home-hero-right">
          <div className="home-hero-user">
            <UserAvatar head={user.head} size={56} />
            <div>
              <div className="home-hero-username">{user.username}</div>
              <div className="home-hero-usertip">
                当前余额 <b className="num">{toNumber(user.qb)}</b> QB
              </div>
            </div>
          </div>

          <Tooltip
            title={
              cooling
                ? `每分钟只能点赞 1 次，${cooldown} 秒后可再点赞`
                : '首赞必得 100 QB，之后每分钟可点赞 1 次，随机 +10~100 QB'
            }
          >
            <button
              type="button"
              className={`like-btn ${cooling ? 'is-cooling' : ''}`}
              onClick={handleDianzan}
              disabled={liking || cooling}
            >
              <HeartIcon className="like-btn-icon" />
              <span className="like-btn-text">{likeText}</span>
            </button>
          </Tooltip>
        </div>
      </section>

      {/* ---------- 资产统计条 ---------- */}
      <AssetBar items={assetItems} />

      {/* ---------- 首页公告 ---------- */}
      <NoticeBanner title="首页公告" content={home.notice} />

      {/* ---------- 我的游戏仓库概览 ---------- */}
      <section className="home-panel">
        <div className="home-panel-head">
          <h2 className="home-section-title">我的游戏仓库</h2>
          <div className="home-panel-actions">
            <Button icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              查看点赞记录
            </Button>
            <Button type="primary" icon={<DatabaseOutlined />} onClick={() => setWarehouseOpen(true)}>
              查看完整仓库
            </Button>
          </div>
        </div>

        <div className="home-depot-stats">
          <div className="home-depot-stat tone-gold">
            <span className="home-depot-label">武器总数</span>
            <span className="home-depot-value num">{toNumber(depot.total)}</span>
          </div>
        </div>

        <div className="home-depot-links">
          <Link to="/account/password">修改登录密码 <RightOutlined /></Link>
          <span className="home-depot-username">当前账号：{user.username}</span>
        </div>
      </section>

      {/* ---------- 活动快捷入口 ---------- */}
      <section className="home-entries">
        {ENTRIES.map((entry) => (
          <Link key={entry.to} to={entry.to} className={`home-entry tone-${entry.tone}`}>
            <div className="home-entry-icon">{entry.icon}</div>
            <div className="home-entry-body">
              <div className="home-entry-name">{entry.name}</div>
              <div className="home-entry-desc">{entry.desc}</div>
            </div>
            <RightOutlined className="home-entry-arrow" />
          </Link>
        ))}
      </section>

      {/* 完整仓库弹窗 */}
      <WarehouseModal
        open={warehouseOpen}
        onClose={() => setWarehouseOpen(false)}
        depot={depot}
        title="我的游戏仓库"
      />

      {/* 点赞记录弹窗 */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的点赞记录"
        fetcher={(page) => api.getDianzanRecords(page)}
        columns={dianzanColumns}
      />
    </div>
  )
}
