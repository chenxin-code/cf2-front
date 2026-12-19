/*
 * 修改密码页（需要登录，嵌在 UserLayout 里）。
 *
 * 需要填：当前密码、新密码、确认新密码、验证码。
 * 规则：新密码 6~16 位，不能和旧密码相同，两次新密码要一致。
 * 修改成功后后端会让当前登录失效，所以前端要清空 Redux 里的用户信息并跳到登录页重新登录。
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import { KeyOutlined, LockOutlined } from '@ant-design/icons'
import { api } from '../../api'
import { clearUser } from '../../store/authSlice'
import PageHeader from '../../components/PageHeader'
import CaptchaInput from '../../components/CaptchaInput'
import './AuthPages.less'

export default function PasswordPage() {
  const [form] = Form.useForm()
  const [capSeed, setCapSeed] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)

  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { message } = App.useApp()

  const refreshCaptcha = () => {
    setCapSeed(Date.now())
    form.setFieldValue('yzm', '')
  }

  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const res = await api.updatePassword(values)
      message.success(res.message)
      // 后端已把当前用户踢下线，这里同步清掉前端登录态，再去登录页
      dispatch(clearUser())
      navigate('/login', { replace: true })
    } catch (error) {
      message.error(error.message)
      refreshCaptcha()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-wrap">
      <PageHeader
        icon={<KeyOutlined />}
        title="修改密码"
        subtitle="为了账号安全，修改成功后需要重新登录"
      />

      <div className="account-panel">
        <Form
          form={form}
          layout="vertical"
          size="large"
          requiredMark={false}
          onFinish={handleFinish}
          className="account-form"
        >
          <Form.Item
            name="password0"
            rules={[{ required: true, whitespace: true, message: '请输入当前密码' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="当前密码"
              maxLength={16}
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item
            name="password1"
            dependencies={['password0']}
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 6, max: 16, message: '密码长度为 6~16 位' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (value && value === getFieldValue('password0')) {
                    return Promise.reject(new Error('新密码不能与当前密码相同'))
                  }
                  return Promise.resolve()
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="新密码（6~16 位）"
              maxLength={16}
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item
            name="password2"
            dependencies={['password1']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password1') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次输入的新密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="确认新密码"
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

          <Button type="primary" htmlType="submit" block loading={submitting}>
            确认修改
          </Button>
        </Form>
      </div>
    </div>
  )
}
