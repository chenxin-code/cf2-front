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
 *   2. 引用块：兑换人头像（可点击查看仓库）+ 昵称（本人标注「我」）+ 兑换结果文案
 * 不显示具体 CDKEY 和「【CDKEY兑换】」前缀，详情文案里也不重复昵称。
 */
const RedeemDetailCard = memo(function RedeemDetailCard({ msg, myId, adminView, onViewDepot }) {
  const redeemerId = msg.redeemed_userid
  const redeemerName = msg.redeemed_by || '未知玩家'
  // 只有前台普通用户视角才判断“是不是本人”；站长视角下站长不是兑换人，不需要挂「我」
  const isSelf =
    !adminView && myId != null && redeemerId != null && Number(redeemerId) === Number(myId)
  // 和聊天消息头像规则保持一致：本人的头像不可点击查看仓库，只能看别人的仓库
  const canViewDepot =
    !isSelf && redeemerId != null && typeof onViewDepot === 'function'
  const avatar = <UserAvatar head={msg.redeemed_head} size={34} loading="lazy" />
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
        <div className="chat-redeem-card-user">
          {canViewDepot ? (
            <button
              type="button"
              className="chat-avatar-btn chat-redeem-card-avatar"
              title={isSelf ? '点击查看我的游戏仓库' : '点击查看 TA 的游戏仓库'}
              onClick={() =>
                onViewDepot({
                  userid: redeemerId,
                  username: redeemerName,
                  head: msg.redeemed_head,
                  is_zhanzhang: 0,
                })
              }
            >
              {avatar}
            </button>
          ) : (
            <span className="chat-redeem-card-avatar">{avatar}</span>
          )}
          <div className="chat-redeem-card-userinfo">
            <div className="chat-redeem-card-name">
              <span>{redeemerName}</span>
              {isSelf ? <span className="chat-tag is-self chat-redeem-card-self">我</span> : null}
            </div>
            <div className="chat-redeem-card-text">{formatCdkeyRedeemNotice(msg)}</div>
          </div>
        </div>
      </div>
    </div>
  )
})

/**
 * 消息气泡里的 CDKEY 用和悬浮卡片相同的绿色等宽代码样式高亮。
 * 用后端的 msg.cdkey 来拆分文本，没有 CDKEY 的消息原样返回。
 */
function renderMessageContent(msg) {
  const cdkey = msg.cdkey
  if (!cdkey || typeof msg.message !== 'string') return msg.message
  const parts = msg.message.split(cdkey)
  if (parts.length < 2) return msg.message
  return parts.map((part, index) => (
    <Fragment key={index}>
      {part}
      {index < parts.length - 1 ? <code className="chat-cdkey-code">{cdkey}</code> : null}
    </Fragment>
  ))
}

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
              content={
                <RedeemDetailCard
                  msg={msg}
                  myId={myId}
                  adminView={adminView}
                  onViewDepot={onViewDepot}
                />
              }
              placement="top"
              arrow={{ pointAtCenter: true }}
              trigger={['hover', 'click']}
              mouseEnterDelay={0.12}
              mouseLeaveDelay={0.08}
              overlayClassName="chat-redeem-popover"
            >
              <span className="chat-tag is-redeemed" tabIndex={0}>
                {/* 已兑换标签前的兑换人头像：尺寸很小，统一只做展示，不支持点击查看仓库 */}
                <UserAvatar
                  head={msg.redeemed_head}
                  size={16}
                  className="chat-redeem-badge-avatar"
                  loading="lazy"
                />
                已兑换
              </span>
            </Popover>
          ) : null}
          {renderMessageContent(msg)}
        </div>
      </div>
    </div>
  )
})

export default ChatMessage
