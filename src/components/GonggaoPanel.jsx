/*
 * 中奖公告面板：展示后端 /gonggao 接口返回的中奖记录列表。
 * 四个活动页（占卜/刮刮乐/生财宝箱/轮回抽奖）以及后台首页共用。
 *
 * props：
 *   items     公告数组（每条带 userid、username、head 和对应的结果字段/时间字段）
 *   timeField 时间字段名，例如 'fanpaitime'
 *   formatText 函数：把一条公告转成展示文字，例如 (item) => "恭喜用户「xx」获得了AK47-火麒麟"
 *   title     面板标题，默认“中奖公告”
 *   adminView 是否站在站长视角（后台首页为 true：没有“我”的概念，点头像走后台仓库接口，空态文案也不带引流话术）
 *
 * 头像交互与聊天室保持一致：
 *   - 自己的中奖记录：头像不可点，并标注「我」（与聊天室“自己发的消息头像不可点”口径一致）
 *   - 其他玩家的中奖记录：头像可点击，弹出 TA 的游戏仓库
 *
 * 约定：公告文字里用「用户名」包住用户名（如「xx」），面板会自动把它染成金色突出显示。
 */
import { useCallback, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { App, Tooltip } from 'antd'
import { api } from '../api'
import { formatTime } from '../utils/format'
import UserAvatar from './UserAvatar'
import WarehouseModal from './WarehouseModal'
import './GonggaoPanel.less'

// 把公告文字里的「用户名」拆出来，用户名单独加高亮 class；自己的记录再紧跟一个「我」标签
function renderText(item, formatText, self) {
  const text = formatText(item)
  const token = `「${item.username}」`
  const start = text.indexOf(token)
  if (start < 0) return text
  return (
    <>
      {text.slice(0, start)}「
      <span className="gonggao-user">{item.username}</span>
      」{self ? <span className="gonggao-self-tag">我</span> : null}
      {text.slice(start + token.length)}
    </>
  )
}

export default function GonggaoPanel({ items = [], timeField, formatText, title = '中奖公告', adminView = false }) {
  const user = useSelector((state) => state.auth.user)
  const { message } = App.useApp()
  // 仓库弹窗：{ open, title, depot, loading }
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null, loading: false })
  // 查看仓库的请求序号：连续点不同头像时只认最后一次请求的结果
  const depotReqRef = useRef(0)

  // 点击别人的头像 → 查看 TA 的游戏仓库（前台 /api/depot/user/{userid}，后台 /api/admin/depots/{userid}）
  const handleViewDepot = useCallback(
    async (item) => {
      const reqId = ++depotReqRef.current
      // 先弹窗显示 loading，拿到数据后再填充：点了立刻有反馈，也不会连点发多次请求
      setDepotModal({ open: true, title: `「${item.username}」的游戏仓库`, depot: null, loading: true })
      try {
        const res = adminView ? await api.adminDepot(item.userid) : await api.getUserDepot(item.userid)
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, depot: res.data, loading: false }))
      } catch (error) {
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, open: false, loading: false }))
        message.error(error.message)
      }
    },
    [adminView, message]
  )

  // 关闭仓库弹窗：请求序号加一，关掉后才回来的请求结果就直接丢弃
  const closeDepotModal = useCallback(() => {
    depotReqRef.current += 1
    setDepotModal((prev) => ({ ...prev, open: false }))
  }, [])

  return (
    <div className="gonggao-panel">
      <div className="gonggao-head">
        <span className="gonggao-title">{title}</span>
        <span className="gonggao-count num">{items.length} 条</span>
      </div>
      <div className="gonggao-list">
        {items.length === 0 ? (
          <div className="gonggao-empty">
            {adminView ? '暂时还没有人中奖上榜' : '暂时还没有人中奖上榜，快来试试手气吧'}
          </div>
        ) : (
          items.map((item) => {
            // 前台按 userid 判断是不是自己；后台站长视角不套用“我”（站长不会出现在用户中奖榜里）
            const self =
              !adminView &&
              user != null &&
              item.userid != null &&
              Number(item.userid) === Number(user.userid)
            return (
              <div className={`gonggao-item ${self ? 'is-self' : ''}`} key={item.id}>
                {self ? (
                  <span className="gonggao-avatar-self">
                    <UserAvatar head={item.head} size={28} loading="lazy" />
                  </span>
                ) : (
                  <Tooltip title="点击查看 TA 的游戏仓库">
                    <button type="button" className="gonggao-avatar-btn" onClick={() => handleViewDepot(item)}>
                      <UserAvatar head={item.head} size={28} loading="lazy" />
                    </button>
                  </Tooltip>
                )}
                <div className="gonggao-text" title={formatText(item)}>
                  {renderText(item, formatText, self)}
                </div>
                <div className="gonggao-time num">{formatTime(item[timeField])}</div>
              </div>
            )
          })
        )}
      </div>

      {/* 查看别人仓库弹窗（与聊天室、后台仓库页共用同一个组件） */}
      <WarehouseModal
        open={depotModal.open}
        onClose={closeDepotModal}
        depot={depotModal.depot}
        title={depotModal.title || '游戏仓库'}
        loading={depotModal.loading}
        emptyText={adminView ? '该玩家仓库暂无武器' : undefined}
      />
    </div>
  )
}
