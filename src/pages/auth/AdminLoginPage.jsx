/*
 * 管理员登录页：进入后台管理系统的入口。
 *
 * 后台只有站长一个人使用，所以不需要账号，只要输入密码即可：
 *   - 调用的是 /api/admin/login，body 只有 { password }
 *   - 成功后把管理员信息存进 Redux 的 admin（dispatch(setAdmin)），跳到 /admin 控制台
 * 管理员和普通用户的登录态是分开保存的（后端 session 里是两个不同的 key），
 * 同一个浏览器可以同时登录前台用户和后台管理员。
 */
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { setAdmin } from '../../store/authSlice'
import AuthLayout from './AuthLayout'
import './AuthPages.less'

export default function AdminLoginPage() {
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const admin = useSelector((state) => state.auth.admin)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { message } = App.useApp()

  if (admin) {
    return <Navigate to="/admin" replace />
  }

  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const res = await api.adminLogin(values)
      message.success(res.message)
      dispatch(setAdmin(res.data)) // data = { name: '站长' }
      const from = location.state?.from?.pathname || '/admin'
      navigate(from, { replace: true })
    } catch (error) {
      message.error(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout badge="后台管理入口" title="管理员登录" subtitle="仅限站长使用，管理用户、商品与活动记录">
      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        onFinish={handleFinish}
      >
        <Form.Item
          name="password"
          rules={[{ required: true, whitespace: true, message: '请输入密码' }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="密码"
            maxLength={16}
            autoComplete="current-password"
          />
        </Form.Item>

        <Button type="primary" htmlType="submit" block loading={submitting} className="auth-submit">
          登录后台
        </Button>
      </Form>

      <div className="auth-switch">
        不是管理员？<Link to="/login">返回用户登录</Link>
      </div>

      <div className="auth-links">
        <span className="auth-tip">后台登录与普通用户登录相互独立</span>
        <Link to="/">回到前台首页 &gt;</Link>
      </div>
    </AuthLayout>
  )
}
