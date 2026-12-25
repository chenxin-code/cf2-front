import { useEffect } from 'react'

/*
 * 让 antd 的 message 消息提示显示在吸顶导航的下方，避免挡住顶部菜单。
 * 把「导航高度 + 12px」写进 CSS 变量 --msg-top（main.jsx 里的 <AntdApp message> 会读取它），
 * 并用 ResizeObserver 跟随窗口变窄时导航换行导致的高度变化；
 * 离开布局（比如退出登录跳到登录页）时删掉变量，恢复到 antd 默认的 8px。
 */
export default function useMessageTop(headerRef, gap = 12) {
  useEffect(() => {
    const el = headerRef.current
    if (!el) return undefined
    const root = document.documentElement
    const sync = () => {
      root.style.setProperty('--msg-top', `${el.offsetHeight + gap}px`)
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--msg-top')
    }
  }, [headerRef, gap])
}
