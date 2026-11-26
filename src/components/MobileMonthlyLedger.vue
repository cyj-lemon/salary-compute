<script setup>
import { ChevronDown } from 'lucide-vue-next'
import MonthCalculationDetail from './MonthCalculationDetail.vue'
import { formatMoney } from '../utils/formatters.js'

defineProps({
  months: { type: Array, required: true },
  summary: { type: Object, required: true },
  expandedMonth: { type: Number, default: null },
})
defineEmits(['toggle'])
</script>

<template>
  <div class="mobile-months" aria-label="月度工资卡片">
    <article v-for="month in months" :key="month.month" class="month-card" :class="{ expanded: expandedMonth === month.month }">
      <button
        type="button"
        class="month-card-toggle"
        :aria-label="`${expandedMonth === month.month ? '收起' : '展开'} ${month.month} 月工资明细`"
        :aria-expanded="expandedMonth === month.month"
        :aria-controls="`mobile-month-${month.month}`"
        @click="$emit('toggle', month.month)"
      >
        <span class="month-card-label"><strong>{{ month.month }} 月</strong><small>工资明细</small></span>
        <span class="month-card-cash"><small>现金到手</small><strong>{{ formatMoney(month.takeHome) }}</strong></span>
        <ChevronDown :size="18" />
      </button>
      <dl class="month-card-overview">
        <div><dt>当月个税</dt><dd class="tax-cell">{{ formatMoney(month.currentTax) }}</dd></div>
        <div><dt>含双边公积金所得</dt><dd class="income-with-fund-cell">{{ formatMoney(month.incomeWithFund) }}</dd></div>
      </dl>
      <div v-if="expandedMonth === month.month" :id="`mobile-month-${month.month}`" class="month-card-detail">
        <dl class="month-contributions">
          <div><dt>税前收入</dt><dd>{{ formatMoney(month.grossSalary) }}</dd></div>
          <div v-for="item in month.social.items" :key="item.key"><dt>个人{{ item.label }}</dt><dd>{{ formatMoney(item.employeeAmount) }}</dd></div>
          <div><dt>个人社保合计</dt><dd>{{ formatMoney(month.social.employeeTotal) }}</dd></div>
          <div><dt>个人公积金</dt><dd>{{ formatMoney(month.fund.employeeAmount) }}</dd></div>
        </dl>
        <MonthCalculationDetail :month="month" />
      </div>
    </article>
    <section class="mobile-year-total" aria-label="全年工资性收入汇总">
      <h3>全年工资性收入汇总</h3>
      <dl class="month-contributions">
        <div><dt>税前工资性收入</dt><dd>{{ formatMoney(summary.annualSalaryGross) }}</dd></div>
        <div><dt>个人社保</dt><dd>{{ formatMoney(summary.annualSocial) }}</dd></div>
        <div><dt>工资个税</dt><dd>{{ formatMoney(summary.regularTax) }}</dd></div>
        <div><dt>现金到手</dt><dd class="takehome-cell">{{ formatMoney(summary.annualSalaryTakeHome) }}</dd></div>
        <div><dt>含双边公积金所得</dt><dd class="income-with-fund-cell">{{ formatMoney(summary.annualSalaryTakeHome + summary.annualTotalFund) }}</dd></div>
      </dl>
    </section>
  </div>
</template>
