import { CITY_META, DATA_UPDATED_AT, POLICY_REVIEW_NOTES } from '../config/cityRules.js'
import { sumMoney } from '../calculators/money.js'
import { formatMoney, formatRate } from './formatters.js'

export function createPosterModel(result, generatedAt = new Date()) {
  const { input, summary: s } = result
  const city = CITY_META[input.city].name
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(generatedAt)
  const rows = [
    { label: '工资性现金到手', value: s.annualSalaryTakeHome, hint: '基础工资、房补与签字费的税后现金', color: '#16776d' },
    { label: '双边公积金', value: s.annualTotalFund, hint: `个人 ${formatMoney(s.annualFund)} + 公司 ${formatMoney(s.annualEmployerFund)}`, color: '#4f78b7' },
    { label: '税后年终奖', value: s.annualBonusNet, hint: result.bonus.recommended === 'separate' ? '采用年终奖单独计税方案' : '采用并入综合所得方案', color: '#d65b48' },
  ]
  if (s.annualEquityGross > 0) rows.push({
    label: '税后股权价值', value: s.annualEquityNet,
    hint: `归属计税价值 ${formatMoney(s.annualEquityGross)}，不代表已变现现金`, color: '#967020',
  })
  const provisional = [...new Set(result.months.flatMap(month => [
    ...month.social.items.map(item => item.policy), month.fund.policy,
  ]).filter(policy => policy.provisional).map(policy => policy.provisionalReason || '广东失业保险费率暂沿用个人 0.2%、单位 0.8%，待执行文件确认。'))]
  return {
    year: input.year, city, date,
    filename: `${input.year}-${city}-薪酬海报-${date}.png`,
    totalIncome: s.annualFinalIncome,
    includesEquity: s.annualEquityGross > 0,
    // annualTakeHome also includes equity; use cash components explicitly.
    cashIncome: sumMoney([s.annualSalaryTakeHome, s.annualBonusNet]),
    monthlyIncome: s.averageMonthlyFinalIncome,
    months: result.months.map(month => ({ month: month.month, takeHome: month.takeHome })),
    annualSalaryCash: s.annualSalaryTakeHome,
    rows,
    facts: [
      ['税前月薪', formatMoney(input.salary)], ['税前年终奖', formatMoney(s.annualBonusGross)],
      ['每月现金房补', formatMoney(input.housingAllowance)], ['全年签字费', formatMoney(s.annualSigningBonus)],
      ['全年个人社保', formatMoney(s.annualSocial)], ['全年个人所得税', formatMoney(s.annualTax)],
    ],
    notes: [
      '最终全年所得含双边公积金及税后股权价值。全年现金到手仅含工资性现金与税后年终奖，不含公积金和股权。',
      `基本公积金个人 / 公司各 ${formatRate(input.fundRate)}${input.supplementaryFundRate > 0 ? `，补充各 ${formatRate(input.supplementaryFundRate)}` : ''}；按页面当前已计算结果生成。`,
      ...(input.city === 'hangzhou' ? ['杭州按市区单位职工口径；社保按最终年度基数回算，不模拟实际补差扣款月份。'] : []),
      ...provisional,
      `政策资料更新 ${DATA_UPDATED_AT}。${POLICY_REVIEW_NOTES[input.city].replace('见下方说明', '详见计算器政策依据')}`,
      '仅供个人测算参考，实际缴税与缴费以官方系统核定为准。',
    ],
  }
}

