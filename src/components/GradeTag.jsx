/*
 * 武器品级小标签：根据品级（普通 / 英雄 / 王者 / 传说）显示不同配色。
 * 仓库卡片、商城卡片、后台商品页和占卜 / 刮刮乐 / 轮回活动页共用。
 */
import { gradeKey, normalizeGrade } from '../utils/grade'
import './GradeTag.less'

export default function GradeTag({ grade, className = '' }) {
  const value = normalizeGrade(grade)
  return <span className={`grade-tag is-${gradeKey(value)}${className ? ` ${className}` : ''}`}>{value}</span>
}
