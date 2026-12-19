/*
 * 页面顶部标题区：图标 + 大标题 + 副标题 + 右侧操作区（extra）。
 * 每个活动页 / 功能页都用它做“页头”，保持统一的视觉风格。
 *
 * 用法：
 *   <PageHeader
 *     icon={<ShopOutlined />}
 *     title="游戏商城"
 *     subtitle="用 QB 或 CF点 把心仪的武器带回家"
 *     extra={<Button>查看购买记录</Button>}
 *   />
 */
import './PageHeader.less'

export default function PageHeader({ icon, title, subtitle, extra }) {
  return (
    <header className="page-header">
      <div className="page-header-main">
        {icon ? <div className="page-header-icon">{icon}</div> : null}
        <div className="page-header-text">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      {extra ? <div className="page-header-extra">{extra}</div> : null}
    </header>
  )
}
