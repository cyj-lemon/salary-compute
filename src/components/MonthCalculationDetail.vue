<script setup>
import { formatMoney, formatCompact, formatRate } from '../utils/formatters.js'

defineProps({ month: { type: Object, required: true } })
</script>

<template>
  <div class="calculation-detail">
    <div class="formula-block">
      <span>累计应纳税所得额</span>
      <strong>{{ formatMoney(month.cumulativeTaxable) }}</strong>
      <p>{{ formatCompact(month.cumulativeIncome) }} 累计收入 − {{ formatCompact(month.cumulativeBasicDeduction) }} 基本减除 − {{ formatCompact(month.cumulativeSocial + month.cumulativeFund) }} 专项扣除 − {{ formatCompact(month.cumulativeSpecial + month.cumulativeOther) }} 其他扣除</p>
      <p class="income-formula">当月：{{ formatCompact(month.baseSalary) }} 基础工资<span v-if="month.housingAllowance"> + {{ formatCompact(month.housingAllowance) }} 房补</span><span v-if="month.signingBonus"> + {{ formatCompact(month.signingBonus) }} 签字费</span></p>
    </div>
    <dl>
      <div><dt>累计收入</dt><dd>{{ formatMoney(month.cumulativeIncome) }}</dd></div>
      <div><dt>累计基本减除</dt><dd>{{ formatMoney(month.cumulativeBasicDeduction) }}</dd></div>
      <div><dt>累计专项扣除</dt><dd>{{ formatMoney(month.cumulativeSocial + month.cumulativeFund) }}</dd></div>
      <div><dt>累计附加扣除</dt><dd>{{ formatMoney(month.cumulativeSpecial) }}</dd></div>
      <div><dt>适用税率</dt><dd>{{ formatRate(month.taxRate) }}</dd></div>
      <div><dt>速算扣除数</dt><dd>{{ formatMoney(month.quickDeduction) }}</dd></div>
      <div><dt>累计应缴税额</dt><dd>{{ formatMoney(month.cumulativeTax) }}</dd></div>
      <div><dt>前期已缴税额</dt><dd>{{ formatMoney(month.previousPaidTax) }}</dd></div>
    </dl>
    <div class="base-detail">
      <span>当月实际缴费基数</span>
      <p v-for="item in month.social.items" :key="item.key">{{ item.label }} {{ formatCompact(item.actualBase) }} <small>个人 {{ formatRate(item.employeeRate) }}</small></p>
      <p>基本公积金 {{ formatCompact(month.fund.actualBase) }} <small>个人 {{ formatRate(month.fund.employeeRate) }} + 公司 {{ formatRate(month.fund.employerRate) }}</small></p>
      <p v-if="month.fund.supplementaryEmployeeRate > 0">补充公积金 {{ formatCompact(month.fund.actualBase) }} <small>个人 {{ formatRate(month.fund.supplementaryEmployeeRate) }} + 公司 {{ formatRate(month.fund.supplementaryEmployerRate) }}</small></p>
    </div>
  </div>
</template>
