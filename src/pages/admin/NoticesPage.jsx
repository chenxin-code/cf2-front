/*
 * 后台 - 公告设置页。
 *
 * cf2_notice 表固定有 8 行公告，每行一个 noticeid：
 *   1 首页公告、2 占卜说明、3 刮刮乐说明、4 生财宝箱说明、
 *   5 商城告示、6 站长公告、7 聊天室说明、8 轮回抽奖说明。
 *
 * 功能（和老项目 notice.html 一致）：
 * 1. 进入页面先拉取全部公告（GET /api/admin/notices）
 * 2. 每条公告都能在文本框里直接改内容，点“保存修改”调用
 *    POST /api/admin/notices/update 提交 { noticeid, content }
 * 3. 如果内容一点没变，后端会返回“无效修改！”；保存成功后提示“修改成功！”
 * 4. 前台对应页面刷新后就能看到新公告
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { App, Button, Input, Spin, Tooltip } from 'antd'
import {
  CheckCircleOutlined,
  NotificationOutlined,
  ReloadOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import { api } from '../../api'
import PageLoading from '../../components/PageLoading'
import './AdminPages.less'
import './NoticesPage.less'

/*
 * 每条公告的“身份证”：显示名称 + 生效位置。
 * noticeid 是数据库里的主键，后端返回的字段名也叫 noticeid。
 * 如果以后数据库多出新的公告行，会走下面的默认配置，不会出错。
 */
const NOTICE_META = {
  1: { label: '首页公告', target: '前台首页 · 公告栏' },
  2: { label: '占卜说明', target: '占卜页 · 活动说明' },
  3: { label: '刮刮乐说明', target: '刮刮乐页 · 活动说明' },
  4: { label: '生财宝箱说明', target: '生财宝箱页 · 宝箱说明' },
  5: { label: '商城告示', target: '商城页 · 商城告示' },
  6: { label: '站长公告', target: '前台首页 · 顶部横幅' },
  7: { label: '聊天室说明', target: '聊天室 · 聊天室说明' },
  8: { label: '轮回抽奖说明', target: '轮回抽奖页 · 活动说明' },
}

// 取某条公告显示用的名称和位置，找不到就用兜底文案
function getNoticeMeta(noticeid) {
  return NOTICE_META[noticeid] || { label: `公告 #${noticeid}`, target: '前台对应页面' }
}

