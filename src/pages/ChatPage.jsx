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
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { App, Button, Input, Spin } from 'antd'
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
import ChatMessage from '../components/ChatMessage'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import UserAvatar from '../components/UserAvatar'
import WarehouseModal from '../components/WarehouseModal'
import {
  MSG_COUNT_CONFIG,
  POLL_INTERVAL,
  formatChatDay,
  isAdminMessage,
  isCdkeyRedeemNotice,
} from '../utils/chat'
import './ChatPage.less'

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
    if (fresh.length > 0) {
      fresh.forEach((item) => seenIdsRef.current.add(item.id))
      setMessages((prev) => [...prev, ...fresh])
      // 用户正在往上翻历史消息时，不强行滚动，只累计“有新消息”的条数
      if (!stickRef.current) {
        setUnreadCount((count) => count + fresh.length)
      }
    }
    // 有人兑换 CDKEY 时，之前已加载的「站长发放」消息要补上「已兑换」标记。
    // 增量轮询不会重推旧消息，所以只在收到兑换通知时偶发地重拉一次全量来同步状态。
    // 用 list（而不是去重后的 fresh）判断，避免并发拉取导致这次刷新被跳过。
    if (list.some(isCdkeyRedeemNotice)) {
      const full = await api.getChatMessages(0)
      const all = full.data || []
      all.forEach((item) => seenIdsRef.current.add(item.id))
      if (all.length > 0) {
        maxIdRef.current = Math.max(maxIdRef.current, Number(all[all.length - 1].id))
      }
      setMessages(all)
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
