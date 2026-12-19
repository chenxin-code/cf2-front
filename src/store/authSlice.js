/*
 * 登录状态管理（Redux Toolkit 的 slice）。
 *
 * 为什么要放进 Redux？
 * 用户信息和登录状态很多页面都要用（顶部导航、守卫、聊天室、个人中心……），
 * 放在全局 store 里，任何组件都能用 useSelector 读到，不用一层层传 props。
 *
 * 这里同时管理两类身份：
 *   user  —— 普通前台用户（对应后端 session 里的 ok）
 *   admin —— 后台管理员（对应后端 session 里的 yes）
 *
 * 几个字段的含义：
 *   user        null 表示未登录，有值表示已登录的用户对象
 *   userLoaded  false 表示还没向后端确认过登录态（页面刷新后需要问一次 /auth/me）
 *   admin / adminLoaded 同理
 */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../api'

/** 页面刷新后恢复用户登录态：问后端“我是谁” */
export const loadUser = createAsyncThunk('auth/loadUser', async (_, { rejectWithValue }) => {
  try {
    const res = await api.getMe()
    return res.data
  } catch (error) {
    // 401 等任何失败都视为“未登录”
    return rejectWithValue(error.message)
  }
})

/** 页面刷新后恢复管理员登录态 */
export const loadAdmin = createAsyncThunk('auth/loadAdmin', async (_, { rejectWithValue }) => {
  try {
    const res = await api.adminMe()
    return res.data
  } catch (error) {
    return rejectWithValue(error.message)
  }
})

/** 注销普通用户：先通知后端清 session，再清前端状态 */
export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  try {
    await api.logout()
  } catch (error) {
    // 即使后端注销失败（比如已经掉线），前端也照样清掉本地状态
  }
  return null
})

/** 注销管理员 */
export const logoutAdmin = createAsyncThunk('auth/logoutAdmin', async () => {
  try {
    await api.adminLogout()
  } catch (error) {
    // 同上
  }
  return null
})

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null, // 当前登录的普通用户
    userLoaded: false, // 是否已经向后端确认过用户登录态
    admin: null, // 当前登录的管理员
    adminLoaded: false, // 是否已经向后端确认过管理员登录态
  },
  reducers: {
    /** 登录成功后直接写入用户信息（同时标记“已确认”，避免守卫再去请求一次） */
    setUser(state, action) {
      state.user = action.data ? action.data : action.payload
      state.userLoaded = true
    },
    /** 局部更新用户字段，例如点赞后更新 qb、上传头像后更新 head */
    patchUser(state, action) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload }
      }
    },
    /** 清空用户登录态 */
    clearUser(state) {
      state.user = null
      state.userLoaded = true
    },
    /** 管理员登录成功 */
    setAdmin(state, action) {
      state.admin = action.data ? action.data : action.payload
      state.adminLoaded = true
    },
    /** 清空管理员登录态 */
    clearAdmin(state) {
      state.admin = null
      state.adminLoaded = true
    },
  },
  extraReducers: (builder) => {
    // 恢复用户登录态
    builder.addCase(loadUser.fulfilled, (state, action) => {
      state.user = action.payload
      state.userLoaded = true
    })
    builder.addCase(loadUser.rejected, (state) => {
      state.user = null
      state.userLoaded = true
    })
    // 注销用户
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.user = null
      state.userLoaded = true
    })
    // 恢复管理员登录态
    builder.addCase(loadAdmin.fulfilled, (state, action) => {
      state.admin = action.payload
      state.adminLoaded = true
    })
    builder.addCase(loadAdmin.rejected, (state) => {
      state.admin = null
      state.adminLoaded = true
    })
    // 注销管理员
    builder.addCase(logoutAdmin.fulfilled, (state) => {
      state.admin = null
      state.adminLoaded = true
    })
  },
})

export const {
  setUser,
  patchUser,
  clearUser,
  setAdmin,
  clearAdmin,
} = authSlice.actions

export default authSlice.reducer
