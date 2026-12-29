/*
 * 后台 - 站长聊天室页。
 *
 * 和前台聊天室（pages/ChatPage.jsx）用的是同一套聊天工具与消息组件（utils/chat.js、components/ChatMessage.jsx），
 * 轮询、未读提示、日期分隔、字节计数等交互优化也与前台保持一致，区别是：
 * 1. 发送消息走 /api/admin/chat/send，后端会以“站长”身份入库（userid = -1，is_zhanzhang = 1）
 * 2. 站长视角下自己发的消息靠右并标「我」，站长头像不可点；普通用户头像可点击查看仓库
 * 3. 点击普通用户头像，调用后台接口 /api/admin/depots/{userid} 查看 TA 的游戏仓库
 * 4. 站长发言不受敏感词过滤和禁言限制，消息长度仍与后端一致（最多 3000 个 UTF-8 字节）
 *
 * 聊天区域的样式（.chat-panel / .chat-msg 等）直接复用 ChatPage.less，这里只写后台页面的布局样式。
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { App, Button, Input, Spin } from 'antd'
import { DownOutlined, ReloadOutlined, SendOutlined, WarningOutlined } from '@ant-design/icons'
import { api } from '../../api'
import ChatMessage from '../../components/ChatMessage'
import WarehouseModal from '../../components/WarehouseModal'
import {
  MSG_COUNT_CONFIG,
  POLL_INTERVAL,
  formatChatDay,
  isAdminMessage,
  isCdkeyRedeemNotice,
} from '../../utils/chat'
import '../ChatPage.less'
import './AdminChatPage.less'

export default function AdminChatPage() {
  const [messages, setMessages] = useState([]) // 已加载的全部消息
  const [input, setInput] = useState('') // 输入框里的文字
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true) // 首次加载中
  const [loadError, setLoadError] = useState(null) // 加载失败时的错误信息
  const [unreadCount, setUnreadCount] = useState(0) // 往上翻历史时新到的消息条数
  // 仓库弹窗：{ open, title, depot, loading }
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null, loading: false })
  const { message } = App.useApp()

  const maxIdRef = useRef(0) // 手里最大的消息 id，轮询时作为 maxId 参数
  // 已渲染过的消息 id，用来给新消息去重（不怕发送后立即刷新与轮询并发拿到同一批数据）
  const seenIdsRef = useRef(new Set())
  const listRef = useRef(null) // 消息列表容器，用于自动滚动到底部
  const stickRef = useRef(true) // 用户是否停留在列表底部附近
  // 首屏失败点“重试”时调用：里面存的是“清掉定时器并立刻重新拉一次”的函数
  const retryPollRef = useRef(null)
  // 查看仓库的请求序号：连续点不同头像时只认最后一次请求的结果
  const depotReqRef = useRef(0)

  // 拉取比 maxId 更新的消息并追加到列表
  const fetchNewMessages = useCallback(async () => {
    const res = await api.adminChatMessages(maxIdRef.current)
    const list = res.data || []
    if (list.length === 0) return
    // 后端按 id 从小到大返回，最后一条的 id 就是新的最大 id
    maxIdRef.current = Number(list[list.length - 1].id)
    // 按 id 去重，防止发送后立即拉取与定时轮询同时返回同一条消息
    const fresh = list.filter((item) => !seenIdsRef.current.has(item.id))
    if (fresh.length > 0) {
      fresh.forEach((item) => seenIdsRef.current.add(item.id))
      setMessages((prev) => [...prev, ...fresh])
      // 用户正在往上翻历史消息时，不强行滚动，只累计“有新消息”的条数
      if (!stickRef.current) {
        setUnreadCount((count) => count + fresh.length)
      }
    }
    // 与前台聊天室一致：收到 CDKEY 兑换通知时重拉全量，给之前已加载的「站长发放」消息补上「已兑换」标记。
    // 用 list（而不是去重后的 fresh）判断，避免并发拉取导致这次刷新被跳过。
    if (list.some(isCdkeyRedeemNotice)) {
      const full = await api.adminChatMessages(0)
      const all = full.data || []
      all.forEach((item) => seenIdsRef.current.add(item.id))
      if (all.length > 0) {
        maxIdRef.current = Math.max(maxIdRef.current, Number(all[all.length - 1].id))
      }
      setMessages(all)
    }
  }, [])

  /*
   * 轮询消息：先立即拉一次，之后每次请求结束再等 2 秒拉下一次（串行，慢网也不会叠请求）；
   * 切到后台标签页时暂停，切回来立即补拉；离开页面时清掉定时器和监听。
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

  // 有新消息时：如果用户本来就在底部附近，就自动滚到最新一条。
  // 用 useLayoutEffect 在浏览器绘制前完成滚动，首屏加载完不会先闪一下顶部再跳到底部。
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

  // 以站长身份发送消息
  const handleSend = async () => {
    if (sending) return
    if (!input || input.trim() === '') {
      message.warning('请输入聊天消息!')
      return
    }
    setSending(true)
    try {
      const res = await api.adminSendChat(input)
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

  // 点击普通用户头像 → 查看 TA 的游戏仓库（站长自己的消息没有仓库，不能点）
  const handleViewDepot = useCallback(
    async (msg) => {
      if (isAdminMessage(msg)) return
      const reqId = ++depotReqRef.current
      // 先弹窗显示 loading，拿到数据后再填充：点了立刻有反馈，也不会连点发多次请求
      setDepotModal({ open: true, title: `「${msg.username}」的游戏仓库`, depot: null, loading: true })
      try {
        const res = await api.adminDepot(msg.userid)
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

  // 关闭仓库弹窗：请求序号加一，关掉后才回来的请求结果就直接丢弃
  const closeDepotModal = useCallback(() => {
    depotReqRef.current += 1
    setDepotModal((prev) => ({ ...prev, open: false }))
  }, [])

  return (
    <div className="admin-page admin-chat-page">
      <div className="admin-chat-layout">
        {/* ---------- 左侧：聊天面板（复用前台聊天室的样式） ---------- */}
        <section className="chat-panel">
          <div className="chat-panel-head">
            <span className="chat-panel-title">站长聊天室</span>
            <span className="chat-panel-meta">
              <i className="chat-live-dot" />
              已加载 <b className="num">{messages.length}</b> 条消息
            </span>
          </div>

          <div className="chat-list-wrap">
            <div className="chat-list admin-chat-list" ref={listRef} onScroll={handleScroll}>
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
                <div className="chat-empty">还没有人说话，等待玩家发言中...</div>
              ) : (
                messages.map((msg, index) => {
                  const day = formatChatDay(msg.sendtime)
                  const prev = messages[index - 1]
                  const showDay = !prev || formatChatDay(prev.sendtime) !== day
                  return (
                    <Fragment key={msg.id}>
                      {showDay ? <div className="chat-day-divider">{day}</div> : null}
                      <ChatMessage msg={msg} adminView onViewDepot={handleViewDepot} />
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
              placeholder="以站长身份发言（Ctrl + Enter 快速发送，站长消息不受敏感词限制）"
              count={MSG_COUNT_CONFIG}
              autoSize={{ minRows: 2, maxRows: 5 }}
            />
            <div className="chat-composer-actions">
              <Button icon={<ReloadOutlined />} onClick={() => setInput('')} disabled={!input}>
                重置
              </Button>
              <Button type="primary" icon={<SendOutlined />} loading={sending} onClick={handleSend}>
                发送
              </Button>
            </div>
          </div>
        </section>

        {/* ---------- 右侧：站长说明 ---------- */}
        <aside className="admin-chat-side-card">
          <div className="admin-chat-side-title">站长说明</div>
          <ul className="admin-chat-tips">
            <li>站长的发言会以红色「站长」标记展示给所有玩家，自己发的消息靠右显示</li>
            <li>点击普通用户的头像，可以查看 TA 的游戏仓库</li>
            <li>站长发言不受敏感词过滤和禁言限制，最多 3000 个 UTF-8 字节</li>
            <li>消息每 2 秒自动刷新一次，切到后台标签页暂停、切回来立即补拉</li>
            <li>往上翻看历史时新消息会显示「有新消息」提示，点一下回到底部</li>
          </ul>
        </aside>
      </div>

      {/* 查看用户仓库弹窗 */}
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