export default function NoticesPage() {
  const [notices, setNotices] = useState([]) // 服务器上的公告列表 [{ noticeid, content }]
  const [drafts, setDrafts] = useState({}) // 输入框里的草稿：{ [noticeid]: '文字' }
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null) // 正在保存的公告 id，用来让按钮转圈
  const { message, modal } = App.useApp()

  /*
   * 拉取全部公告。
   * keepDrafts = true 时保留其它公告还没保存的草稿，
   * 只把服务器返回的内容同步进来（保存成功后刷新用）。
   */
  const loadNotices = useCallback(
    async (keepDrafts = false) => {
      setLoading(true)
      try {
        const res = await api.adminNotices()
        const list = res.data || []
        setNotices(list)
        setDrafts((prev) => {
          const next = {}
          list.forEach((item) => {
            next[item.noticeid] =
              keepDrafts && prev[item.noticeid] !== undefined
                ? prev[item.noticeid]
                : item.content || ''
          })
          return next
        })
      } catch (error) {
        message.error(error.message)
      } finally {
        setLoading(false)
      }
    },
    [message]
  )

  useEffect(() => {
    loadNotices()
  }, [loadNotices])

  // 服务器上保存的内容，方便和草稿对比
  const savedMap = useMemo(() => {
    const map = {}
    notices.forEach((item) => {
      map[item.noticeid] = item.content || ''
    })
    return map
  }, [notices])

  // 是否至少有一条公告被改动过（用来决定“重新加载”要不要先弹窗确认）
  const hasDirty = notices.some((item) => (drafts[item.noticeid] ?? '') !== savedMap[item.noticeid])

  // 修改某条公告的草稿
  const handleDraftChange = (noticeid, value) => {
    setDrafts((prev) => ({ ...prev, [noticeid]: value }))
  }

  // 还原某条公告的草稿为服务器上的内容
  const handleRevert = (noticeid) => {
    setDrafts((prev) => ({ ...prev, [noticeid]: savedMap[noticeid] }))
  }

  // 保存某条公告
  const handleSave = async (notice) => {
    const noticeid = notice.noticeid
    const content = drafts[noticeid] ?? ''
    setSavingId(noticeid)
    try {
      const res = await api.adminUpdateNotice(noticeid, content)
      message.success(res.message) // “修改成功！”
      // 重新拉一次，保持列表和数据库一致；其它公告没保存的草稿保留
      await loadNotices(true)
    } catch (error) {
      message.error(error.message) // 例如“无效修改！”
    } finally {
      setSavingId(null)
    }
  }

  // 重新加载：有未保存修改时先确认，避免手滑丢内容
  const handleReload = () => {
    if (!hasDirty) {
      loadNotices()
      return
    }
    modal.confirm({
      title: '有还没保存的修改，确定要重新加载吗？',
      content: '重新加载会丢弃全部未保存的草稿。',
      okText: '重新加载',
      cancelText: '取消',
      onOk: () => loadNotices(),
    })
  }

  // 首次加载还没拿到数据时，先显示全屏加载动画
  if (loading && notices.length === 0) {
    return <PageLoading tip="正在加载公告..." />
  }

  return (
    <div className="admin-page notices-page">
      {/* ---------- 顶部说明条 ---------- */}
      <section className="admin-table-panel notices-head-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">公告 / 说明 / 告示设置</h2>
            <p className="admin-table-desc">
              修改并保存后，立刻在前台对应页面生效 · 内容没有任何变化时后端会提示“无效修改！”
            </p>
          </div>
          <div className="notices-head-actions">
            <span className="admin-summary">
              共 <b className="num">{notices.length}</b> 条公告
            </span>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={handleReload}>
              重新加载
            </Button>
          </div>
        </div>
      </section>

      {/* ---------- 公告卡片列表 ---------- */}
      {notices.length === 0 && !loading ? (
        <section className="admin-table-panel">
          <div className="admin-empty">
            <NotificationOutlined /> 暂时没有公告数据
          </div>
        </section>
      ) : (
        <Spin spinning={loading && notices.length > 0}>
          <div className="notices-grid">
            {notices.map((notice) => {
              const noticeid = notice.noticeid
              const meta = getNoticeMeta(noticeid)
              const value = drafts[noticeid] ?? ''
              const saved = savedMap[noticeid] ?? ''
              const dirty = value !== saved // 草稿和服务器内容不一样 = 有未保存修改
              const saving = savingId === noticeid
              const busyOther = savingId !== null && savingId !== noticeid
              return (
                <article className={`notice-card ${dirty ? 'is-dirty' : ''}`} key={noticeid}>
                  <header className="notice-card-head">
                    <span className="notice-card-index num">
                      {String(noticeid).padStart(2, '0')}
                    </span>
                    <div className="notice-card-titles">
                      <h3 className="notice-card-title">{meta.label}</h3>
                      <span className="notice-card-target">{meta.target}</span>
                    </div>
                    {dirty ? <span className="admin-pill is-fire">未保存</span> : null}
                  </header>

                  <Input.TextArea
                    className="notice-textarea"
                    value={value}
                    onChange={(event) => handleDraftChange(noticeid, event.target.value)}
                    placeholder="输入公告内容..."
                    autoSize={{ minRows: 4, maxRows: 8 }}
                  />

                  <footer className="notice-card-foot">
                    <span className="notice-card-count">
                      <b className="num">{value.length}</b> 字
                    </span>
                    <div className="notice-card-actions">
                      <Tooltip title="把内容还原成上次保存的样子">
                        <Button
                          icon={<UndoOutlined />}
                          disabled={!dirty || saving}
                          onClick={() => handleRevert(noticeid)}
                        >
                          还原
                        </Button>
                      </Tooltip>
                      <Button
                        type="primary"
                        icon={dirty ? <SaveOutlined /> : <CheckCircleOutlined />}
                        disabled={!dirty || busyOther}
                        loading={saving}
                        onClick={() => handleSave(notice)}
                      >
                        {dirty ? '保存修改' : '已保存'}
                      </Button>
                    </div>
                  </footer>
                </article>
              )
            })}
          </div>
        </Spin>
      )}
    </div>
  )
}
