/*
 * 后台 - 商品信息页。
 *
 * 功能：
 * 1. 商品增删改查：列表展示全部商品（可按名称搜索），右上角“新增商品”，每行“编辑 / 删除”
 *    - 新增 / 编辑用弹窗表单：商品名称、品级、QB 价格、CF点 价格、折扣、库存、图片链接、描述
 *    - 图片链接就是前台商城卡片里显示的图（http(s):// 外链或 /images/... 站内路径），表单里带预览
 *    - 购买后发放的仓库武器就是商品名称本身（商品叫“AK47-火麒麟”，买家仓库里就多一件“AK47-火麒麟”），
 *      所以商品名称可以随便起，不再限制必须包含武器名
 *    - 品级：普通 / 英雄 / 王者 / 传说（默认英雄），会决定仓库卡片的背景色；同名商品的仓库武器以这里设置的品级为准
 * 2. 调整折扣：点“原价 / 9折 / 8折”按钮，调用接口修改（当前折扣的按钮会高亮并禁用）
 * 3. 进货：点 +1 / +2 / +5 / +10，先查商品名称并弹窗确认，确认后增加库存
 *    成功后会提示“xx×N件进货成功！当前xx库存量：M件”
 *
 * 折扣在数据库里是数字：10 = 原价、9 = 9折、8 = 8折。
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Form, Input, InputNumber, Modal, Radio, Select, Spin, Table } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { api } from '../../api'
import GradeTag from '../../components/GradeTag'
import { resolveGoodsImage } from '../../utils/format'
import { DEFAULT_GRADE, GRADE_OPTIONS, normalizeGrade } from '../../utils/grade'
import './AdminPages.less'
import './GoodsPage.less'

// 三个折扣档位：value 传给后端，label 显示在按钮上
const ZHEKOU_OPTIONS = [
  { value: 10, label: '原价' },
  { value: 9, label: '9折' },
  { value: 8, label: '8折' },
]

// 进货按钮一次可以进的件数
const JINHUO_STEPS = [1, 2, 5, 10]

// 图片链接的格式规则：http(s):// 外链或站内 / 开头的路径
const LOGO_PATTERN = /^(https?:\/\/|\/)/

export default function GoodsPage() {
  const [goods, setGoods] = useState([]) // 当前列表（搜索时是筛选后的结果）
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('') // 已经生效的搜索关键词
  const [searchText, setSearchText] = useState('') // 搜索框里正在输入的文字
  const [zhekouKey, setZhekouKey] = useState('') // 正在修改折扣的按钮：`${goodsid}-${折扣}`
  const [jinhuoKey, setJinhuoKey] = useState('') // 正在进货的按钮：`${goodsid}-${件数}`
  const [editor, setEditor] = useState({ open: false, record: null }) // 新增 / 编辑弹窗；record 为 null 表示新增
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null) // 正在删除的商品ID
  const [logoFailed, setLogoFailed] = useState(false) // 图片链接预览加载失败
  const [form] = Form.useForm()
  const logoValue = Form.useWatch('logo', form)
  const { message, modal } = App.useApp()

  // 拉取商品列表（有关键词就按名称模糊搜索）
  const loadGoods = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.adminGoods(keyword ? { keyword } : undefined)
      setGoods(res.data || [])
    } catch (error) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [keyword, message])

  useEffect(() => {
    loadGoods()
  }, [loadGoods])

  // 打开弹窗时把表单填好：编辑填当前行的旧值，新增只给默认折扣（原价）
  useEffect(() => {
    if (!editor.open) return
    setLogoFailed(false)
    if (editor.record) {
      const record = editor.record
      form.setFieldsValue({
        goodsname: record.goodsname,
        grade: normalizeGrade(record.grade),
        qb: Number(record.qb),
        cfdian: Number(record.cfdian),
        zhekou: Number(record.zhekou),
        number: Number(record.number),
        logo: record.logo,
        desc: record.desc || '',
      })
    } else {
      form.resetFields()
      // 新增商品默认折扣原价、默认品级“英雄”
      form.setFieldsValue({ zhekou: 10, grade: DEFAULT_GRADE })
    }
  }, [editor, form])

  const openCreate = () => setEditor({ open: true, record: null })
  const openEdit = (record) => setEditor({ open: true, record })
  const closeEditor = () => {
    if (!saving) setEditor({ open: false, record: null })
  }

  // 提交新增 / 编辑表单
  const handleSubmit = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch (error) {
      return // 校验没过，antd 会在对应输入框下面显示红字提示
    }
    setSaving(true)
    try {
      const payload = { ...values, desc: values.desc || '' }
      const res = editor.record
        ? await api.adminUpdateGoods({ goodsid: editor.record.goodsid, ...payload })
        : await api.adminCreateGoods(payload)
      message.success(res.message)
      setEditor({ open: false, record: null })
      await loadGoods()
    } catch (error) {
      message.error(error.message) // 例如“图片链接需以 http://、https:// 或 / 开头”
    } finally {
      setSaving(false)
    }
  }

  // 删除商品：先弹窗确认，确认后调接口并刷新列表
  const handleDelete = (record) => {
    modal.confirm({
      title: `确定要删除「${record.goodsname}」吗？`,
      content: '删除后该商品会立刻从后台和前台商城消失，无法恢复。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '再想想',
      onOk: async () => {
        setDeletingId(record.goodsid)
        try {
          const res = await api.adminDeleteGoods(record.goodsid)
          message.success(res.message)
          await loadGoods()
        } catch (error) {
          message.error(error.message)
        } finally {
          setDeletingId(null)
        }
      },
    })
  }

  // 修改折扣：直接调用接口，成功后刷新列表
  const handleZhekou = async (record, zhekou) => {
    const key = `${record.goodsid}-${zhekou}`
    setZhekouKey(key)
    try {
      const res = await api.adminUpdateZhekou(record.goodsid, zhekou)
      message.success(res.message)
      await loadGoods()
    } catch (error) {
      message.error(error.message) // 例如“无效修改！”
    } finally {
      setZhekouKey('')
    }
  }

  // 进货：先查商品名称 → 弹窗确认 → 调进货接口 → 刷新列表
  const handleJinhuo = async (record, x) => {
    let name = record.goodsname
    try {
      const nameRes = await api.adminGoodsName(record.goodsid)
      if (nameRes.data) name = nameRes.data
    } catch (error) {
      message.error(error.message)
      return
    }

    modal.confirm({
      title: `确定要给${name}进${x}件货吗?`,
      okText: '确认进货',
      cancelText: '再想想',
      onOk: async () => {
        const key = `${record.goodsid}-${x}`
        setJinhuoKey(key)
        try {
          const res = await api.adminJinhuo(record.goodsid, x)
          message.success(res.message)
          await loadGoods()
        } catch (error) {
          message.error(error.message)
        } finally {
          setJinhuoKey('')
        }
      },
    })
  }

  const columns = [
    {
      title: '商品ID',
      dataIndex: 'goodsid',
      render: (value) => <span className="admin-id num">#{value}</span>,
    },
    {
      title: '商品图片',
      dataIndex: 'logo',
      render: (value, record) => (
        <img
          className="goods-admin-thumb"
          src={resolveGoodsImage(value)}
          alt={record.goodsname}
          title={record.desc || record.goodsname}
          loading="lazy"
          onError={(event) => {
            // 图片加载失败时换成“已下架”占位图，避免出现破图标
            event.currentTarget.onerror = null
            event.currentTarget.src = '/images/shop/yixiajia.png'
          }}
        />
      ),
    },
    {
      title: '商品名称',
      dataIndex: 'goodsname',
      render: (value) => <span className="goods-admin-name">{value}</span>,
    },
    {
      title: '品级',
      dataIndex: 'grade',
      render: (value) => <GradeTag grade={value} />,
    },
    {
      title: 'QB 价格',
      dataIndex: 'qb',
      render: (value) => (
        <span className="num admin-num-orange">
          {value ?? 0}
          <span className="admin-unit">QB</span>
        </span>
      ),
    },
    {
      title: 'CF点 价格',
      dataIndex: 'cfdian',
      render: (value) => (
        <span className="num admin-num-cyan">
          {value ?? 0}
          <span className="admin-unit">CF点</span>
        </span>
      ),
    },
    {
      title: '调整折扣',
      key: 'zhekouActions',
      render: (_, record) => (
        <span className="admin-cell-actions">
          {ZHEKOU_OPTIONS.map((option) => {
            const active = Number(record.zhekou) === option.value
            const key = `${record.goodsid}-${option.value}`
            return (
              <Button
                key={option.value}
                size="small"
                type={active ? 'primary' : 'default'}
                disabled={active || (zhekouKey !== '' && zhekouKey !== key)}
                loading={zhekouKey === key}
                onClick={() => handleZhekou(record, option.value)}
              >
                {option.label}
              </Button>
            )
          })}
        </span>
      ),
    },
    {
      title: '库存',
      key: 'stock',
      render: (_, record) => {
        const number = Number(record.number) || 0
        return (
          <span className={`num ${number <= 0 ? 'admin-num-red' : 'admin-num'}`}>
            {number}
            <span className="admin-unit">件</span>
          </span>
        )
      },
    },
    {
      title: '进货',
      key: 'jinhuoActions',
      render: (_, record) => (
        <span className="admin-cell-actions">
          {JINHUO_STEPS.map((x) => {
            const key = `${record.goodsid}-${x}`
            return (
              <Button
                key={x}
                size="small"
                loading={jinhuoKey === key}
                disabled={jinhuoKey !== '' && jinhuoKey !== key}
                onClick={() => handleJinhuo(record, x)}
              >
                +{x}
              </Button>
            )
          })}
        </span>
      ),
    },
    {
      title: '是否下架',
      key: 'shelf',
      render: (_, record) =>
        Number(record.number) <= 0 ? (
          <span className="admin-pill is-forbid">已下架</span>
        ) : (
          <span className="admin-pill is-permit">未下架</span>
        ),
    },
    {
      title: '操作',
      key: 'rowActions',
      render: (_, record) => (
        <span className="admin-cell-actions">
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            loading={deletingId === record.goodsid}
            onClick={() => handleDelete(record)}
          >
            删除
          </Button>
        </span>
      ),
    },
  ]

  const onSaleCount = goods.filter((item) => Number(item.number) > 0).length
  const soldOutCount = goods.length - onSaleCount

  // 图片链接预览地址（只有格式正确时才显示预览图）
  const logoPreview =
    typeof logoValue === 'string' && LOGO_PATTERN.test(logoValue.trim())
      ? resolveGoodsImage(logoValue.trim())
      : ''

  return (
    <div className="admin-page">
      <section className="admin-table-panel">
        <div className="admin-table-head">
          <div>
            <h2 className="admin-table-heading">商品信息</h2>
            <p className="admin-table-desc">
              新增 / 编辑 / 删除商品会立刻同步到前台商城 · 调整折扣、进货会立刻影响价格和库存 · 品级决定仓库武器卡片背景色 · 库存为 0 时前台显示“已下架”
            </p>
          </div>
          <div className="goods-admin-tools">
            <Input.Search
              className="goods-admin-search"
              placeholder="按商品名称搜索"
              allowClear
              value={searchText}
              onChange={(event) => {
                const value = event.target.value
                setSearchText(value)
                if (value === '') setKeyword('')
              }}
              onSearch={(value) => setKeyword(value.trim())}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增商品
            </Button>
            <div className="admin-summary">
              共 <b className="num">{goods.length}</b> 种商品 · 在售 <b className="num">{onSaleCount}</b> · 已下架{' '}
              <b className="num">{soldOutCount}</b>
            </div>
          </div>
        </div>

        <Spin spinning={loading}>
          <Table
            className="admin-table goods-admin-table"
            size="middle"
            rowKey="goodsid"
            columns={columns}
            dataSource={goods}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: keyword ? '没有找到匹配的商品' : '暂无商品，点右上角「新增商品」添加' }}
          />
        </Spin>
      </section>

      {/* 新增 / 编辑商品弹窗 */}
      <Modal
        open={editor.open}
        title={editor.record ? `编辑商品 #${editor.record.goodsid}` : '新增商品'}
        okText={editor.record ? '保存修改' : '确认新增'}
        cancelText="取消"
        confirmLoading={saving}
        onOk={handleSubmit}
        onCancel={closeEditor}
        width={560}
        centered
        rootClassName="goods-editor-modal"
      >
        <Form form={form} layout="vertical" className="goods-form">
          <Form.Item
            label="商品名称"
            name="goodsname"
            extra="购买后按商品名称原样发放到买家的游戏仓库"
            rules={[
              { required: true, whitespace: true, message: '请填写商品名称' },
              { max: 30, message: '商品名称不能超过 30 个字' },
            ]}
          >
            <Input placeholder="例如：火麒麟" maxLength={30} showCount />
          </Form.Item>

          <Form.Item
            label="品级"
            name="grade"
            extra="决定游戏仓库里该武器卡片的背景色：普通保持默认深色，英雄玫瑰红、王者亮金、传说琥珀金；同名商品的仓库武器以这里为准"
            rules={[{ required: true, message: '请选择品级' }]}
          >
            <Radio.Group className="goods-grade-radio" options={GRADE_OPTIONS} />
          </Form.Item>

          <div className="goods-form-row">
            <Form.Item
              label="QB 价格"
              name="qb"
              rules={[
                { required: true, message: '请填写 QB 价格' },
                { type: 'number', min: 0, max: 32767, message: 'QB 价格需为 0~32767 的整数' },
              ]}
            >
              <InputNumber min={0} max={32767} precision={0} placeholder="原价" suffix="QB" />
            </Form.Item>
            <Form.Item
              label="CF点 价格"
              name="cfdian"
              rules={[
                { required: true, message: '请填写 CF点 价格' },
                { type: 'number', min: 0, max: 8388607, message: 'CF点 价格需为 0~8388607 的整数' },
                {
                  validator: (_, value) => {
                    if (value === undefined || value === null || value % 100 === 0) {
                      return Promise.resolve()
                    }
                    return Promise.reject(new Error('CF点 价格需为 100 的整数倍'))
                  },
                },
              ]}
            >
              <InputNumber min={0} max={8388607} precision={0} step={100} placeholder="原价" suffix="CF点" />
            </Form.Item>
          </div>

          <div className="goods-form-row">
            <Form.Item label="折扣" name="zhekou" rules={[{ required: true, message: '请选择折扣' }]}>
              <Select options={ZHEKOU_OPTIONS} />
            </Form.Item>
            <Form.Item
              label="库存"
              name="number"
              rules={[
                { required: true, message: '请填写库存' },
                { type: 'number', min: 0, max: 255, message: '库存需为 0~255 的整数' },
              ]}
            >
              <InputNumber min={0} max={255} precision={0} placeholder="0 表示已下架" suffix="件" />
            </Form.Item>
          </div>

          <Form.Item
            label="图片链接"
            name="logo"
            rules={[
              { required: true, whitespace: true, message: '请填写商品图片链接' },
              { max: 500, message: '图片链接不能超过 500 个字符' },
              { pattern: LOGO_PATTERN, message: '图片链接需以 http://、https:// 或 / 开头' },
            ]}
            extra={
              logoPreview && !logoFailed ? (
                <img
                  key={logoPreview}
                  className="goods-form-preview"
                  src={logoPreview}
                  alt="图片预览"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                '前台商城卡片里显示的图片，支持 http(s):// 外链或 /images/... 站内路径'
              )
            }
          >
            <Input
              placeholder="https://example.com/goods.png 或 /images/xxx.png"
              onChange={() => setLogoFailed(false)}
            />
          </Form.Item>

          <Form.Item label="商品描述" name="desc">
            <Input.TextArea rows={3} placeholder="会显示在商城卡片上（选填）" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
