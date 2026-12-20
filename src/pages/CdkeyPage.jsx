/*
 * CDKEY 兑换页（需要登录，嵌在 UserLayout 里）。
 *
 * 玩法流程：
 * 1. 站长在后台生成 CDKEY 后，会自动以站长身份发到聊天室，先到先得，手慢无
 * 2. 用户在本页输入 CDKEY 和图形验证码，点击“立即兑换”
 * 3. 后端校验通过后：这枚 CDKEY 标记为已兑换（一枚只能兑换一次），QB 立即到账，
 *    同时自动以站长身份在聊天室通知兑换结果
 * 4. 兑换成功后把 Redux 里的 QB 余额同步成后端返回的最新值，顶部导航和资产条会立刻更新
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { App, Button, Form, Input } from 'antd'
import {
  CheckCircleFilled,
  CommentOutlined,
  GiftOutlined,
  KeyOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { api } from '../api'
import { patchUser } from '../store/authSlice'
import { toNumber } from '../utils/format'
import PageHeader from '../components/PageHeader'
import NoticeBanner from '../components/NoticeBanner'
import AssetBar from '../components/AssetBar'
import CaptchaInput from '../components/CaptchaInput'
import './CdkeyPage.less'

export default function CdkeyPage() {
  const [form] = Form.useForm()
  // capSeed 是验证码图片地址后面的时间戳；每次换验证码就更新它，让浏览器重新请求新图片
  const [capSeed, setCapSeed] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)
  // 最近一次兑换成功的结果 { cdkey, qb, myQb, leijiQb, redeemtime }
  const [result, setResult] = useState(null)

  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { message } = App.useApp()

  // 换一张验证码，同时清空已经输入的验证码内容
  const refreshCaptcha = () => {
    setCapSeed(Date.now())
    form.setFieldValue('yzm', '')
  }

  // 表单校验通过后执行：values 就是 { cdkey, yzm }
  const handleFinish = async (values) => {
    setSubmitting(true)
    setResult(null)
    try {
      const res = await api.redeemCdkey(values)
      message.success(res.message)
      setResult(res.data)
      // 把最新余额和累计获得写回 Redux，顶部导航的 QB 数字和本页资产条会立刻更新
      dispatch(patchUser({ qb: res.data.myQb, leijihuode_qb: res.data.leijiQb }))
      form.resetFields() // 清空 CDKEY 和验证码输入框
      refreshCaptcha()
    } catch (error) {
      // 例如“验证码错误!”“CDKEY不存在”“手慢了！这枚CDKEY已经被兑换过了!”
      message.error(error.message)
      // 验证码用一次就作废了，失败后必须换新的（CDKEY 输入内容保留，方便改了再提交）
      refreshCaptcha()
    } finally {
      setSubmitting(false)
    }
  }

  const assetItems = [
    { label: '我的QB', value: toNumber(user?.qb), unit: 'QB', tone: 'qb' },
    { label: '累计获得QB', value: toNumber(user?.leijihuode_qb), unit: 'QB', tone: 'gold' },
  ]

  return (
    <div className="page-wrap cd-page">
      <PageHeader
        icon={<KeyOutlined />}
        title="CDKEY兑换"
        subtitle="凭站长在聊天室发放的 CDKEY 兑换 QB · 每枚只能兑换一次，先到先得，手慢无"
        extra={
          <Button icon={<CommentOutlined />} onClick={() => navigate('/chat')}>
            去聊天室
          </Button>
        }
      />

      <NoticeBanner
        title="兑换说明"
        content="① 站长会在聊天室发放 CDKEY，先到先得，手慢无 ② 每枚 CDKEY 只能兑换一次，兑换时需要输入图形验证码 ③ 兑换成功后 QB 立即到账，并由站长在聊天室通知兑换结果"
      />

      <AssetBar items={assetItems} />

      <section className="cd-stage">
        <div className="cd-stage-head">
          <h2 className="cd-section-title">输入CDKEY兑换QB</h2>
          <p className="cd-stage-sub">CDKEY 格式为 XXXX-XXXX-XXXX-XXXX，输入后请尽快提交，手慢无！</p>
        </div>

        <Form
          form={form}
          layout="vertical"
          size="large"
          requiredMark={false}
          onFinish={handleFinish}
          className="cd-form"
        >
          <Form.Item
            name="cdkey"
            rules={[{ required: true, whitespace: true, message: '请输入 CDKEY' }]}
          >
            <Input
              className="cd-key-input"
              prefix={<KeyOutlined />}
              placeholder="请输入 CDKEY（XXXX-XXXX-XXXX-XXXX）"
              maxLength={24}
              autoComplete="off"
              spellCheck={false}
            />
          </Form.Item>

          <Form.Item name="yzm" rules={[{ required: true, message: '请输入验证码' }]}>
            <CaptchaInput seed={capSeed} onRefresh={refreshCaptcha} />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={submitting}
            icon={<GiftOutlined />}
            className="cd-submit"
          >
            立即兑换
          </Button>
        </Form>

        {/* 本次兑换成功的结果 */}
        {result ? (
          <div className="cd-result">
            <div className="cd-result-icon">
              <CheckCircleFilled />
            </div>
            <div className="cd-result-body">
              <div className="cd-result-title">兑换成功！</div>
              <div className="cd-result-text">
                获得{' '}
                <b className="num cd-result-gain">
                  +{result.qb}
                  <em>QB</em>
                </b>
                ，当前余额{' '}
                <b className="num cd-result-balance">
                  {result.myQb}
                  <em>QB</em>
                </b>
              </div>
              <div className="cd-result-meta">
                <span className="cd-result-key num">{result.cdkey}</span>
                <span className="cd-result-note">
                  <SafetyCertificateOutlined /> 兑换结果已由站长在聊天室通知
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
