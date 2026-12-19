import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite 配置文件（相当于 webpack 的配置）
// 这里主要做两件事：
// 1. 启用 React 插件：让 .jsx 文件能被识别、编译，并支持热更新（改代码浏览器自动刷新）
// 2. 配置开发服务器：前端跑在 5173 端口，所有 /api 开头的请求代理到 Java 后端 8081 端口
//    （这样浏览器看来前后端是同一个地址，Cookie 登录态才能正常携带）
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8081',
        changeOrigin: true,
      },
    },
  },
})
