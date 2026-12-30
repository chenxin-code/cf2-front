/*
 * 占卜翻牌（需要登录）。
 *
 * 玩法说明（规则全部由后端判定，前端只负责展示）：
 * 1. 先花 QB 购买占卜球：10QB = 1 个，100QB = 11 个（多送 1 个）
 * 2. 在 7 把武器里选一个作为“占卜目标”
 * 3. 在 3 张卡牌里选一张翻开（每次消耗 1 个占卜球）：
 *    - 翻开的就是目标武器 → 中奖！目标武器直接发到游戏仓库
 *    - 没翻到 → 得到 100~700 CF点 安慰奖，同时可以看到目标武器藏在另外哪张牌里
 * 4. 页面上的中奖公告、我的翻牌记录、购买记录都会实时更新
 */
import { useCallback, useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { App, Button } from 'antd'
import {
  CloseCircleOutlined,
  CreditCardOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  ReloadOutlined,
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
import CfIcon from '../components/CfIcon'
import QbIcon from '../components/QbIcon'
import GonggaoPanel from '../components/GonggaoPanel'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './ZhanbuPage.less'

export default function ZhanbuPage() {
  const [data, setData] = useState(null) // /api/zhanbu 返回的整包数据
  const [gonggao, setGonggao] = useState([]) // 中奖公告列表
  const [loading, setLoading] = useState(true)
  const [selectedWeapon, setSelectedWeapon] = useState('') // 当前选中的目标武器 key
  const [selectedCard, setSelectedCard] = useState(null) // 当前选中的卡牌编号 1/2/3
  const [flipping, setFlipping] = useState(false) // 是否正在翻牌请求中
  const [result, setResult] = useState(null) // 翻牌结果（后端返回的那一整包）
  const [buyingQb, setBuyingQb] = useState(0) // 正在购买的档位 10 / 100 / 0
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [warehouse, setWarehouse] = useState({ open: false, depot: null })

  const dispatch = useDispatch()
  const { message, modal } = App.useApp()

  // 拉取占卜页面数据
  const loadData = useCallback(async () => {
    try {
      const res = await api.getZhanbu()
      setData(res.data)
      // 首次加载时默认选中第一把武器
      setSelectedWeapon((prev) => prev || res.data.weapons?.[0]?.key || '')
      // 同步最新 QB / CF点 到顶部导航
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
      const res = await api.getZhanbuGonggao()
      setGonggao(res.data || [])
    } catch (error) {
      // 公告拉取失败不打断主流程，静默忽略
    }
  }, [])

  useEffect(() => {
    loadData()
    loadGonggao()
  }, [loadData, loadGonggao])

  // 购买占卜球：先弹确认框（文案沿用老项目）
  const handleBuy = (qb) => {
    const text = qb === 10 ? '确定要花费10QB购买1个占卜球吗?' : '确定要花费100QB购买11个占卜球吗?'
    modal.confirm({
      title: text,
      okText: '确认购买',
      cancelText: '再想想',
      onOk: async () => {
        setBuyingQb(qb)
        try {
          const res = await api.buyZhanbu(qb)
          message.success(res.message)
          await loadData() // 重新拉取余额和占卜球数量
        } catch (error) {
          message.error(error.message)
        } finally {
          setBuyingQb(0)
        }
      },
    })
  }

  // 翻牌
  const handleFanpai = async () => {
    if (!selectedWeapon || !selectedCard || flipping) return
    setFlipping(true)
    try {
      const res = await api.fanpai(selectedWeapon, selectedCard)
      const d = res.data
      setResult(d) // 展示三张牌的结果
      // 用后端返回的最新数据刷新统计条
      setData((prev) => (prev ? { ...prev, zhanbu: d.zhanbu, myQb: d.myQb, myCfdian: d.myCfdian } : prev))
      dispatch(patchUser({ qb: d.myQb, cfdian: d.myCfdian }))
      if (d.win) {
        message.success(d.tishi)
        loadGonggao() // 中奖后刷新公告，自己可能上榜
      } else {
        message.info(d.tishi)
      }
    } catch (error) {
      // 例如“占卜球数量不足!”
      message.error(error.message)
    } finally {
      setFlipping(false)
    }
  }

  // 再玩一次：清空结果和选牌，保留已选的目标武器
  const handlePlayAgain = () => {
    setResult(null)
    setSelectedCard(null)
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

  if (loading) {
    return <PageLoading tip="正在加载占卜牌局..." />
  }
  if (!data) {
    return (
      <div className="page-wrap">
        <div className="zhanbu-empty">占卜数据加载失败，请确认后端服务已启动后刷新页面</div>
      </div>
    )
  }

  const zhanbu = data.zhanbu || {}
  const balls = toNumber(zhanbu.zhanbuqiu)
  const weapons = data.weapons || []
  const currentWeapon = weapons.find((w) => w.key === selectedWeapon) || weapons[0]

  const assetItems = [
    { label: '我的QB', value: toNumber(data.myQb), unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(data.myCfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '剩余占卜球', value: balls, unit: '个', tone: 'gold' },
    { label: '中奖次数', value: toNumber(zhanbu.zhongjiang_count), unit: '次', tone: 'green' },
    { label: '翻牌次数', value: toNumber(zhanbu.fanpai_count), unit: '次', tone: 'purple' },
    { label: '累计消费', value: toNumber(zhanbu.cost), unit: 'QB', tone: 'blue' },
  ]

  // 翻牌记录列
  const fanpaiColumns = [
    {
      title: '翻牌结果',
      dataIndex: 'fanpai',
      render: (value) => (
        // 翻牌结果里带“CF点”的是安慰奖，其余（武器名）就是中奖
        <span className={`zb-record-tag ${String(value).includes('CF点') ? 'is-cfdian' : 'is-win'}`}>
          {value}
        </span>
      ),
    },
    {
      title: '翻开卡牌',
      dataIndex: 'fanpaiobj',
      render: (value) => <span className="zb-card-obj">{value}</span>,
    },
    { title: '目标武器', dataIndex: 'fanpaimubiao' },
    {
      title: '是否公告',
      dataIndex: 'is_gonggao',
      render: (value) =>
        Number(value) === 1 ? (
          <span className="zb-record-gonggao">公告</span>
        ) : (
          <span className="zb-record-none">—</span>
        ),
    },
    {
      title: '翻牌时间',
      dataIndex: 'fanpaitime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  // 购买记录列
  const buyColumns = [
    { title: '购买内容', dataIndex: 'goumai' },
    {
      title: '购买时间',
      dataIndex: 'goumaitime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  return (
    <div className="page-wrap zhanbu-page">
      <PageHeader
        icon={<ExperimentOutlined />}
        title="斯沃特的占卜牌"
        subtitle="选一把心仪的武器，再翻一张牌 · 猜中即可带走，没中也有 CF点 拿"
        extra={
          <>
            <Button icon={<DatabaseOutlined />} onClick={handleOpenWarehouse}>
              查看游戏仓库
            </Button>
            <Button type="primary" icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              我的占卜记录
            </Button>
          </>
        }
      />

      <NoticeBanner title="占卜说明" content={data.notice} />

      <AssetBar items={assetItems} />

      <div className="zhanbu-layout">
        {/* ---------- 左侧：牌局主区域 ---------- */}
        <section className="zhanbu-stage">
          {/* 第一步：选目标武器 */}
          <div className="zhanbu-step">
            <span className="zhanbu-step-no num">01</span>
            <div className="zhanbu-step-text">
              <h3>选择占卜目标</h3>
              <p>挑一把你最想要的武器，翻牌翻中它就能带回家</p>
            </div>
            {currentWeapon ? (
              <span className="zhanbu-step-current">
                目标：<b>{currentWeapon.name}</b>
              </span>
            ) : null}
          </div>

          <div className="zhanbu-weapons">
            {weapons.map((weapon) => {
              const active = weapon.key === selectedWeapon
              return (
                <button
                  type="button"
                  key={weapon.key}
                  className={`zhanbu-weapon ${active ? 'is-active' : ''}`}
                  disabled={!!result || flipping}
                  onClick={() => setSelectedWeapon(weapon.key)}
                >
                  <span className="zhanbu-weapon-media">
                    {/* 占卜翻牌武器统一为“英雄”品级 */}
                    <GradeTag grade={weapon.grade} className="zhanbu-weapon-grade" />
                    <img src={weapon.image} alt={weapon.name} loading="lazy" />
                  </span>
                  <span className="zhanbu-weapon-name">{weapon.name}</span>
                  {active ? <span className="zhanbu-weapon-check">已选</span> : null}
                </button>
              )
            })}
          </div>

          {/* 第二步：翻牌 */}
          <div className="zhanbu-step">
            <span className="zhanbu-step-no num">02</span>
            <div className="zhanbu-step-text">
              <h3>选一张卡牌翻开</h3>
              <p>
                每次翻牌消耗 <b className="num">1</b> 个占卜球，当前剩余{' '}
                <b className="num zhanbu-balls">{balls}</b> 个
              </p>
            </div>
          </div>

          <div className="zhanbu-cards">
            {[1, 2, 3].map((cardNo) => {
              const index = cardNo - 1
              const card = result ? result.cards?.[index] : null
              const revealed = !!card
              const isChosen = result ? result.chosenCard === cardNo : selectedCard === cardNo
              const isWeaponCard = result ? result.weaponCard === cardNo : false
              return (
                <button
                  type="button"
                  key={cardNo}
                  className={[
                    'zhanbu-card',
                    revealed ? 'is-revealed' : 'is-back',
                    isChosen ? 'is-chosen' : '',
                    isWeaponCard ? 'is-weapon-card' : '',
                  ].join(' ')}
                  disabled={!!result || flipping}
                  onClick={() => setSelectedCard(cardNo)}
                >
                  {/* 翻转容器：卡背和牌面背靠背叠在一起，出结果时整张牌 3D 翻过来 */}
                  <span
                    className={`zhanbu-card-inner ${revealed ? 'is-flipped' : ''}`}
                    style={{ animationDelay: `${index * 0.16}s` }}
                  >
                    {/* 卡背 */}
                    <span className="zhanbu-card-back">
                      <img src={`/images/zhanbu/${cardNo}.jpg`} alt={`卡牌${cardNo}`} />
                      <span className="zhanbu-card-no">卡牌 {cardNo}</span>
                      {isChosen ? <span className="zhanbu-card-badge is-chosen">已选中</span> : null}
                    </span>
                    {/* 牌面：翻过来后展示（武器牌用图片，CF点牌和轮回抽奖一样用 CF点 图标 + 面额） */}
                    {revealed ? (
                      <span className={`zhanbu-card-front is-${card.type}`}>
                        {card.type === 'weapon' ? (
                          <img src={card.image} alt={card.name} />
                        ) : (
                          <span className="zhanbu-card-cfdian">
                            <CfIcon />
                            <b className="num">{card.amount}</b>
                          </span>
                        )}
                        <span className={`zhanbu-card-label ${card.type === 'weapon' ? 'is-weapon' : 'is-cfdian'}`}>
                          {card.type === 'weapon' ? card.name : `${card.amount} CF点`}
                        </span>
                        {isChosen ? <span className="zhanbu-card-badge is-chosen">你翻的</span> : null}
                        {isWeaponCard && result.win ? (
                          <span className="zhanbu-card-badge is-weapon">中奖</span>
                        ) : null}
                        {isWeaponCard && !result.win ? (
                          <span className="zhanbu-card-badge is-weapon">目标在这</span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>

          {/* 操作区：未翻牌时显示“翻牌”按钮；翻完牌显示结果和“再玩一次” */}
          {result ? (
            <div className={`zhanbu-result ${result.win ? 'is-win' : 'is-lose'}`}>
              <div className="zhanbu-result-icon">
                {result.win ? <TrophyOutlined /> : <CloseCircleOutlined />}
              </div>
              <div className="zhanbu-result-body">
                <div className="zhanbu-result-title">
                  {result.win ? '恭喜中奖！' : '很遗憾，这次没猜中'}
                </div>
                <div className="zhanbu-result-text">{result.resultText}</div>
                <div className="zhanbu-result-tishi">{result.tishi}</div>
              </div>
              <Button
                size="large"
                icon={<ReloadOutlined />}
                onClick={handlePlayAgain}
                className="zhanbu-again-btn"
              >
                再玩一次
              </Button>
            </div>
          ) : (
            <div className="zhanbu-actions">
              <Button
                type="primary"
                size="large"
                icon={<CreditCardOutlined />}
                loading={flipping}
                disabled={!selectedCard || balls <= 0}
                onClick={handleFanpai}
                className="zhanbu-flip-btn"
              >
                {balls <= 0
                  ? '占卜球不足，请先购买'
                  : selectedCard
                    ? `翻开卡牌 ${selectedCard}（消耗 1 个占卜球）`
                    : '请先选择一张卡牌'}
              </Button>
              <span className="zhanbu-actions-tip">
                提示：每次翻牌最多获得 1 把武器或 100~700 CF点
              </span>
            </div>
          )}
        </section>

        {/* ---------- 右侧：购买占卜球 + 中奖公告 ---------- */}
        <aside className="zhanbu-side">
          <div className="zhanbu-buy-panel">
            <div className="zhanbu-side-title">购买占卜球</div>
            <div className="zhanbu-buy-list">
              <div className="zhanbu-buy-item">
                <div className="zhanbu-buy-info">
                  <div className="zhanbu-buy-balls">
                    <b className="num">1</b> <span>个占卜球</span>
                  </div>
                  <div className="zhanbu-buy-price">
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

              <div className="zhanbu-buy-item is-hot">
                <span className="zhanbu-buy-hot">多送 1 个</span>
                <div className="zhanbu-buy-info">
                  <div className="zhanbu-buy-balls">
                    <b className="num">11</b> <span>个占卜球</span>
                  </div>
                  <div className="zhanbu-buy-price">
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
            <div className="zhanbu-buy-tip">当前 QB 余额：<b className="num">{toNumber(data.myQb)}</b></div>
          </div>

          <GonggaoPanel
            items={gonggao}
            timeField="fanpaitime"
            formatText={(item) => `恭喜用户「${item.username}」获得了${item.fanpai}`}
            title="占卜中奖公告"
          />
        </aside>
      </div>

      {/* 我的占卜记录弹窗（翻牌记录 / 购买记录 两个标签页） */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的占卜记录"
        tabs={[
          {
            key: 'fanpai',
            label: '翻牌记录',
            fetcher: (page) => api.getZhanbuRecords(page),
            columns: fanpaiColumns,
          },
          {
            key: 'buy',
            label: '购买记录',
            fetcher: (page) => api.getZhanbuBuyRecords(page),
            columns: buyColumns,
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
