/*
 * 后台 - 仓库信息页。
 *
 * 功能：
 * 1. 按 用户名（模糊）、用户ID（精确）、道具名称（模糊，筛选拥有该道具的用户）筛选，分页每页 10 条
 * 2. 列表展示每个用户的 CF点、道具种类数、道具总件数
 * 3. 点“查看游戏仓库”弹窗，展示该用户拥有的道具明细
 *    （弹窗是共用的 WarehouseModal 组件，和前台“我的游戏仓库”是同一个）
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Input, Pagination, Spin, Table } from 'antd'
import { DatabaseOutlined } from '@ant-design/icons'
import { api } from '../../api'
import WarehouseModal from '../../components/WarehouseModal'
import AdminFilterBar, { FilterItem } from './AdminFilterBar'
import './AdminPages.less'

const EMPTY_RESULT = { list: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }

const INITIAL_FILTERS = { username: '', userid: '', item: '' }

export default function DepotsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [query, setQuery] = useState({ ...INITIAL_FILTERS, page: 1 })
  const [result, setResult] = useState(EMPTY_RESULT)
  const [loading, setLoading] = useState(false)
  const [viewingId, setViewingId] = useState('') // 正在加载仓库数据的用户ID
  const [warehouse, setWarehouse] = useState({ open: false, title: '', depot: null })
  const { message } = App.useApp()

  const fetchData = useCallback(async () => {
    const { page, ...rest } = query
    const params = { page }
    Object.keys(rest).forEach((key) => {
      const value = rest[key]
      if (value !== '' && value !== '全部' && value !== undefined) params[key] = value
    })
    setLoading(true)
    try {
      const res = await api.adminDepots(params)
      setResult(res.data || EMPTY_RESULT)
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [query, message])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const setFilterValue = (field, value) => setFilters((prev) => ({ ...prev, [field]: value }))
  const handleSearch = () => setQuery({ ...filters, page: 1 })
  const handleReset = () => {
    setFilters(INITIAL_FILTERS)
    setQuery({ ...INITIAL_FILTERS, page: 1 })
  }
  const handlePageChange = (nextPage) => setQuery((prev) => ({ ...prev, page: nextPage }))

  // 查看某个用户的完整仓库
  const handleViewDepot = async (record) => {
    setViewingId(record.userid)
    try {
      const res = await api.adminDepot(record.userid)
      setWarehouse({ open: true, title: `「${record.username}」的游戏仓库`, depot: res.data })
    } catch (error) {
      message.error(error.message)
    } finally {
      setViewingId('')
    }
  }

  const columns = [
    { title: '用户ID', dataIndex: 'userid', render: (v) => <span className="admin-num num">{v}</span> },
    { title: '用户名', dataIndex: 'username', render: (v) => <span className="admin-username">{v}</span> },
    {
      title: 'CF点',
      dataIndex: 'cfdian',
      render: (v) => (
        <span className="num admin-num-cyan">
          {v ?? 0}
          <span className="admin-unit">CF点</span>
        </span>
      ),
    },
    {
      title: '道具种类',
      dataIndex: 'kinds',
      render: (v) => (
        <span className="num admin-num-gold">
          {v ?? 0}
          <span className="admin-unit">种</span>
        </span>
      ),
    },
    {
      title: '道具总数',
      dataIndex: 'total',
      render: (v) => (
        <span className="num admin-num-purple">
          {v ?? 0}
          <span className="admin-unit">件</span>
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          size="small"
          icon={<DatabaseOutlined />}
          loading={viewingId === record.userid}
          disabled={viewingId !== '' && viewingId !== record.userid}
          onClick={() => handleViewDepot(record)}
        >
          查看游戏仓库
        </Button>
      ),
    },
  ]

  return (
    <div className="admin-page">
      <AdminFilterBar onSearch={handleSearch} onReset={handleReset} loading={loading}>
        <FilterItem label="用户名">
          <Input
            value={filters.username}
            placeholder="模糊搜索"
            allowClear
            onChange={(event) => setFilterValue('username', event.target.value)}
          />
        </FilterItem>
        <FilterItem label="用户ID">
          <Input
            value={filters.userid}
            placeholder="精确匹配"
            allowClear
            onChange={(event) => setFilterValue('userid', event.target.value)}
          />
        </FilterItem>
        <FilterItem label="道具名称">
          <Input
            value={filters.item}
            placeholder="模糊搜索"
            allowClear
            onChange={(event) => setFilterValue('item', event.target.value)}
          />
        </FilterItem>
      </AdminFilterBar>

      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">仓库信息</h2>
            <p className="admin-table-desc">所有玩家的仓库汇总 · 点击右侧按钮可以查看完整的道具明细</p>
          </div>
        </div>

        <Spin spinning={loading}>
          <Table
            className="admin-table"
            size="middle"
            rowKey="userid"
            columns={columns}
            dataSource={result.list || []}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: '没有符合条件的仓库' }}
          />
        </Spin>

        <div className="admin-table-footer">
          <div className="admin-total-text">
            共 <b className="num">{result.total ?? 0}</b> 条记录
          </div>
          <Pagination
            current={result.page || query.page}
            pageSize={result.pageSize || 10}
            total={result.total || 0}
            showSizeChanger={false}
            showQuickJumper
            onChange={handlePageChange}
          />
        </div>
      </section>

      {/* 游戏仓库弹窗 */}
      <WarehouseModal
        open={warehouse.open}
        onClose={() => setWarehouse((prev) => ({ ...prev, open: false }))}
        depot={warehouse.depot}
        title={warehouse.title || '游戏仓库'}
      />
    </div>
  )
}
