/*
 * 公告 / 活动说明横幅：左侧小喇叭图标 + 标题 + 内容。
 * 首页公告、各活动页的“活动说明”、聊天室说明都用它展示。
 */
import { SoundOutlined } from '@ant-design/icons'
import './NoticeBanner.less'

export default function NoticeBanner({ title = '活动说明', content }) {
  // 内容为空时干脆不渲染，避免占一块空白
  if (!content) return null
  return (
    <div className="notice-banner">
      <div className="notice-icon">
        <SoundOutlined />
      </div>
      <div className="notice-body">
        <div className="notice-title">{title}</div>
        <div className="notice-content">{content}</div>
      </div>
    </div>
  )
}
