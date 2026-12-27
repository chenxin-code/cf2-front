/*
 * 聊天室（需要登录）。
 *
 * 功能和老项目一致，轮询方式也保留：
 * 1. 进入页面先拉一次全部历史消息（maxId=0）
 * 2. 之后每隔 2 秒问一次后端“有没有 id 比我手里最大 id 更新的消息”，有就追加到列表末尾
 *    （这就是为什么接口参数叫 maxId：后端只返回比它更新的消息，省流量）；
 *    每次请求结束后才排下一次，切到后台标签页时暂停，切回来立即补拉
 * 3. 发送消息：不能为空、不能纯空格、最多 3000 字节（UTF-8）；后端会把敏感词替换成 **
 * 4. 站长（管理员）的消息特殊显示：[站长] 红色标记 + 站长头像
 * 5. 点击其他玩家的头像，可以弹出 TA 的游戏仓库；自己发的消息头像不可点
 */
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { App, Button, Input, Spin, Tooltip } from 'antd'
import {
  CommentOutlined,
  DatabaseOutlined,
  DownOutlined,
  PictureOutlined,
  ReloadOutlined,
  SendOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import UserAvatar from '../components/UserAvatar'
import WarehouseModal from '../components/WarehouseModal'
import './ChatPage.less'

// 与后端保持一致：聊天内容最多 3000 个 UTF-8 字节（一个汉字占 3 字节）
const MAX_MSG_BYTES = 3000
// 轮询间隔：2 秒问一次后端有没有新消息
const POLL_INTERVAL = 2000

const encoder = new TextEncoder()

/** 按 UTF-8 字节数统计长度（和后端校验规则一致，不能直接用 JS 的字符数） */
function utf8Bytes(text) {
  return encoder.encode(text).length
}

/** 超出字节上限时按字符截断到刚好不超过上限 */
function clampByBytes(text, maxBytes) {
  if (utf8Bytes(text) <= maxBytes) return text
  let used = 0
  let result = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
    if (used + size > maxBytes) break
    used += size
    result += ch
  }
  return result
}

// TextArea 的计数/截断配置：showCount 按字节统计，超长粘贴自动截断（和旧的 maxLength=1000 字符不同）
const MSG_COUNT_CONFIG = {
  show: ({ count, maxLength }) => `${count} / ${maxLength} 字节`,
  max: MAX_MSG_BYTES,
  strategy: utf8Bytes,
  exceedFormatter: (value, { max }) => clampByBytes(value, max),
}

/** 判断一条消息是不是站长发的（userid = -1 或者 is_zhanzhang = 1） */
function isAdminMessage(msg) {
  return Number(msg.userid) === -1 || Number(msg.is_zhanzhang) === 1
}

const pad2 = (n) => String(n).padStart(2, '0')

