/*
 * 验证码输入组件：左边是输入框，右边是验证码图片。
 *
 * 它配合 antd 的 Form.Item 使用：Form 会自动给子组件传 value 和 onChange，
 * 所以这里不需要自己管理输入内容，只要把 value / onChange 接上就行。
 *
 * props：
 *   seed      用来拼图片地址的时间戳。父组件每次点击“换一张”时更新 seed，
 *             图片地址变了浏览器才会重新请求新的验证码图片。
 *   onRefresh 点击图片时调用，父组件里更新 seed 并清空输入框。
 */
import { Input } from 'antd'
import './CaptchaInput.less'

export default function CaptchaInput({ value, onChange, seed, onRefresh }) {
  return (
    <div className="captcha-input">
      <Input
        className="captcha-field"
        value={value}
        onChange={(event) => onChange && onChange(event.target.value)}
        placeholder="验证码（3位数字）"
        maxLength={3}
        size="large"
        autoComplete="off"
        inputMode="numeric"
      />
      <button
        type="button"
        className="captcha-img-btn"
        onClick={onRefresh}
        title="看不清？点击换一张"
      >
        <img src={`/api/captcha?t=${seed}`} alt="验证码" />
      </button>
    </div>
  )
}
