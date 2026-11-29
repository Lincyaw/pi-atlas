// Interface text in both languages, and the reading of a record's Text object in the current one.
export const LOCALES = ['zh', 'en'];
const STORAGE_KEY = 'pi-locale';

const STRINGS = {
  zh: {
    title: 'PI 地图',
    search: '搜索 PI、机构或研究组',
    noMatch: '没有匹配的 PI',
    otherLocale: 'EN',
    theme: '切换深色与浅色',
    zoomIn: '放大',
    zoomOut: '缩小',
    legend: '图例',
    fellow: 'Fellow',
    fellowHint: '只显示持有 Fellow 头衔的 PI，包括学会 Fellow 和学院院士。',
    statusTitle: '招聘状态',
    statusHint: '点的颜色和形状表示此人名下最积极的岗位状态；没有岗位时表示导师线索。点击可隐藏或显示一类。',
    levelTitle: '荣誉档位',
    levelHint: '按荣誉等级之和分 0–4 档：国家科学院或工程院记 3，主要国际学会 Fellow 记 2，其他学会 Fellow 和讲席记 1。档位越高，点的样式越丰富。点击可隐藏或显示一档。',
    'status.open': '在招',
    'status.rolling': '滚动',
    'status.group': '组级',
    'status.unverified': '待核实',
    'status.closed': '已截止',
    'status.potential': '导师线索',
    'status.inactive': '荣休离任',
    topics: '研究方向',
    topicsChosen: '研究方向，已选 {n} 个',
    topicsHint: '只显示做任一所选方向的 PI；可多选。每个方向后的数字按其他筛选条件计算。',
    clearTopics: '清除',
    noTopics: '暂无研究方向',
    topicOnly: '只看这个方向',
    'region.all': '全部',
    'region.europe': '欧洲',
    'region.uk': '英国',
    'region.east-asia': '东亚',
    'region.hong-kong': '香港',
    'region.singapore': '新加坡',
    close: '关闭',
    institutions: '机构',
    honors: '荣誉',
    groups: '研究组',
    postings: '岗位',
    lead: '导师线索',
    profile: '个人页面',
    homepage: '个人主页',
    scholar: 'Google Scholar',
    dblp: 'DBLP',
    website: '机构官网',
    jobAd: '招聘页面',
    projectPage: '项目页面',
    related: '相关页面',
    groupPage: '研究组页面',
    deadline: '截止',
    'deadline.priority': '优先审',
    'deadline.review_start': '开始评审',
    daysLeft: '还剩 {n} 天',
    dueToday: '今天截止',
    daysAgo: '已过 {n} 天',
    startFrom: '最早入职 {date}',
    'role.pi': 'PI',
    'role.co_pi': '共同导师',
    'role.contact': '联系人',
    qs: 'QS 计算机',
    qsHint: 'QS 计算机科学与信息系统学科排名；「=」表示并列，校区沿用所属大学的名次。',
    coauthors: '合作者',
    coauthorsHint: '地图上与此人在 Semantic Scholar 合著过论文的 PI，按合著论文数排序，年份是首末两篇的年份。悬停一行可在地图上突出此人。',
    'coauthorCount.one': '{n} 位合作者',
    'coauthorCount.other': '{n} 位合作者',
    'paperCount.one': '{n} 篇合著',
    'paperCount.other': '{n} 篇合著',
    unnamed: '未公开 PI',
    sourceLanguage: '原文',
    machineTranslated: '机器翻译',
  },
  en: {
    title: 'PI Atlas',
    search: 'Search PIs, institutions or groups',
    noMatch: 'No matching PIs',
    otherLocale: '中文',
    theme: 'Switch between dark and light',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    legend: 'Legend',
    fellow: 'Fellow',
    fellowHint: 'Show only PIs who hold a Fellow title, including society Fellows and academy Fellows.',
    statusTitle: 'Recruitment',
    statusHint: 'The colour and shape of a point give the most active status among the person’s positions; with no position, they give the supervisor lead. Select one to hide or show it.',
    levelTitle: 'Honours',
    levelHint: 'Levels 0–4 add up the person’s honours: a national academy counts 3, a major international society Fellow 2, any other Fellow or chair 1. The higher the level, the richer the point. Select one to hide or show it.',
    'status.open': 'Open',
    'status.rolling': 'Rolling',
    'status.group': 'Group',
    'status.unverified': 'Unverified',
    'status.closed': 'Closed',
    'status.potential': 'Lead',
    'status.inactive': 'Retired',
    topics: 'Research topics',
    topicsChosen: 'Research topics, {n} chosen',
    topicsHint: 'Show only PIs who work on any of the chosen topics; several can be chosen. The number after each topic follows the other filters.',
    clearTopics: 'Clear',
    noTopics: 'No topics yet',
    topicOnly: 'Show only this topic',
    'region.all': 'All',
    'region.europe': 'Europe',
    'region.uk': 'UK',
    'region.east-asia': 'East Asia',
    'region.hong-kong': 'Hong Kong',
    'region.singapore': 'Singapore',
    close: 'Close',
    institutions: 'Institutions',
    honors: 'Honours',
    groups: 'Groups',
    postings: 'Positions',
    lead: 'Supervisor lead',
    profile: 'Profile',
    homepage: 'Homepage',
    scholar: 'Google Scholar',
    dblp: 'DBLP',
    website: 'Website',
    jobAd: 'Job posting',
    projectPage: 'Project page',
    related: 'Related page',
    groupPage: 'Group page',
    deadline: 'Deadline',
    'deadline.priority': 'Priority review',
    'deadline.review_start': 'Review begins',
    daysLeft: '{n} days left',
    dueToday: 'Due today',
    daysAgo: '{n} days ago',
    startFrom: 'Starts {date} or later',
    'role.pi': 'PI',
    'role.co_pi': 'Co-supervisor',
    'role.contact': 'Contact',
    qs: 'QS CS',
    qsHint: 'QS subject ranking in Computer Science and Information Systems; “=” marks a tie, and a campus takes its university’s rank.',
    coauthors: 'Co-authors',
    coauthorsHint: 'PIs on this map who co-authored papers with this person on Semantic Scholar, sorted by joint papers; the years are those of the first and the latest. Hover a row to pick the person out on the map.',
    'coauthorCount.one': '{n} co-author',
    'coauthorCount.other': '{n} co-authors',
    'paperCount.one': '{n} joint paper',
    'paperCount.other': '{n} joint papers',
    unnamed: 'PI not named',
    sourceLanguage: 'Original',
    machineTranslated: 'Machine translated',
  },
};

