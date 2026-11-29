import { drawerHtml } from './drawer.js';
import { glyph, glyphSvg } from './glyph.js';
import { LOCALES, esc, getLocale, pick, setLocale, t, tCount } from './i18n.js';
import { hydrateIcons, icon, infoHint } from './icons.js';
import { REGIONS, createMap } from './map.js';
import { LEVELS, STATUSES, loadModel, normalize, rankedInstitution } from './model.js';

const NARROW_QUERY = matchMedia('(max-width: 760px)');
const SEARCH_RESULTS = 8;
const THEME_KEY = 'pi-theme';
/** How much of the world around a point a search result frames, in degrees of longitude and latitude. */
const RESULT_SPAN = [3, 1.6];

const app = document.querySelector('.app');
const toolbar = document.querySelector('.toolbar');
const drawer = document.getElementById('drawer');
const drawerBody = document.getElementById('drawer-body');
const tooltip = document.getElementById('tooltip');
const searchInput = document.getElementById('search');
const searchResults = document.getElementById('search-results');
const topicFilter = document.getElementById('topic-filter');
const topicTrigger = document.getElementById('topic-trigger');
const topicMenu = document.getElementById('topic-menu');
const fellowChip = document.getElementById('fellow');
const legend = document.getElementById('legend');
const regions = document.getElementById('regions');

const state = { query: '', topics: new Set(), fellow: false, hiddenStatuses: new Set(), hiddenLevels: new Set(), region: 'all', selected: null, resultIndex: 0 };

const model = await loadModel();
/** The topics that at least one point has, which are the ones the topic filter offers. */
const usedTopics = [...model.topics.values()].filter((topic) => model.entries.some((entry) => entry.topics.has(topic.id)));

function matches(entry, ignoring = null) {
  if (state.query && !entry.search.includes(normalize(state.query.trim()))) return false;
  if (ignoring !== 'topics' && state.topics.size && ![...state.topics].some((topic) => entry.topics.has(topic))) return false;
  if (state.fellow && !entry.fellow) return false;
  if (ignoring !== 'status' && state.hiddenStatuses.has(entry.status)) return false;
  if (ignoring !== 'level' && state.hiddenLevels.has(entry.level)) return false;
  return true;
}

function labelOf(institution) {
  const qs = rankedInstitution(institution, model.institutions).qs_cs;
  const rank = qs ? (qs.rank ? `${qs.tied ? '=' : '#'}${qs.rank}` : `${qs.band[0]}–${qs.band[1]}`) : '';
  return { name: institution.short ?? pick(institution.name).value, rank };
}

function mapPadding() {
  const open = app.dataset.drawer === 'open';
  const narrow = NARROW_QUERY.matches;
  return {
    top: toolbar.getBoundingClientRect().bottom + 8,
    right: open && !narrow ? drawer.getBoundingClientRect().width + 24 : 16,
    bottom: narrow ? (open ? drawer.getBoundingClientRect().height + 8 : 120) : 64,
    left: 16,
  };
}

// ---------- tooltip ----------
function showTooltip(entry, point) {
  if (!entry) {
    tooltip.hidden = true;
    return;
  }
  const name = entry.kind === 'person' ? esc(entry.person.name.en) : esc(pick(entry.group.name).value);
  const place = entry.institutions.map((institution) => institution.short ?? pick(institution.name).value).join(' · ');
  const honors = entry.honors.slice(0, 3).map(({ honor }) => honor.short).join(' · ');
  const coauthors = entry.collaborators.length;
  tooltip.innerHTML = `<span class="name">${name}</span><span class="meta">${esc(place)}</span>
    <span class="status">${glyphSvg({ status: entry.status, level: 0, kind: entry.kind })}${esc(t(`status.${entry.status}`))}</span>
    ${honors ? `<span class="meta">${esc(honors)}</span>` : ''}
    ${coauthors ? `<span class="meta with-icon"><span class="icon">${icon('coauthors')}</span>${esc(tCount('coauthorCount', coauthors))}</span>` : ''}`;
  tooltip.hidden = false;
  const box = tooltip.getBoundingClientRect();
  const flip = point.x + point.r + 12 + box.width > window.innerWidth - 16;
  tooltip.style.left = `${flip ? point.x - point.r - 12 - box.width : point.x + point.r + 12}px`;
  tooltip.style.top = `${Math.max(8, point.y - box.height / 2)}px`;
}

