/*
 * 游戏仓库弹窗：展示某个用户的仓库（CF点 + 拥有的全部道具）。
 * 道具存在 cf2_depot 表里，一个用户的一种道具占一行，后台可以上架任何名字的商品，
 * 所以这里不再写死道具清单，直接按接口返回的 items 展示。
 * 首页、商城、占卜、刮刮乐、生财宝箱、聊天室（点别人头像）、后台仓库页都会用它。
 *
 * props：
 *   open    是否显示
 *   onClose 关闭回调
 *   depot   仓库对象 { cfdian, kinds, total, items: [{ item, count }] }；没加载完时传 null 也没关系
 *   title   弹窗标题
 */
import { Modal } from 'antd'
import AssetBar from './AssetBar'
import { toNumber } from '../utils/format'
import './WarehouseModal.less'

export default function WarehouseModal({ open, onClose, depot, title = '我的游戏仓库' }) {
  const data = depot || {}
  const items = Array.isArray(data.items) ? data.items : []

  const summary = [
    { label: '道具种类', value: toNumber(data.kinds), tone: 'blue' },
    { label: '道具总数', value: toNumber(data.total), unit: '件', tone: 'gold' },
    { label: 'CF点', value: toNumber(data.cfdian), unit: 'CF点', tone: 'cfdian' },
  ]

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
        <AssetBar items={summary} />

        <div className="warehouse-section-title">
          已拥有的道具
          <span className="warehouse-section-count num">{items.length} 种</span>
        </div>
        {items.length === 0 ? (
          <div className="warehouse-empty">仓库里还空空如也，去商城或活动里搞点好装备吧</div>
        ) : (
          <div className="warehouse-grid">
            {items.map((row) => (
              <div className="warehouse-tile is-owned" key={row.item}>
                <span className="warehouse-name" title={row.item}>
                  {row.item}
                </span>
                <span className="warehouse-count num">×{toNumber(row.count)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
