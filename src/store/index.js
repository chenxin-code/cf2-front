/*
 * Redux 全局状态仓库（整个应用只有一个 store）。
 *
 * configureStore 来自 Redux Toolkit，它会自动帮我们：
 *   - 合并各个 slice 的 reducer
 *   - 配置好 Redux DevTools 调试工具
 *   - 加上一些开发期的“写错状态就报错”的检查
 *
 * 目前只有 auth（登录态）一个模块，以后要加别的模块，
 * 在 reducer 对象里继续加 key 就行。
 */
import { configureStore } from '@reduxjs/toolkit'
import authReducer from './authSlice'

const store = configureStore({
  reducer: {
    auth: authReducer,
  },
})

export default store
