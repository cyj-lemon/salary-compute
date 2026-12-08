import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateIncome } from '../src/calculators/incomeCalculator.js'
import { createPosterModel } from '../src/utils/salaryPoster.js'
import { sumMoney } from '../src/calculators/money.js'

test('海报准确区分工资现金、公积金和股权，并保留全年构成', () => {
  const result = calculateIncome({ city: 'hangzhou', salary: 30000, bonus: 100000,
    housingAllowance: 2000, signingBonus: 60000, equityIncentiveAmount: 100000 })
  const poster = createPosterModel(result)
  assert.equal(poster.cashIncome, 411367.56)
  assert.equal(poster.totalIncome, 596047.56)
  assert.equal(sumMoney(poster.rows.map(row => row.value)), poster.totalIncome)
  assert.equal(sumMoney([poster.cashIncome, result.summary.annualTotalFund, result.summary.annualEquityNet]), poster.totalIncome)
  assert.equal(poster.rows.length, 4)
  assert.ok(poster.notes.some(note => note.includes('不影响个人到手')))
})

test('海报包含上海补充公积金，关闭股权时不生成股权项目', () => {
  const result = calculateIncome({ city: 'shanghai', salary: 30000, bonus: 100000, supplementaryFundRate: 0.05 })
  const poster = createPosterModel(result)
  assert.equal(poster.rows.find(row => row.label === '双边公积金').value, 86400)
  assert.equal(poster.rows.length, 3)
  assert.ok(poster.notes.some(note => note.includes('补充各 5%')))
})

test('海报快照独立于后续表单和结果变化，文件名使用上海时区日期', () => {
  const result = calculateIncome({ city: 'beijing', salary: 30000, bonus: 100000 })
  const poster = createPosterModel(result, new Date('2026-12-07T17:00:00Z'))
  result.input.city = 'hangzhou'
  result.summary.annualFinalIncome = 0
  assert.equal(poster.city, '北京')
  assert.equal(poster.totalIncome, 428701.2)
  assert.equal(poster.filename, '2026-北京-薪酬海报-2026-12-08.png')
})

test('零收入和显式缴费造成的负现金在海报中如实保留', () => {
  const zero = createPosterModel(calculateIncome({ city: 'hangzhou', salary: 0, bonus: 0 }))
  assert.equal(zero.totalIncome, 0)
  assert.equal(zero.cashIncome, 0)
  const negative = calculateIncome({ city: 'hangzhou', salary: 0, customBases: { pension: 10000 } })
  const poster = createPosterModel(negative)
  assert.equal(poster.cashIncome, -9600)
  assert.equal(poster.totalIncome, -9600)
})
