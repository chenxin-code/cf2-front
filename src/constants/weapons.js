/*
 * 游戏仓库 cf2_depot 表里全部 45 个“道具数量列”与中文名的对照表。
 *
 * 为什么要维护这张表？
 * - 数据库是“一个道具一列”的设计：huoqilin 列存火麒麟数量、sishen 列存死神数量……
 * - 后端 /api/depot/me 返回的仓库对象里 key 就是这些英文列名（huoqilin: 0, sishen: 2 ...）
 * - 前端要展示中文名，就必须有一份“英文字段 -> 中文名”的映射
 *
 * 数组顺序与数据库表的列顺序保持一致。
 */

export const WEAPONS = [
  { key: 'shenpanzhe', name: '审判者' },
  { key: 'ling', name: '零' },
  { key: 'fuchouzhe', name: '复仇者' },
  { key: 'huoqilin', name: '火麒麟' },
  { key: 'qilin', name: '麒麟' },
  { key: 'wuying', name: '无影' },
  { key: 'heiwushi', name: '黑武士' },
  { key: 'wangzhezhixin', name: '王者之心' },
  { key: 'leishen', name: '雷神' },
  { key: 'heilong', name: '黑龙' },
  { key: 'heiqishi', name: '黑骑士' },
  { key: 'sishen', name: '死神' },
  { key: 'qianbian', name: '千变' },
  { key: 'meiguijingling', name: '玫瑰精灵' },
  { key: 'wangzhezhipo', name: '王者之魄' },
  { key: 'jinniuzuo', name: '金牛座' },
  { key: 'tianxiezuo', name: '天蝎座' },
  { key: 'anjin94', name: '暗金94' },
  { key: 'anjing11', name: '暗金G11' },
  { key: 'huangjinsl', name: '黄金SL' },
  { key: 'tianlong', name: '天龙' },
  { key: 'huimie', name: '毁灭' },
  { key: 'jiguang', name: '极光' },
  { key: 'wangzhezhili', name: '王者之力' },
  { key: 'wangzhezhinu', name: '王者之怒' },
  { key: 'lielong', name: '烈龙' },
  { key: 'zhengfuzhe', name: '征服者' },
  { key: 'panlong', name: '盘龙' },
  { key: 'canglei', name: '苍雷' },
  { key: 'xiuluo', name: '修罗' },
  { key: 'wangzhezhihun', name: '王者之魂' },
  { key: 'tianchengzuo', name: '天秤座' },
  { key: 'tulong', name: '屠龙' },
  { key: 'longxiao', name: '龙啸' },
  { key: 'qingtian', name: '擎天' },
  { key: 'qilinci', name: '麒麟刺' },
  { key: 'longlin', name: '龙鳞' },
  { key: 'anjinyingzhua', name: '暗金鹰爪' },
  { key: 'jinzhuan', name: '金砖' },
  { key: 'huangjinjinggun', name: '黄金警棍' },
  { key: 'ganjiangmoye', name: '干将莫邪' },
  { key: 'wuweizhimao', name: '无畏之矛' },
  { key: 'shenhaijuqian', name: '深海巨钳' },
  { key: 'qinggang', name: '清刚' },
  { key: 'shenglizhiguang', name: '胜利之光' },
]

/** { huoqilin: '火麒麟', ... } 方便按字段名查中文名 */
export const WEAPON_NAME_MAP = WEAPONS.reduce((map, item) => {
  map[item.key] = item.name
  return map
}, {})
