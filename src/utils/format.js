/*
 * 小工具函数：时间和图片地址的格式化。
 * 放在一个文件里，页面直接 import 就能用。
 */

/** 给数字补零：3 -> "03" */
function pad2(n) {
  return n < 10 ? `0${n}` : String(n)
}

/**
 * 把后端返回的 Unix 时间戳（单位：秒）格式化成 "2026-12-19 03:53"。
 * 后端所有时间字段都是秒级时间戳，例如 1797618940。
 *
 * @param {number|string} seconds  秒级时间戳
 * @param {boolean} withSeconds    是否显示秒（后台记录页通常需要）
 * @returns {string} 格式化后的时间；没有值时返回 "—"
 */
export function formatTime(seconds, withSeconds = false) {
  if (seconds === null || seconds === undefined || seconds === '' || Number(seconds) <= 0) {
    return '—'
  }
  const d = new Date(Number(seconds) * 1000)
  const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return withSeconds ? `${date} ${time}:${pad2(d.getSeconds())}` : `${date} ${time}`
}

/** 只格式化日期部分为 "2026-12-19" */
export function formatDate(seconds) {
  if (!seconds) return '—'
  const d = new Date(Number(seconds) * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/**
 * 解析头像地址：
 * 数据库里默认头像存的是 "/Statics/head/moren.png"，而新前端把图片放在 /images 下，
 * 所以这里统一做一次“翻译”。管理员上传的新头像本来就是 /api/files/head/xxx.png，原样返回。
 */
export function resolveAvatar(head) {
  const fallback = '/images/head/moren.png'
  if (!head) return fallback
  if (head.indexOf('/Statics/head/zhanzhang') !== -1) return '/images/head/zhanzhang.jpg'
  if (head.indexOf('/Statics/') === 0) return fallback
  return head
}

/**
 * 解析商城商品图片地址：
 * 数据库 cf2_goods.logo 存的是老路径 "/Statics/image/shop_image/xxx.png"，
 * 新前端图片放在 public/images/shop/ 下，所以把前缀替换掉。
 */
export function resolveGoodsImage(logo) {
  if (!logo) return '/images/shop/yixiajia.png'
  if (logo.indexOf('/Statics/image/shop_image/') === 0) {
    return '/images/shop/' + logo.substring('/Statics/image/shop_image/'.length)
  }
  return logo
}

/** 安全地把任意值转成数字（取不到就当 0），用于金额、数量展示 */
export function toNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
