/*
 * 用户头像组件。
 * 数据库里的 head 字段可能是老路径 /Statics/head/moren.png，
 * 统一交给 resolveAvatar 翻译成新前端可访问的地址。
 *
 * 用法：<UserAvatar head={user.head} size={40} />
 */
import { resolveAvatar } from '../utils/format'
import './UserAvatar.less'

export default function UserAvatar({ head, size = 40, className = '', alt = '头像', loading }) {
  return (
    <img
      className={`user-avatar ${className}`}
      src={resolveAvatar(head)}
      alt={alt}
      width={size}
      height={size}
      loading={loading}
      style={{ width: size, height: size }}
    />
  )
}
