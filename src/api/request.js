/*
 * axios 统一封装。
 *
 * 后端所有接口都返回同一种结构：{ code, message, data }
 *   code = 0    成功
 *   code = 1    业务失败（比如“你的QB不足”），message 是给用户看的提示
 *   code = 401  没有登录 / 被踢下线
 *   code = 500  服务器异常
 *
 * 这里在“响应拦截器”里统一处理：
 *   1. code === 0   → 把整个 Result 返回给页面（页面用 res.message 弹提示、用 res.data 拿数据）
 *   2. code !== 0   → 抛出一个 Error(message)，页面 catch 后用 message.error 弹提示
 *   3. code === 401 → 自动跳回登录页（在后台页面就跳 /admin/login）
 * 这样各个页面就不用每次都写 if (code === 0) 的判断了。
 */
import axios from 'axios'

const request = axios.create({
  // 所有接口都以 /api 开头；开发环境 Vite 会把 /api 代理到 http://127.0.0.1:8081
  baseURL: '/api',
  timeout: 15000,
  // 让浏览器自动带上 Cookie（JSESSIONID），后端靠它识别“你是谁”
  withCredentials: true,
})

// 响应拦截器：对后端返回的结果做统一加工
request.interceptors.response.use(
  (response) => {
    const res = response.data

    // 如果返回的不是统一结构，原样返回
    if (res === null || typeof res !== 'object' || res.code === undefined) {
      return res
    }

    // 未登录：跳转到对应的登录页（登录 / 注册 / 后台登录页自己会处理 401，不跳，避免死循环）
    if (res.code === 401) {
      const pathname = window.location.pathname
      const isAdminPage = pathname.startsWith('/admin')
      const loginPath = isAdminPage ? '/admin/login' : '/login'
      const isGuestPage = pathname === '/login' || pathname === '/register' || pathname === '/admin/login'
      if (!isGuestPage) {
        window.location.href = loginPath
      }
      return Promise.reject(new Error(res.message || '你还没有登录!'))
    }

    // 业务失败：抛出错误，把后端的提示语交给页面去弹窗
    if (res.code !== 0) {
      return Promise.reject(new Error(res.message || '操作失败，请重试'))
    }

    // 成功：返回整个 Result，页面可以同时拿到 message 和 data
    return res
  },
  (error) => {
    // HTTP 层就出错了（后端没启动、断网、超时等）
    const msg = error?.response?.data?.message || '网络异常，请检查后端服务是否已启动'
    return Promise.reject(new Error(msg))
  }
)

export default request
