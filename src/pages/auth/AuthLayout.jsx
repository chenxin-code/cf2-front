/*
 * 登录 / 注册 / 管理员登录 三个页面共用的外壳。
 * 左边是品牌宣传区，右边是表单区域（children）。
 * 手机上自动变成上下排列，并隐藏品牌区的详细介绍。
 */
import {
  CommentOutlined,
  ShopOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import QbIcon from '../../components/QbIcon'
import './AuthLayout.less'

export default function AuthLayout({ badge, title, subtitle, children }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* 左侧品牌区 */}
        <aside className="auth-brand">
          <div className="auth-brand-top">
            <img src="/images/logo.svg" alt="logo" />
            <span>CF 火线基地</span>
          </div>
          <h2>
            重装上阵
            <br />
            焕新火线补给站
          </h2>
          <p className="auth-brand-desc">
            老项目功能一个不少，界面彻底焕新：商城、占卜翻牌、刮刮乐、生财宝箱、轮回抽奖、聊天室一网打尽。
          </p>
          <ul className="auth-features">
            <li>
              <QbIcon />
              <span>
                点赞领 <QbIcon className="auth-feature-coin" />，首赞必得 100 QB
              </span>
            </li>
            <li>
              <ShopOutlined />
              <span>游戏商城：QB / CF点 双货币购买</span>
            </li>
            <li>
              <TrophyOutlined />
              <span>占卜翻牌 · 刮刮乐 · 生财宝箱 · 轮回抽奖</span>
            </li>
            <li>
              <CommentOutlined />
              <span>聊天室与站长同屏互动</span>
            </li>
          </ul>
          <div className="auth-brand-foot">前后端分离练手项目 · React + Spring Boot</div>
        </aside>

        {/* 右侧表单区 */}
        <section className="auth-form-area">
          {badge ? <span className="auth-badge">{badge}</span> : null}
          <h1>{title}</h1>
          {subtitle ? <p className="auth-sub">{subtitle}</p> : null}
          {children}
        </section>
      </div>
    </div>
  )
}
