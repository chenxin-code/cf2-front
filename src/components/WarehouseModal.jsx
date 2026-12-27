/*
 * 游戏仓库弹窗：展示某个用户已拥有的全部武器（图片展示，不展示 CF点）。
 * 武器存在 cf2_depot 表里，一个用户的一种武器占一行（item 武器名称、count 数量），
 * 图片由后端查好放在每行的 image 字段里（商城商品取商品图片，活动武器取固定外链图）。
 * 界面上一行 3 个，同一种武器拥有 N 件就重复展示 N 次图片。
 * items 的顺序后端已按价值（获取成本折算成 QB）从高到低排好，这里直接照顺序展开。
 * 首页、商城、占卜、刮刮乐、生财宝箱、聊天室（点别人头像）、后台仓库页都会用它。
 *
 * props：
 *   open    是否显示
 *   onClose 关闭回调
 *   depot   仓库对象 { cfdian, total, items: [{ item, count, image }] }；没加载完时传 null 也没关系
 *   loading 是否正在加载（加载中显示 loading 占位，避免误显示“仓库空空如也”）
 *   title   弹窗标题
 */
import { useState } from 'react'
import { Modal, Spin } from 'antd'
import AssetBar from './AssetBar'
import { toNumber } from '../utils/format'
import './WarehouseModal.less'

/** 武器图片：没有图片或图片加载失败（比如后台填的图片链接失效）时用文字占位 */
function WarehouseMedia({ item, image }) {
  const [failed, setFailed] = useState(false)
  if (!image || failed) {
    return <span className="warehouse-noimg">{item}</span>
  }
  return <img src={image} alt={item} loading="lazy" onError={() => setFailed(true)} />
}

export default function WarehouseModal({ open, onClose, depot, title = '我的游戏仓库', loading = false }) {
  const data = depot || {}
  const items = Array.isArray(data.items) ? data.items : []

  // 把每种武器按数量展开成一个个格子：拥有 N 件就展示 N 次
  const tiles = []
  items.forEach((row) => {
    const copies = Math.floor(toNumber(row.count))
    for (let i = 0; i < copies; i++) {
      tiles.push({ ...row, copyKey: `${row.item}-${i}` })
    }
  })

  const summary = [{ label: '武器总数', value: toNumber(data.total), unit: '件', tone: 'gold' }]

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={840}
      centered
      title={title}
      rootClassName="warehouse-modal-root"
    >
      <div className="warehouse-body">
        {loading ? (
          <div className="warehouse-loading">
            <Spin />
            <span>正在加载仓库...</span>
          </div>
        ) : (
          <>
            <AssetBar items={summary} />

            <div className="warehouse-section-title">已拥有的武器</div>
            {tiles.length === 0 ? (
              <div className="warehouse-empty">仓库里还空空如也，去商城或活动里搞点好装备吧</div>
            ) : (
              <div className="warehouse-grid">
                {tiles.map((row) => (
                  <div className="warehouse-card" key={row.copyKey} title={row.item}>
                    <div className="warehouse-media">
                      <WarehouseMedia item={row.item} image={row.image} />
                    </div>
                    <span className="warehouse-name">{row.item}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
