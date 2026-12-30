/*
 * 武器品级常量与工具。
 *
 * 品级从低到高依次为：普通 < 英雄 < 王者 < 传说。
 * 需求里“剩下的武器品级都是英雄”，所以后端没返回品级、或者返回了无法识别的值时，
 * 前端统一按默认品级“英雄”处理，保证仓库卡片背景色和标签都有兜底。
 */

// 后台商品表单的下拉选项（顺序与品级从低到高一致）
export const GRADE_OPTIONS = [
  { value: '普通', label: '普通' },
  { value: '英雄', label: '英雄' },
  { value: '王者', label: '王者' },
  { value: '传说', label: '传说' },
]

// 默认品级：英雄
export const DEFAULT_GRADE = '英雄'

// 品级中文 → 样式用的英文 key（CSS 类名、组件里按它拼颜色）
const GRADE_KEYS = {
  普通: 'normal',
  英雄: 'hero',
  王者: 'king',
  传说: 'legend',
}

/** 把任意品级整理成合法品级：无法识别或为空时返回“英雄” */
export function normalizeGrade(grade) {
  const value = typeof grade === 'string' ? grade.trim() : ''
  return GRADE_KEYS[value] ? value : DEFAULT_GRADE
}

/** 品级对应的英文 key：normal / hero / king / legend（用于样式类名，如 grade-hero） */
export function gradeKey(grade) {
  return GRADE_KEYS[normalizeGrade(grade)]
}
