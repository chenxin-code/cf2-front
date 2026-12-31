/*
 * 游戏仓库弹窗：展示某个用户已拥有的全部武器（图片展示，不展示 CF点）。
 * 武器存在 cf2_depot 表里，一个用户的一种武器占一行（item 武器名称、count 数量），
 * 图片由后端查好放在每行的 image 字段里（商城商品取商品图片，活动武器取固定外链图）。
 * 界面上一行 3 个，同一种武器拥有 N 件就重复展示 N 次图片；点击有图的卡片弹出大图预览。
 * items 的顺序后端已按价值（获取成本折算成 QB）从高到低排好，这里直接照顺序展开。
 * 首页、商城、占卜、刮刮乐、生财宝箱、聊天室（点别人头像）、后台仓库页都会用它。
 *
 * 品级背景色：每件武器后端会返回 grade（普通 / 英雄 / 王者 / 传说），卡片用 grade-xxx 类名区分：
 * 普通保持原来的深色底不变，英雄玫瑰红、王者亮金、传说琥珀金；卡片左上角同时显示品级小标签。
 * 点击卡片打开的大图预览弹窗也按同一品级加 grade-xxx 类名，弹窗背景与图片区底色和卡片同步；
 * 大图中的品级标签同样浮在武器图片左上角，武器名和卡片一致放在图片正下方居中显示。
 *
 * props：
 *   open    是否显示
 *   onClose 关闭回调
 *   depot   仓库对象 { cfdian, total, items: [{ item, count, image, grade }] }；没加载完时传 null 也没关系
 *   loading 是否正在加载（加载中显示 loading 占位，避免误显示“仓库空空如也”）
 *   title   弹窗标题
 *   emptyText 仓库为空时的提示文案（后台查看玩家仓库时传入不带引流话术的文案）
 */
import { useEffect, useState } from 'react'
import { Modal, Spin } from 'antd'
import AssetBar from './AssetBar'
import GradeTag from './GradeTag'
import { toNumber } from '../utils/format'
import { gradeKey, normalizeGrade } from '../utils/grade'
import './WarehouseModal.less'

/** 武器卡片：有图时点击可看大图；没图或图片加载失败（比如后台填的图片链接失效）时用文字占位 */
function WarehouseCard({ row, onPreview }) {
  const [failed, setFailed] = useState(false)
  const hasImage = Boolean(row.image) && !failed
  // 品级兜底为“英雄”；gradeKey 得到 normal / hero / king / legend 用来拼接背景色类名
  const grade = normalizeGrade(row.grade)
  return (
    <button
      type="button"
      className={`warehouse-card grade-${gradeKey(grade)} ${hasImage ? 'is-previewable' : ''}`}
      onClick={hasImage ? () => onPreview(row) : undefined}
    >
      <div className="warehouse-media">
        {/* 卡片左上角的品级小标签 */}
        <GradeTag grade={grade} className="warehouse-grade" />
        {hasImage ? (
          <img src={row.image} alt={row.item} loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <span className="warehouse-noimg">{row.item}</span>
        )}
      </div>
      <span className="warehouse-name">{row.item}</span>
    </button>
  )
}

export default function WarehouseModal({
  open,
  onClose,
  depot,
  title = '我的游戏仓库',
  loading = false,
  emptyText = '仓库里还空空如也，去商城或活动里搞点好装备吧',
}) {
  const data = depot || {}
  const items = Array.isArray(data.items) ? data.items : []
  // 大图预览：preview 是正在看的武器，previewOpen 单独控制显隐。
  // 关闭时只把 previewOpen 置回 false，preview 留着，关闭动画里图片不会突然消失
  const [preview, setPreview] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  // 仓库弹窗关掉时，大图弹窗也一起收起
  useEffect(() => {
    if (!open) setPreviewOpen(false)
  }, [open])

  // 把每种武器按数量展开成一个个格子：拥有 N 件就展示 N 次
  const tiles = []
  items.forEach((row) => {
    const copies = Math.floor(toNumber(row.count))
    for (let i = 0; i < copies; i++) {
      tiles.push({ ...row, copyKey: `${row.item}-${i}` })
    }
  })

  const summary = [{ label: '武器总数', value: toNumber(data.total), unit: '件', tone: 'gold' }]

  const openPreview = (row) => {
    setPreview(row)
    setPreviewOpen(true)
  }

  // 大图预览弹窗的品级：空值兜底为“英雄”；gradeKey 得到 normal / hero / king / legend
  const previewGrade = normalizeGrade(preview?.grade)

  return (
    <>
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
                <div className="warehouse-empty">{emptyText}</div>
              ) : (
                <div className="warehouse-grid">
                  {tiles.map((row) => (
                    <WarehouseCard key={row.copyKey} row={row} onPreview={openPreview} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      {/* 武器大图弹窗：点仓库里的武器卡片打开 */}
      <Modal
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={860}
        centered
        title={null}
        rootClassName={`warehouse-preview-root grade-${gradeKey(previewGrade)}`}
      >
        {preview?.image ? (
          <div className="warehouse-preview-media">
            {/* 品级标签和仓库卡片一致，浮在武器图片左上角 */}
            <GradeTag grade={previewGrade} className="warehouse-preview-grade" />
            <img src={preview.image} alt={preview.item} />
          </div>
        ) : null}
        {/* 武器名和仓库卡片一致，放在图片正下方居中显示 */}
        {preview ? <div className="warehouse-preview-name">{preview.item}</div> : null}
      </Modal>
    </>
  )
}
