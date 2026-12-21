/*
 * 注册页（普通用户）。
 *
 * 注册规则（和后端一致）：
 *   - 用户名 2~40 个字符，不能包含敏感词
 *   - 密码 6~16 位，两次输入必须一致
 *   - 需要填写图形验证码
 * 另外提供一个“检查用户名”按钮：注册前可以先问后端这个用户名有没有被别人占用。
 * 注册成功后不会自动登录，而是跳到登录页，并把用户名带过去帮用户填好。
 */
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { api } from '../../api'
import AuthLayout from './AuthLayout'
import CaptchaInput from '../../components/CaptchaInput'
import './AuthPages.less'

export default function RegisterPage() {
  const [form] = Form.useForm()
  const [capSeed, setCapSeed] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(false)
  // 检查用户名的结果：null 表示还没检查；{ ok: true/false, message: '提示文字' }
  const [checkResult, setCheckResult] = useState(null)

  const user = useSelector((state) => state.auth.user)
  const navigate = useNavigate()
  const { message } = App.useApp()

  if (user) {
    return <Navigate to="/" replace />
  }

  const refreshCaptcha = () => {
    setCapSeed(Date.now())
    form.setFieldValue('yzm', '')
  }

  // 点击“检查用户名”按钮（或按回车）时触发
  const handleCheckUsername = async (value) => {
    const name = (value || '').trim()
    if (!name) {
      setCheckResult({ ok: false, message: '请先输入用户名' })
      return
    }
    if (name.length < 2 || name.length > 40) {
      setCheckResult({ ok: false, message: '用户名长度违规！' })
      return
    }
    setChecking(true)
    try {
      const res = await api.checkUsername(name)
      // 后端返回 { available: true/false, message: "提示文字" }
      setCheckResult({ ok: !!res.data.available, message: res.data.message })
    } catch (error) {
      setCheckResult({ ok: false, message: error.message })
    } finally {
      setChecking(false)
    }
  }

  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const res = await api.register(values)
      message.success(res.message)
      // 注册成功：跳到登录页，并把用户名带过去直接填好
      navigate('/login', { replace: true, state: { username: values.username } })
    } catch (error) {
      message.error(error.message)
      refreshCaptcha()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="注册新兵" subtitle="创建你的账号，加入火线基地">
      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        onFinish={handleFinish}
        // 用户名一改动，之前的“检查用户名”结果就作废了，需要重新检查
        onValuesChange={(changed) => {
          if (changed.username !== undefined) setCheckResult(null)
        }}
      >
        <Form.Item
          name="username"
          rules={[
            { required: true, whitespace: true, message: '请输入用户名' },
            { min: 2, max: 40, message: '用户名长度为 2~40 个字符' },
          ]}
        >
          <Input.Search
            prefix={<UserOutlined />}
            placeholder="用户名（2~40 位）"
            maxLength={40}
            autoComplete="off"
            enterButton="检查用户名"
            loading={checking}
            onSearch={handleCheckUsername}
          />
        </Form.Item>
        {checkResult ? (
          <div className={`auth-check-result ${checkResult.ok ? 'is-ok' : 'is-err'}`}>
            {checkResult.message}
          </div>
        ) : null}

        <Form.Item
          name="password1"
          rules={[
            { required: true, message: '请输入密码' },
            { min: 6, max: 16, message: '密码长度为 6~16 位' },
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="密码（6~16 位）"
            maxLength={16}
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          name="password2"
          dependencies={['password1']}
          rules={[
            { required: true, message: '请再次输入密码' },
            // 自定义校验：拿确认密码和上面输入的密码比较
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password1') === value) {
                  return Promise.resolve()
                }
                return Promise.reject(new Error('两次输入的密码不一致'))
              },
            }),
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="确认密码"
            maxLength={16}
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          name="yzm"
          rules={[{ required: true, message: '请输入验证码' }]}
        >
          <CaptchaInput seed={capSeed} onRefresh={refreshCaptcha} />
        </Form.Item>

        <Button type="primary" htmlType="submit" block loading={submitting} className="auth-submit">
          注 册
        </Button>
      </Form>

      <div className="auth-switch">
        已经有账号了？<Link to="/login">直接登录</Link>
      </div>

      <div className="auth-links">
        <span className="auth-tip">注册即送初始仓库、占卜、刮刮乐、宝箱、轮回抽奖数据</span>
        <Link to="/admin/login">管理员入口 &gt;</Link>
      </div>
    </AuthLayout>
  )
}
