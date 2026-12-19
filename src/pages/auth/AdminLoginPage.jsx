/*
 * 管理员登录页：进入后台管理系统的入口。
 *
 * 和普通用户登录流程几乎一样，区别是：
 *   - 账号字段叫 managername（管理员账号，老项目的站长是 cx）
 *   - 调用的是 /api/admin/login
 *   - 成功后把管理员信息存进 Redux 的 admin（dispatch(setAdmin)），跳到 /admin 控制台
 * 管理员和普通用户的登录态是分开保存的（后端 session 里是两个不同的 key），
 * 同一个浏览器可以同时登录前台用户和后台管理员。
 */
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { setAdmin } from '../../store/authSlice'
import AuthLayout from './AuthLayout'
import CaptchaInput from '../../components/CaptchaInput'
import './AuthPages.less'

export default function AdminLoginPage() {
  const [form] = Form.useForm()
  const [capSeed, setCapSeed] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)

  const admin = useSelector((state) => state.auth.admin)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { message } = App.useApp()

  if (admin) {
    return <Navigate to="/admin" replace />
  }

  const refreshCaptcha = () => {
    setCapSeed(Date.now())
    form.setFieldValue('yzm', '')
  }

  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const res = await api.adminLogin(values)
      message.success(res.message)
      dispatch(setAdmin(res.data)) // data = { managerid, managername }
      const from = location.state?.from?.pathname || '/admin'
      navigate(from, { replace: true })
    } catch (error) {
      message.error(error.message)
      refreshCaptcha()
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
          name="managername"
          rules={[{ required: true, whitespace: true, message: '请输入管理员账号' }]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="管理员账号"
            maxLength={40}
            autoComplete="username"
          />
        </Form.Item>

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

        <Form.Item
          name="yzm"
          rules={[{ required: true, message: '请输入验证码' }]}
        >
          <CaptchaInput seed={capSeed} onRefresh={refreshCaptcha} />
        </Form.Item>

        <Button type="primary" htmlType="submit" block loading={submitting} className="auth-submit">
          登录后台
        </Button>
      </Form>

      <div className="auth-switch">
        不是管理员？<Link to="/login">返回用户登录</Link>
      </div>

      <div className="auth-links">
        <span className="auth-tip">管理员账号与普通用户账号相互独立</span>
        <Link to="/">回到前台首页 &gt;</Link>
      </div>
    </AuthLayout>
  )
}
