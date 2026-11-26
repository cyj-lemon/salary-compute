// 2026-11-26 复核。官网受限的文件保留原文地址与已交叉核对的转载地址。
// 下载状态、原件及哈希见 docs/policies；不得把转载下载成功标成官网成功。
const source = (name, url, extra = {}) => ({ name, url, ...extra })

export const HANGZHOU_POLICY_SOURCES = {
  socialBase: source('浙江省人社厅：2026 社保基数（浙人社发〔2026〕52号）',
    'https://rlsbt.zj.gov.cn/col/col1229506773/art/2026/art_2b4555c11a034b9e874038cbff2f84fb.html', {
      mirrorUrl: 'https://hrlib.ciic-cloud.cn/news/info?id=01m4f3xa76m7qkfafr0en9rns3',
    }),
  socialBaseExplanation: source('浙江省人社厅：2026 社保基数政策解读',
    'https://rlsbt.zj.gov.cn/col/col1229101513/art/2026/art_e8b496ab59834390884b8d375cff1651.html', {
      mirrorUrl: 'https://hrlib.ciic-cloud.cn/news/info?id=01m4f3zq07fxcw61gnzv9j4pxy',
    }),
  pension: source('浙江省税务局：企业养老单位缴费比例自 2025 年起为 16%',
    'https://zhejiang.chinatax.gov.cn/art/2025/1/21/art_22104_630903.html'),
  medical: source('杭州市政府公报：基本医疗保障办法（杭政函〔2025〕88号）',
    'https://z.hangzhou.com.cn/2020/hzrmzfgb/content/content_9124089.html'),
  unemployment: source('浙江省税务局：失业保险常规费率（浙人社发〔2015〕3号）',
    'https://zhejiang.chinatax.gov.cn/art/2015/1/15/art_8410_12307.html'),
  unemploymentExpiry: source('杭州市税务局：2026 年答复明确失业保险阶段性降费已到期',
    'https://zhejiang.chinatax.gov.cn/art/2026/5/6/art_13129_654020.html'),
  injury: source('浙江省：工伤保险费率管理办法（浙人社发〔2023〕58号）',
    'https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web2758/site/attach/0/106685e5f44b4729be88288d5788bf8f.pdf'),
  fund2025: source('杭州公积金发布：2025 缴存年度政策问答（杭州网转载）',
    'https://hznews.hangzhou.com.cn/chengshi/content/2025-07/17/content_9040801_0.htm'),
  fund2026: source('杭州公积金中心：2026 年度调整通知（杭公积金〔2026〕21号）',
    'https://gjj.hangzhou.gov.cn/col/col1229468386/art/2026/art_09cee14331fb44f2967fca0b8ac2ce27.html', {
      mirrorUrl: 'https://hznews.hangzhou.com.cn/jingji/content/2026-07/25/content_9263759.htm',
    }),
  minimumWage: source('杭州市政府：2026 年市区最低工资标准',
    'https://zfgb.hangzhou.gov.cn/10/102220263/t113220263024/530202.shtml'),
  fundMinimum: source('杭州发布：2026 年公积金最低基数与新增职工补缴说明（浙江在线转载）',
    'https://zzhz.zjol.com.cn/hz/202603/t20260323_31567707.shtml'),
  fundRounding: source('杭州市政府公报：公积金个人与单位缴存额分别四舍五入到元',
    'https://zfgb.hangzhou.gov.cn/15/105220253/t131220253054/524731.shtml'),
}

export const HANGZHOU_POLICY_NOTES = [
  '适用杭州市区普通单位职工；桐庐、淳安、建德以及灵活就业人员的缴存下限和参保方式不在本口径内。',
  '社保按 2026 年度最终基数 5,122–25,611 元回算全年，不模拟单位实际补差扣款月份；月度现金可能与当时工资条不同。',
  '医保个人 2%，单位 9.5% 已含生育保险 0.6%，不重复加收生育费。大病保险按医保个人账户划扣，不另从工资每月扣 4 元。',
  '失业保险个人 0.5%；阶段性降费到期后，单位暂按常规 1.5% 估算，实际以征收系统为准，不影响个人到手。',
  '公积金默认个人和单位各 12%，可调 5%–12%，两部分分别四舍五入到元。1 月起市区下限为 2,660 元，上限上半年为 40,694 元、7 月起为 42,151 元。',
  '浙江社保基数通知和解读已保存官网正文；杭州公积金年度通知的官网抓取受限，已核对官方发布转载及 PDF 原件，来源列表同时提供转载入口。',
]