// ---------- selection ----------
function select(id, { reveal = true } = {}) {
  state.selected = id;
  map.select(id);
  const entry = id ? model.entriesById.get(id) : null;
  if (entry) {
    drawerBody.innerHTML = drawerHtml(entry, model);
    drawerBody.scrollTop = 0;
    app.dataset.drawer = 'open';
    drawer.setAttribute('aria-hidden', 'false');
    history.replaceState(null, '', `#${id}`);
    if (reveal) requestAnimationFrame(() => map.reveal(id));
  } else {
    delete app.dataset.drawer;
    drawer.setAttribute('aria-hidden', 'true');
    history.replaceState(null, '', location.pathname + location.search);
  }
}

function frameEntry(entry) {
  const { lon, lat } = entry.anchor.coordinates;
  map.frameBounds([lon - RESULT_SPAN[0], lat - RESULT_SPAN[1], lon + RESULT_SPAN[0], lat + RESULT_SPAN[1]]);
}

drawerBody.addEventListener('click', (event) => {
  if (event.target.closest('[data-close]')) select(null);
  const person = event.target.closest('[data-select]');
  if (person) select(person.dataset.select);
  const topic = event.target.closest('[data-topic]');
  if (topic) setTopics(new Set([topic.dataset.topic]));
});

// Hovering or focusing a co-author row picks that person out on the map.
for (const [enter, leave] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  drawerBody.addEventListener(enter, (event) => {
    const row = event.target.closest('[data-coauthor]');
    if (row) map.highlight(row.dataset.coauthor);
  });
  drawerBody.addEventListener(leave, (event) => {
    if (event.target.closest('[data-coauthor]')) map.highlight(null);
  });
}

// ---------- topic filter ----------
function setTopics(topics) {
  state.topics = topics;
  renderTopicTrigger();
  syncTopicMenu();
  update();
}

function renderTopicTrigger() {
  const count = state.topics.size;
  topicTrigger.toggleAttribute('data-active', count > 0);
  topicTrigger.setAttribute('aria-label', count ? t('topicsChosen', { n: count }) : t('topics'));
  topicTrigger.innerHTML = `<span class="icon">${icon('topic')}</span>${esc(t('topics'))}${count ? `<span class="badge">${count}</span>` : ''}<span class="icon chevron">${icon('chevron')}</span>`;
}

/** How many points have each topic under every filter but the topic filter itself. */
function topicCounts() {
  const counts = new Map();
  for (const entry of model.entries.filter((candidate) => matches(candidate, 'topics'))) {
    for (const topic of entry.topics) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }
  return counts;
}

function renderTopicMenu() {
  const counts = topicCounts();
  const collation = getLocale() === 'zh' ? 'zh-CN' : 'en';
  const chips = usedTopics
    .map((topic) => ({ id: topic.id, name: pick(topic.name).value, count: counts.get(topic.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, collation))
    .map(({ id, name, count }) => `<button class="chip loop-edge" type="button" data-topic="${esc(id)}" aria-pressed="false">${esc(name)}<span class="count">${count}</span></button>`);
  topicMenu.innerHTML = `<div class="topic-menu-head"><span>${esc(t('topics'))}${infoHint(t('topicsHint'))}</span>
      <button class="pill quiet small-pill" type="button" data-clear-topics>${esc(t('clearTopics'))}</button></div>
    ${chips.length ? `<div class="topic-chips">${chips.join('')}</div>` : `<p class="empty">${esc(t('noTopics'))}</p>`}`;
  syncTopicMenu();
}

/** Marks the chosen topics in the open menu without rebuilding it, so that keyboard focus stays where it is. */
function syncTopicMenu() {
  for (const chip of topicMenu.querySelectorAll('[data-topic]')) chip.setAttribute('aria-pressed', String(state.topics.has(chip.dataset.topic)));
  const clear = topicMenu.querySelector('[data-clear-topics]');
  if (clear) clear.disabled = !state.topics.size;
}

function openTopicMenu() {
  renderTopicMenu();
  topicMenu.hidden = false;
  topicTrigger.setAttribute('aria-expanded', 'true');
}

function closeTopicMenu() {
  topicMenu.hidden = true;
  topicTrigger.setAttribute('aria-expanded', 'false');
  hintCard.hidden = true;
}

topicTrigger.addEventListener('click', () => (topicMenu.hidden ? openTopicMenu() : closeTopicMenu()));

topicMenu.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-topic]');
  if (chip) {
    const topics = new Set(state.topics);
    topics.has(chip.dataset.topic) ? topics.delete(chip.dataset.topic) : topics.add(chip.dataset.topic);
    setTopics(topics);
  } else if (event.target.closest('[data-clear-topics]')) {
    setTopics(new Set());
  }
});

document.addEventListener('pointerdown', (event) => {
  if (!topicMenu.hidden && !topicFilter.contains(event.target)) closeTopicMenu();
});
topicFilter.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !topicFilter.contains(event.relatedTarget)) closeTopicMenu();
});

