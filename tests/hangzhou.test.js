import test from 'node:test'
import assert from 'node:assert/strict'
import { CITY_META } from '../src/config/cityRules.js'
import { SOCIAL_INSURANCE_RULES } from '../src/config/socialInsuranceRules.js'
import { HOUSING_FUND_RULES } from '../src/config/housingFundRules.js'
import { calculateSocialInsurance } from '../src/calculators/socialInsuranceCalculator.js'
import { calculateHousingFund } from '../src/calculators/housingFundCalculator.js'
import { calculateIncome, compareCities } from '../src/calculators/incomeCalculator.js'
import { getEffectiveRule } from '../src/calculators/policy.js'
import { getAdditionalIncomeRule, isSigningBonusIncludedInBase } from '../src/config/additionalIncomeRules.js'

const social = (salary, date = '2026-01-15', customBases = {}) =>
  calculateSocialInsurance({ city: 'hangzhou', date, salary, customBases })
const fund = (salary, date = '2026-07-01', extra = {}) =>
  calculateHousingFund({ city: 'hangzhou', date, salary, ...extra })

test('杭州最终社保基数适用全年，按分项计算保底、封顶和零收入', () => {
  for (const date of ['2026-01-01', '2026-06-30', '2026-07-01', '2026-10-08', '2026-12-31']) {
    for (const [salary, base, amounts, total] of [
      [0, 0, [0, 0, 0, 0, 0], 0],
      [1000, 5122, [409.76, 102.44, 25.61, 0, 0], 537.81],
      [5122, 5122, [409.76, 102.44, 25.61, 0, 0], 537.81],
      [10000, 10000, [800, 200, 50, 0, 0], 1050],
      [25611, 25611, [2048.88, 512.22, 128.06, 0, 0], 2689.16],
      [100000, 25611, [2048.88, 512.22, 128.06, 0, 0], 2689.16],
    ]) {
      const result = social(salary, date)
      assert.ok(result.items.every(item => item.actualBase === base))
      assert.deepEqual(result.items.map(item => item.employeeAmount), amounts)
      assert.equal(result.employeeTotal, total)
    }
  }
})

test('杭州医疗合并生育且不另扣大病现金，工伤单位费率为估算', () => {
  const result = social(10000)
  const items = Object.fromEntries(result.items.map(item => [item.key, item]))
  assert.equal(items.medical.employeeAmount, 200)
  assert.equal(items.medical.employerAmount, 950)
  assert.equal(items.maternity.employerAmount, 0)
  assert.equal(items.pension.employerAmount, 1600)
  assert.equal(items.unemployment.employerAmount, 150)
  assert.equal(items.unemployment.policy.provisional, true)
  assert.match(items.unemployment.policy.provisionalReason, /不影响个人到手/)
  assert.equal(items.injury.employerAmount, 40)
  assert.deepEqual(items.injury.employerRateRange, { min: 0.002, max: 0.019 })
  assert.equal(result.employerTotal, 2740)
})

test('杭州公积金一月更新下限、七月更新上限', () => {
  assert.equal(fund(100000, '2026-06-30').actualBase, 40694)
  assert.equal(fund(100000, '2026-06-30').employeeAmount, 4883)
  assert.equal(fund(100000, '2026-07-01').actualBase, 42151)
  assert.equal(fund(100000, '2026-07-01').employeeAmount, 5058)
  assert.equal(fund(1000, '2026-01-01').actualBase, 2660)
  assert.equal(fund(1000, '2026-01-01', { employeeType: 'new' }).actualBase, 2660)
  for (const employeeType of ['existing', 'new']) {
    assert.equal(fund(1000, '2026-07-01', { employeeType }).actualBase, 2660)
  }
})

test('杭州个人与公司公积金分别取整，遵守比例范围且忽略上海补充比例', () => {
  // 10010 × 5% = 500.5，两边各 501；不能合计 1001 后再平分。
  const result = fund(10010, '2026-07-01', { rate: 0.05, supplementaryRate: 0.05 })
  assert.equal(result.employeeAmount, 501)
  assert.equal(result.employerAmount, 501)
  assert.equal(result.supplementaryEmployeeAmount, 0)
  assert.equal(fund(10009, '2026-07-01', { rate: 0.05 }).employeeAmount, 500)
  assert.equal(fund(10000, '2026-07-01', { rate: 1 }).employeeRate, 0.12)
  assert.equal(fund(10000, '2026-07-01', { rate: 0 }).employeeRate, 0.05)
  assert.equal(fund(0).employeeAmount, 0)
  assert.equal(fund(0, '2026-07-01', { customBase: 10000 }).employeeAmount, 1200)
})

test('杭州自定义基数逐险覆盖，房补及签字费不破坏现有核定口径', () => {
  const result = calculateIncome({ city: 'hangzhou', salary: 10000, housingAllowance: 2000,
    signingBonus: 60000, signingBonusSchedule: 'semiannual', customBases: { pension: 15000, fund: 10010 }, fundRate: 0.05 })
  assert.equal(result.contributionBasis.estimatedSocialBase, 12000)
  assert.equal(result.months[0].social.items[0].actualBase, 15000)
  assert.equal(result.months[0].social.items[1].actualBase, 12000)
  assert.equal(result.months[0].fund.employeeAmount, 501)
  assert.deepEqual(result.months.filter(month => month.signingBonus).map(month => month.month), [6, 12])
  for (const schedule of ['monthly', 'semiannual', 'one-time']) {
    for (const type of ['social', 'fund']) assert.equal(isSigningBonusIncludedInBase(getAdditionalIncomeRule('hangzhou'), type, schedule), true)
  }
})

test('城市对比自动覆盖五城并保留调用者指定城市的能力', () => {
  const input = { salary: 30000, bonus: 100000, fundRate: 0.12, supplementaryFundRate: 0.05 }
  const result = compareCities(input)
  assert.deepEqual(result.map(item => item.city), Object.keys(CITY_META))
  assert.equal(result.length, 5)
  assert.equal(result.find(item => item.city === 'hangzhou').annualTotalSupplementaryFund, 0)
  assert.deepEqual(compareCities(input, ['hangzhou']).map(item => item.city), ['hangzhou'])
})

test('五城每月每项政策完整且无重叠，均保留可追溯来源', () => {
  for (const city of Object.keys(CITY_META)) {
    for (const rules of [...Object.values(SOCIAL_INSURANCE_RULES[city]), HOUSING_FUND_RULES[city]]) {
      for (let month = 1; month <= 12; month++) {
        const date = `2026-${String(month).padStart(2, '0')}-15`
        assert.equal(rules.filter(rule => rule.effectiveFrom <= date && rule.effectiveTo >= date).length, 1)
        const policy = getEffectiveRule(rules, date)
        assert.ok(policy.source.name)
        assert.ok(new URL(policy.source.url).hostname)
      }
    }
  }
})

test('广东新通知统一年初养老下限并在七月切换上下限', () => {
  for (const city of ['guangzhou', 'shenzhen']) {
    for (const [date, lower, upper] of [['2026-01-01', 5510, 27549], ['2026-06-30', 5510, 27549], ['2026-07-01', 5521, 27603]]) {
      const low = calculateSocialInsurance({ city, date, salary: 1000 }).items[0]
      const high = calculateSocialInsurance({ city, date, salary: 100000 }).items[0]
      assert.equal(low.actualBase, lower)
      assert.equal(high.actualBase, upper)
      assert.equal(Boolean(low.policy.provisional), false)
    }
  }
})
