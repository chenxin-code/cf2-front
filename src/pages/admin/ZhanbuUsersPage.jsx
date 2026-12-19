/*
 * 后台 - 占卜信息页。
 *
 * 展示每个用户在占卜活动里的数据（cf2_zhanbu 表）：
 * 占卜球数量、中奖次数 / 翻牌次数、累计消费 QB。
 * 支持按用户名、用户ID、是否中过奖筛选（分页，每页 10 条）。
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Input, Pagination, Select, Spin, Table } from 'antd'
import { api } from '../../api'
import AdminFilterBar, { FilterItem } from './AdminFilterBar'
import './AdminPages.less'

const EMPTY_RESULT = { list: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }

const INITIAL_FILTERS = { username: '', userid: '', is_zhongjiang: '全部' }
const WIN_OPTIONS = ['全部', '有中奖', '无中奖'].map((v) => ({ label: v, value: v }))

export default function ZhanbuUsersPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [query, setQuery] = useState({ ...INITIAL_FILTERS, page: 1 })
  const [result, setResult] = useState(EMPTY_RESULT)
  const [loading, setLoading] = useState(false)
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
      const res = await api.adminZhanbu(params)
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

  const columns = [
    { title: '用户ID', dataIndex: 'userid', render: (v) => <span className="admin-num num">{v}</span> },
    { title: '用户名', dataIndex: 'username', render: (v) => <span className="admin-username">{v}</span> },
    {
      title: '占卜球',
      dataIndex: 'zhanbuqiu',
      render: (v) => (
        <span className="num admin-num-gold">
          {v ?? 0}
          <span className="admin-unit">个</span>
        </span>
      ),
    },
    {
      title: '中奖次数 / 翻牌次数',
      key: 'counts',
      render: (_, record) => (
        <span className="num admin-pair" title="中奖次数 / 翻牌次数">
          <b className="is-win">{record.zhongjiang_count ?? 0}</b>
          <span className="admin-pair-sep">/</span>
          <b className="is-total">{record.fanpai_count ?? 0}</b>
          <em>次</em>
        </span>
      ),
    },
    {
      title: '累计消费',
      dataIndex: 'cost',
      render: (v) => (
        <span className="num admin-num-orange">
          {v ?? 0}
          <span className="admin-unit">QB</span>
        </span>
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
        <FilterItem label="中奖情况">
          <Select
            value={filters.is_zhongjiang}
            options={WIN_OPTIONS}
            onChange={(value) => setFilterValue('is_zhongjiang', value)}
          />
        </FilterItem>
      </AdminFilterBar>

      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">占卜信息</h2>
            <p className="admin-table-desc">每位玩家的占卜球余额、中奖次数与翻牌次数、累计消费的 QB</p>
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
            locale={{ emptyText: '没有符合条件的记录' }}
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
    </div>
  )
}
