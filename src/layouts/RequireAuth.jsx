/*
 * 路由守卫：进入页面前，先确认“有没有登录”。
 *
 * 需要登录的页面（RequireUser / RequireAdmin）：
 * 1. 页面刷新后 Redux 里的登录态是空的（内存数据会丢），
 *    所以先看 userLoaded / adminLoaded 是否为 true；
 *    不是的话调用 loadUser / loadAdmin 向后端 /auth/me 问一次“我是谁”。
 * 2. 在等待结果期间显示全屏加载动画。
 * 3. 确认没登录 → <Navigate> 重定向到登录页，并把当前地址记在 state.from 里，
 *    登录成功后可以跳回原来想去的页面。
 *
 * 反过来，不需要登录的页面（RequireGuest / RequireAdminGuest）：
 * 已登录的用户 / 管理员再打开登录、注册页，直接跳回首页 / 后台，不允许重新登录。
 */
import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { loadAdmin, loadUser } from '../store/authSlice'
import PageLoading from '../components/PageLoading'

/** 需要普通用户登录的页面外层包它 */
export function RequireUser({ children }) {
  const { user, userLoaded } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const location = useLocation()

  useEffect(() => {
    if (!userLoaded) {
      dispatch(loadUser())
    }
  }, [userLoaded, dispatch])

  if (!userLoaded) {
    return <PageLoading tip="正在确认登录状态..." />
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

/** 需要管理员登录的页面外层包它 */
export function RequireAdmin({ children }) {
  const { admin, adminLoaded } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const location = useLocation()

  useEffect(() => {
    if (!adminLoaded) {
      dispatch(loadAdmin())
    }
  }, [adminLoaded, dispatch])

  if (!adminLoaded) {
    return <PageLoading tip="正在确认管理员登录状态..." />
  }
  if (!admin) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }
  return children
}

/** 只需要未登录用户访问的页面（登录 / 注册）外层包它：已登录的直接回首页 */
export function RequireGuest({ children }) {
  const { user, userLoaded } = useSelector((state) => state.auth)
  const dispatch = useDispatch()

  useEffect(() => {
    if (!userLoaded) {
      dispatch(loadUser())
    }
  }, [userLoaded, dispatch])

  if (!userLoaded) {
    return <PageLoading tip="正在确认登录状态..." />
  }
  if (user) {
    return <Navigate to="/" replace />
  }
  return children
}

/** 后台登录页外层包它：管理员已登录就直接进后台，不用再登录一次 */
export function RequireAdminGuest({ children }) {
  const { admin, adminLoaded } = useSelector((state) => state.auth)
  const dispatch = useDispatch()

  useEffect(() => {
    if (!adminLoaded) {
      dispatch(loadAdmin())
    }
  }, [adminLoaded, dispatch])

  if (!adminLoaded) {
    return <PageLoading tip="正在确认登录状态..." />
  }
  if (admin) {
    return <Navigate to="/admin" replace />
  }
  return children
}