/** 聊天时间：今天只显示“时:分”，今年显示“月-日 时:分”，跨年再带上年份 */
function formatChatTime(seconds) {
  if (!seconds) return '—'
  const d = new Date(Number(seconds) * 1000)
  const now = new Date()
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return hm
  const md = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}-${md}`
}

/** 日期分隔线用的日期文字，如 2026-12-27 */
function formatChatDay(seconds) {
  const d = new Date(Number(seconds) * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/*
 * 单条消息组件。
 * 用 React.memo 包一层：轮询到新消息只追加新节点，历史消息的 props 没变就不会重新渲染（消息多时省性能）。
 */
const ChatMessage = memo(function ChatMessage({ msg, myId, onViewDepot }) {
  const admin = isAdminMessage(msg)
  const self = !admin && myId != null && Number(msg.userid) === Number(myId)
  return (
    <div className={`chat-msg ${admin ? 'is-admin' : ''} ${self ? 'is-self' : ''}`}>
      {admin ? (
        <UserAvatar head="/images/head/zhanzhang.jpg" size={38} alt="站长" loading="lazy" />
      ) : self ? (
        <UserAvatar head={msg.head} size={38} loading="lazy" />
      ) : (
        <Tooltip title="点击查看 TA 的游戏仓库">
          <button type="button" className="chat-avatar-btn" onClick={() => onViewDepot(msg)}>
            <UserAvatar head={msg.head} size={38} loading="lazy" />
          </button>
        </Tooltip>
      )}

      <div className="chat-msg-body">
        <div className="chat-msg-meta">
          <span className="chat-msg-user">{msg.username}</span>
          {/* 后端给站长消息返回的用户名本来就是“站长”，这里就不重复再挂一个「站长」标记 */}
          {admin && msg.username !== '站长' ? (
            <span className="chat-tag is-admin">站长</span>
          ) : null}
          {self ? <span className="chat-tag is-self">我</span> : null}
          <span className="chat-msg-time num">{formatChatTime(msg.sendtime)}</span>
        </div>
        <div className="chat-msg-bubble">{msg.message}</div>
      </div>
    </div>
  )
})

export default function ChatPage() {
  const [info, setInfo] = useState(null) // 聊天室说明 { notice }
  const [messages, setMessages] = useState([]) // 已加载的全部消息
  const [input, setInput] = useState('') // 输入框里的文字
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true) // 首次加载中
  const [loadError, setLoadError] = useState(null) // 加载失败时的错误信息
  const [unreadCount, setUnreadCount] = useState(0) // 用户往上翻历史时新到的消息条数
  // 仓库弹窗：{ open, title, depot, loading }
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null, loading: false })

  const user = useSelector((state) => state.auth.user)
  const { message } = App.useApp()
  // 被站长禁言（chatroot = 0）时提前禁用输入区并提示，不用等点了发送才报错
  const muted = user != null && user.chatroot !== undefined && Number(user.chatroot) !== 1

  // maxIdRef 记录“当前手里最大的消息 id”，轮询时作为参数传给后端。
  // 用 useRef 而不是 useState：它只在逻辑里用，不需要触发页面重新渲染。
  const maxIdRef = useRef(0)
  // 已渲染过的消息 id，用来给新消息去重（不怕发送后立即刷新与轮询并发拿到同一批数据）
  const seenIdsRef = useRef(new Set())
  // 消息列表的 DOM 容器，用来控制自动滚动到底部
  const listRef = useRef(null)
  // 用户是否停留在列表底部附近：在底部时才自动跟随新消息滚动
  const stickRef = useRef(true)
  // 首屏失败点“重试”时调用：里面存的是“清掉定时器并立刻重新拉一次”的函数
  const retryPollRef = useRef(null)
  // 查看仓库的请求序号：连续点不同头像时只认最后一次请求的结果
  const depotReqRef = useRef(0)

  /*
   * 拉取比 maxId 更新的消息并追加到列表。
   * useCallback 让这个函数在组件多次渲染之间保持同一个引用，方便下面的定时器复用。
   */
  const fetchNewMessages = useCallback(async () => {
    const res = await api.getChatMessages(maxIdRef.current)
    const list = res.data || []
    if (list.length === 0) return
    // 后端按 id 从小到大返回，最后一条的 id 就是新的最大 id
    maxIdRef.current = Number(list[list.length - 1].id)
    // 按 id 去重，防止极端情况下（比如发送后立即手动刷新 + 轮询同时到达）出现重复消息
    const fresh = list.filter((item) => !seenIdsRef.current.has(item.id))
    if (fresh.length === 0) return
    fresh.forEach((item) => seenIdsRef.current.add(item.id))
    setMessages((prev) => [...prev, ...fresh])
    // 用户正在往上翻历史消息时，不强行滚动，只累计“有新消息”的条数
    if (!stickRef.current) {
      setUnreadCount((count) => count + fresh.length)
    }
  }, [])

  // 1. 进入页面时加载聊天室说明
  useEffect(() => {
    api
      .getChatInfo()
      .then((res) => setInfo(res.data))
      .catch((error) => message.error(error.message))
  }, [message])

  /*
   * 2. 轮询消息：先立即拉一次，之后每次请求结束再等 2 秒拉下一次（串行，慢网也不会叠请求）；
   *    切到后台标签页时暂停，切回来立即补拉一次；离开页面时清掉定时器和监听。
   */
  useEffect(() => {
    let stopped = false
    let running = false
    let timer = null

    const schedule = (delay) => {
      if (stopped) return
      clearTimeout(timer)
      timer = setTimeout(run, delay)
    }

    const run = async () => {
      if (stopped || running || document.hidden) return
      running = true
      try {
        await fetchNewMessages()
        if (!stopped) setLoadError(null)
      } catch (error) {
        // 轮询失败不弹窗打扰用户（可能只是网络抖动）：记下错误，首次加载失败时页面会显示错误态
        if (!stopped) setLoadError(error.message)
      } finally {
        running = false
        if (!stopped) {
          setLoading(false)
          schedule(POLL_INTERVAL)
        }
      }
    }

    retryPollRef.current = () => {
      clearTimeout(timer)
      run()
    }

    // 切到后台暂停轮询，切回前台立即拉一次
    const handleVisibilityChange = () => {
      if (stopped) return
      if (document.hidden) clearTimeout(timer)
      else schedule(0)
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    run()

    return () => {
      stopped = true
      clearTimeout(timer)
      retryPollRef.current = null
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fetchNewMessages])

  // 3. 有新消息时：如果用户本来就在底部附近，就自动滚到最新一条。
  //    用 useLayoutEffect 在浏览器绘制前完成滚动，首屏加载完不会先闪一下顶部再跳到底部。
  useLayoutEffect(() => {
    const el = listRef.current
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, loading])

  // 监听列表滚动，记录用户是否在底部（距离底部 80px 以内都算在底部）
  const handleScroll = () => {
    const el = listRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    stickRef.current = atBottom
    // 手动滚回底部时把“有新消息”的未读数清掉
    if (atBottom) setUnreadCount((count) => (count === 0 ? count : 0))
  }

  // 点击“有新消息”按钮：回到最新一条并清空未读数
  const scrollToBottom = () => {
    const el = listRef.current
    if (!el) return
    stickRef.current = true
    setUnreadCount(0)
    el.scrollTop = el.scrollHeight
  }

  // 首屏加载失败后点“重试”
  const handleRetry = () => {
    setLoadError(null)
    setLoading(true)
    if (retryPollRef.current) retryPollRef.current()
  }

  // 发送消息
  const handleSend = async () => {
    if (sending) return
    if (!input || input.trim() === '') {
      message.warning('请输入聊天消息!')
      return
    }
    setSending(true)
    try {
      const res = await api.sendChatMessage(input)
      message.success(res.message)
      setInput('')
      stickRef.current = true // 自己发的消息一定要滚到底部看到
      setUnreadCount(0)
      try {
        await fetchNewMessages() // 不等 2 秒轮询，马上把刚发的消息拉回来
      } catch (error) {
        // 消息已经发出去了，这次立即拉取失败就交给 2 秒后的轮询补上，不再弹错误吓用户
      }
    } catch (error) {
      message.error(error.message)
    } finally {
      setSending(false)
    }
  }

  // 输入框里按 Ctrl + Enter 也可以发送（输入法正在组合文字时不算，避免误发送）
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
      event.preventDefault()
      handleSend()
    }
  }

  // 点击头像查看某个用户的游戏仓库（站长没有仓库，不能点）
  const handleViewDepot = useCallback(
    async (msg) => {
      if (isAdminMessage(msg)) return
      const reqId = ++depotReqRef.current
      // 先弹窗显示 loading，拿到数据后再填充：点了立刻有反馈，也不会连点发多次请求
      setDepotModal({ open: true, title: `「${msg.username}」的游戏仓库`, depot: null, loading: true })
      try {
        const res = await api.getUserDepot(msg.userid)
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, depot: res.data, loading: false }))
      } catch (error) {
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, open: false, loading: false }))
        message.error(error.message)
      }
    },
    [message]
  )

  // 侧边栏：查看我自己的仓库
  const handleViewMyDepot = async () => {
    const reqId = ++depotReqRef.current
    setDepotModal({ open: true, title: '我的游戏仓库', depot: null, loading: true })
    try {
      const res = await api.getMyDepot()
      if (reqId !== depotReqRef.current) return
      setDepotModal((prev) => ({ ...prev, depot: res.data, loading: false }))
    } catch (error) {
      if (reqId !== depotReqRef.current) return
      setDepotModal((prev) => ({ ...prev, open: false, loading: false }))
      message.error(error.message)
    }
  }

  // 关闭仓库弹窗：请求序号加一，关掉后才回来的请求结果就直接丢弃
  const closeDepotModal = useCallback(() => {
    depotReqRef.current += 1
    setDepotModal((prev) => ({ ...prev, open: false }))
  }, [])

  const myId = user?.userid

  return (
    <div className="page-wrap chat-page">
      <PageHeader
        icon={<CommentOutlined />}
        title="聊天室"
        subtitle="和站长、其他玩家同屏聊天 · 每 2 秒自动刷新新消息"
      />

      <NoticeBanner title="聊天室说明" content={info?.notice} />

      <div className="chat-layout">
        {/* ---------- 左侧：聊天主面板 ---------- */}
        <section className="chat-panel">
          <div className="chat-panel-head">
            <span className="chat-panel-title">公共聊天室</span>
            <span className="chat-panel-meta">
              <i className="chat-live-dot" />
              已加载 <b className="num">{messages.length}</b> 条消息
            </span>
          </div>

          <div className="chat-list-wrap">
            <div className="chat-list" ref={listRef} onScroll={handleScroll}>
              {loading ? (
                <div className="chat-loading">
                  <Spin size="large" />
                  <span>正在加载聊天记录...</span>
                </div>
              ) : messages.length === 0 && loadError ? (
                <div className="chat-error">
                  <WarningOutlined />
                  <span>聊天记录加载失败：{loadError}</span>
                  <Button size="small" icon={<ReloadOutlined />} onClick={handleRetry}>
                    重试
                  </Button>
                </div>
              ) : messages.length === 0 ? (
                <div className="chat-empty">还没有人说话，来抢个沙发吧</div>
              ) : (
                messages.map((msg, index) => {
                  const day = formatChatDay(msg.sendtime)
                  const prev = messages[index - 1]
                  const showDay = !prev || formatChatDay(prev.sendtime) !== day
                  return (
                    <Fragment key={msg.id}>
                      {showDay ? <div className="chat-day-divider">{day}</div> : null}
                      <ChatMessage msg={msg} myId={myId} onViewDepot={handleViewDepot} />
                    </Fragment>
                  )
                })
              )}
            </div>

            {/* 往上翻历史时来了新消息：浮在列表底部的提示按钮，点了回到底部 */}
            {unreadCount > 0 && !loading ? (
              <button type="button" className="chat-new-btn" onClick={scrollToBottom}>
                <DownOutlined />
                有新消息 <b className="num">{unreadCount}</b>
              </button>
            ) : null}
          </div>

          <div className="chat-composer">
            <Input.TextArea
              className="chat-textarea"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                muted ? '' : '说点什么吧（Ctrl + Enter 快速发送，敏感词会被替换成 **）'
              }
              disabled={muted}
              count={MSG_COUNT_CONFIG}
              autoSize={{ minRows: 2, maxRows: 5 }}
            />
            <div className="chat-composer-actions">
              {muted ? <span className="chat-muted-tip">你已被站长禁言，暂时无法发言</span> : null}
              <Button icon={<ReloadOutlined />} onClick={() => setInput('')} disabled={!input || muted}>
                重置
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={sending}
                disabled={muted}
                onClick={handleSend}
              >
                发送
              </Button>
            </div>
          </div>
        </section>

        {/* ---------- 右侧：我的信息 ---------- */}
        <aside className="chat-side">
          <div className="chat-side-card">
            <div className="chat-side-title">我的信息</div>
            <div className="chat-side-user">
              <UserAvatar head={user?.head} size={56} />
              <div className="chat-side-name">{user?.username}</div>
              <div className="chat-side-qb">
                QB 余额 <b className="num">{user?.qb ?? 0}</b>
              </div>
            </div>
            <div className="chat-side-actions">
              <Button type="primary" block icon={<DatabaseOutlined />} onClick={handleViewMyDepot}>
                查看我的游戏仓库
              </Button>
              <Link to="/account/avatar">
                <Button block icon={<PictureOutlined />}>
                  设置头像
                </Button>
              </Link>
            </div>
          </div>
          <div className="chat-side-tip">
            小提示：点击其他玩家的头像，可以查看 TA 的游戏仓库；站长消息会带有红色「站长」标记。
          </div>
        </aside>
      </div>

      {/* 查看仓库弹窗（自己或别人的） */}
      <WarehouseModal
        open={depotModal.open}
        onClose={closeDepotModal}
        depot={depotModal.depot}
        title={depotModal.title || '游戏仓库'}
        loading={depotModal.loading}
      />
    </div>
  )
}
