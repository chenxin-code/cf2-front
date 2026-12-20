/*
 * 后台 - 生成 CDKEY 页。
 *
 * 功能：
 * 1. 选择面额：100 ~ 1000QB（100 的整数倍，共 10 档）
 * 2. 点“生成 CDKEY” → 先弹窗确认 → 调接口生成
 * 3. 生成成功后后端会自动以站长身份把 CDKEY 发到聊天室；页面下方会显示刚生成的 CDKEY，方便复制
 *
 * 生成记录 / 兑换记录在左侧菜单“CDKEY管理”里查看（复用通用记录页 RecordsPage）。
 */
import { useState } from 'react'
import { App, Button } from 'antd'
import {
  CheckCircleFilled,
  CopyOutlined,
  KeyOutlined,
} from '@ant-design/icons'
import { api } from '../../api'
import QbIcon from '../../components/QbIcon'
import './AdminPages.less'
import './CdkeyPage.less'

// 可选面额：100 ~ 1000QB，100 的整数倍
const QB_OPTIONS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]

export default function AdminCdkeyPage() {
  const [qb, setQb] = useState(100) // 当前选中的面额
  const [generating, setGenerating] = useState(false)
  const [latest, setLatest] = useState(null) // 最近一次生成的 CDKEY { id, cdkey, qb, generatetime }
  const { message, modal } = App.useApp()

  // 生成 CDKEY：先确认（生成后所有人都会在聊天室看到），确认后再调接口
  const handleGenerate = () => {
    modal.confirm({
      title: `确定要生成一枚 ${qb}QB 的 CDKEY 吗？`,
      content: '生成后会自动以站长身份发送到聊天室，所有玩家都能看到，先到先得。',
      okText: '确认生成',
      cancelText: '再想想',
      onOk: async () => {
        setGenerating(true)
        try {
          const res = await api.adminGenerateCdkey(qb)
          setLatest(res.data)
          message.success(res.message)
        } catch (error) {
          message.error(error.message)
        } finally {
          setGenerating(false)
        }
      },
    })
  }

  // 复制刚生成的 CDKEY 到剪贴板（localhost / HTTPS 用 clipboard API，普通 HTTP 访问时退回 execCommand）
  const handleCopy = async () => {
    if (!latest) return
    const text = latest.cdkey
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const input = document.createElement('textarea')
        input.value = text
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(input)
        if (!ok) throw new Error('copy failed')
      }
      message.success('已复制 CDKEY')
    } catch (error) {
      message.error('复制失败，请手动选择复制')
    }
  }

  return (
    <div className="admin-page">
      <section className="admin-table-panel cd-admin-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">生成CDKEY</h2>
            <p className="admin-table-desc">
              选择面额生成 CDKEY · 生成后自动以站长身份发到聊天室 · 每枚 CDKEY 只能兑换一次
            </p>
          </div>
        </div>

        <div className="cd-admin-label">选择面额（100~1000QB，100 的整数倍）</div>
        <div className="cd-admin-values" role="radiogroup" aria-label="CDKEY 面额">
          {QB_OPTIONS.map((value) => {
            const active = value === qb
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                className={`cd-admin-value ${active ? 'is-active' : ''}`}
                disabled={generating}
                onClick={() => setQb(value)}
              >
                <span className="cd-admin-value-num num">{value}</span>
                <span className="cd-admin-value-unit">QB</span>
                {active ? <span className="cd-admin-value-check">已选</span> : null}
              </button>
            )
          })}
        </div>

        <div className="cd-admin-generate">
          <div className="cd-admin-generate-info">
            将生成 <b className="num">{qb}</b> QB 面额的 CDKEY，并自动发送到聊天室
          </div>
          <Button
            type="primary"
            size="large"
            icon={<KeyOutlined />}
            loading={generating}
            onClick={handleGenerate}
            className="cd-admin-generate-btn"
          >
            生成 CDKEY
          </Button>
        </div>
      </section>

      {/* 最近一次生成的结果：显示 CDKEY 方便复制 */}
      {latest ? (
        <section className="cd-admin-result">
          <div className="cd-admin-result-icon">
            <CheckCircleFilled />
          </div>
          <div className="cd-admin-result-body">
            <div className="cd-admin-result-title">最新生成的 CDKEY</div>
            <div className="cd-admin-result-key-row">
              <span className="cd-admin-result-key num">{latest.cdkey}</span>
              <Button icon={<CopyOutlined />} onClick={handleCopy}>
                复制
              </Button>
            </div>
            <div className="cd-admin-result-meta">
              <span className="cd-admin-result-chip">
                <QbIcon /> <b className="num">{latest.qb}</b> QB
              </span>
              <span>已以站长身份发送到聊天室 · 先到先得，手慢无</span>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
