/*
 * 后台 - 商品信息页。
 *
 * 功能（和老项目 goods.html 一致）：
 * 1. 查看全部商品：图片（悬停显示商品描述）、名称、QB 价格、CF点 价格、折扣、库存、是否下架
 * 2. 调整折扣：点“原价 / 9折 / 8折”按钮，调用接口修改（当前折扣的按钮会高亮并禁用）
 * 3. 进货：点 +1 / +2 / +5 / +10，先查商品名称并弹窗确认，确认后增加库存
 *    成功后会提示“xx×N件进货成功！当前xx库存量：M件”
 *
 * 折扣在数据库里是数字：10 = 原价、9 = 9折、8 = 8折。
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Spin, Table } from 'antd'
import { api } from '../../api'
import { resolveGoodsImage } from '../../utils/format'
import './AdminPages.less'
import './GoodsPage.less'

// 三个折扣档位：value 传给后端，label 显示在按钮上
const ZHEKOU_OPTIONS = [
  { value: 10, label: '原价' },
  { value: 9, label: '9折' },
  { value: 8, label: '8折' },
]

// 进货按钮一次可以进的件数
const JINHUO_STEPS = [1, 2, 5, 10]

// 把折扣数字转成文字
function zhekouLabel(value) {
  const zhe = Number(value)
  if (zhe === 9) return '9折'
  if (zhe === 8) return '8折'
  return '原价'
}

// 把折扣数字转成小标签的样式类
function zhekouPillClass(value) {
  const zhe = Number(value)
  if (zhe === 9) return 'is-zhe9'
  if (zhe === 8) return 'is-zhe8'
  return 'is-zhe10'
}

export default function GoodsPage() {
  const [goods, setGoods] = useState([]) // 全部商品
  const [loading, setLoading] = useState(true)
  const [zhekouKey, setZhekouKey] = useState('') // 正在修改折扣的按钮：`${goodsid}-${折扣}`
  const [jinhuoKey, setJinhuoKey] = useState('') // 正在进货的按钮：`${goodsid}-${件数}`
  const { message, modal } = App.useApp()

  // 拉取全部商品
  const loadGoods = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.adminGoods()
      setGoods(res.data || [])
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    loadGoods()
  }, [loadGoods])

  // 修改折扣：直接调用接口，成功后刷新列表
  const handleZhekou = async (record, zhekou) => {
    const key = `${record.goodsid}-${zhekou}`
    setZhekouKey(key)
    try {
      const res = await api.adminUpdateZhekou(record.goodsid, zhekou)
      message.success(res.message)
      await loadGoods()
    } catch (error) {
      message.error(error.message) // 例如“无效修改！”
    } finally {
      setZhekouKey('')
    }
  }

  // 进货：先查商品名称 → 弹窗确认 → 调进货接口 → 刷新列表
  const handleJinhuo = async (record, x) => {
    let name = record.goodsname
    try {
      const nameRes = await api.adminGoodsName(record.goodsid)
      if (nameRes.data) name = nameRes.data
    } catch (error) {
      message.error(error.message)
      return
    }

    modal.confirm({
      title: `确定要给${name}进${x}件货吗?`,
      okText: '确认进货',
      cancelText: '再想想',
      onOk: async () => {
        const key = `${record.goodsid}-${x}`
        setJinhuoKey(key)
        try {
          const res = await api.adminJinhuo(record.goodsid, x)
          message.success(res.message)
          await loadGoods()
        } catch (error) {
          message.error(error.message)
        } finally {
          setJinhuoKey('')
        }
      },
    })
  }

  const columns = [
    {
      title: '商品ID',
      dataIndex: 'goodsid',
      render: (value) => <span className="admin-id num">#{value}</span>,
    },
    {
      title: '商品图片',
      dataIndex: 'logo',
      render: (value, record) => (
        <img
          className="goods-admin-thumb"
          src={resolveGoodsImage(value)}
          alt={record.goodsname}
          title={record.desc || record.goodsname}
          loading="lazy"
          onError={(event) => {
            // 图片加载失败时换成“已下架”占位图，避免出现破图标
            event.currentTarget.onerror = null
            event.currentTarget.src = '/images/shop/yixiajia.png'
          }}
        />
      ),
    },
    {
      title: '商品名称',
      dataIndex: 'goodsname',
      render: (value) => <span className="goods-admin-name">{value}</span>,
    },
    {
      title: 'QB 价格',
      dataIndex: 'qb',
      render: (value) => (
        <span className="num admin-num-orange">
          {value ?? 0}
          <span className="admin-unit">QB</span>
        </span>
      ),
    },
    {
      title: 'CF点 价格',
      dataIndex: 'cfdian',
      render: (value) => (
        <span className="num admin-num-cyan">
          {value ?? 0}
          <span className="admin-unit">CF点</span>
        </span>
      ),
    },
    {
      title: '当前折扣',
      dataIndex: 'zhekou',
      render: (value) => (
        <span className={`admin-pill ${zhekouPillClass(value)}`}>{zhekouLabel(value)}</span>
      ),
    },
    {
      title: '调整折扣',
      key: 'zhekouActions',
      render: (_, record) => (
        <span className="admin-cell-actions">
          {ZHEKOU_OPTIONS.map((option) => {
            const active = Number(record.zhekou) === option.value
            const key = `${record.goodsid}-${option.value}`
            return (
              <Button
                key={option.value}
                size="small"
                type={active ? 'primary' : 'default'}
                disabled={active || (zhekouKey !== '' && zhekouKey !== key)}
                loading={zhekouKey === key}
                onClick={() => handleZhekou(record, option.value)}
              >
                {option.label}
              </Button>
            )
          })}
        </span>
      ),
    },
    {
      title: '库存',
      key: 'stock',
      render: (_, record) => {
        const number = Number(record.number) || 0
        return (
          <span className={`num ${number <= 0 ? 'admin-num-red' : 'admin-num'}`}>
            {number}
            <span className="admin-unit">件</span>
          </span>
        )
      },
    },
    {
      title: '进货',
      key: 'jinhuoActions',
      render: (_, record) => (
        <span className="admin-cell-actions">
          {JINHUO_STEPS.map((x) => {
            const key = `${record.goodsid}-${x}`
            return (
              <Button
                key={x}
                size="small"
                loading={jinhuoKey === key}
                disabled={jinhuoKey !== '' && jinhuoKey !== key}
                onClick={() => handleJinhuo(record, x)}
              >
                +{x}
              </Button>
            )
          })}
        </span>
      ),
    },
    {
      title: '是否下架',
      key: 'shelf',
      render: (_, record) =>
        Number(record.number) <= 0 ? (
          <span className="admin-pill is-forbid">已下架</span>
        ) : (
          <span className="admin-pill is-permit">未下架</span>
        ),
    },
  ]

  const onSaleCount = goods.filter((item) => Number(item.number) > 0).length
  const soldOutCount = goods.length - onSaleCount

  return (
    <div className="admin-page">
      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">商品信息</h2>
            <p className="admin-table-desc">调整折扣会立刻影响前台商城的价格 · 进货会增加库存 · 库存为 0 时前台显示“已下架”</p>
          </div>
          <div className="admin-summary">
            共 <b className="num">{goods.length}</b> 种商品 · 在售 <b className="num">{onSaleCount}</b> · 已下架{' '}
            <b className="num">{soldOutCount}</b>
          </div>
        </div>

        <Spin spinning={loading}>
          <Table
            className="admin-table goods-admin-table"
            size="middle"
            rowKey="goodsid"
            columns={columns}
            dataSource={goods}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: '暂无商品' }}
          />
        </Spin>
      </section>
    </div>
  )
}
