/*
 * 登录页（普通用户）。
 *
 * 页面上做的事：
 * 1. 用户输入用户名、密码、图形验证码
 * 2. 点击“登录” → 调后端 /api/auth/login
 * 3. 成功后把后端返回的用户信息存进 Redux（dispatch(setUser)），然后跳到首页
 *    （如果用户是从某个受保护页面被拦过来的，就跳回原来那个页面）
 * 4. 失败时弹出错误提示（比如“验证码错误!”“用户名或密码错误!”），并自动换一张验证码
 */
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { setUser } from '../../store/authSlice'
import AuthLayout from './AuthLayout'
import CaptchaInput from '../../components/CaptchaInput'
import './AuthPages.less'

export default function LoginPage() {
  const [form] = Form.useForm()
  // capSeed 是验证码图片地址后面的时间戳；每次换验证码就更新它，让浏览器重新请求图片
  const [capSeed, setCapSeed] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)

  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { message } = App.useApp()

  // 已经登录的用户直接回首页，不用再看登录页
  if (user) {
    return <Navigate to="/" replace />
  }

  // 换一张验证码，同时清空已经输入的验证码内容
  const refreshCaptcha = () => {
    setCapSeed(Date.now())
    form.setFieldValue('yzm', '')
  }

  // 表单校验通过后执行：values 就是 { username, password, yzm }
  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const res = await api.login(values)
      message.success(res.message)
      dispatch(setUser(res.data)) // 把用户信息写入 Redux，顶部导航立刻显示用户名和 QB
      // 从被拦截的页面跳过来时 location.state.from 里有原地址，登录后跳回去；否则回首页
      const from = location.state?.from?.pathname || '/'
      navigate(from, { replace: true })
    } catch (error) {
      message.error(error.message)
      refreshCaptcha() // 验证码用一次就作废了，失败后必须换新的
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="欢迎回来" subtitle="登录你的火线基地账号，继续领取 QB 和补给">
      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        // 从注册页跳回来时带上刚注册的用户名，直接帮用户填好
        initialValues={{ username: location.state?.username || '' }}
        onFinish={handleFinish}
      >
        <Form.Item
          name="username"
          rules={[{ required: true, whitespace: true, message: '请输入用户名' }]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="用户名"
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
          登 录
        </Button>
      </Form>

      <div className="auth-switch">
        还没有账号？<Link to="/register">立即注册</Link>
      </div>

      <div className="auth-links">
        <span className="auth-tip">
          <SafetyCertificateOutlined /> 验证码看不清可以点图片换一张
        </span>
        <Link to="/admin/login">管理员入口 &gt;</Link>
      </div>
    </AuthLayout>
  )
}
