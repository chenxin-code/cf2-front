/*
 * 游戏商城（需要登录）。
 *
 * 功能：
 * 1. 展示全部商品（图片、名称、介绍、原价/折后价、库存）
 * 2. 每件商品支持两种支付方式：QB 或 CF点
 *    - 价格会按商品当前折扣实时计算（规则与后端一致）：
 *      QB 价 = Math.round(qb × 折扣 / 10)
 *      CF点价 = Math.round((cfdian / 100) × 折扣 / 10) × 100
 * 3. 库存为 0 的商品显示“已下架”，不能购买
 * 4. 购买前弹确认框，购买成功后提示“购买成功！xxx已发往游戏仓库”并刷新余额
 * 5. 查看我的购买记录（弹窗分页）和我的游戏仓库
 */
import { useCallback, useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { App, Button, Tag } from 'antd'
import {
  DatabaseOutlined,
  HistoryOutlined,
  ShopOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { formatTime, resolveGoodsImage, toNumber } from '../utils/format'
import PageLoading from '../components/PageLoading'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import GradeTag from '../components/GradeTag'
import QbIcon from '../components/QbIcon'
import CfIcon from '../components/CfIcon'
import WarehouseModal from '../components/WarehouseModal'
import RecordsModal from '../components/RecordsModal'
import './ShopPage.less'

/** 按折扣计算实际售价，公式和后端 ShopService.calcPrice 完全一致 */
function calcPrice(goods) {
  const qb = toNumber(goods.qb)
  const cfdian = toNumber(goods.cfdian)
  const zhekou = toNumber(goods.zhekou) || 10
  return {
    payQb: Math.round((qb * zhekou) / 10),
    payCfdian: Math.round((cfdian / 100) * zhekou / 10) * 100,
  }
}

/** 折扣数字 → 展示文字 */
function zhekouText(zhekou) {
  if (zhekou === 9) return '9折'
  if (zhekou === 8) return '8折'
  return '原价'
}

export default function ShopPage() {
  const [data, setData] = useState(null) // 商城整包数据
  const [loading, setLoading] = useState(true)
  // 正在购买的商品：记录 "goodsid-payType"，让对应按钮显示 loading
  const [buyingKey, setBuyingKey] = useState('')
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [warehouse, setWarehouse] = useState({ open: false, depot: null })

  const dispatch = useDispatch()
  const { message, modal } = App.useApp()

  // 加载商城数据
  const loadShop = useCallback(async () => {
    try {
      const res = await api.getShop()
      setData(res.data)
      // 同步最新的 QB / CF点 到 Redux，顶部导航的余额跟着变
      if (res.data?.myQb !== undefined) {
        dispatch(patchUser({ qb: res.data.myQb, cfdian: res.data.myCfdian }))
      }
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [dispatch, message])

  useEffect(() => {
    loadShop()
  }, [loadShop])

  // 点击购买按钮：先弹确认框，确认后再调接口
  const handleBuy = (goods, payType) => {
    const { payQb, payCfdian } = calcPrice(goods)
    const isQb = payType === 'qb'
    const payText = isQb ? `${payQb}QB` : `${payCfdian}CF点`

    modal.confirm({
      title: `确定要花费 ${payText} 购买「${goods.goodsname}」吗?`,
      okText: '确认购买',
      cancelText: '再想想',
      onOk: async () => {
        const key = `${goods.goodsid}-${payType}`
        setBuyingKey(key)
        try {
          const res = await api.buyGoods(goods.goodsid, payType)
          message.success(res.message)
          await loadShop() // 重新拉取：余额、库存都会更新
        } catch (error) {
          // 例如“抱歉！你的QB不足！”“很抱歉！xx已下架”
          message.error(error.message)
        } finally {
          setBuyingKey('')
        }
      },
    })
  }

  // 查看我的游戏仓库（商城接口不带仓库数据，点的时候再单独查一次）
  const handleOpenWarehouse = async () => {
    try {
      const res = await api.getMyDepot()
      setWarehouse({ open: true, depot: res.data })
    } catch (error) {
      message.error(error.message)
    }
  }

  if (loading) {
    return <PageLoading tip="正在加载游戏商城..." />
  }
  if (!data) {
    return (
      <div className="page-wrap">
        <div className="shop-empty">商城数据加载失败，请确认后端服务已启动后刷新页面</div>
      </div>
    )
  }

  const goodsList = data.goods || []
  const onSaleCount = goodsList.filter((g) => toNumber(g.number) > 0).length

  const assetItems = [
    { label: '我的QB', value: toNumber(data.myQb), unit: 'QB', tone: 'qb' },
    { label: '我的CF点', value: toNumber(data.myCfdian), unit: 'CF点', tone: 'cfdian' },
    { label: '在售商品', value: onSaleCount, unit: '件', tone: 'green' },
    { label: '商品总数', value: goodsList.length, unit: '件', tone: 'purple' },
  ]

  // 购买记录弹窗的列
  const recordColumns = [
    { title: '购买信息', dataIndex: 'buy' },
    {
      title: '折扣',
      dataIndex: 'zhekou',
      render: (value) => <span className={`shop-record-zhekou ${value === '-' ? '' : 'is-off'}`}>{value === '-' ? '原价' : value}</span>,
    },
    {
      title: '购买时间',
      dataIndex: 'buytime',
      render: (value) => <span className="num">{formatTime(value, true)}</span>,
    },
  ]

  return (
    <div className="page-wrap shop-page">
      <PageHeader
        icon={<ShopOutlined />}
        title="游戏商城"
        subtitle="用 QB 或 CF点 把心仪的武器带回家"
        extra={
          <>
            <Button icon={<DatabaseOutlined />} onClick={handleOpenWarehouse}>
              查看游戏仓库
            </Button>
            <Button type="primary" icon={<HistoryOutlined />} onClick={() => setRecordsOpen(true)}>
              查看购买记录
            </Button>
          </>
        }
      />

      <NoticeBanner title="商城告示" content={data.notice} />

      <AssetBar items={assetItems} />

      {/* 后台还没添加商品时的空状态 */}
      {goodsList.length === 0 ? (
        <div className="shop-empty">商城里暂时没有商品</div>
      ) : (
        <div className="shop-grid">
          {goodsList.map((goods) => {
            const zhekou = toNumber(goods.zhekou) || 10
            const stock = toNumber(goods.number)
            const soldOut = stock <= 0
            const originalQb = toNumber(goods.qb)
            const originalCfdian = toNumber(goods.cfdian)
            const { payQb, payCfdian } = calcPrice(goods)
            const discounted = zhekou < 10 && zhekou > 0
            const qbKey = `${goods.goodsid}-qb`
            const cfdianKey = `${goods.goodsid}-cfdian`

            return (
              <article key={goods.goodsid} className={`goods-card ${soldOut ? 'is-soldout' : ''}`}>
                {/* 商品图片区 */}
                <div className="goods-media">
                  <img
                    src={resolveGoodsImage(goods.logo)}
                    alt={goods.goodsname}
                    title={goods.desc}
                    loading="lazy"
                    onError={(event) => {
                      // 图片加载失败时换成“已下架”占位图，避免出现破图
                      if (!event.currentTarget.src.endsWith('/images/shop/yixiajia.png')) {
                        event.currentTarget.src = '/images/shop/yixiajia.png'
                      }
                    }}
                  />
                  <span className={`goods-zhekou ${zhekou === 10 ? 'is-origin' : zhekou === 9 ? 'is-9' : 'is-8'}`}>
                    {zhekouText(zhekou)}
                  </span>
                  {soldOut ? <span className="goods-soldout-mask">已下架</span> : null}
                </div>

                {/* 商品信息区 */}
                <div className="goods-body">
                  {/* 商品名称 + 品级标签 */}
                  <div className="goods-name-row">
                    <h3 className="goods-name" title={goods.goodsname}>{goods.goodsname}</h3>
                    <GradeTag grade={goods.grade} />
                  </div>
                  <p className="goods-desc" title={goods.desc}>{goods.desc}</p>

                  <div className="goods-prices">
                    <div className="goods-price is-qb">
                      <span className="goods-price-label">QB 价</span>
                      <span className="goods-price-now num">
                        <QbIcon /> {payQb}
                        <em>QB</em>
                      </span>
                      {discounted ? <s className="goods-price-old num">{originalQb} QB</s> : null}
                    </div>
                    <div className="goods-price is-cfdian">
                      <span className="goods-price-label">CF点 价</span>
                      <span className="goods-price-now num">
                        <CfIcon /> {payCfdian}
                        <em>CF点</em>
                      </span>
                      {discounted ? <s className="goods-price-old num">{originalCfdian} CF点</s> : null}
                    </div>
                  </div>

                  <div className="goods-stock">
                    库存：
                    <b className={`num ${soldOut ? 'is-zero' : ''}`}>{stock}</b>
                    <span>件</span>
                    {soldOut ? (
                      <Tag color="error" className="goods-stock-tag">已下架</Tag>
                    ) : (
                      <Tag color="success" className="goods-stock-tag">在售</Tag>
                    )}
                  </div>

                  <div className="goods-actions">
                    <Button
                      type="primary"
                      block
                      icon={<QbIcon />}
                      disabled={soldOut}
                      loading={buyingKey === qbKey}
                      onClick={() => handleBuy(goods, 'qb')}
                    >
                      QB 购买
                    </Button>
                    <Button
                      block
                      className="goods-btn-cfdian"
                      icon={<CfIcon />}
                      disabled={soldOut}
                      loading={buyingKey === cfdianKey}
                      onClick={() => handleBuy(goods, 'cfdian')}
                    >
                      CF点 购买
                    </Button>
                  </div>
                  {soldOut ? (
                    <div className="goods-soldout-tip">该商品已下架，看看其他商品吧</div>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* 我的购买记录弹窗 */}
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        title="我的购买记录"
        fetcher={(page) => api.getShopRecords(page)}
        columns={recordColumns}
      />

      {/* 我的游戏仓库弹窗 */}
      <WarehouseModal
        open={warehouse.open}
        onClose={() => setWarehouse((prev) => ({ ...prev, open: false }))}
        depot={warehouse.depot}
        title="我的游戏仓库"
      />
    </div>
  )
}
