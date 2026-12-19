/*
 * 聊天室（需要登录）。
 *
 * 功能和老项目一致，轮询方式也保留：
 * 1. 进入页面先拉一次全部历史消息（maxId=0）
 * 2. 之后每隔 2 秒问一次后端“有没有 id 比我手里最大 id 更新的消息”，有就追加到列表末尾
 *    （这就是为什么接口参数叫 maxId：后端只返回比它更新的消息，省流量）
 * 3. 发送消息：不能为空、不能纯空格、最多 1000 字；后端会把敏感词替换成 **
 * 4. 站长（管理员）的消息特殊显示：[站长] 红色标记 + 站长头像
 * 5. 点击普通用户的头像，可以弹出 TA 的游戏仓库
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { App, Button, Input, Spin, Tooltip } from 'antd'
import {
  CommentOutlined,
  DatabaseOutlined,
  PictureOutlined,
  ReloadOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { formatTime } from '../utils/format'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import UserAvatar from '../components/UserAvatar'
import WarehouseModal from '../components/WarehouseModal'
import './ChatPage.less'

/** 判断一条消息是不是站长发的（userid = -1 或者 is_zhanzhang = 1） */
function isAdminMessage(msg) {
  return Number(msg.userid) === -1 || Number(msg.is_zhanzhang) === 1
}

export default function ChatPage() {
  const [info, setInfo] = useState(null) // 聊天室说明 { notice }
  const [messages, setMessages] = useState([]) // 已加载的全部消息
  const [input, setInput] = useState('') // 输入框里的文字
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  // 仓库弹窗：{ open, title, depot }
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null })

  const user = useSelector((state) => state.auth.user)
  const { message } = App.useApp()

  // maxIdRef 记录“当前手里最大的消息 id”，轮询时作为参数传给后端。
  // 用 useRef 而不是 useState：它只在逻辑里用，不需要触发页面重新渲染。
  const maxIdRef = useRef(0)
  // 消息列表的 DOM 容器，用来控制自动滚动到底部
  const listRef = useRef(null)
  // 用户是否停留在列表底部附近：在底部时才自动跟随新消息滚动
  const stickRef = useRef(true)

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
    setMessages((prev) => {
      // 按 id 去重，防止极端情况下（比如发送后立即手动刷新 + 轮询同时到达）出现重复消息
      const seen = new Set(prev.map((item) => item.id))
      const fresh = list.filter((item) => !seen.has(item.id))
      return fresh.length === 0 ? prev : [...prev, ...fresh]
    })
  }, [])

  // 1. 进入页面时加载聊天室说明
  useEffect(() => {
    api
      .getChatInfo()
      .then((res) => setInfo(res.data))
      .catch((error) => message.error(error.message))
  }, [message])

  // 2. 轮询消息：先立即拉一次，然后每 2 秒拉一次；离开页面时清掉定时器
  useEffect(() => {
    let stopped = false
    const tick = async () => {
      if (stopped) return
      try {
        await fetchNewMessages()
      } catch (error) {
        // 轮询失败不弹窗打扰用户（可能只是网络抖动），2 秒后会自动重试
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

  // 3. 有新消息时：如果用户本来就在底部附近，就自动滚到最新一条
  useEffect(() => {
    const el = listRef.current
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, loading])

  // 监听列表滚动，记录用户是否在底部（距离底部 80px 以内都算在底部）
  const handleScroll = () => {
    const el = listRef.current
    if (!el) return
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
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
      await fetchNewMessages() // 不等 2 秒轮询，马上把刚发的消息拉回来
    } catch (error) {
      message.error(error.message)
    } finally {
      setSending(false)
    }
  }

  // 输入框里按 Ctrl + Enter 也可以发送
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      handleSend()
    }
  }

  // 点击头像查看某个用户的游戏仓库（站长没有仓库，不能点）
  const handleViewDepot = async (msg) => {
    if (isAdminMessage(msg)) return
    try {
      const res = await api.getUserDepot(msg.userid)
      setDepotModal({
        open: true,
        title: `「${msg.username}」的游戏仓库`,
        depot: res.data,
      })
    } catch (error) {
      message.error(error.message)
    }
  }

  // 侧边栏：查看我自己的仓库
  const handleViewMyDepot = async () => {
    try {
      const res = await api.getMyDepot()
      setDepotModal({ open: true, title: '我的游戏仓库', depot: res.data })
    } catch (error) {
      message.error(error.message)
    }
  }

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

          <div className="chat-list" ref={listRef} onScroll={handleScroll}>
            {loading ? (
              <div className="chat-loading">
                <Spin size="large" />
                <span>正在加载聊天记录...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="chat-empty">还没有人说话，来抢个沙发吧</div>
            ) : (
              messages.map((msg) => {
                const admin = isAdminMessage(msg)
                const self = !admin && user && Number(msg.userid) === Number(user.userid)
                return (
                  <div
                    key={msg.id}
                    className={`chat-msg ${admin ? 'is-admin' : ''} ${self ? 'is-self' : ''}`}
                  >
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
                        {self ? <span className="chat-tag is-self">我</span> : null}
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
              placeholder="说点什么吧（Ctrl + Enter 快速发送，敏感词会被替换成 **）"
              maxLength={1000}
              showCount
              autoSize={{ minRows: 2, maxRows: 5 }}
            />
            <div className="chat-composer-actions">
              <Button icon={<ReloadOutlined />} onClick={() => setInput('')} disabled={!input}>
                重置
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={sending}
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
        onClose={() => setDepotModal((prev) => ({ ...prev, open: false }))}
        depot={depotModal.depot}
        title={depotModal.title || '游戏仓库'}
      />
    </div>
  )
}
