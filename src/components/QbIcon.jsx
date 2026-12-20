/*
 * QB 金币图标：金色硬币 + “QB”字样，仿 Q币 的硬币标志。
 * 颜色自带，尺寸跟随 font-size（1em），可直接放在文字、价格、按钮里。
 */
import { useId } from 'react'
import './QbIcon.less'

export default function QbIcon({ className = '', style }) {
  // 同一页面会渲染多个金币，用 useId 给渐变生成唯一 id，避免多个实例的 defs 互相冲突
  const uid = useId().replace(/:/g, '')
  return (
    <svg
      className={`qb-icon ${className}`.trim()}
      style={style}
      width="1em"
      height="1em"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* 硬币外圈：上亮下暗，做出一点厚度感 */}
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe98c" />
          <stop offset="0.5" stopColor="#f7b31d" />
          <stop offset="1" stopColor="#c97a00" />
        </linearGradient>
        {/* 币面：左上角高光，越往右下越深 */}
        <radialGradient id={`${uid}-face`} cx="0.32" cy="0.26" r="0.85">
          <stop offset="0" stopColor="#fff7c2" />
          <stop offset="0.45" stopColor="#ffd94f" />
          <stop offset="1" stopColor="#f09c0a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${uid}-rim)`} />
      <circle cx="32" cy="32" r="24.5" fill={`url(#${uid}-face)`} stroke="#a86200" strokeWidth="1.4" />
      {/* 币面左上角的一道反光 */}
      <path
        d="M13.81 21.5 A21 21 0 0 1 23.13 12.97"
        fill="none"
        stroke="rgba(255, 255, 255, 0.7)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* 币面上的 QB 字样（用粗体字直接写字母，不会被看成放大镜） */}
      <text
        x="32"
        y="32"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="'Arial Black', 'Segoe UI', Arial, sans-serif"
        fontWeight="900"
        fontSize="25"
        letterSpacing="-0.5"
        fill="#7a4200"
      >
        QB
      </text>
    </svg>
  )
}
