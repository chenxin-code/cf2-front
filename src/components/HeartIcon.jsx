/*
 * 爱心图标：粉红渐变爱心 + 白色描边 + 左上角高光，
 * 放在橙色点赞按钮上也能一眼看出是颗红心。
 * 颜色自带，尺寸跟随 font-size（1em）。
 */
import { useId } from 'react'
import './HeartIcon.less'

export default function HeartIcon({ className = '', style }) {
  // 同一页面可能渲染多个爱心，用 useId 给渐变生成唯一 id，避免 defs 互相冲突
  const uid = useId().replace(/:/g, '')
  return (
    <svg
      className={`heart-icon ${className}`.trim()}
      style={style}
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0.15" y1="0.05" x2="0.85" y2="0.95">
          <stop offset="0" stopColor="#ffa3b3" />
          <stop offset="0.45" stopColor="#ff4767" />
          <stop offset="1" stopColor="#d8113c" />
        </linearGradient>
      </defs>
      {/* 心形主体：粉红渐变填充 + 白色描边，和橙色底拉开层次 */}
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        fill={`url(#${uid}-fill)`}
        stroke="#fff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* 左上角的高光弧线，让爱心有点光泽 */}
      <path
        d="M5.4 9.5c.2-2 1.6-3.4 3.6-3.7"
        fill="none"
        stroke="rgba(255, 255, 255, 0.82)"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  )
}
