/*
 * 后台 - 用户信息页。
 *
 * 功能：
 * 1. 按 用户名（模糊）、用户ID、登录/点赞/聊天权限、注册时间段 筛选用户（分页，每页 10 条）
 * 2. 点击用户头像可查看 TA 的游戏仓库（复用聊天室、中奖公告共用的 WarehouseModal）
 * 3. 查看用户密码：默认圆点遮住，点眼睛图标切换显示 / 隐藏（对应 cf2_user.showpassword 字段）
 * 4. 「武器总数」「累计获得QB」「点赞次数」点表头走后端排序（sortBy / sortOrder），默认按注册时间倒序
 * 5. 一键修改用户的三种权限：登录权限 loginroot、点赞权限 dianzanroot、聊天权限 chatroot
 *    （后端会把 1 改成 0、0 改成 1，也就是“允许 ⇄ 禁止”来回切换）
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { App, Button, DatePicker, Input, Pagination, Select, Spin, Table, Tooltip } from 'antd'
import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { api } from '../../api'
import { formatTime } from '../../utils/format'
import UserAvatar from '../../components/UserAvatar'
import WarehouseModal from '../../components/WarehouseModal'
import AdminFilterBar, { FilterItem } from './AdminFilterBar'
import './AdminPages.less'

const EMPTY_RESULT = { list: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }

// 初始筛选条件：下拉框默认“全部”
const INITIAL_FILTERS = {
  username: '',
  userid: '',
  loginroot: '全部',
  dianzanroot: '全部',
  chatroot: '全部',
  registertime1: '',
  registertime2: '',
}

const ROOT_OPTIONS = ['全部', '允许', '禁止'].map((v) => ({ label: v, value: v }))

// 三个权限字段的配置：表格列和确认弹窗都要用到
const ROOT_FIELDS = [
  { field: 'loginroot', label: '登录权限' },
  { field: 'dianzanroot', label: '点赞权限' },
  { field: 'chatroot', label: '聊天权限' },
]

export default function UsersPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS) // 正在编辑的条件
  const [query, setQuery] = useState({ ...INITIAL_FILTERS, page: 1 }) // 已生效的条件
  const [result, setResult] = useState(EMPTY_RESULT)
  const [loading, setLoading] = useState(false)
  const [shownPasswords, setShownPasswords] = useState({}) // 哪些行的密码正被“显示”：{ [userid]: true }
  const [togglingKey, setTogglingKey] = useState('') // 正在修改权限的按钮：`${userid}-${field}`
  // 仓库弹窗：{ open, title, depot, loading }
  const [depotModal, setDepotModal] = useState({ open: false, title: '', depot: null, loading: false })
  // 查看仓库的请求序号：连续点不同头像时只认最后一次请求的结果
  const depotReqRef = useRef(0)
  const { message, modal } = App.useApp()

  const fetchData = useCallback(async () => {
    const { page, ...rest } = query
    const params = { page }
    Object.keys(rest).forEach((key) => {
      const value = rest[key]
      if (value !== '' && value !== '全部' && value !== undefined && value !== null) {
        params[key] = value
      }
    })
    setLoading(true)
    try {
      const res = await api.adminUsers(params)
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

  // 表头排序：把 antd 的 ascend/descend 翻译成后端认识的 asc/desc，并回到第 1 页
  const handleTableChange = (_, __, sorter) => {
    const sortBy = sorter.order ? sorter.field : ''
    const sortOrder = sorter.order === 'ascend' ? 'asc' : sorter.order === 'descend' ? 'desc' : ''
    setQuery((prev) => ({ ...prev, page: 1, sortBy, sortOrder }))
  }

  // 切换某一行密码的“显示 / 隐藏”
  const togglePassword = (userid) => {
    setShownPasswords((prev) => ({ ...prev, [userid]: !prev[userid] }))
  }

  // 点击用户头像 → 查看 TA 的游戏仓库（和聊天室、中奖公告口径一致）
  const handleViewDepot = useCallback(
    async (record) => {
      const reqId = ++depotReqRef.current
      setDepotModal({ open: true, title: `「${record.username}」的游戏仓库`, depot: null, loading: true })
      try {
        const res = await api.adminDepot(record.userid)
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, depot: res.data, loading: false }))
      } catch (error) {
        if (reqId !== depotReqRef.current) return
        setDepotModal((prev) => ({ ...prev, open: false, loading: false }))
        message.error(error.message)
      }
    },
    [message]
  )

  // 关闭仓库弹窗：请求序号加一，关掉后才回来的请求结果就直接丢弃
  const closeDepotModal = useCallback(() => {
    depotReqRef.current += 1
    setDepotModal((prev) => ({ ...prev, open: false }))
  }, [])

  // 修改权限：弹窗确认 → 调接口（后端自动翻转）→ 刷新当前页
  const handleToggleRoot = (record, field, label, allowed) => {
    modal.confirm({
      title: `确定要把用户「${record.username}」的${label}改为${allowed ? '禁止' : '允许'}吗？`,
      okText: '确认修改',
      cancelText: '取消',
      onOk: async () => {
        const key = `${record.userid}-${field}`
        setTogglingKey(key)
        try {
          const res = await api.adminToggleRoot(record.userid, field)
          message.success(res.message)
          await fetchData()
        } catch (error) {
          message.error(error.message)
        } finally {
          setTogglingKey('')
        }
      },
    })
  }

  // 表格列：基础列 + 三个权限列（权限列里带“修改”按钮）
  const columns = [
    {
      title: '用户ID',
      dataIndex: 'userid',
      render: (value) => <span className="admin-num num">{value}</span>,
    },
    {
      title: '用户名',
      dataIndex: 'username',
      render: (value, record) => (
        <span className="admin-user-cell">
          <Tooltip title="点击查看 TA 的游戏仓库">
            <button type="button" className="admin-avatar-btn" onClick={() => handleViewDepot(record)}>
              <UserAvatar head={record.head} size={26} loading="lazy" />
            </button>
          </Tooltip>
          <span className="admin-username">{value}</span>
        </span>
      ),
    },
    {
      title: '用户密码',
      dataIndex: 'showpassword',
      render: (value, record) => {
        const visible = Boolean(shownPasswords[record.userid])
        return (
          <span className="admin-cell-actions">
            <span className={`users-password-text num ${visible ? 'is-visible' : ''}`}>
              {visible ? value || '—' : '••••••••'}
            </span>
            <Tooltip title={visible ? '隐藏密码' : '显示密码'}>
              <Button
                type="text"
                size="small"
                className="users-eye-btn"
                icon={visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                aria-label={visible ? '隐藏密码' : '显示密码'}
                onClick={() => togglePassword(record.userid)}
              />
            </Tooltip>
          </span>
        )
      },
    },
    {
      title: '武器总数',
      dataIndex: 'total',
      sorter: true,
      sortOrder: query.sortBy === 'total' ? (query.sortOrder === 'asc' ? 'ascend' : 'descend') : null,
      render: (value) => (
        <span className="num admin-num-purple">
          {value ?? 0}
          <span className="admin-unit">件</span>
        </span>
      ),
    },
    {
      title: 'QB',
      dataIndex: 'qb',
      render: (value) => <span className="num admin-num-orange">{value ?? 0}</span>,
    },
    {
      title: 'CF点',
      dataIndex: 'cfdian',
      render: (value) => <span className="num admin-num-cyan">{value ?? 0}</span>,
    },
    {
      title: '累计获得QB',
      dataIndex: 'leijihuode_qb',
      sorter: true,
      sortOrder:
        query.sortBy === 'leijihuode_qb' ? (query.sortOrder === 'asc' ? 'ascend' : 'descend') : null,
      render: (value) => <span className="num admin-num-gold">{value ?? 0}</span>,
    },
    {
      title: '点赞次数',
      dataIndex: 'dianzancount',
      sorter: true,
      sortOrder: query.sortBy === 'dianzancount' ? (query.sortOrder === 'asc' ? 'ascend' : 'descend') : null,
      render: (value) => <span className="num admin-num-purple">{value ?? 0}</span>,
    },
    {
      title: '注册时间',
      dataIndex: 'registertime',
      render: (value) => <span className="num admin-time">{formatTime(value, true)}</span>,
    },
    ...ROOT_FIELDS.map(({ field, label }) => ({
      title: label,
      dataIndex: field,
      render: (value, record) => {
        const allowed = Number(value) === 1
        const key = `${record.userid}-${field}`
        return (
          <span className="admin-cell-actions">
            <span className={`admin-pill ${allowed ? 'is-permit' : 'is-forbid'}`}>
              {allowed ? '允许' : '禁止'}
            </span>
            <Button
              size="small"
              loading={togglingKey === key}
              disabled={togglingKey !== '' && togglingKey !== key}
              onClick={() => handleToggleRoot(record, field, label, allowed)}
            >
              修改
            </Button>
          </span>
        )
      },
    })),
  ]

  return (
    <div className="admin-page">
      {/* ---------- 筛选栏 ---------- */}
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
        <FilterItem label="登录权限">
          <Select
            value={filters.loginroot}
            options={ROOT_OPTIONS}
            onChange={(value) => setFilterValue('loginroot', value)}
          />
        </FilterItem>
        <FilterItem label="点赞权限">
          <Select
            value={filters.dianzanroot}
            options={ROOT_OPTIONS}
            onChange={(value) => setFilterValue('dianzanroot', value)}
          />
        </FilterItem>
        <FilterItem label="聊天权限">
          <Select
            value={filters.chatroot}
            options={ROOT_OPTIONS}
            onChange={(value) => setFilterValue('chatroot', value)}
          />
        </FilterItem>
        <FilterItem label="注册开始日期">
          <DatePicker
            value={filters.registertime1 ? dayjs(filters.registertime1) : null}
            format="YYYY-MM-DD"
            placeholder="选择日期"
            onChange={(date) => setFilterValue('registertime1', date ? date.format('YYYY-MM-DD') : '')}
          />
        </FilterItem>
        <FilterItem label="注册结束日期">
          <DatePicker
            value={filters.registertime2 ? dayjs(filters.registertime2) : null}
            format="YYYY-MM-DD"
            placeholder="选择日期"
            onChange={(date) => setFilterValue('registertime2', date ? date.format('YYYY-MM-DD') : '')}
          />
        </FilterItem>
      </AdminFilterBar>

      {/* ---------- 用户表格 ---------- */}
      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">用户信息</h2>
            <p className="admin-table-desc">
              默认按注册时间从新到旧排列 · 点头像查看仓库、点眼睛看密码，武器总数 / 累计获得QB / 点赞次数可点表头排序
            </p>
          </div>
        </div>

        <Spin spinning={loading}>
          <Table
            className="admin-table"
            size="middle"
            rowKey="userid"
            columns={columns}
            dataSource={result.list || []}
            onChange={handleTableChange}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: '没有符合条件的用户' }}
          />
        </Spin>

        <div className="admin-table-footer">
          <div className="admin-total-text">
            共 <b className="num">{result.total ?? 0}</b> 个用户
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

        {/* 查看用户仓库弹窗（与聊天室、中奖公告共用） */}
        <WarehouseModal
          open={depotModal.open}
          onClose={closeDepotModal}
          depot={depotModal.depot}
          title={depotModal.title || '游戏仓库'}
          loading={depotModal.loading}
          emptyText="该玩家仓库暂无武器"
        />
      </section>
    </div>
  )
}
