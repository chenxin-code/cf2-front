/*
 * 生财宝箱（需要登录）。
 *
 * 玩法流程（开箱结果全部由后端随机判定）：
 * 1. 买钥匙：10QB = 1 把钥匙；100QB = 11 把钥匙（多送 1 把）
 * 2. 开宝箱：每次消耗 1 把钥匙，必得 CF点（直接存入游戏仓库）：
 *    - 1000 / 1100 / 1200 CF点：最常出的基础奖励
 *    - 2000 / 5000 CF点：中等奖励
 *    - 66600 / 88800 CF点：超级大奖，会记入“中奖次数”并登上全站中奖公告
 * 3. 右侧可以买钥匙、看中奖公告；底部可查看购买记录和开箱记录
 */
import { useCallback, useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { App, Button } from 'antd'
import {
  DatabaseOutlined,
  GiftFilled,
  GiftOutlined,
  HistoryOutlined,
  ReloadOutlined,
  ThunderboltFilled,
  TrophyOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { formatTime, toNumber } from '../utils/format'
import PageLoading from '../components/PageLoading'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import QbIcon from '../components/QbIcon'
import CfIcon from '../components/CfIcon'
import GonggaoPanel from '../components/GonggaoPanel'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './BaoxiangPage.less'

// 开箱记录里“88800CF点”这种文字 → 取出数字部分，用来决定标签颜色
function kaixiangTone(value) {
  const num = parseInt(String(value), 10) || 0
  if (num >= 66600) return 'is-jackpot' // 66600 / 88800 超级大奖
  if (num >= 5000) return 'is-big' // 5000
  if (num >= 2000) return 'is-mid' // 2000
  return 'is-base' // 1000 / 1100 / 1200
}

// 宝箱奖励档位（只用于页面展示，实际结果以后端为准）
const REWARD_TIERS = [
  { text: '1000 CF点', tone: 'base' },
  { text: '1100 CF点', tone: 'base' },
  { text: '1200 CF点', tone: 'base' },
  { text: '2000 CF点', tone: 'mid' },
  { text: '5000 CF点', tone: 'big' },
  { text: '66600 CF点', tone: 'jackpot' },
  { text: '88800 CF点', tone: 'jackpot' },
]

export default function BaoxiangPage() {
  const [data, setData] = useState(null) // /api/baoxiang 整包数据
  const [gonggao, setGonggao] = useState([]) // 宝箱中奖公告
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState(false) // 是否正在开箱请求中
  const [openResult, setOpenResult] = useState(null) // 本次开箱结果
  const [buyingQb, setBuyingQb] = useState(0) // 正在购买的档位 10 / 100 / 0
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [warehouse, setWarehouse] = useState({ open: false, depot: null })

  const dispatch = useDispatch()
  const { message, modal } = App.useApp()

  // 拉取宝箱页面数据
  const loadData = useCallback(async () => {
    try {
      const res = await api.getBaoxiang()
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
      const res = await api.getBaoxiangGonggao()
      setGonggao(res.data || [])
    } catch (error) {
      // 公告失败不影响主流程
    }
  }, [])

  useEffect(() => {
    loadData()
    loadGonggao()
  }, [loadData, loadGonggao])

  // 购买钥匙（确认文案沿用老项目）
  const handleBuy = (qb) => {
    const text = qb === 10 ? '确定要消费10QB购买1把钥匙吗?' : '确定要消费100QB购买11把钥匙吗?'
    modal.confirm({
      title: text,
      okText: '确认购买',
      cancelText: '再想想',
      onOk: async () => {
        setBuyingQb(qb)
        try {
          const res = await api.buyBaoxiang(qb)
          message.success(res.message)
          await loadData()
        } catch (error) {
          message.error(error.message)
        } finally {
          setBuyingQb(0)
        }
      },
    })
  }

  // 开启宝箱（消耗 1 把钥匙）
  const handleOpen = async () => {
    if (opening) return
    setOpening(true)
    try {
      const res = await api.openBaoxiang()
      const d = res.data
      setOpenResult(d)
      // 用后端返回的最新数据刷新统计条
      setData((prev) => (prev ? { ...prev, baoxiang: d.baoxiang, myQb: d.myQb, myCfdian: d.myCfdian } : prev))
      dispatch(patchUser({ qb: d.myQb, cfdian: d.myCfdian }))
      if (d.jackpot) {
        message.success(`超级大奖！${d.resultText}`)
      } else {
        message.success(`${d.resultText}，已存入游戏仓库`)
      }
      loadGonggao() // 抽中超级大奖会上公告
    } catch (error) {
      // 例如“钥匙数量不足！”
      message.error(error.message)
    } finally {
      setOpening(false)
    }
  }

  // 打开我的游戏仓库（实时查询最新数据）
  const handleOpenWarehouse = async () => {
    try {
      const res = await api.getMyDepot()
      setWarehouse({ open: true, depot: res.data })
    } catch (error) {
      message.error(error.message)
    }
  }

  if (loading) {
    return <PageLoading tip="正在加载生财宝箱..." />
  }
  if (!data) {
    return (
      <div className="page-wrap">
        <div className="bx-empty">生财宝箱数据加载失败，请确认后端服务已启动后刷新页面</div>
      </div>
    )
  }

  const baoxiang = data.baoxiang || {}
  const keys = toNumber(baoxiang.yaoshi)
  const myQb = toNumber(data.myQb)

  const assetItems = [
    { label: '我的QB', value: myQb, unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(data.myCfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '剩余钥匙', value: keys, unit: '把', tone: 'gold' },
    { label: '中奖次数', value: toNumber(baoxiang.zhongjiang_count), unit: '次', tone: 'green' },
    { label: '开箱次数', value: toNumber(baoxiang.kaixiang_count), unit: '次', tone: 'purple' },
    { label: '累计获得', value: toNumber(baoxiang.leijihuode_cfdian), unit: 'CF点', tone: 'blue' },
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

  // 开箱记录列
  const kaixiangColumns = [
    {
      title: '开箱结果',
      dataIndex: 'kaixiang',
      render: (value) => <span className={`bx-record-tag ${kaixiangTone(value)}`}>{value}</span>,
    },
    {
      title: '是否公告',
      dataIndex: 'is_gonggao',
      render: (value) =>
        Number(value) === 1 ? (
          <span className="bx-record-gonggao">公告</span>
        ) : (
          <span className="bx-record-none">—</span>
        ),
    },
    {
      title: '开箱时间',
      dataIndex: 'kaixiangtime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  const isJackpot = Boolean(openResult?.jackpot)

  return (
    <div className="page-wrap bx-page">
      <PageHeader
        icon={<GiftOutlined />}
        title="生财宝箱"
        subtitle="买钥匙开宝箱 · 必得 CF点，最高 88800 CF点超级大奖"
        extra={
          <>
            <Button icon={<DatabaseOutlined />} onClick={handleOpenWarehouse}>
              查看游戏仓库
            </Button>
            <Button type="primary" icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              我的宝箱记录
            </Button>
          </>
        }
      />

      <NoticeBanner title="宝箱说明" content={data.notice} />

      <AssetBar items={assetItems} />

      <div className="bx-layout">
        {/* ---------- 左侧：开宝箱主舞台 ---------- */}
        <section className="bx-stage">
          <div className="bx-step">
            <span className="bx-step-no num">01</span>
            <div className="bx-step-text">
              <h3>开启生财宝箱</h3>
              <p>
                每次开箱消耗 <b className="num">1</b> 把钥匙，当前剩余{' '}
                <b className="num bx-keys">{keys}</b> 把
              </p>
            </div>
          </div>

          <div className="bx-chest">
            <div className={`bx-chest-visual ${opening ? 'is-opening' : ''}`}>
              <img src="/images/baoxiang/kehuodecfdian.png" alt="生财宝箱奖励一览" />
              <span className="bx-chest-badge">
                <GiftFilled /> 开箱必得 CF点
              </span>
            </div>

            <div className="bx-chest-info">
              <div className="bx-chest-title">
                最高可得 <b className="num">88800</b> CF点
              </div>
              <p className="bx-chest-desc">
                每开一次宝箱必得 CF点并自动存入游戏仓库。基础奖励 1000 ~ 1200 CF点，
                有机会抽中 2000 / 5000 CF点，抽中 <b>66600</b> 或 <b>88800</b> CF点超级大奖还会登上全站中奖公告。
              </p>

              <div className="bx-tiers">
                {REWARD_TIERS.map((tier) => (
                  <span key={tier.text} className={`bx-tier is-${tier.tone}`}>
                    {tier.text}
                  </span>
                ))}
              </div>

              {openResult ? (
                <Button
                  size="large"
                  icon={<ReloadOutlined />}
                  onClick={() => setOpenResult(null)}
                  className="bx-open-btn"
                >
                  再开一次
                </Button>
              ) : (
                <Button
                  type="primary"
                  size="large"
                  icon={<GiftOutlined />}
                  loading={opening}
                  disabled={keys <= 0}
                  onClick={handleOpen}
                  className="bx-open-btn"
                >
                  {keys <= 0 ? '钥匙不足，请先购买' : '开启宝箱（消耗 1 把钥匙）'}
                </Button>
              )}
            </div>
          </div>

          {/* 本次开箱结果 */}
          {openResult ? (
            <div className={`bx-result ${isJackpot ? 'is-jackpot' : 'is-normal'}`}>
              <div className="bx-result-icon">
                {isJackpot ? <TrophyOutlined /> : <ThunderboltFilled />}
              </div>
              <div className="bx-result-body">
                <div className="bx-result-title">{isJackpot ? '超级大奖！' : '开箱成功'}</div>
                <div className="bx-result-text">
                  {isJackpot
                    ? `恭喜你抽中超级大奖：${openResult.resultText}，已自动存入游戏仓库`
                    : `${openResult.resultText}，已自动存入游戏仓库`}
                </div>
                <div className="bx-result-chips">
                  <span className="bx-result-chip">
                    <CfIcon /> +{toNumber(openResult.cfdian)} CF点
                  </span>
                  {isJackpot ? (
                    <span className="bx-result-chip is-jackpot">
                      <TrophyOutlined /> 超级大奖 · 已上公告
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {/* ---------- 右侧：买钥匙 + 中奖公告 ---------- */}
        <aside className="bx-side">
          <div className="bx-buy-panel">
            <div className="bx-side-title">购买宝箱钥匙</div>
            <div className="bx-buy-list">
              <div className="bx-buy-item">
                <div className="bx-buy-info">
                  <div className="bx-buy-main">
                    <b className="num">1</b> 把钥匙
                  </div>
                  <div className="bx-buy-sub">可开宝箱 1 次</div>
                  <div className="bx-buy-price">
                    <QbIcon /> <b className="num">10</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 10}
                  disabled={buyingQb !== 0 && buyingQb !== 10}
                  onClick={() => handleBuy(10)}
                >
                  购买
                </Button>
              </div>

              <div className="bx-buy-item is-hot">
                <span className="bx-buy-hot">多送 1 把</span>
                <div className="bx-buy-info">
                  <div className="bx-buy-main">
                    <b className="num">11</b> 把钥匙
                  </div>
                  <div className="bx-buy-sub">可开宝箱 11 次</div>
                  <div className="bx-buy-price">
                    <QbIcon /> <b className="num">100</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 100}
                  disabled={buyingQb !== 0 && buyingQb !== 100}
                  onClick={() => handleBuy(100)}
                >
                  购买
                </Button>
              </div>
            </div>
            <div className="bx-buy-tip">
              当前 QB 余额：<b className="num">{myQb}</b>
              <span className="bx-buy-tip-split">累计消费：<b className="num">{toNumber(baoxiang.spend)}</b> QB</span>
            </div>
          </div>

          <GonggaoPanel
            items={gonggao}
            timeField="kaixiangtime"
            formatText={(item) => `恭喜用户「${item.username}」开出了${item.kaixiang}`}
            title="宝箱中奖公告"
          />
        </aside>
      </div>

      {/* 我的记录弹窗（购买钥匙 / 开箱 两个标签页） */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的宝箱记录"
        tabs={[
          {
            key: 'goumai',
            label: '购买记录',
            fetcher: (page) => api.getBaoxiangGoumai(page),
            columns: goumaiColumns,
          },
          {
            key: 'kaixiang',
            label: '开箱记录',
            fetcher: (page) => api.getBaoxiangKaixiang(page),
            columns: kaixiangColumns,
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
