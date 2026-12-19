/*
 * 资产/统计条：一排小卡片，用来展示“我的QB / 我的CF点 / 剩余占卜球 ...”这类数字。
 *
 * 用法：
 *   <AssetBar items={[
 *     { label: '我的QB', value: 100, unit: 'QB', tone: 'qb' },
 *     { label: '我的CF点', value: 3800, unit: 'CF点', tone: 'cfdian' },
 *   ]} />
 * tone 决定颜色：qb 橙色 / cfdian 青色 / gold 金色 / green 绿色 / purple 紫色 / red 红色
 */
import './AssetBar.less'

export default function AssetBar({ items = [] }) {
  return (
    <div className="asset-bar">
      {items.map((item) => (
        <div key={item.label} className={`asset-chip tone-${item.tone || 'cfdian'}`}>
          <span className="asset-label">{item.label}</span>
          <span className="asset-value num">
            {item.value ?? 0}
            {item.unit ? <em>{item.unit}</em> : null}
          </span>
        </div>
      ))}
    </div>
  )
}
