/*
 * 全屏加载中提示：路由守卫在向后端确认登录态时显示。
 */
import { Spin } from 'antd'
import './PageLoading.less'

export default function PageLoading({ tip = '加载中...' }) {
  return (
    <div className="page-loading">
      <Spin size="large" />
      <span className="page-loading-tip">{tip}</span>
    </div>
  )
}
