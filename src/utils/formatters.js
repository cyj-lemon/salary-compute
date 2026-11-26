const money = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const compactMoney = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

export const formatMoney = (value) => money.format(Number(value || 0))
export const formatCompact = (value) => compactMoney.format(Number(value || 0))
export const formatPercent = (value) => `${(Number(value || 0) * 100).toFixed(1)}%`
export const formatRate = (value) => `${(Number(value || 0) * 100).toFixed(2).replace(/\.00$/, '')}%`
