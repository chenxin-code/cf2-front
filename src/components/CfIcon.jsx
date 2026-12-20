/*
 * CF点 图标：青色六边形徽章 + “CF”字样，颜色和金黄色的 QB 金币区分开（和页面里 CF点 的青色一致）。
 * 颜色自带，尺寸跟随 font-size（1em），可直接放在文字、价格、按钮里。
 */
import { useId } from 'react'
import './CfIcon.less'

// 尖角朝上的六边形顶点（中心 32,32）：外框半径 26，内面半径 19.5
const OUTER_HEX = '32,6 54.52,19 54.52,45 32,58 9.48,45 9.48,19'
const INNER_HEX = '32,12.5 48.89,22.25 48.89,41.75 32,51.5 15.11,41.75 15.11,22.25'

export default function CfIcon({ className = '', style }) {
  // 同一页面会渲染多个 CF点 图标，用 useId 给渐变生成唯一 id，避免多个实例的 defs 互相冲突
  const uid = useId().replace(/:/g, '')
  return (
    <svg
      className={`cf-icon ${className}`.trim()}
      style={style}
      width="1em"
      height="1em"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* 外框：上亮下暗 */}
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9fbff" />
          <stop offset="0.5" stopColor="#4cc9ea" />
          <stop offset="1" stopColor="#0f7a9c" />
        </linearGradient>
        {/* 内面：左上角高光 */}
        <radialGradient id={`${uid}-face`} cx="0.32" cy="0.24" r="0.9">
          <stop offset="0" stopColor="#f2feff" />
          <stop offset="0.5" stopColor="#7fe4f8" />
          <stop offset="1" stopColor="#1aa0c6" />
        </radialGradient>
      </defs>
      {/* 外框六边形：同色描边 + 圆角连接，让六个角变圆润 */}
      <polygon
        points={OUTER_HEX}
        fill={`url(#${uid}-rim)`}
        stroke={`url(#${uid}-rim)`}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <polygon
        points={INNER_HEX}
        fill={`url(#${uid}-face)`}
        stroke="#0b5f7a"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* 徽章左上边缘的一道反光 */}
      <path
        d="M20.98 22.91 L29.64 17.91"
        fill="none"
        stroke="rgba(255, 255, 255, 0.75)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <text
        x="32"
        y="32"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="'Arial Black', 'Segoe UI', Arial, sans-serif"
        fontWeight="900"
        fontSize="20"
        letterSpacing="-0.5"
        fill="#06455c"
      >
        CF
      </text>
    </svg>
  )
}
