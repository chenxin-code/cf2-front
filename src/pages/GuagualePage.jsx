/*
 * 刮刮乐（需要登录）。
 *
 * 玩法流程（中奖概率和结果全部由后端判定）：
 * 1. 充值：10QB = 1000CF点 + 1 张刮刮卡；100QB = 10000CF点 + 11 张刮刮卡
 * 2. 选择一把武器，点击“刮一刮”（每次消耗 1 张刮刮卡）：
 *    - 有机会直接刮中该武器，发到游戏仓库，并按规则额外送积分
 *    - 没中武器也有机会获得 1~200 积分（攒积分可以直接兑换武器）
 * 3. 积分兑换：M4A1-死神 98 分 / AK47-无影 98 分 / AWM-天龙 80 分 / 屠龙 60 分 / 沙鹰-修罗 50 分；
 *    传说幽瞳不可兑换，只能刮卡产出
 * 4. 右侧有中奖公告，底部可查看充值 / 刮卡 / 兑换三种记录
 */
import { useCallback, useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { App, Button } from 'antd'
import {
  CloseCircleOutlined,
  DatabaseOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SmileOutlined,
  StarOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { formatTime, toNumber } from '../utils/format'
import PageLoading from '../components/PageLoading'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import GradeTag from '../components/GradeTag'
import QbIcon from '../components/QbIcon'
import CfIcon from '../components/CfIcon'
import GonggaoPanel from '../components/GonggaoPanel'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './GuagualePage.less'

export default function GuagualePage() {
  const [data, setData] = useState(null) // /api/guaguale 整包数据
  const [gonggao, setGonggao] = useState([]) // 刮刮乐中奖公告
  const [loading, setLoading] = useState(true)
  const [selectedWeapon, setSelectedWeapon] = useState('') // 当前选择的武器 key
  const [scratching, setScratching] = useState(false) // 是否正在刮卡请求中
  const [scratchResult, setScratchResult] = useState(null) // 本次刮卡结果
  const [buyingQb, setBuyingQb] = useState(0) // 正在充值的档位 10 / 100 / 0
  const [exchangingKey, setExchangingKey] = useState('') // 正在兑换的武器 key
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [warehouse, setWarehouse] = useState({ open: false, depot: null })

  const dispatch = useDispatch()
  const { message, modal } = App.useApp()

  // 拉取刮刮乐页面数据
  const loadData = useCallback(async () => {
    try {
      const res = await api.getGuaguale()
      setData(res.data)
      setSelectedWeapon((prev) => prev || res.data.weapons?.[0]?.key || '')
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
      const res = await api.getGuagualeGonggao()
      setGonggao(res.data || [])
    } catch (error) {
      // 公告失败不影响主流程
    }
  }, [])

  useEffect(() => {
    loadData()
    loadGonggao()
  }, [loadData, loadGonggao])

  // 充值（确认文案沿用老项目）
  const handlePay = (qb) => {
    const text = qb === 10 ? '确定要花费10QB充值1000CF点吗?' : '确定要花费100QB充值10000CF点吗?'
    modal.confirm({
      title: text,
      okText: '确认充值',
      cancelText: '再想想',
      onOk: async () => {
        setBuyingQb(qb)
        try {
          const res = await api.payGuaguale(qb)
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

  // 刮卡
  const handleGuaka = async () => {
    if (!selectedWeapon || scratching) return
    setScratching(true)
    try {
      const res = await api.guaka(selectedWeapon)
      const d = res.data
      setScratchResult(d)
      // 用后端返回的最新数据刷新统计条
      setData((prev) => (prev ? { ...prev, guaguale: d.guaguale, myQb: d.myQb, myCfdian: d.myCfdian } : prev))
      dispatch(patchUser({ qb: d.myQb, cfdian: d.myCfdian }))
      if (d.weaponWin || d.jifenGained > 0) {
        message.success(d.resultText)
      } else {
        message.info(d.resultText)
      }
      loadGonggao() // 刮出高分或武器会上公告
    } catch (error) {
      // 例如“刮刮卡数量不足!”
      message.error(error.message)
    } finally {
      setScratching(false)
    }
  }

  // 积分兑换武器
  const handleExchange = (weapon) => {
    if (!weapon.canExchange) return
    const jifen = toNumber(data?.guaguale?.jifen)
    if (jifen < weapon.exchangeCost) {
      message.warning('你的剩余积分不足哦')
      return
    }
    modal.confirm({
      title: `确定要用${weapon.exchangeCost}积分兑换${weapon.name}吗?`,
      okText: '确认兑换',
      cancelText: '再想想',
      onOk: async () => {
        setExchangingKey(weapon.key)
        try {
          const res = await api.exchangeGuaguale(weapon.key)
          message.success(res.message)
          await loadData()
        } catch (error) {
          message.error(error.message)
        } finally {
          setExchangingKey('')
        }
      },
    })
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
    return <PageLoading tip="正在加载刮刮乐..." />
  }
  if (!data) {
    return (
      <div className="page-wrap">
        <div className="gl-empty">刮刮乐数据加载失败，请确认后端服务已启动后刷新页面</div>
      </div>
    )
  }

  const guaguale = data.guaguale || {}
  const jifen = toNumber(guaguale.jifen)
  const cards = toNumber(guaguale.guaguaka)
  const weapons = data.weapons || []
  const currentWeapon = weapons.find((w) => w.key === selectedWeapon) || weapons[0]

  const assetItems = [
    { label: '我的QB', value: toNumber(data.myQb), unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(data.myCfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '剩余积分', value: jifen, unit: '分', tone: 'gold' },
    { label: '剩余刮刮卡', value: cards, unit: '张', tone: 'green' },
    { label: '刮卡次数', value: toNumber(guaguale.guaka_count), unit: '次', tone: 'purple' },
    { label: '累计花费', value: toNumber(guaguale.pay), unit: 'QB', tone: 'blue' },
  ]

  // 充值记录列
  const chongzhiColumns = [
    { title: '充值内容', dataIndex: 'chongzhi1' },
    {
      title: '获得刮刮卡',
      dataIndex: 'chongzhi2',
      render: (value) => <span className="gl-record-cards">{value}</span>,
    },
    {
      title: '充值时间',
      dataIndex: 'chongzhitime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  // 刮卡记录列
  const guakaColumns = [
    {
      title: '刮卡结果',
      dataIndex: 'guaka',
      render: (value) => {
        const text = String(value)
        // 刮卡记录以武器名开头的（如“M4A1-死神”“M4A1-死神+10积分”）就是刮中了武器
        const isWin = weapons.some((w) => text.startsWith(w.name))
        const type = isWin ? 'is-win' : text === '无' ? 'is-none' : 'is-jifen'
        return <span className={`gl-record-tag ${type}`}>{text}</span>
      },
    },
    { title: '刮的武器', dataIndex: 'guakaobj' },
    {
      title: '是否公告',
      dataIndex: 'is_gonggao',
      render: (value) =>
        Number(value) === 1 ? (
          <span className="gl-record-gonggao">公告</span>
        ) : (
          <span className="gl-record-none">—</span>
        ),
    },
    {
      title: '刮卡时间',
      dataIndex: 'guakatime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  // 兑换记录列
  const duihuanColumns = [
    {
      title: '兑换内容',
      dataIndex: 'duihuan',
      render: (value) => <span className="gl-record-tag is-win">{value}</span>,
    },
    {
      title: '兑换时间',
      dataIndex: 'duihuantime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  // 刮卡结果条的颜色分类
  let resultClass = 'is-lose'
  if (scratchResult?.weaponWin) resultClass = 'is-win'
  else if (toNumber(scratchResult?.jifenGained) > 0) resultClass = 'is-jifen'

  return (
    <div className="page-wrap gl-page">
      <PageHeader
        icon={<SmileOutlined />}
        title="刮刮乐"
        subtitle="充值送 CF点 和刮刮卡 · 选一把武器开刮，赢武器和积分"
        extra={
          <>
            <Button icon={<DatabaseOutlined />} onClick={handleOpenWarehouse}>
              查看游戏仓库
            </Button>
            <Button type="primary" icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              我的刮刮乐记录
            </Button>
          </>
        }
      />

      <NoticeBanner title="刮刮乐说明" content={data.notice} />

      <AssetBar items={assetItems} />

      <div className="gl-layout">
        {/* ---------- 左侧：刮卡 + 积分兑换 ---------- */}
        <div className="gl-layout-left">
          <section className="gl-stage">
            {/* 第一步：选武器 */}
            <div className="gl-step">
              <span className="gl-step-no num">01</span>
              <div className="gl-step-text">
                <h3>选择要刮的武器</h3>
                <p>每把武器刮中的概率不同，选一把你最喜欢的开刮吧</p>
              </div>
            </div>

            <div className="gl-weapons">
              {weapons.map((weapon) => {
                const active = weapon.key === selectedWeapon
                return (
                  <button
                    type="button"
                    key={weapon.key}
                    className={`gl-weapon ${active ? 'is-active' : ''}`}
                    disabled={scratching}
                    onClick={() => {
                      setSelectedWeapon(weapon.key)
                      setScratchResult(null) // 换武器就清掉上一次的刮卡结果
                    }}
                  >
                    <span className="gl-weapon-media">
                      {/* 传说幽瞳为“传说”，其余刮刮乐武器为“英雄” */}
                      <GradeTag grade={weapon.grade} className="gl-weapon-grade" />
                      <img src={weapon.image} alt={weapon.name} loading="lazy" />
                    </span>
                    <span className="gl-weapon-name">{weapon.name}</span>
                    <span className="gl-weapon-sub">大奖 +{weapon.bigJifen} 分</span>
                    {active ? <span className="gl-weapon-check">已选</span> : null}
                  </button>
                )
              })}
            </div>

            {/* 第二步：刮一刮 */}
            <div className="gl-step">
              <span className="gl-step-no num">02</span>
              <div className="gl-step-text">
                <h3>刮开涂层</h3>
                <p>
                  每次刮卡消耗 <b className="num">1</b> 张刮刮卡，当前剩余{' '}
                  <b className="num gl-cards">{cards}</b> 张
                </p>
              </div>
            </div>

            <div className="gl-scratch">
              <div className="gl-scratch-preview">
                <img
                  src={currentWeapon?.image}
                  alt={currentWeapon?.name}
                  className={scratching ? 'is-scratching' : ''}
                />
                <span className="gl-scratch-preview-name">{currentWeapon?.name}</span>
              </div>
              <div className="gl-scratch-info">
                <div className="gl-scratch-title">
                  {currentWeapon?.name} · 最高可得 <b className="num">{currentWeapon?.bigJifen}</b> 分额外积分
                </div>
                <p className="gl-scratch-desc">
                  刮中 <b>{currentWeapon?.name}</b> 直接发往游戏仓库；没刮中也有机会获得 1~200 积分，
                  攒够积分可以在下方直接兑换武器。
                </p>

                {scratchResult ? (
                  <Button
                    size="large"
                    icon={<ReloadOutlined />}
                    onClick={() => setScratchResult(null)}
                    className="gl-scratch-btn"
                  >
                    再刮一次
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    size="large"
                    icon={<SmileOutlined />}
                    loading={scratching}
                    disabled={cards <= 0 || !selectedWeapon}
                    onClick={handleGuaka}
                    className="gl-scratch-btn"
                  >
                    {cards <= 0 ? '刮刮卡不足，请先充值' : '刮一刮（消耗 1 张刮刮卡）'}
                  </Button>
                )}
              </div>
            </div>

            {/* 本次刮卡结果 */}
            {scratchResult ? (
              <div className={`gl-result ${resultClass}`}>
                <div className="gl-result-icon">
                  {scratchResult.weaponWin ? (
                    <TrophyOutlined />
                  ) : toNumber(scratchResult.jifenGained) > 0 ? (
                    <StarOutlined />
                  ) : (
                    <CloseCircleOutlined />
                  )}
                </div>
                <div className="gl-result-body">
                  <div className="gl-result-title">
                    {scratchResult.weaponWin
                      ? '恭喜刮中武器！'
                      : toNumber(scratchResult.jifenGained) > 0
                        ? '恭喜获得积分！'
                        : '很遗憾，什么都没刮到'}
                  </div>
                  <div className="gl-result-text">{scratchResult.resultText}</div>
                  <div className="gl-result-chips">
                    {scratchResult.weaponWin ? (
                      <span className="gl-result-chip is-weapon">
                        <TrophyOutlined /> {scratchResult.weaponName}
                      </span>
                    ) : null}
                    {toNumber(scratchResult.jifenGained) > 0 ? (
                      <span className="gl-result-chip is-jifen">
                        <StarOutlined /> +{scratchResult.jifenGained} 积分
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* 积分兑换 */}
          <section className="gl-exchange-panel">
            <div className="gl-exchange-head">
              <div>
                <h2 className="gl-section-title">积分兑换武器</h2>
                <p className="gl-exchange-sub">
                  用刮卡攒下的积分直接兑换武器 · 当前积分{' '}
                  <b className="num">{jifen}</b> 分
                </p>
              </div>
            </div>

            <div className="gl-exchange-grid">
              {weapons.map((weapon) => {
                const can = weapon.canExchange
                const afford = jifen >= weapon.exchangeCost
                return (
                  <div
                    key={weapon.key}
                    className={`gl-exchange-card ${can ? '' : 'is-disabled'}`}
                  >
                    <div className="gl-exchange-media">
                      <GradeTag grade={weapon.grade} className="gl-exchange-grade" />
                      <img src={weapon.image} alt={weapon.name} loading="lazy" />
                    </div>
                    <div className="gl-exchange-name">{weapon.name}</div>
                    {can ? (
                      <div className={`gl-exchange-cost ${afford ? '' : 'is-short'}`}>
                        需要 <b className="num">{weapon.exchangeCost}</b> 积分
                        {afford ? null : <span>积分不足</span>}
                      </div>
                    ) : (
                      <div className="gl-exchange-cost is-none">仅刮卡产出，不可兑换</div>
                    )}
                    <Button
                      block
                      type={can && afford ? 'primary' : 'default'}
                      disabled={!can}
                      loading={exchangingKey === weapon.key}
                      onClick={() => handleExchange(weapon)}
                    >
                      {can ? '立即兑换' : '不可兑换'}
                    </Button>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        {/* ---------- 右侧：充值 + 中奖公告 ---------- */}
        <aside className="gl-side">
          <div className="gl-buy-panel">
            <div className="gl-side-title">充值领刮刮卡</div>
            <div className="gl-buy-list">
              <div className="gl-buy-item">
                <div className="gl-buy-info">
                  <div className="gl-buy-main">
                    <b className="num">1</b> 张刮刮卡
                  </div>
                  <div className="gl-buy-sub">
                    <CfIcon />
                    <span>送 <b className="num">1000</b> CF点</span>
                  </div>
                  <div className="gl-buy-price">
                    <QbIcon /> <b className="num">10</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 10}
                  disabled={buyingQb !== 0 && buyingQb !== 10}
                  onClick={() => handlePay(10)}
                >
                  充值
                </Button>
              </div>

              <div className="gl-buy-item is-hot">
                <span className="gl-buy-hot">多送 1 张</span>
                <div className="gl-buy-info">
                  <div className="gl-buy-main">
                    <b className="num">11</b> 张刮刮卡
                  </div>
                  <div className="gl-buy-sub">
                    <CfIcon />
                    <span>送 <b className="num">10000</b> CF点</span>
                  </div>
                  <div className="gl-buy-price">
                    <QbIcon /> <b className="num">100</b> QB
                  </div>
                </div>
                <Button
                  type="primary"
                  loading={buyingQb === 100}
                  disabled={buyingQb !== 0 && buyingQb !== 100}
                  onClick={() => handlePay(100)}
                >
                  充值
                </Button>
              </div>
            </div>
            <div className="gl-buy-tip">
              当前 QB 余额：<b className="num">{toNumber(data.myQb)}</b>
            </div>
          </div>

          <GonggaoPanel
            items={gonggao}
            timeField="guakatime"
            formatText={(item) => `恭喜用户「${item.username}」刮出了${item.guaka}`}
            title="刮刮乐中奖公告"
          />
        </aside>
      </div>

      {/* 我的记录弹窗（充值 / 刮卡 / 兑换 三个标签页） */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的刮刮乐记录"
        tabs={[
          {
            key: 'chongzhi',
            label: '充值记录',
            fetcher: (page) => api.getGuagualeChongzhi(page),
            columns: chongzhiColumns,
          },
          {
            key: 'guaka',
            label: '刮卡记录',
            fetcher: (page) => api.getGuagualeGuaka(page),
            columns: guakaColumns,
          },
          {
            key: 'duihuan',
            label: '兑换记录',
            fetcher: (page) => api.getGuagualeDuihuan(page),
            columns: duihuanColumns,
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
