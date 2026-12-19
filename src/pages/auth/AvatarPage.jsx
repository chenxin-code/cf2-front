/*
 * 设置头像页（需要登录，嵌在 UserLayout 里）。
 *
 * 交互：
 * 1. 展示当前头像（来自 Redux 里的 user.head）
 * 2. 点击按钮选择本地图片 → 前端先检查格式（jpg / jpeg / png / gif）和大小（不超过 3MB）
 * 3. 调后端 /api/auth/avatar 上传，后端会裁剪成 100×100 的缩略图并返回新头像地址
 * 4. 把新头像地址更新到 Redux（dispatch(patchUser)），顶部导航和本页预览立刻更新
 */
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Upload } from 'antd'
import { CameraOutlined, UploadOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { patchUser } from '../../store/authSlice'
import PageHeader from '../../components/PageHeader'
import UserAvatar from '../../components/UserAvatar'
import './AuthPages.less'

export default function AvatarPage() {
  const [uploading, setUploading] = useState(false)
  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const { message } = App.useApp()

  // antd Upload 的 beforeUpload：返回 false 表示“不要自己上传”，由我们手动调接口
  const handleBeforeUpload = async (file) => {
    // 1. 检查文件格式（看文件名后缀，和后端规则一致）
    const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
    if (!['jpg', 'jpeg', 'gif', 'png'].includes(ext)) {
      message.error('头像只支持 jpg / gif / png 格式')
      return Upload.LIST_IGNORE
    }
    // 2. 检查文件大小，后端限制 3MB
    if (file.size > 3 * 1024 * 1024) {
      message.error('头像文件不能超过 3MB')
      return Upload.LIST_IGNORE
    }

    // 3. 调上传接口
    setUploading(true)
    try {
      const res = await api.uploadAvatar(file)
      message.success(res.message)
      // res.data = { head: '/api/files/head/xxx.png' }，更新到 Redux
      dispatch(patchUser({ head: res.data.head }))
    } catch (error) {
      message.error(error.message)
    } finally {
      setUploading(false)
    }
    return false
  }

  return (
    <div className="page-wrap">
      <PageHeader
        icon={<CameraOutlined />}
        title="设置头像"
        subtitle="支持 jpg / gif / png 格式，大小不超过 3MB，会自动裁剪成正方形"
      />

      <div className="account-panel avatar-panel">
        <div className="avatar-preview">
          <UserAvatar head={user?.head} size={120} alt="我的头像" />
        </div>
        <div className="avatar-username">{user?.username}</div>
        <div className="avatar-tip">当前头像会显示在导航栏、聊天室和排行榜里</div>

        {/* Upload 包一层按钮：选择文件后触发 beforeUpload，不展示上传列表 */}
        <Upload
          accept=".jpg,.jpeg,.gif,.png,image/jpeg,image/png,image/gif"
          showUploadList={false}
          beforeUpload={handleBeforeUpload}
        >
          <Button type="primary" size="large" icon={<UploadOutlined />} loading={uploading}>
            {uploading ? '上传中...' : '选择新头像并上传'}
          </Button>
        </Upload>
      </div>
    </div>
  )
}
