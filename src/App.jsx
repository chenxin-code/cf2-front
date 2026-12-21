/*
 * 路由表：把“浏览器地址”和“要显示的页面组件”一一对应起来。
 *
 * 三类路由：
 * 1. 公开页面：/login 登录、/register 注册、/admin/login 管理员登录
 *    （已登录的用户 / 管理员再打开它们，会被守卫直接跳回首页 / 后台）
 * 2. 前台用户页面（需要普通用户登录）：外层包 <RequireUser> + <UserLayout>
 *    这里写的是“无路径的布局路由”：它本身不占地址，只负责包一层外壳，
 *    真正的页面地址写在里面的子路由 path 上，子页面会渲染到 <UserLayout> 的 <Outlet /> 里。
 * 3. 后台管理页面（需要管理员登录）：外层包 <RequireAdmin> + <AdminLayout>
 */
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAdmin, RequireAdminGuest, RequireGuest, RequireUser } from './layouts/RequireAuth'
import UserLayout from './layouts/UserLayout'
import AdminLayout from './layouts/AdminLayout'

// 认证相关页面
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import AdminLoginPage from './pages/auth/AdminLoginPage'
import PasswordPage from './pages/auth/PasswordPage'
import AvatarPage from './pages/auth/AvatarPage'

// 前台功能页面
import HomePage from './pages/HomePage'
import ChatPage from './pages/ChatPage'
import ShopPage from './pages/ShopPage'
import ZhanbuPage from './pages/ZhanbuPage'
import GuagualePage from './pages/GuagualePage'
import BaoxiangPage from './pages/BaoxiangPage'
import LunhuiPage from './pages/LunhuiPage'
import CdkeyPage from './pages/CdkeyPage'

// 后台管理页面
import DashboardPage from './pages/admin/DashboardPage'
import UsersPage from './pages/admin/UsersPage'
import DepotsPage from './pages/admin/DepotsPage'
import ZhanbuUsersPage from './pages/admin/ZhanbuUsersPage'
import GuagualeUsersPage from './pages/admin/GuagualeUsersPage'
import BaoxiangUsersPage from './pages/admin/BaoxiangUsersPage'
import LunhuiUsersPage from './pages/admin/LunhuiUsersPage'
import GoodsPage from './pages/admin/GoodsPage'
import AdminCdkeyPage from './pages/admin/CdkeyPage'
import RecordsPage from './pages/admin/RecordsPage'
import AdminChatPage from './pages/admin/AdminChatPage'
import NoticesPage from './pages/admin/NoticesPage'

export default function App() {
  return (
    <Routes>
      {/* ---------- 公开页面（已登录的话会被守卫直接跳走，不用再登录） ---------- */}
      <Route path="/login" element={<RequireGuest><LoginPage /></RequireGuest>} />
      <Route path="/register" element={<RequireGuest><RegisterPage /></RequireGuest>} />
      <Route path="/admin/login" element={<RequireAdminGuest><AdminLoginPage /></RequireAdminGuest>} />

      {/* ---------- 前台用户页面（需要登录） ---------- */}
      <Route
        element={
          <RequireUser>
            <UserLayout />
          </RequireUser>
        }
      >
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/zhanbu" element={<ZhanbuPage />} />
        <Route path="/guaguale" element={<GuagualePage />} />
        <Route path="/shengcaibaoxiang" element={<BaoxiangPage />} />
        <Route path="/lunhui" element={<LunhuiPage />} />
        <Route path="/cdkey" element={<CdkeyPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/account/password" element={<PasswordPage />} />
        <Route path="/account/avatar" element={<AvatarPage />} />
      </Route>

      {/* ---------- 后台管理页面（需要管理员登录） ---------- */}
      <Route
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route path="/admin" element={<DashboardPage />} />
        <Route path="/admin/users" element={<UsersPage />} />
        <Route path="/admin/depots" element={<DepotsPage />} />
        <Route path="/admin/zhanbu" element={<ZhanbuUsersPage />} />
        <Route path="/admin/guaguale" element={<GuagualeUsersPage />} />
        <Route path="/admin/baoxiang" element={<BaoxiangUsersPage />} />
        <Route path="/admin/lunhui" element={<LunhuiUsersPage />} />
        <Route path="/admin/goods" element={<GoodsPage />} />
        <Route path="/admin/cdkey" element={<AdminCdkeyPage />} />

        {/*
          各类流水记录共用同一个页面组件 RecordsPage，
          只是传入的 type 不同（去 constants/adminRecords.js 里查每种记录对应的配置）。
          key={type} 是为了让切换不同类型时组件彻底重新挂载，避免残留上一页的筛选条件和数据。
        */}
        <Route path="/admin/goods/buy" element={<RecordsPage key="goodsBuy" type="goodsBuy" />} />
        <Route path="/admin/zhanbu/goumai" element={<RecordsPage key="zhanbuGoumai" type="zhanbuGoumai" />} />
        <Route path="/admin/zhanbu/fanpai" element={<RecordsPage key="zhanbuFanpai" type="zhanbuFanpai" />} />
        <Route path="/admin/guaguale/chongzhi" element={<RecordsPage key="guagualeChongzhi" type="guagualeChongzhi" />} />
        <Route path="/admin/guaguale/guaka" element={<RecordsPage key="guagualeGuaka" type="guagualeGuaka" />} />
        <Route path="/admin/guaguale/duihuan" element={<RecordsPage key="guagualeDuihuan" type="guagualeDuihuan" />} />
        <Route path="/admin/baoxiang/goumai" element={<RecordsPage key="baoxiangGoumai" type="baoxiangGoumai" />} />
        <Route path="/admin/baoxiang/kaixiang" element={<RecordsPage key="baoxiangKaixiang" type="baoxiangKaixiang" />} />
        <Route path="/admin/lunhui/goumai" element={<RecordsPage key="lunhuiGoumai" type="lunhuiGoumai" />} />
        <Route path="/admin/lunhui/choujiang" element={<RecordsPage key="lunhuiChoujiang" type="lunhuiChoujiang" />} />
        <Route path="/admin/dianzan" element={<RecordsPage key="dianzan" type="dianzan" />} />
        <Route path="/admin/cdkey/records" element={<RecordsPage key="cdkeyGenerate" type="cdkeyGenerate" />} />
        <Route path="/admin/cdkey/redeem" element={<RecordsPage key="cdkeyRedeem" type="cdkeyRedeem" />} />

        <Route path="/admin/notices" element={<NoticesPage />} />
        <Route path="/admin/chat" element={<AdminChatPage />} />
      </Route>

      {/* 其他不认识的地址统一跳回首页 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
