/*
 * 前端入口文件：整个 React 应用从这里开始启动。
 *
 * 结构（从外到内一层包一层）：
 *   Provider        Redux 全局状态仓库，让所有组件都能用 useSelector / useDispatch
 *   ConfigProvider  antd 的全局配置：中文语言包 + 暗色主题 + 主题色（橙色）
 *   AntdApp         antd 的 App 组件，提供带主题的 message / modal / notification
 *   BrowserRouter   前端路由：根据地址栏路径决定显示哪个页面
 *   App             我们自己写的路由表
 */
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { App as AntdApp, ConfigProvider, theme } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import store from './store'
import App from './App'
import './styles/global.less'

/*
 * antd 主题配置。
 * algorithm: theme.darkAlgorithm 表示使用 antd 内置的暗色算法，
 * 再通过 token 把主色、背景色、圆角等替换成我们自己的“战术深蓝 + 橙色”配色。
 * components 里可以针对单个组件做更细的样式覆盖。
 */
const themeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#ff7a1a', // 主色：按钮、选中态、开关等
    colorInfo: '#3ad6ff',
    colorSuccess: '#3ddc97',
    colorWarning: '#ffc53d',
    colorError: '#ff5d6c',
    colorLink: '#ffb347',

    colorBgBase: '#070c19', // 页面底色
    colorBgContainer: '#111a30', // 卡片、表格、弹窗内容背景
    colorBgElevated: '#16213c', // 浮层（下拉框、气泡、弹窗）背景
    colorBgLayout: '#070c19',
    colorBgMask: 'rgba(4, 8, 18, 0.72)',

    colorBorder: 'rgba(124, 158, 255, 0.24)',
    colorBorderSecondary: 'rgba(124, 158, 255, 0.14)',

    colorText: '#eaf1ff',
    colorTextSecondary: '#9fb0d3',
    colorTextTertiary: '#6f81a6',
    colorTextQuaternary: '#51628a',

    borderRadius: 10,
    controlHeight: 38,
    fontFamily: "'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
  },
  components: {
    Layout: {
      headerBg: 'transparent',
      bodyBg: 'transparent',
      siderBg: '#0a1122',
      headerHeight: 60,
      headerPadding: '0 20px',
    },
    Menu: {
      darkItemBg: 'transparent',
      darkSubMenuItemBg: 'transparent',
      darkItemSelectedBg: 'rgba(255, 122, 26, 0.16)',
      darkItemSelectedColor: '#ffb347',
      darkItemHoverBg: 'rgba(124, 158, 255, 0.08)',
      darkGroupTitleColor: '#6f81a6',
      itemBorderRadius: 8,
    },
    Modal: {
      contentBg: '#111a30',
      headerBg: 'transparent',
      titleColor: '#eaf1ff',
    },
    Table: {
      headerBg: 'rgba(124, 158, 255, 0.06)',
      headerColor: '#9fb0d3',
      rowHoverBg: 'rgba(124, 158, 255, 0.06)',
      borderColor: 'rgba(124, 158, 255, 0.12)',
      cellPaddingBlock: 12,
    },
    Tabs: {
      itemColor: '#9fb0d3',
      itemSelectedColor: '#ffb347',
      itemHoverColor: '#ffb347',
      inkBarColor: '#ff7a1a',
    },
    Input: {
      colorBgContainer: 'rgba(8, 14, 28, 0.7)',
      activeBorderColor: '#ff7a1a',
      hoverBorderColor: 'rgba(255, 122, 26, 0.6)',
      activeShadow: '0 0 0 2px rgba(255, 122, 26, 0.15)',
    },
    InputNumber: {
      colorBgContainer: 'rgba(8, 14, 28, 0.7)',
      activeBorderColor: '#ff7a1a',
      hoverBorderColor: 'rgba(255, 122, 26, 0.6)',
    },
    Select: {
      colorBgContainer: 'rgba(8, 14, 28, 0.7)',
      colorBgElevated: '#16213c',
      optionSelectedBg: 'rgba(255, 122, 26, 0.16)',
      optionActiveBg: 'rgba(124, 158, 255, 0.1)',
    },
    Button: {
      defaultBg: 'rgba(124, 158, 255, 0.08)',
      defaultBorderColor: 'rgba(124, 158, 255, 0.24)',
      defaultColor: '#eaf1ff',
      primaryShadow: 'none',
    },
    Pagination: {
      itemBg: 'rgba(124, 158, 255, 0.06)',
    },
    Spin: {
      colorPrimary: '#ff7a1a',
    },
  },
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <ConfigProvider locale={zhCN} theme={themeConfig}>
        {/* message 的 top 读 CSS 变量 --msg-top：布局组件会把吸顶导航的高度 + 12px 写进去，避免提示挡住顶部菜单；无导航页面回退 8px */}
        <AntdApp message={{ top: 'var(--msg-top, 8px)' }}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AntdApp>
      </ConfigProvider>
    </Provider>
  </React.StrictMode>,
)
