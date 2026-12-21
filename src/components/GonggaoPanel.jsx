/*
 * 中奖公告面板：展示后端 /gonggao 接口返回的中奖记录列表。
 * 四个活动页（占卜/刮刮乐/生财宝箱/轮回抽奖）共用。
 *
 * props：
 *   items     公告数组（每条带 username、head 和对应的结果字段/时间字段）
 *   timeField 时间字段名，例如 'fanpaitime'
 *   formatText 函数：把一条公告转成展示文字，例如 (item) => "恭喜用户「xx」获得了AK47-火麒麟"
 *   title     面板标题，默认“中奖公告”
 *
 * 约定：公告文字里用「用户名」包住用户名（如「xx」），面板会自动把它染成金色突出显示。
 */
import { formatTime } from '../utils/format'
import UserAvatar from './UserAvatar'
import './GonggaoPanel.less'

// 把公告文字里的「用户名」拆出来，用户名单独加高亮 class
function renderText(item, formatText) {
  const text = formatText(item)
  const token = `「${item.username}」`
  const start = text.indexOf(token)
  if (start < 0) return text
  return (
    <>
      {text.slice(0, start)}「
      <span className="gonggao-user">{item.username}</span>
      」{text.slice(start + token.length)}
    </>
  )
}

export default function GonggaoPanel({ items = [], timeField, formatText, title = '中奖公告' }) {
  return (
    <div className="gonggao-panel">
      <div className="gonggao-head">
        <span className="gonggao-title">{title}</span>
        <span className="gonggao-count num">{items.length} 条</span>
      </div>
      <div className="gonggao-list">
        {items.length === 0 ? (
          <div className="gonggao-empty">暂时还没有人中奖上榜，快来试试手气吧</div>
        ) : (
          items.map((item) => (
            <div className="gonggao-item" key={item.id}>
              <UserAvatar head={item.head} size={28} />
              <div className="gonggao-text" title={formatText(item)}>
                {renderText(item, formatText)}
              </div>
              <div className="gonggao-time num">{formatTime(item[timeField])}</div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