// ---------- Fellow ----------
function renderFellow() {
  fellowChip.innerHTML = `<span class="icon">${icon('fellow')}</span>${esc(t('fellow'))}`;
  fellowChip.dataset.hint = t('fellowHint');
}

fellowChip.addEventListener('click', () => {
  state.fellow = !state.fellow;
  fellowChip.setAttribute('aria-pressed', String(state.fellow));
  update();
});

// ---------- legend ----------
function renderLegend() {
  const statusCounts = d3.rollup(model.entries.filter((entry) => matches(entry, 'status')), (group) => group.length, (entry) => entry.status);
  const levelCounts = d3.rollup(model.entries.filter((entry) => matches(entry, 'level')), (group) => group.length, (entry) => entry.level);
  const statuses = STATUSES.map((status) => `<button class="legend-item" type="button" data-status="${status}" aria-pressed="${!state.hiddenStatuses.has(status)}">
      ${glyphSvg({ status, level: 0 }, 6)}<span class="label">${esc(t(`status.${status}`))}</span><span class="count">${statusCounts.get(status) ?? 0}</span></button>`);
  const levels = LEVELS.map((level) => `<button class="legend-item" type="button" data-level="${level}" aria-pressed="${!state.hiddenLevels.has(level)}" aria-label="${esc(t('levelTitle'))} ${level}">
      ${glyphSvg({ status: 'potential', level })}<span class="count">${levelCounts.get(level) ?? 0}</span></button>`);
  legend.innerHTML = `<div class="legend-head"><span>${esc(t('statusTitle'))}${infoHint(t('statusHint'))}</span>
      <button class="icon-button quiet small legend-toggle" type="button" data-legend-toggle aria-label="${esc(t('legend'))}"><span class="icon">${icon('layers')}</span></button></div>
    <div class="legend-body">
      <div class="legend-grid">${statuses.join('')}</div>
      <div class="legend-head"><span>${esc(t('levelTitle'))}${infoHint(t('levelHint'))}</span></div>
      <div class="legend-levels">${levels.join('')}</div>
    </div>`;
}

legend.addEventListener('click', (event) => {
  if (event.target.closest('[data-legend-toggle]')) {
    legend.toggleAttribute('data-collapsed');
    return;
  }
  const item = event.target.closest('.legend-item');
  if (!item) return;
  const [hidden, value] = item.dataset.status ? [state.hiddenStatuses, item.dataset.status] : [state.hiddenLevels, Number(item.dataset.level)];
  hidden.has(value) ? hidden.delete(value) : hidden.add(value);
  update();
});

// ---------- quick views ----------
function renderRegions() {
  regions.innerHTML = `<span class="thumb"></span>${Object.keys(REGIONS).map((region) => `<button class="segment" type="button" data-region="${region}" aria-pressed="${state.region === region}">${esc(t(`region.${region}`))}</button>`).join('')}`;
  placeThumb();
}

function placeThumb() {
  const thumb = regions.querySelector('.thumb');
  const chosen = regions.querySelector(`[data-region="${state.region}"]`);
  thumb.toggleAttribute('data-hidden', !chosen);
  if (!chosen) return;
  thumb.style.width = `${chosen.offsetWidth}px`;
  thumb.style.transform = `translateX(${chosen.offsetLeft}px)`;
}

function chooseRegion(region) {
  state.region = region;
  for (const button of regions.querySelectorAll('.segment')) button.setAttribute('aria-pressed', String(button.dataset.region === region));
  placeThumb();
}

regions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-region]');
  if (!button) return;
  chooseRegion(button.dataset.region);
  map.frame(button.dataset.region);
});
document.getElementById('zoom-in').addEventListener('click', () => map.zoomBy(1.6));
document.getElementById('zoom-out').addEventListener('click', () => map.zoomBy(1 / 1.6));

// ---------- search ----------
function searchMatches() {
  if (!state.query.trim()) return [];
  return model.entries.filter((entry) => entry.anchor && matches(entry))
    .sort((a, b) => b.level - a.level || nameOf(a).localeCompare(nameOf(b)))
    .slice(0, SEARCH_RESULTS);
}

function nameOf(entry) {
  return entry.kind === 'person' ? entry.person.name.en : pick(entry.group.name).value;
}

