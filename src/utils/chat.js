/*
 * 聊天室前后台共用的工具函数和常量。
 * 前台 pages/ChatPage.jsx 与后台 pages/admin/AdminChatPage.jsx 都用这里的一套规则，
 * 避免两处口径不一致（比如消息长度限制、时间显示格式、站长消息判定）。
 */

// 与后端保持一致：聊天内容最多 3000 个 UTF-8 字节（一个汉字占 3 字节）
export const MAX_MSG_BYTES = 3000
// 轮询间隔：2 秒问一次后端有没有新消息
export const POLL_INTERVAL = 2000

const encoder = new TextEncoder()

/** 按 UTF-8 字节数统计长度（和后端校验规则一致，不能直接用 JS 的字符数） */
export function utf8Bytes(text) {
  return encoder.encode(text).length
}

/** 超出字节上限时按字符截断到刚好不超过上限 */
export function clampByBytes(text, maxBytes) {
  if (utf8Bytes(text) <= maxBytes) return text
  let used = 0
  let result = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
    if (used + size > maxBytes) break
    used += size
    result += ch
  }
  return result
}

// TextArea 的计数/截断配置：showCount 按字节统计，超长粘贴自动截断（和旧的 maxLength=1000 字符不同）
export const MSG_COUNT_CONFIG = {
  show: ({ count, maxLength }) => `${count} / ${maxLength} 字节`,
  max: MAX_MSG_BYTES,
  strategy: utf8Bytes,
  exceedFormatter: (value, { max }) => clampByBytes(value, max),
}

/** 判断一条消息是不是站长发的（userid = -1 或者 is_zhanzhang = 1） */
export function isAdminMessage(msg) {
  return Number(msg.userid) === -1 || Number(msg.is_zhanzhang) === 1
}

/** 判断一条站长发放 CDKEY 的消息是否已被兑换（后端 messages 接口关联 cf2_cdkey 返回 cdkey / redeemtime） */
export function isRedeemedCdkeyMessage(msg) {
  return isAdminMessage(msg) && typeof msg.cdkey === 'string' && msg.redeemtime != null
}

/**
 * 鼠标悬浮在「已兑换」标记上时显示的兑换详情。
 * 以前这条内容是以站长通知消息的形式发到聊天室里的，现在不再发消息，只放在悬浮卡片里显示；
 * 兑换人和头像由卡片顶部的用户信息单独展示，这里不再带【CDKEY兑换】前缀和具体 CDKEY。
 */
export function formatCdkeyRedeemNotice(msg) {
  const qb =
    msg.redeemed_qb != null
      ? msg.redeemed_qb
      : (String(msg.message || '').match(/发放\s*(\d+)QB/) || [])[1] || ''
  return `成功兑换 ${qb}QB CDKEY，QB已到账！`
}

/**
 * 把后端返回的已兑换 CDKEY 状态合并进当前消息列表：
 * 只更新之前已加载、还没带「已兑换」标记的发放消息；没有变化时返回原数组（避免整列表重渲染）。
 */
export function mergeRedeemedCdkeys(messages, statuses) {
  if (!statuses || statuses.length === 0) return messages
  const statusByCdkey = new Map(statuses.map((item) => [item.cdkey, item]))
  let changed = false
  const next = messages.map((msg) => {
    if (!msg.cdkey || msg.redeemtime != null) return msg
    const status = statusByCdkey.get(msg.cdkey)
    if (!status || status.redeemtime == null) return msg
    changed = true
    return {
      ...msg,
      redeemed_userid: status.redeemed_userid,
      redeemed_by: status.redeemed_by,
      redeemed_head: status.redeemed_head,
      redeemed_qb: status.redeemed_qb,
      redeemtime: status.redeemtime,
    }
  })
  return changed ? next : messages
}

const pad2 = (n) => String(n).padStart(2, '0')

/** 聊天时间：今天只显示“时:分”，今年显示“月-日 时:分”，跨年再带上年份 */
export function formatChatTime(seconds) {
  if (!seconds) return '—'
  const d = new Date(Number(seconds) * 1000)
  const now = new Date()
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return hm
  const md = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}-${md}`
}

/** 日期分隔线用的日期文字，如 2026-12-27 */
export function formatChatDay(seconds) {
  const d = new Date(Number(seconds) * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
