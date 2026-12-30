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
import { Fragment, memo } from 'react'
import { Popover, Tooltip } from 'antd'
import { CheckCircleFilled } from '@ant-design/icons'
import UserAvatar from './UserAvatar'
import {
  formatChatTime,
  formatCdkeyRedeemNotice,
  isAdminMessage,
  isRedeemedCdkeyMessage,
} from '../utils/chat'

/*
 * 「已兑换」悬浮卡片：参考钉钉回复的引用卡片样式。
 * 不再是 antd 默认的纯文字小气泡，而是“标题栏 + 引用块”的结构：
 *   1. 顶部：绿色对勾 + 标题 + 兑换时间
 *   2. 中间：带左侧绿色竖条的引用块，完整展示【CDKEY兑换】通知文案
 *   3. CDKEY 用等宽字体高亮，长串不会被拆得难看
 * 卡片内容仍然只包含完整的兑换通知，不再往聊天室发消息。
 */
const RedeemDetailCard = memo(function RedeemDetailCard({ msg }) {
  const notice = formatCdkeyRedeemNotice(msg)
  // 把 CDKEY 从整句里拆出来单独高亮，textContent 仍然保持完整通知文案不变
  const parts = msg.cdkey ? notice.split(msg.cdkey) : [notice]
  return (
    <div className="chat-redeem-card">
      <div className="chat-redeem-card-head">
        <span className="chat-redeem-card-icon">
          <CheckCircleFilled />
        </span>
        <span className="chat-redeem-card-title">CDKEY 兑换详情</span>
        {msg.redeemtime ? (
          <span className="chat-redeem-card-time num">{formatChatTime(msg.redeemtime)}</span>
        ) : null}
      </div>
      <div className="chat-redeem-card-quote">
        {parts.map((part, index) => (
          <Fragment key={index}>
            {part}
            {index < parts.length - 1 ? (
              <code className="chat-redeem-card-code">{msg.cdkey}</code>
            ) : null}
          </Fragment>
        ))}
      </div>
    </div>
  )
})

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
        {/* 已兑换的发放消息：气泡内嵌「已兑换」小标签，鼠标悬浮 / 点击时弹出钉钉回复风格的兑换详情卡片 */}
        <div className={`chat-msg-bubble ${redeemedCdkey ? 'is-redeemed' : ''}`}>
          {redeemedCdkey ? (
            <Popover
              content={<RedeemDetailCard msg={msg} />}
              placement="top"
              arrow={{ pointAtCenter: true }}
              trigger={['hover', 'click']}
              mouseEnterDelay={0.12}
              mouseLeaveDelay={0.08}
              overlayClassName="chat-redeem-popover"
            >
              <span className="chat-tag is-redeemed" tabIndex={0}>
                已兑换
              </span>
            </Popover>
          ) : null}
          {msg.message}
        </div>
      </div>
    </div>
  )
})

export default ChatMessage
