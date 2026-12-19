/*
 * 后台列表页通用的“筛选栏”组件。
 * 左边放一组筛选条件（用下面的 FilterItem 包起来），右边是“查询 / 重置”按钮。
 * 整个筛选栏本身是一个 <form>，所以在输入框里直接按回车也能触发查询。
 *
 * 用法：
 *   <AdminFilterBar onSearch={handleSearch} onReset={handleReset} loading={loading}>
 *     <FilterItem label="用户名"><Input ... /></FilterItem>
 *     <FilterItem label="用户ID"><Input ... /></FilterItem>
 *   </AdminFilterBar>
 *
 * props：
 *   children  筛选项
 *   onSearch  点击“查询”或按回车时调用
 *   onReset   点击“重置”时调用
 *   loading   是否正在查询（按钮转圈，同时禁用防止重复点击）
 */
import { Button } from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'

export default function AdminFilterBar({ children, onSearch, onReset, loading = false }) {
  return (
    <form
      className="admin-filter-panel"
      onSubmit={(event) => {
        event.preventDefault() // 阻止浏览器默认的“提交表单刷新页面”行为
        if (!loading) onSearch?.()
      }}
    >
      <div className="admin-filters">{children}</div>
      <div className="admin-filter-actions">
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading}>
          查询
        </Button>
        <Button icon={<ReloadOutlined />} onClick={onReset} disabled={loading}>
          重置
        </Button>
      </div>
    </form>
  )
}

/*
 * 单个筛选项：上面一行灰色小标签，下面放输入框 / 下拉框 / 日期选择器。
 * wide 为 true 时这一项会变宽一些（用于选项文字很长的下拉框）。
 */
export function FilterItem({ label, wide = false, children }) {
  return (
    <div className={`admin-filter-item ${wide ? 'is-wide' : ''}`}>
      <span className="admin-filter-label">{label}</span>
      {children}
    </div>
  )
}
