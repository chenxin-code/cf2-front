/*
 * 轮回抽奖（需要登录）。
 *
 * 玩法规则全部由后端判定并持久化，前端只负责展示和动画：
 * 1. 先花 QB 买钥匙：10QB = 1 把，100QB = 11 把（多送 1 把）
 * 2. 5×5 棋盘外圈 16 格奖池，抽中即出池不重复；最后两格是自选格（王者武器 / 传说武器），开抽前必须先选好武器
 * 3. 每抽消耗的钥匙参考 CF 通行证轮回的档位递增：2、2、4、6、12、18、26、42、68、88、112、158、198、266、326、400 把
 * 4. 抽中的武器由后端存入游戏仓库，CF点直接充入账户余额；16 格全部抽完后可以开启新一轮
 * 5. 抽中王者武器或传说武器（两个自选格）会登上全站中奖公告
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { App, Button, Modal } from 'antd'
import {
  AimOutlined,
  CheckOutlined,
  CrownOutlined,
  DatabaseOutlined,
  HistoryOutlined,
  OrderedListOutlined,
  PictureOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { formatTime, toNumber } from '../utils/format'
import PageLoading from '../components/PageLoading'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import GradeTag from '../components/GradeTag'
import CfIcon from '../components/CfIcon'
import QbIcon from '../components/QbIcon'
import GonggaoPanel from '../components/GonggaoPanel'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './LunhuiPage.less'

// 中奖记录里的奖品标签：CF点 和旧版点券类奖品（带“×”）都是青色，其余是武器
function prizeTone(value) {
  const text = String(value)
  return text.includes('CF点') || text.includes('×') ? 'is-cfdian' : 'is-weapon'
}

// 把后端返回的查看数据合并回页面数据（自选、抽奖、开启新一轮都会返回同样结构的整包数据）
function mergeView(prev, view) {
  return {
    ...prev,
    cells: view.cells,
    yaoshi: view.yaoshi,
    spend: view.spend,
    drawCount: view.drawCount,
    total: view.total ?? prev.total,
    costLadder: view.costLadder ?? prev.costLadder,
    myQb: view.myQb,
    myCfdian: view.myCfdian,
  }
}

export default function LunhuiPage() {
  const [data, setData] = useState(null) // /api/lunhui 整包数据
  const [gonggao, setGonggao] = useState([]) // 轮回中奖公告
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false) // 是否正在抽奖（请求 + 跑马灯动画）
  const [sweepIndex, setSweepIndex] = useState(-1) // 跑马灯当前亮起的格子下标（-1 表示没在转）
  const [lastWonId, setLastWonId] = useState('') // 本次抽中的格子 id（高亮 + 爆闪用）
  const [pickVisible, setPickVisible] = useState(false) // 自选武器弹窗
  const [pickCellId, setPickCellId] = useState('') // 正在给哪个自选格选武器
  const [picking, setPicking] = useState(false) // 自选请求进行中
  const [infoVisible, setInfoVisible] = useState(false) // 说明弹窗（消耗表 / 概率表）
  const [infoMode, setInfoMode] = useState('cost')
  const [buyingQb, setBuyingQb] = useState(0) // 正在购买的档位 10 / 100 / 0
  const [badPics, setBadPics] = useState(() => new Set()) // 加载失败的图片地址，失败后不再占位
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [warehouse, setWarehouse] = useState({ open: false, depot: null })

  // 这些 ref 用于“同步”状态：state 要等重新渲染才生效，ref 能挡住同一瞬间的连续点击
  const busyRef = useRef(false)
  const sweepPosRef = useRef(-1) // 跑马灯上次停下的格子下标，下次从这接着转
  const timerIdsRef = useRef(new Set())

  const dispatch = useDispatch()
  const { message, modal } = App.useApp()

  // 统一的延时器：记下 id，组件卸载时一起清掉，避免动画没播完就离开页面导致报错
  const later = useCallback((fn, ms) => {
    const id = window.setTimeout(() => {
      timerIdsRef.current.delete(id)
      fn()
    }, ms)
    timerIdsRef.current.add(id)
  }, [])

  useEffect(
    () => () => {
      timerIdsRef.current.forEach((id) => clearTimeout(id))
      timerIdsRef.current.clear()
    },
    [],
  )

  // 拉取轮回抽奖页面数据
  const loadData = useCallback(async () => {
    try {
      const res = await api.getLunhui()
      setData(res.data)
      if (res.data?.myQb !== undefined) dispatch(patchUser({ qb: res.data.myQb, cfdian: res.data.myCfdian }))
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [dispatch, message])

  // 拉取中奖公告
  const loadGonggao = useCallback(async () => {
    try {
      const res = await api.getLunhuiGonggao()
      setGonggao(res.data || [])
    } catch (error) {
      // 公告失败不影响主流程
    }
  }, [])

  useEffect(() => {
    loadData()
    loadGonggao()
  }, [loadData, loadGonggao])

  // 提示统一走 modal.info，返回 Promise；链式提示靠它等上一个框关掉再弹
  const tip = (content, title) =>
    new Promise((resolve) => {
      modal.info({ title, content, okText: '确定', afterClose: resolve })
    })

  const markBadPic = useCallback((url) => {
    setBadPics((prev) => {
      if (prev.has(url)) return prev
      const next = new Set(prev)
      next.add(url)
      return next
    })
  }, [])

  // 购买钥匙：先弹确认框（文案沿用生财宝箱）
  const handleBuy = (qb) => {
    if (busyRef.current) return
    const text = qb === 10 ? '确定要消费10QB购买1把钥匙吗?' : '确定要消费100QB购买11把钥匙吗?'
    modal.confirm({
      title: text,
      okText: '确认购买',
      cancelText: '再想想',
      onOk: async () => {
        setBuyingQb(qb)
        try {
          const res = await api.buyLunhui(qb)
          message.success(res.message)
          await loadData() // 重新拉取余额和钥匙数量
        } catch (error) {
          message.error(error.message)
        } finally {
          setBuyingQb(0)
        }
      },
    })
  }

  const openPick = (cell) => {
    if (busyRef.current || picking) return
    setPickCellId(cell.id)
    setPickVisible(true)
  }

  // 在自选格弹窗里点某个武器：只换名字和图片，这一格的中奖概率不变
  const handleChooseOption = async (optId) => {
    if (!pickCellId || picking) return
    const cell = (data?.cells || []).find((c) => c.id === pickCellId)
    if (!cell) return
    setPicking(true)
    try {
      const res = await api.pickLunhui(cell.slot, optId)
      setData((prev) => (prev ? mergeView(prev, res.data) : prev))
      setPickVisible(false)
    } catch (error) {
      message.error(error.message)
    } finally {
      setPicking(false)
    }
  }

  // 跑马灯：从上次停下的格子接着转，随机连转 1~4 圈落到目标格；
  // 前面匀速，最后随机 5~8 步逐级拉开间隔做“减速停格”
  const sweepTo = (targetIndex, done) => {
    const ringLen = data?.cells?.length || 16
    const laps = 1 + Math.floor(Math.random() * 4)
    const from = sweepPosRef.current < 0 ? 0 : sweepPosRef.current
    const dist = (targetIndex - from + ringLen) % ringLen
    const steps = ringLen * laps + dist
    // 刹车距离也随机，但兜一道：圈少时别把整趟都变成减速
    const brake = Math.min(5 + Math.floor(Math.random() * 4), steps - 3)
    let step = 0
    const tick = () => {
      setSweepIndex((from + step) % ringLen)
      step++
      if (step > steps) {
        done()
        return
      }
      const left = steps - step
      later(tick, left > brake ? 50 : 50 + (brake - left) * 45)
    }
    tick()
  }

  // 抽奖：请求后端拿结果，再播跑马灯停到中奖格，最后弹中奖提示
  const handleDraw = async () => {
    if (busyRef.current || !data) return
    const cells = data.cells || []
    const remainCount = cells.filter((c) => !c.drawn).length
    const pickedAll = cells.every((c) => !c.selectable || !!c.pickId)
    if (remainCount === 0 || !pickedAll) return

    busyRef.current = true
    setBusy(true)
    setLastWonId('') // 上一轮的中奖高亮一开抽就收掉
    try {
      const res = await api.drawLunhui()
      const d = res.data
      // 后端已经按权重抽出中奖格，前端只负责把灯停在它上面
      const found = cells.findIndex((c) => c.id === d.winner.id)
      const winIndex = found < 0 ? 0 : found
      sweepTo(winIndex, () => {
        sweepPosRef.current = winIndex
        setSweepIndex(-1)
        setData((prev) => (prev ? mergeView(prev, d) : prev))
        setLastWonId(d.winner.id)
        dispatch(patchUser({ qb: d.myQb, cfdian: d.myCfdian }))
        loadGonggao() // 抽中王者武器或传说武器会上公告
        // 停格后半秒再弹框，这段时间 busy 不落下来，免得连点把中奖框盖掉
        later(() => {
          busyRef.current = false
          setBusy(false)
          // 武器直接进游戏仓库，CF点直接充进账户余额
          const savedText = toNumber(d.winner.cfdian) > 0 ? '已充入CF点余额' : '已存入游戏仓库'
          tip(`抽中「${d.winner.name}」，${savedText}`, d.gonggao ? '恭喜中奖 · 已上公告' : '恭喜中奖').then(() => {
            if (d.finished) {
              tip(`本轮 ${d.total} 个奖品已全部抽完，点击「开启新一轮」可以重新开始`, '本轮已抽完')
            }
          })
        }, 500)
      })
    } catch (error) {
      // 例如“钥匙不足，本抽需要 X 把，还差 Y 把”
      busyRef.current = false
      setBusy(false)
      message.error(error.message)
    }
  }

  // 开启新一轮：16 格全部抽完后可用（已抽到的奖品不会收回）
  const handleReset = () => {
    if (busyRef.current) return
    modal.confirm({
      title: '确定要开启新一轮吗?',
      content: '16 个奖品格会全部重置，两个自选格需要重新选择武器；已抽到的武器保留在仓库，CF点已充入账户。',
      okText: '开启新一轮',
      cancelText: '再想想',
      onOk: async () => {
        busyRef.current = true
        setBusy(true)
        try {
          const res = await api.resetLunhui()
          setData((prev) => (prev ? mergeView(prev, res.data) : prev))
          setLastWonId('')
          setSweepIndex(-1)
          sweepPosRef.current = -1
          message.success('已开启新一轮，请先自选武器')
        } catch (error) {
          message.error(error.message)
        } finally {
          busyRef.current = false
          setBusy(false)
        }
      },
    })
  }

  // 打开我的游戏仓库（每次实时查最新数据）
  const handleOpenWarehouse = async () => {
    try {
      const res = await api.getMyDepot()
      setWarehouse({ open: true, depot: res.data })
    } catch (error) {
      message.error(error.message)
    }
  }

  const openInfo = (mode) => {
    setInfoMode(mode)
    setInfoVisible(true)
  }

  if (loading) {
    return <PageLoading tip="正在加载轮回奖池..." />
  }
  if (!data) {
    return (
      <div className="page-wrap">
        <div className="lh-empty">轮回抽奖数据加载失败，请确认后端服务已启动后刷新页面</div>
      </div>
    )
  }

  const cells = data.cells || []
  const total = toNumber(data.total) || cells.length
  const ladder = Array.isArray(data.costLadder) ? data.costLadder : []
  const drawCount = toNumber(data.drawCount)
  const keys = toNumber(data.yaoshi)
  const myQb = toNumber(data.myQb)
  const remainCount = cells.filter((c) => !c.drawn).length
  const finished = remainCount === 0
  const costNow = ladder[drawCount] ?? 0
  const pickedAll = cells.every((c) => !c.selectable || !!c.pickId)
  const pickCell = cells.find((c) => c.id === pickCellId) || null

  // 当前剩余奖池的总权重与单格概率（抽中的格子已出池，不再参与归一）
  const pool = cells.filter((c) => !c.drawn)
  const totalWeight = pool.reduce((sum, c) => sum + toNumber(c.weight), 0)
  const oddsText = (cell) => {
    if (cell.drawn || !totalWeight) return '0%'
    const self = pool.find((c) => c.id === cell.id)
    return self ? ((toNumber(self.weight) / totalWeight) * 100).toFixed(2) + '%' : '0%'
  }

  // 消耗表：第 n 抽 / 本抽消耗 / 累计消耗
  let accCost = 0
  const costRows = ladder.map((cost, i) => {
    accCost += toNumber(cost)
    return { draw: i + 1, cost: toNumber(cost), total: accCost }
  })

  const assetItems = [
    { label: '我的QB', value: myQb, unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(data.myCfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '剩余钥匙', value: keys, unit: '把', tone: 'gold' },
    { label: '本轮已抽', value: drawCount, unit: '次', tone: 'purple' },
    { label: '累计消费', value: toNumber(data.spend), unit: 'QB', tone: 'blue' },
  ]

  // 购买记录列
  const goumaiColumns = [
    { title: '购买内容', dataIndex: 'goumai' },
    {
      title: '购买时间',
      dataIndex: 'goumaitime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  // 中奖记录列
  const choujiangColumns = [
    {
      title: '抽中奖品',
      dataIndex: 'prize',
      render: (value) => <span className={`lh-record-tag ${prizeTone(value)}`}>{value}</span>,
    },
    {
      title: '消耗钥匙',
      dataIndex: 'cost',
      render: (value) => <span className="num">{toNumber(value)} 把</span>,
    },
    {
      title: '是否公告',
      dataIndex: 'is_gonggao',
      render: (value) =>
        Number(value) === 1 ? (
          <span className="lh-record-gonggao">公告</span>
        ) : (
          <span className="lh-record-none">—</span>
        ),
    },
    {
      title: '抽奖时间',
      dataIndex: 'choujiangtime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  const drawLocked = busy || (!finished && !pickedAll)
  let drawText = '点击抽奖'
  if (busy) {
    drawText = finished ? '正在重置…' : '抽奖中…'
  } else if (finished) {
    drawText = '开启新一轮'
  } else if (!pickedAll) {
    drawText = '请先自选武器'
  }

  return (
    <div className="page-wrap lh-page">
      <PageHeader
        icon={<SyncOutlined />}
        title="轮回抽奖"
        subtitle="外圈 16 格奖池抽中即出池 · 钥匙消耗逐抽递增 · 武器存仓库 CF点直充账户"
        extra={
          <>
            <Button icon={<DatabaseOutlined />} onClick={handleOpenWarehouse}>
              查看游戏仓库
            </Button>
            <Button type="primary" icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              我的抽奖记录
            </Button>
          </>
        }
      />

      <NoticeBanner title="轮回说明" content={data.notice} />

      <AssetBar items={assetItems} />

      <div className="lh-layout">
        {/* ---------- 左侧：奖池棋盘 ---------- */}
        <section className="lh-stage">
          <div className="lh-step">
            <span className="lh-step-no num">01</span>
            <div className="lh-step-text">
              <h3>轮回奖池</h3>
              <p>
                外圈 <b className="num">{total}</b> 格抽中即出池；最后两格自选格需先选好武器才能开抽
              </p>
            </div>
          </div>

          <div className="lh-board-scroll">
            <div className="lh-board">
              {cells.map((cell, i) => {
                const cls = ['lh-cell']
                const isCfdian = toNumber(cell.cfdian) > 0
                if (cell.selectable) cls.push(cell.slot === 1 ? 'is-royal' : 'is-legend')
                if (isCfdian) cls.push('is-cfdian')
                if (sweepIndex === i) cls.push('is-active')
                if (cell.drawn && lastWonId === cell.id) cls.push('is-win')
                if (cell.drawn && lastWonId !== cell.id) cls.push('is-drawn')
                const hasPic = cell.image && !badPics.has(cell.image)
                return (
                  <div
                    key={cell.id}
                    className={cls.join(' ')}
                    style={{ gridRow: Number(cell.row) + 1, gridColumn: Number(cell.col) + 1 }}
                  >
                    <div className="lh-cell-inner">
                      {/* 武器格子左上角显示品级（普通/英雄/王者/传说），CF点格子没有品级不显示 */}
                      {cell.grade ? <GradeTag grade={cell.grade} className="lh-cell-grade" /> : null}
                      {isCfdian ? (
                        <div className="lh-cell-pic is-cfdian">
                          <CfIcon />
                          <b className="num">{toNumber(cell.cfdian)}</b>
                        </div>
                      ) : hasPic ? (
                        <img
                          className="lh-cell-pic"
                          src={cell.image}
                          alt={cell.name}
                          loading="lazy"
                          onError={() => markBadPic(cell.image)}
                        />
                      ) : (
                        <div className="lh-cell-pic is-empty">
                          {cell.selectable ? <CrownOutlined /> : <PictureOutlined />}
                        </div>
                      )}
                      <div className="lh-cell-name" title={cell.name}>
                        {cell.name}
                      </div>
                      <div className="lh-cell-meta">
                        {cell.drawn ? (
                          <span className="lh-cell-stamp">已抽中</span>
                        ) : (
                          <span className="lh-cell-odds num">{oddsText(cell)}</span>
                        )}
                        {cell.selectable && !cell.drawn ? (
                          <button
                            type="button"
                            className="lh-picker"
                            disabled={busy || picking}
                            onClick={() => openPick(cell)}
                          >
                            {cell.pickId ? '更换' : '选择'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {cell.drawn && lastWonId === cell.id ? <span className="lh-burst" /> : null}
                  </div>
                )
              })}

              {/* 中央抽奖区（占内部 3×3 格） */}
              <div className="lh-core">
                <div className="lh-core-inner">
                  {finished ? (
                    <div className="lh-core-cost">本轮 {total} 个奖品已全部抽完</div>
                  ) : (
                    <div className="lh-core-cost">
                      第 <b className="num">{drawCount + 1}</b> 抽，消耗钥匙 <b className="num">{costNow}</b> 把
                    </div>
                  )}
                  <button
                    type="button"
                    className={`lh-draw-btn ${finished ? 'is-reset' : ''}`}
                    disabled={drawLocked}
                    onClick={finished ? handleReset : handleDraw}
                  >
                    {drawText}
                  </button>
                  <div className="lh-core-stats">
                    <div className="lh-core-stat">
                      <span className="lh-core-stat-label">剩余钥匙</span>
                      <b className="lh-core-stat-num num">{keys}</b>
                      <em>把</em>
                    </div>
                    <div className="lh-core-stat is-spent">
                      <span className="lh-core-stat-label">已花费</span>
                      <b className="lh-core-stat-num num">{toNumber(data.spend)}</b>
                      <em>QB</em>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 右侧：购买钥匙 + 奖池信息 + 中奖公告 ---------- */}
        <aside className="lh-side">
          <div className="lh-buy-panel">
            <div className="lh-side-title">购买钥匙</div>
            <div className="lh-buy-list">
              <div className="lh-buy-item">
                <div className="lh-buy-info">
                  <div className="lh-buy-main">
                    <b className="num">1</b> 把钥匙
                  </div>
                  <div className="lh-buy-sub">可抽奖 1 次</div>
                  <div className="lh-buy-price">
                    <QbIcon /> <b className="num">10</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 10}
                  disabled={busy || (buyingQb !== 0 && buyingQb !== 10)}
                  onClick={() => handleBuy(10)}
                >
                  购买
                </Button>
              </div>

              <div className="lh-buy-item is-hot">
                <span className="lh-buy-hot">多送 1 把</span>
                <div className="lh-buy-info">
                  <div className="lh-buy-main">
                    <b className="num">11</b> 把钥匙
                  </div>
                  <div className="lh-buy-sub">可抽奖 11 次</div>
                  <div className="lh-buy-price">
                    <QbIcon /> <b className="num">100</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 100}
                  disabled={busy || (buyingQb !== 0 && buyingQb !== 100)}
                  onClick={() => handleBuy(100)}
                >
                  购买
                </Button>
              </div>
            </div>
            <div className="lh-buy-tip">
              当前 QB 余额：<b className="num">{myQb}</b>
              <span className="lh-buy-tip-split">
                累计消费：<b className="num">{toNumber(data.spend)}</b> QB
              </span>
            </div>
          </div>

          <div className="lh-info-panel">
            <div className="lh-side-title">奖池信息</div>
            <div className="lh-progress">
              <div className="lh-progress-head">
                <span>
                  本轮已抽 <b className="num">{drawCount}</b> / {total}
                </span>
                <span>
                  剩余 <b className="num">{remainCount}</b> 格
                </span>
              </div>
              <div className="lh-progress-bar">
                <span style={{ width: `${total ? (drawCount / total) * 100 : 0}%` }} />
              </div>
            </div>
            <div className="lh-info-links">
              <Button block icon={<OrderedListOutlined />} onClick={() => openInfo('cost')}>
                每抽钥匙消耗
              </Button>
              <Button block icon={<AimOutlined />} onClick={() => openInfo('odds')}>
                当前中奖概率
              </Button>
            </div>
          </div>

          <GonggaoPanel
            items={gonggao}
            timeField="choujiangtime"
            formatText={(item) => `恭喜用户「${item.username}」抽中了${item.prize}`}
            title="轮回中奖公告"
          />
        </aside>
      </div>

      {/* 说明弹窗：每抽钥匙消耗 / 当前中奖概率 */}
      <Modal
        open={infoVisible}
        title={infoMode === 'cost' ? '每抽钥匙消耗' : '当前中奖概率'}
        width={430}
        style={{ maxWidth: '92vw' }}
        rootClassName="lh-modal"
        footer={null}
        onCancel={() => setInfoVisible(false)}
      >
        {infoMode === 'cost' ? (
          <>
            <p className="lh-info-note">
              钥匙消耗参考 CF 通行证轮回的档位递增，全清 {total} 格共 {costRows[costRows.length - 1]?.total ?? 0} 把。
            </p>
            <table className="lh-info-table">
              <thead>
                <tr>
                  <th>抽数</th>
                  <th className="is-num">本抽消耗</th>
                  <th className="is-num">累计</th>
                </tr>
              </thead>
              <tbody>
                {costRows.map((r) => (
                  <tr key={r.draw} className={!finished && r.draw === drawCount + 1 ? 'is-current' : undefined}>
                    <td>第 {r.draw} 抽</td>
                    <td className="num">{r.cost} 把</td>
                    <td className="num">{r.total} 把</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <p className="lh-info-note">概率按当前剩余奖池实时归一，抽中即出池。</p>
            <table className="lh-info-table">
              <thead>
                <tr>
                  <th>奖品</th>
                  <th className="is-num">权重</th>
                  <th className="is-num">本抽概率</th>
                </tr>
              </thead>
              <tbody>
                {cells.map((cell) => (
                  <tr key={cell.id} className={cell.drawn ? 'is-drawn' : undefined}>
                    <td>{cell.name}</td>
                    <td className="num">{cell.weight}</td>
                    <td className="num">{cell.drawn ? '—' : oddsText(cell)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Modal>

      {/* 自选武器弹窗：两个自选格共用，按 pickCellId 找到当前格 */}
      <Modal
        open={pickVisible}
        title={pickCell ? `自选${pickCell.groupName}` : '自选武器'}
        width={430}
        style={{ maxWidth: '92vw' }}
        rootClassName="lh-modal"
        footer={null}
        onCancel={() => setPickVisible(false)}
      >
        {pickCell ? (
          <>
            <p className="lh-info-note">
              这一格的中奖概率固定为 {oddsText(pickCell)}，选择哪个奖品都不改概率。
            </p>
            <div className="lh-pick-list">
              {(pickCell.options || []).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`lh-pick-item ${opt.id === pickCell.pickId ? 'is-current' : ''}`}
                  disabled={picking}
                  onClick={() => handleChooseOption(opt.id)}
                >
                  {opt.image && !badPics.has(opt.image) ? (
                    <img
                      className="lh-pick-pic"
                      src={opt.image}
                      alt={opt.name}
                      onError={() => markBadPic(opt.image)}
                    />
                  ) : (
                    <span className="lh-pick-pic is-empty">
                      <CrownOutlined />
                    </span>
                  )}
                  {/* 自选弹窗里的候选武器也标出品级（王者组统一王者，传说组统一传说） */}
                  <GradeTag grade={opt.grade} className="lh-pick-grade" />
                  <span className="lh-pick-name">{opt.name}</span>
                  {opt.id === pickCell.pickId ? <CheckOutlined className="lh-pick-check" /> : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </Modal>

      {/* 我的抽奖记录弹窗（购买钥匙 / 中奖记录 两个标签页） */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的抽奖记录"
        tabs={[
          {
            key: 'goumai',
            label: '购买记录',
            fetcher: (page) => api.getLunhuiGoumai(page),
            columns: goumaiColumns,
          },
          {
            key: 'choujiang',
            label: '中奖记录',
            fetcher: (page) => api.getLunhuiChoujiang(page),
            columns: choujiangColumns,
          },
        ]}
      />

      {/* 游戏仓库弹窗 */}
      <WarehouseModal
        open={warehouse.open}
        onClose={() => setWarehouse((prev) => ({ ...prev, open: false }))}
        depot={warehouse.depot}
        title="我的游戏仓库"
      />
    </div>
  )
}