function storedLocale() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (LOCALES.includes(stored)) return stored;
  } catch { /* Storage can be blocked; the browser's language decides then. */ }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let locale = storedLocale();

export function getLocale() {
  return locale;
}

export function setLocale(next) {
  locale = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* The choice then lasts for this visit only. */ }
  document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';
  document.title = t('title');
}

export function t(key, vars = {}) {
  return STRINGS[locale][key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name]));
}

/** A phrase that counts n things: the key's ".one" or ".other" form, as the current language's plural rules choose. */
export function tCount(key, n) {
  const form = new Intl.PluralRules(locale === 'zh' ? 'zh-CN' : 'en').select(n) === 'one' ? 'one' : 'other';
  return t(`${key}.${form}`, { n });
}

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

/** The value of a Text object in the current language, else in the other one. */
export function pick(text) {
  const lang = text[locale] ? locale : LOCALES.find((other) => text[other]);
  return { value: text[lang], lang, machine: (text.mt ?? []).includes(lang) };
}

/**
 * A Text object as HTML, marked when it was machine translated, or when it is Chinese shown to an English reader. English
 * shown to a Chinese reader stays unmarked: titles and names of labs are often English in Chinese text too.
 */
export function textHtml(text) {
  const { value, lang, machine } = pick(text);
  const tags = [];
  if (lang !== locale && lang === 'zh') tags.push(`<span class="lang-tag" data-hint="${esc(t('sourceLanguage'))}">${lang.toUpperCase()}</span>`);
  if (machine) tags.push(`<span class="lang-tag" data-hint="${esc(t('machineTranslated'))}">MT</span>`);
  return `<span lang="${lang === 'zh' ? 'zh-CN' : 'en'}">${esc(value)}</span>${tags.join('')}`;
}

export function regionName(code) {
  return new Intl.DisplayNames([locale === 'zh' ? 'zh-CN' : 'en'], { type: 'region' }).of(code);
}

export function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}