function renderResults() {
  const results = searchMatches();
  searchResults.hidden = !state.query.trim() || document.activeElement !== searchInput;
  state.resultIndex = Math.min(state.resultIndex, Math.max(results.length - 1, 0));
  searchResults.innerHTML = results.length
    ? results.map((entry, index) => `<li role="option" data-id="${esc(entry.id)}" aria-selected="${index === state.resultIndex}">${glyphSvg({ status: entry.status, level: entry.level, kind: entry.kind })}<span>${esc(nameOf(entry))}</span><span class="result-place">${esc(labelOf(entry.anchor).name)}</span></li>`).join('')
    : `<li class="empty">${esc(t('noMatch'))}</li>`;
  return results;
}

function chooseResult(id) {
  const entry = model.entriesById.get(id);
  searchInput.blur();
  searchResults.hidden = true;
  chooseRegion(null);
  frameEntry(entry);
  select(id, { reveal: false });
}

searchInput.addEventListener('input', () => {
  state.query = searchInput.value;
  state.resultIndex = 0;
  update();
});
searchInput.addEventListener('focus', renderResults);
searchInput.addEventListener('blur', () => { searchResults.hidden = true; });
searchInput.addEventListener('keydown', (event) => {
  const results = searchMatches();
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    state.resultIndex = (state.resultIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % Math.max(results.length, 1);
    renderResults();
  } else if (event.key === 'Enter' && results.length) {
    chooseResult(results[state.resultIndex].id);
  } else if (event.key === 'Escape') {
    searchInput.value = '';
    state.query = '';
    update();
  }
});
// Choosing a result happens on pointerdown, before the input's blur closes the list.
searchResults.addEventListener('pointerdown', (event) => {
  const item = event.target.closest('[data-id]');
  if (!item) return;
  event.preventDefault();
  chooseResult(item.dataset.id);
});

// ---------- hints ----------
const hintCard = document.createElement('div');
hintCard.className = 'hint-card glass';
hintCard.hidden = true;
document.body.append(hintCard);

function showHint(target) {
  hintCard.textContent = target.dataset.hint;
  hintCard.hidden = false;
  const anchor = target.getBoundingClientRect();
  const box = hintCard.getBoundingClientRect();
  const below = anchor.bottom + 8 + box.height < window.innerHeight;
  hintCard.style.left = `${Math.min(Math.max(8, anchor.left + anchor.width / 2 - box.width / 2), window.innerWidth - box.width - 8)}px`;
  hintCard.style.top = `${below ? anchor.bottom + 8 : anchor.top - 8 - box.height}px`;
}

for (const [show, hide] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  document.addEventListener(show, (event) => {
    const target = event.target.closest?.('[data-hint]');
    if (target) showHint(target);
  });
  document.addEventListener(hide, (event) => {
    if (event.target.closest?.('[data-hint]')) hintCard.hidden = true;
  });
}

// ---------- language and theme ----------
function renderText() {
  for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
  searchInput.placeholder = t('search');
  searchInput.setAttribute('aria-label', t('search'));
  const localeButton = document.getElementById('locale');
  localeButton.textContent = t('otherLocale');
  localeButton.lang = getLocale() === 'zh' ? 'en' : 'zh-CN';
  for (const [id, key] of [['theme', 'theme'], ['zoom-in', 'zoomIn'], ['zoom-out', 'zoomOut']]) {
    const button = document.getElementById(id);
    button.setAttribute('aria-label', t(key));
    button.dataset.hint = t(key);
  }
  renderTopicTrigger();
  renderFellow();
  renderLegend();
  renderRegions();
}

document.getElementById('locale').addEventListener('click', () => {
  setLocale(LOCALES.find((other) => other !== getLocale()));
  renderText();
  map.refreshLabels();
  if (state.selected) select(state.selected, { reveal: false });
});

document.getElementById('theme').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* The choice then lasts for this visit only. */ }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!topicMenu.hidden) {
    closeTopicMenu();
    topicTrigger.focus();
  } else if (state.selected && document.activeElement !== searchInput) {
    select(null);
  }
});

// ---------- start ----------
function update() {
  map.setVisible(new Set(model.entries.filter((entry) => matches(entry)).map((entry) => entry.id)));
  renderLegend();
  renderResults();
}

document.getElementById('brand-mark').innerHTML = glyph({ status: 'open', level: 4 });
hydrateIcons(document);
setLocale(getLocale());
renderText();
if (NARROW_QUERY.matches) legend.setAttribute('data-collapsed', '');

const map = await createMap(document.getElementById('map'), {
  entries: model.entries,
  padding: mapPadding,
  labelOf,
  onSelect: (id) => select(id),
  onHover: showTooltip,
  onUserMove: () => {
    if (state.region) chooseRegion(null);
  },
});
update();
map.frame('all');
const linked = decodeURIComponent(location.hash.slice(1));
if (model.entriesById.has(linked)) select(linked);
