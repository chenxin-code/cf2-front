/*
 * 后台通用“流水记录”页面。
 * 所有流水记录（商城购买、占卜购买/翻牌、刮刮乐充值/刮卡/兑换、宝箱购买/开箱、点赞、CDKEY生成/兑换）
 * 共用这一个组件，路由里通过 <RecordsPage type="goodsBuy" /> 传不同的 type 来区分。
 *
 * 页面结构：
 *   1. 筛选栏：根据 constants/adminRecords.jsx 里的 filters 配置自动生成输入框 / 下拉框 / 日期选择
 *   2. 表格面板：根据 columns 配置自动生成列，底部显示“共 x 条记录，占总记录数 xx%”和分页器
 *
 * 数据流（新手重点）：
 *   - filters：用户在输入框里“正在编辑”的条件，改动不会立刻请求接口
 *   - query：点击“查询”后“真正生效”的条件（外加页码 page），它变化时才发请求
 *   这样用户改了好几个条件再点查询，只会发一次请求；翻页时也沿用已生效的条件。
 */
import { useCallback, useEffect, useState } from 'react'
import { App, DatePicker, Input, Pagination, Select, Spin, Table } from 'antd'
import dayjs from 'dayjs'
import { api } from '../../api'
import { ADMIN_RECORDS } from '../../constants/adminRecords'
import AdminFilterBar, { FilterItem } from './AdminFilterBar'
import './AdminPages.less'

// 空数据时的初始分页结构（和接口返回的字段保持一致）
const EMPTY_RESULT = { list: [], total: 0, page: 1, pageSize: 10, totalPages: 0, allTotal: 0, percent: 0 }

// 根据配置生成一份“初始筛选值”：下拉框默认选“全部”，其它为空
function buildInitialFilters(config) {
  const init = {}
  config.filters.forEach((filter) => {
    init[filter.field] = filter.type === 'select' ? '全部' : ''
  })
  return init
}

export default function RecordsPage({ type }) {
  // 从配置表里取出当前记录类型的配置（标题、筛选项、表格列）
  const config = ADMIN_RECORDS[type] || { title: '记录', subtitle: '', filters: [], columns: [] }

  // 正在编辑的筛选条件
  const [filters, setFilters] = useState(() => buildInitialFilters(config))
  // 已生效的查询条件（含页码）
  const [query, setQuery] = useState(() => ({ ...buildInitialFilters(config), page: 1 }))
  // 接口返回的分页数据
  const [result, setResult] = useState(EMPTY_RESULT)
  const [loading, setLoading] = useState(false)
  const { message } = App.useApp()

  // 按当前生效的 query 请求后端
  const fetchData = useCallback(async () => {
    const { page, ...rest } = query
    // 过滤掉空字符串和“全部”：这些条件不参与筛选，也不发给后端
    const params = { page }
    Object.keys(rest).forEach((key) => {
      const value = rest[key]
      if (value !== '' && value !== '全部' && value !== undefined && value !== null) {
        params[key] = value
      }
    })
    setLoading(true)
    try {
      const res = await api.adminRecords(type, params)
      setResult(res.data || EMPTY_RESULT)
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [type, query, message])

  // query 一变（点查询 / 翻页 / 重置）就重新请求
  useEffect(() => {
    fetchData()
  }, [fetchData])

  // 修改某个筛选项的值
  const setFilterValue = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }))
  }

  // 点击“查询”：把当前筛选条件生效，并回到第 1 页
  const handleSearch = () => {
    setQuery({ ...filters, page: 1 })
  }

  // 点击“重置”：清空所有条件，并立刻按空条件重新查询
  const handleReset = () => {
    const init = buildInitialFilters(config)
    setFilters(init)
    setQuery({ ...init, page: 1 })
  }

  // 翻页：只改页码，筛选条件沿用 query 里已生效的
  const handlePageChange = (nextPage) => {
    setQuery((prev) => ({ ...prev, page: nextPage }))
  }

  // 根据配置渲染一个筛选项（输入框 / 下拉框 / 日期选择）
  const renderFilterControl = (filter) => {
    const value = filters[filter.field]

    if (filter.type === 'select') {
      return (
        <FilterItem key={filter.field} label={filter.label} wide={filter.wide}>
          <Select
            value={value}
            options={(filter.options || []).map((option) => ({ label: option, value: option }))}
            onChange={(next) => setFilterValue(filter.field, next)}
          />
        </FilterItem>
      )
    }

    if (filter.type === 'date') {
      return (
        <FilterItem key={filter.field} label={filter.label}>
          <DatePicker
            value={value ? dayjs(value) : null}
            format="YYYY-MM-DD"
            placeholder="选择日期"
            // DatePicker 的值是 dayjs 对象，这里转成后端要的 "YYYY-MM-DD" 字符串
            onChange={(date) => setFilterValue(filter.field, date ? date.format('YYYY-MM-DD') : '')}
          />
        </FilterItem>
      )
    }

    return (
      <FilterItem key={filter.field} label={filter.label}>
        <Input
          value={value}
          placeholder={filter.placeholder}
          allowClear
          onChange={(event) => setFilterValue(filter.field, event.target.value)}
        />
      </FilterItem>
    )
  }

  return (
    <div className="admin-page">
      {/* ---------- 筛选栏 ---------- */}
      <AdminFilterBar onSearch={handleSearch} onReset={handleReset} loading={loading}>
        {config.filters.map(renderFilterControl)}
      </AdminFilterBar>

      {/* ---------- 表格 ---------- */}
      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">{config.title}</h2>
            {config.subtitle ? <p className="admin-table-desc">{config.subtitle}</p> : null}
          </div>
        </div>

        <Spin spinning={loading}>
          <Table
            className="admin-table"
            size="middle"
            rowKey="id"
            columns={config.columns}
            dataSource={result.list || []}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: '没有符合条件的记录' }}
          />
        </Spin>

        <div className="admin-table-footer">
          <div className="admin-summary">
            共 <b className="num">{result.total ?? 0}</b> 条记录，占总记录数{' '}
            <b className="num">{result.percent ?? 0}%</b>
            <span className="admin-summary-all">
              （总记录 <span className="num">{result.allTotal ?? 0}</span> 条）
            </span>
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