// Draw at a fixed export resolution, independent of screen width and device DPR.
// No DOM screenshots, network assets, or third-party uploads are involved.
export async function renderSalaryPoster(model) {
  // A stalled font loader must not leave the preview permanently loading.
  if (document.fonts?.ready) await new Promise(resolve => {
    const timer = setTimeout(resolve, 1200)
    Promise.resolve(document.fonts.ready).then(() => { clearTimeout(timer); resolve() }, () => { clearTimeout(timer); resolve() })
  })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('图片绘制暂不可用，请关闭海报后重试。')
  const width = 1080
  const fontFamily = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
  const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${fontFamily}` }
  const wrap = (value, maxWidth, size = 22) => {
    font(size)
    const lines = []
    let line = ''
    for (const char of value) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        lines.push(line)
        line = ''
      }
      line += char
    }
    if (line) lines.push(line)
    return lines
  }
  const rowLines = model.rows.map(row => wrap(row.hint, 880))
  const rowHeights = rowLines.map(lines => 94 + lines.length * 30)
  const monthsTop = 622 + rowHeights.reduce((a, b) => a + b + 14, 0) + 52
  const monthNoteLines = wrap('工资、房补与签字费扣除个人社保、公积金及个税后的现金；年终奖和股权单独展示，不分摊到月份。', 952)
  const monthsGridTop = monthsTop + 52 + monthNoteLines.length * 32 + 20
  const monthsTotalTop = monthsGridTop + Math.ceil(model.months.length / 2) * 88 + 8
  const factsTop = monthsTotalTop + 104
  const notesTop = factsTop + 340
  const noteLines = model.notes.map(note => wrap(note, 920, 22))
  const footerTop = notesTop + 62 + noteLines.reduce((total, lines) => total + lines.length * 32 + 12, 0)
  canvas.width = width
  canvas.height = footerTop + 100
  ctx.textBaseline = 'top'

  function text(value, x, y, size, color = '#182321', weight = 400, maxWidth = 952, align = 'left') {
    font(size, weight)
    const measured = ctx.measureText(String(value)).width
    if (measured > maxWidth) font(size * maxWidth / measured, weight)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(String(value), x, y)
  }
  function box(x, y, w, h, color, radius = 16) {
    const r = Math.min(radius, w / 2, h / 2)
    ctx.fillStyle = color
    ctx.beginPath()
    // roundRect is missing in some embedded browsers; these path APIs are older.
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#f2f4f0'
  ctx.fillRect(0, 0, width, canvas.height)
  box(64, 58, 10, 24, '#d65b48', 2)
  text('PERSONAL INCOME / 年度薪酬档案', 90, 58, 22, '#16776d', 700)
  text('我的年度薪酬', 64, 112, 54, '#182321', 750)
  text(`${model.city} · ${model.year}`, 1016, 124, 30, '#52645e', 600, 280, 'right')

  box(48, 200, 984, 350, '#142b28', 22)
  text(`最终全年所得 · 含双边公积金${model.includesEquity ? '及股权' : ''}`, 88, 238, 26, '#b6c9c5', 500)
  text(formatMoney(model.totalIncome), 88, 290, 86, '#f1c35d', 750, 900)
  ctx.fillStyle = '#36504a'
  ctx.fillRect(88, 407, 904, 1)
  text('全年现金到手', 88, 435, 23, '#b6c9c5')
  text(formatMoney(model.cashIncome), 88, 475, 38, '#ffffff', 700, 430)
  text('最终所得月均', 566, 435, 23, '#b6c9c5')
  text(formatMoney(model.monthlyIncome), 566, 475, 38, '#ffffff', 700, 426)

  text('所得构成', 64, 584, 28, '#182321', 700)
  text('年度金额 / 元', 1016, 588, 21, '#68736f', 400, 300, 'right')
  let y = 636
  model.rows.forEach((row, index) => {
    const h = rowHeights[index]
    box(64, y, 952, h, '#ffffff')
    box(64, y + 25, 5, 35, row.color, 2)
    text(row.label, 92, y + 27, 28, '#344b43', 600, 340)
    text(formatMoney(row.value), 986, y + 24, 38, row.color, 700, 530, 'right')
    rowLines[index].forEach((line, lineIndex) => text(line, 92, y + 78 + lineIndex * 30, 22, '#68736f'))
    y += h + 14
  })

  text('1—12 月税后到手', 64, monthsTop, 28, '#182321', 700)
  text('每月现金 / 元', 1016, monthsTop + 4, 21, '#68736f', 400, 300, 'right')
  monthNoteLines.forEach((line, index) => text(line, 64, monthsTop + 52 + index * 32, 22, '#68736f'))
  model.months.forEach((month, index) => {
    const x = index % 2 === 0 ? 64 : 552
    const top = monthsGridTop + Math.floor(index / 2) * 88
    box(x, top, 464, 72, '#ffffff', 10)
    text(`${month.month} 月`, x + 20, top + 25, 24, '#52645e', 600, 70)
    text(formatMoney(month.takeHome), x + 444, top + 21, 32, '#16776d', 700, 330, 'right')
  })
  box(64, monthsTotalTop, 952, 68, '#e5f2ef', 10)
  text('12 个月工资性现金合计', 84, monthsTotalTop + 23, 24, '#344b43', 600, 430)
  text(formatMoney(model.annualSalaryCash), 996, monthsTotalTop + 19, 34, '#16776d', 700, 450, 'right')

  text('测算条件与扣缴', 64, factsTop, 28, '#182321', 700)
  model.facts.forEach(([label, value], index) => {
    const x = index % 2 === 0 ? 64 : 566
    const top = factsTop + 56 + Math.floor(index / 2) * 92
    text(label, x, top, 22, '#68736f')
    text(value, x, top + 34, 30, '#182321', 650, 440)
  })
  ctx.fillStyle = '#d8ded9'
  ctx.fillRect(64, notesTop, 952, 1)
  text('口径说明', 64, notesTop + 25, 24, '#52645e', 700)
  y = notesTop + 68
  noteLines.forEach(lines => {
    lines.forEach(line => { text(line, 64, y, 22, '#68736f'); y += 32 })
    y += 12
  })
  text('薪酬计算器', 64, footerTop + 34, 22, '#16776d', 700)
  text(`生成于 ${model.date}`, 1016, footerTop + 34, 21, '#68736f', 400, 400, 'right')
  try {
    if (typeof canvas.toBlob !== 'function') {
      const bytes = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), char => char.charCodeAt(0))
      return new Blob([bytes], { type: 'image/png' })
    }
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('图片生成超时，请重试。')), 10000)
      try {
        canvas.toBlob(value => {
          clearTimeout(timer)
          if (value) resolve(value)
          else reject(new Error('图片生成失败，请重试。'))
        }, 'image/png')
      } catch (cause) { clearTimeout(timer); reject(cause) }
    })
  } finally {
    // Release the drawing buffer on success, failure and timeout.
    canvas.width = canvas.height = 0
  }
}
