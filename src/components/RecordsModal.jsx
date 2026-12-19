/*
 * 通用“记录弹窗”：带分页的表格弹窗，页面上“查看 xx 记录”的按钮都复用它。
 *
 * 两种用法：
 * 1. 单个列表：
 *    <RecordsModal open={open} onClose={...} title="我的点赞记录"
 *      fetcher={(page) => api.getDianzanRecords(page)} columns={[...]} />
 * 2. 多个标签页（比如刮刮乐有充值/刮卡/兑换三种记录）：
 *    <RecordsModal open={open} onClose={...} title="我的记录"
 *      tabs={[{ key: 'chongzhi', label: '充值记录', fetcher, columns }, ...]} />
 *
 * fetcher(page) 要返回 Promise<Result>，其中 data 是分页结构：
 *   { list: [...], total: 27, page: 1, pageSize: 10, totalPages: 3 }
 *
 * columns 的写法和 antd Table 一致：{ title: '列名', dataIndex: '字段名', render: (值, 行) => ... }
 */
import { useEffect, useState } from 'react'
import { App, Modal, Pagination, Spin, Table, Tabs } from 'antd'
import './RecordsModal.less'

const EMPTY_PAGE = { list: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }

export default function RecordsModal({ open, onClose, title, fetcher, columns, tabs, width = 860 }) {
  // 多标签模式下记录当前选中的标签；单列表模式用不到
  const [activeKey, setActiveKey] = useState(tabs && tabs.length > 0 ? tabs[0].key : 'default')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(EMPTY_PAGE)
  const [loading, setLoading] = useState(false)
  // App.useApp() 拿到带主题的 message（用来弹错误提示）
  const { message } = App.useApp()

  // 当前应该用哪一份配置（列、请求函数）
  const current = tabs && tabs.length > 0
    ? tabs.find((tab) => tab.key === activeKey) || tabs[0]
    : { fetcher, columns }

  // 每次打开弹窗、切换标签时，都回到第 1 页
  useEffect(() => {
    if (open) {
      setPage(1)
    }
  }, [open, activeKey])

  // 拉取当前页数据
  useEffect(() => {
    if (!open || !current?.fetcher) return undefined
    let cancelled = false // 防止切页太快时旧请求的结果覆盖新结果
    setLoading(true)
    Promise.resolve(current.fetcher(page))
      .then((res) => {
        if (!cancelled) setData(res.data || EMPTY_PAGE)
      })
      .catch((error) => {
        if (!cancelled) {
          setData(EMPTY_PAGE)
          message.error(error.message)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, page, activeKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const table = (
    <Spin spinning={loading}>
      <Table
        className="records-table"
        size="middle"
        rowKey={(record, index) => record.id ?? record.userid ?? record.goodsid ?? index}
        columns={current?.columns || []}
        dataSource={data.list || []}
        pagination={false}
        scroll={{ x: 'max-content' }}
      />
      <div className="records-footer">
        <span className="records-total">
          共 <b className="num">{data.total ?? 0}</b> 条记录
        </span>
        <Pagination
          size="small"
          current={data.page || page}
          pageSize={data.pageSize || 10}
          total={data.total || 0}
          showSizeChanger={false}
          onChange={(nextPage) => setPage(nextPage)}
        />
      </div>
    </Spin>
  )

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={width}
      title={title}
      centered
      rootClassName="records-modal-root"
    >
      {tabs && tabs.length > 0 ? (
        <Tabs
          activeKey={activeKey}
          onChange={setActiveKey}
          items={tabs.map((tab) => ({ key: tab.key, label: tab.label }))}
        />
      ) : null}
      {table}
    </Modal>
  )
}
