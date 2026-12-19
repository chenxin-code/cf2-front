/*
 * 游戏仓库弹窗：把 cf2_depot 这一整行数据（CF点 + 45 种道具数量）展示出来。
 * 首页、商城、占卜、刮刮乐、生财宝箱、聊天室（点别人头像）、后台仓库页都会用它。
 *
 * props：
 *   open    是否显示
 *   onClose 关闭回调
 *   depot   仓库对象（cf2_depot 的一行）；没加载完时传 null 也没关系
 *   title   弹窗标题
 */
import { Modal } from 'antd'
import AssetBar from './AssetBar'
import { WEAPONS } from '../constants/weapons'
import { toNumber } from '../utils/format'
import './WarehouseModal.less'

export default function WarehouseModal({ open, onClose, depot, title = '我的游戏仓库' }) {
  const data = depot || {}
  const owned = WEAPONS.filter((w) => toNumber(data[w.key]) > 0)

  const summary = [
    { label: '武器总数', value: toNumber(data.count), tone: 'blue' },
    { label: '英雄级 V', value: toNumber(data.v_count), tone: 'gold' },
    { label: '王者 K', value: toNumber(data.k_count), tone: 'purple' },
    { label: '角色', value: toNumber(data.juese_count), tone: 'green' },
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
          <span className="warehouse-section-count num">{owned.length} 种</span>
        </div>
        {owned.length === 0 ? (
          <div className="warehouse-empty">仓库里还空空如也，去商城或活动里搞点好装备吧</div>
        ) : (
          <div className="warehouse-grid">
            {owned.map((weapon) => (
              <div className="warehouse-tile is-owned" key={weapon.key}>
                <span className="warehouse-name">{weapon.name}</span>
                <span className="warehouse-count num">×{toNumber(data[weapon.key])}</span>
              </div>
            ))}
          </div>
        )}

        <div className="warehouse-section-title">
          全部道具
          <span className="warehouse-section-count num">{WEAPONS.length} 种</span>
        </div>
        <div className="warehouse-grid">
          {WEAPONS.map((weapon) => {
            const count = toNumber(data[weapon.key])
            return (
              <div className={`warehouse-tile ${count > 0 ? 'is-owned' : 'is-zero'}`} key={weapon.key}>
                <span className="warehouse-name">{weapon.name}</span>
                <span className="warehouse-count num">×{count}</span>
              </div>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}
