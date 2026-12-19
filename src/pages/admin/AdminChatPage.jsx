/*
 * 后台 - 站长聊天室页。
 *
 * 和前台聊天室（pages/ChatPage.jsx）用的是同一套聊天接口和轮询方式，区别是：
 * 1. 发送消息走 /api/admin/chat/send，后端会以“站长”身份入库（userid = -1，is_zhanzhang = 1）
 * 2. 站长消息以红色「站长」标记 + 站长头像显示，并且不受敏感词过滤和禁言限制
 * 3. 点击普通用户头像，调用后台接口 /api/admin/depots/{userid} 查看 TA 的游戏仓库
 *
 * 轮询原理：进入页面拉全部历史（maxId=0），之后每 2 秒用“当前最大 id”问后端有没有更新的消息，有就追加。
 * 聊天区域的样式（.chat-panel / .chat-msg 等）直接复用 ChatPage.less，这里只写后台页面的布局样式。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { App, Button, Input, Spin, Tooltip } from 'antd'
import { ReloadOutlined, SendOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { formatTime } from '../../utils/format'
import UserAvatar from '../../components/UserAvatar'
import WarehouseModal from '../../components/WarehouseModal'
import '../ChatPage.less'
import './AdminChatPage.less'

/** 判断一条消息是不是站长发的（userid = -1 或者 is_zhanzhang = 1） */
function isAdminMessage(msg) {
  return Number(msg.userid) === -1 || Number(msg.is_zhanzhang) === 1
}

export default function AdminChatPage() {
  const [messages, setMessages] = useState([]) // 已加载的全部消息
  const [input, setInput] = useState('') // 输入框里的文字
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null })
  const { message } = App.useApp()

  const maxIdRef = useRef(0) // 手里最大的消息 id，轮询时作为 maxId 参数
  const listRef = useRef(null) // 消息列表容器，用于自动滚动到底部
  const stickRef = useRef(true) // 用户是否停留在列表底部附近

  // 拉取比 maxId 更新的消息并追加到列表
  const fetchNewMessages = useCallback(async () => {
    const res = await api.adminChatMessages(maxIdRef.current)
    const list = res.data || []
    if (list.length === 0) return
    maxIdRef.current = Number(list[list.length - 1].id)
    setMessages((prev) => {
      // 按 id 去重，防止发送后手动拉取与定时轮询同时返回同一条消息
      const seen = new Set(prev.map((item) => item.id))
      const fresh = list.filter((item) => !seen.has(item.id))
      return fresh.length === 0 ? prev : [...prev, ...fresh]
    })
  }, [])

  // 轮询：先立即拉一次，然后每 2 秒拉一次；离开页面时清掉定时器
  useEffect(() => {
    let stopped = false
    const tick = async () => {
      if (stopped) return
      try {
        await fetchNewMessages()
      } catch (error) {
        // 轮询失败不弹窗打扰（可能只是网络抖动），2 秒后会自动重试
      } finally {
        if (!stopped) setLoading(false)
      }
    }
    tick()
    const timer = setInterval(tick, 2000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [fetchNewMessages])

  // 有新消息时：如果用户本来就在底部附近，自动滚到最新一条
  useEffect(() => {
    const el = listRef.current
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, loading])

  // 监听滚动：距离底部 80px 以内都算“在底部”
  const handleScroll = () => {
    const el = listRef.current
    if (!el) return
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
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
      stickRef.current = true
      await fetchNewMessages() // 不等 2 秒轮询，马上把刚发的消息拉回来
    } catch (error) {
      message.error(error.message)
    } finally {
      setSending(false)
    }
  }

  // Ctrl + Enter 快速发送
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      handleSend()
    }
  }

  // 点击普通用户头像 → 查看 TA 的游戏仓库（站长自己的消息没有仓库，不能点）
  const handleViewDepot = async (msg) => {
    if (isAdminMessage(msg)) return
    try {
      const res = await api.adminDepot(msg.userid)
      setDepotModal({
        open: true,
        title: `「${msg.username}」的游戏仓库`,
        depot: res.data,
      })
    } catch (error) {
      message.error(error.message)
    }
  }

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

          <div className="chat-list admin-chat-list" ref={listRef} onScroll={handleScroll}>
            {loading ? (
              <div className="chat-loading">
                <Spin size="large" />
                <span>正在加载聊天记录...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="chat-empty">还没有人说话，等待玩家发言中...</div>
            ) : (
              messages.map((msg) => {
                const admin = isAdminMessage(msg)
                return (
                  <div key={msg.id} className={`chat-msg ${admin ? 'is-admin' : ''}`}>
                    {admin ? (
                      <UserAvatar head="/images/head/zhanzhang.jpg" size={38} alt="站长" />
                    ) : (
                      <Tooltip title="点击查看 TA 的游戏仓库">
                        <button
                          type="button"
                          className="chat-avatar-btn"
                          onClick={() => handleViewDepot(msg)}
                        >
                          <UserAvatar head={msg.head} size={38} />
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
                        <span className="chat-msg-time num">{formatTime(msg.sendtime, true)}</span>
                      </div>
                      <div className="chat-msg-bubble">{msg.message}</div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="chat-composer">
            <Input.TextArea
              className="chat-textarea"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="以站长身份发言（Ctrl + Enter 快速发送，站长消息不受敏感词限制）"
              maxLength={1000}
              showCount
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
            <li>站长的发言会以红色「站长」标记展示给所有玩家</li>
            <li>点击普通用户的头像，可以查看 TA 的游戏仓库</li>
            <li>站长发言不受敏感词过滤和禁言限制</li>
            <li>消息每 2 秒自动刷新一次，无需手动刷新页面</li>
          </ul>
        </aside>
      </div>

      {/* 查看用户仓库弹窗 */}
      <WarehouseModal
        open={depotModal.open}
        onClose={() => setDepotModal((prev) => ({ ...prev, open: false }))}
        depot={depotModal.depot}
        title={depotModal.title || '游戏仓库'}
      />
    </div>
  )
}
