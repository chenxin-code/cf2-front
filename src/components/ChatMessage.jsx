/*
 * 聊天室单条消息组件（前台公共聊天室、后台站长聊天室共用）。
 *
 * 用 React.memo 包一层：轮询到新消息只追加新节点，历史消息的 props 没变就不会重新渲染（消息多时省性能）；
 * 头像加 loading="lazy"，消息列表很长时不会一次性加载全部图片。
 *
 * props：
 *   msg         一条消息 { id, userid, username, head, message, sendtime, is_zhanzhang }
 *   myId        当前登录用户 ID（前台用，用来判断“我”发的消息）
 *   adminView   是否站在站长视角（后台站长聊天室为 true：站长自己发的消息都靠右并标「我」）
 *   onViewDepot 点击别人头像时的回调；站长/自己发的消息头像不可点
 */
import { memo } from 'react'
import { Tooltip } from 'antd'
import UserAvatar from './UserAvatar'
import { formatChatTime, isAdminMessage, isRedeemedCdkeyMessage } from '../utils/chat'

const ChatMessage = memo(function ChatMessage({ msg, myId, adminView = false, onViewDepot }) {
  const admin = isAdminMessage(msg)
  // 前台：自己发的普通消息靠右；后台站长视角：站长自己发的消息靠右
  const self = adminView ? admin : !admin && myId != null && Number(msg.userid) === Number(myId)
  // 站长发放的 CDKEY 是否已被兑换（后端 messages 接口关联 cf2_cdkey 返回 cdkey / redeemtime）
  const redeemedCdkey = isRedeemedCdkeyMessage(msg)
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
          {admin && msg.username !== '站长' ? <span className="chat-tag is-admin">站长</span> : null}
          {self ? <span className="chat-tag is-self">我</span> : null}
          <span className="chat-msg-time num">{formatChatTime(msg.sendtime)}</span>
        </div>
        {/* 已兑换的发放消息：气泡内嵌一个「已兑换」印章（样式参照轮回抽奖的「已抽中」印章），悬停显示兑换人和具体 CDKEY */}
        <div className={`chat-msg-bubble ${redeemedCdkey ? 'is-redeemed' : ''}`}>
          {redeemedCdkey ? (
            <Tooltip title={`玩家「${msg.redeemed_by || '未知'}」已兑换 ${msg.cdkey}`}>
              <span className="chat-tag is-redeemed">已兑换</span>
            </Tooltip>
          ) : null}
          {msg.message}
        </div>
      </div>
    </div>
  )
})

export default ChatMessage
