// The details of one point, shown in the panel that slides in when the point is chosen.
import { glyphSvg } from './glyph.js';
import { esc, formatDate, pick, regionName, t, tCount, textHtml } from './i18n.js';
import { icon, infoHint } from './icons.js';
import { rankedInstitution } from './model.js';

const DAY_MS = 86_400_000;
const URGENT_DAYS = 14;
const LINK_KINDS = [['profile', 'person'], ['homepage', 'globe'], ['scholar', 'scholar'], ['dblp', 'papers']];

function iconLink(href, iconName, label) {
  return `<a class="icon-button quiet small" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(label)}" data-hint="${esc(label)}"><span class="icon">${icon(iconName)}</span></a>`;
}

function textLink(href, label) {
  return `<a class="link-row" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}<span class="icon">${icon('link')}</span></a>`;
}

/** Topics as chips; choosing one sets the topic filter to it. */
function topicChips(ids, topics) {
  if (!ids?.length) return '';
  const chips = ids.map((id) => `<button class="chip topic-tag" type="button" data-topic="${esc(id)}" data-hint="${esc(t('topicOnly'))}">${esc(pick(topics.get(id).name).value)}</button>`);
  return `<div class="topic-tags" role="group" aria-label="${esc(t('topics'))}">${chips.join('')}</div>`;
}

function initials(name) {
  const words = name.split(/[\s-]+/).filter(Boolean);
  return (words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
}

function header(entry) {
  const mark = `<span class="avatar-mark">${glyphSvg({ status: entry.status, level: entry.level, kind: entry.kind })}</span>`;
  const close = `<button class="icon-button quiet small" type="button" data-close aria-label="${esc(t('close'))}"><span class="icon">${icon('close')}</span></button>`;
  if (entry.kind === 'unit') {
    return `<header class="profile">
      <div class="avatar"><span class="initials">${icon('group')}</span>${mark}</div>
      <div class="profile-names"><h2>${textHtml(entry.group.name)}</h2><p class="alt">${esc(t('unnamed'))}</p></div>
      <div class="profile-actions">${entry.group.url ? iconLink(entry.group.url, 'group', t('groupPage')) : ''}${close}</div>
    </header>`;
  }
  const { person } = entry;
  const photo = person.photo
    ? `<img src="${esc(person.photo.file)}" alt="" loading="lazy">`
    : `<span class="initials">${esc(initials(person.name.en))}</span>`;
  const otherNames = [person.name.zh, person.name.native].filter(Boolean).map(esc).join(' · ');
  const links = LINK_KINDS.filter(([kind]) => person.links?.[kind]).map(([kind, iconName]) => iconLink(person.links[kind], iconName, t(kind)));
  return `<header class="profile">
    <div class="avatar">${photo}${mark}</div>
    <div class="profile-names">
      <h2>${esc(person.name.en)}</h2>
      ${otherNames ? `<p class="alt">${otherNames}</p>` : ''}
      ${person.title ? `<p class="title">${textHtml(person.title)}</p>` : ''}
      ${links.length ? `<div class="profile-links">${links.join('')}</div>` : ''}
    </div>
    <div class="profile-actions">${close}</div>
  </header>`;
}

/** The one-sentence summary of a person's research and their topics, under the name and title. */
function about(entry, topics) {
  if (entry.kind === 'unit') return '';
  const { summary, topics: ids } = entry.person;
  const chips = topicChips(ids, topics);
  if (!summary && !chips) return '';
  return `<div class="about">${summary ? `<p class="summary">${textHtml(summary)}</p>` : ''}${chips}</div>`;
}

function rankBadge(institution, institutions) {
  const ranked = rankedInstitution(institution, institutions);
  const qs = ranked.qs_cs;
  if (!qs) return '';
  const value = qs.rank ? `${qs.tied ? '=' : '#'}${qs.rank}` : `${qs.band[0]}–${qs.band[1]}`;
  const source = ranked === institution ? '' : ` · ${ranked.short ?? pick(ranked.name).value}`;
  return `<span class="rank-badge" tabindex="0" data-hint="${esc(t('qsHint'))}">${esc(t('qs'))}<b>${esc(value)}</b>${esc(source)}</span>`;
}

function institutionsSection(entry, institutions) {
  const rows = entry.institutions.map((institution) => {
    const city = institution.city ? pick(institution.city).value : null;
    const country = regionName(institution.country);
    const place = city && city !== country ? `${city} · ${country}` : country;
    return `<div class="place">
      <span class="place-name">${textHtml(institution.name)}</span>
      <span class="place-side">${rankBadge(institution, institutions)}${institution.website ? iconLink(institution.website, 'globe', t('website')) : ''}</span>
      <span class="place-meta"><span class="icon">${icon('pin')}</span>${esc(place)}${institution.location_note ? infoHint(pick(institution.location_note).value) : ''}</span>
    </div>`;
  });
  return `<section class="section"><h3>${esc(t('institutions'))}</h3>${rows.join('')}</section>`;
}

function honorsSection(entry) {
  if (!entry.honors.length) return '';
  const chips = entry.honors.map(({ honor, year, note }) => {
    const hint = [pick(honor.name).value, note ? pick(note).value : null].filter(Boolean).join(' · ');
    const tier = Array.from({ length: honor.tier }, () => '<i></i>').join('');
    return `<span class="honor" tabindex="0" data-hint="${esc(hint)}"${honor.fellow ? ' data-fellow' : ''}><span class="tier">${tier}</span>${esc(honor.short)}${year ? `<span class="year">${year}</span>` : ''}</span>`;
  });
  return `<section class="section"><h3>${esc(t('honors'))}</h3><div class="honors">${chips.join('')}</div></section>`;
}

function groupsSection(entry) {
  if (entry.kind === 'unit' || !entry.groups.length) return '';
  const rows = entry.groups.map((group) => `<div class="group-row">
    <span class="group-name">${textHtml(group.name)}${group.url ? iconLink(group.url, 'link', t('groupPage')) : ''}</span>
    ${group.focus ? `<span class="group-focus">${textHtml(group.focus)}</span>` : ''}
  </div>`);
  return `<section class="section"><h3>${esc(t('groups'))}</h3>${rows.join('')}</section>`;
}

function daysUntil(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const now = new Date();
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY_MS);
}

function deadlineFact(deadline) {
  const days = daysUntil(deadline.date);
  const countdown = days > 0 ? t('daysLeft', { n: days }) : days === 0 ? t('dueToday') : t('daysAgo', { n: -days });
  const time = deadline.time ? ` ${deadline.time}${deadline.tz ? ` ${deadline.tz.split('/').at(-1).replace('_', ' ')}` : ''}` : '';
  const kind = deadline.kind === 'hard' ? t('deadline') : t(`deadline.${deadline.kind}`);
  const flags = days < 0 ? ' data-past' : days <= URGENT_DAYS ? ' data-urgent' : '';
  return `<span><span class="icon">${icon('calendar')}</span>${esc(kind)} ${esc(formatDate(deadline.date))}${esc(time)} <span class="countdown"${flags}>${esc(countdown)}</span></span>`;
}

function yearRange(first, last) {
  return first === last ? String(first) : `${first}–${last}`;
}

function coauthorsSection(entry, entriesById) {
  if (!entry.collaborators.length) return '';
  const rows = entry.collaborators.map(({ id, papers, firstYear, lastYear }) => {
    const other = entriesById.get(id);
    const place = other.institutions[0];
    return `<button class="coauthor" type="button" data-select="${esc(id)}" data-coauthor="${esc(id)}">
      ${glyphSvg({ status: other.status, level: other.level, kind: other.kind })}
      <span class="coauthor-name">${esc(other.person.name.en)}</span>
      <span class="coauthor-papers">${esc(tCount('paperCount', papers))}</span>
      <span class="coauthor-place">${esc(place.short ?? pick(place.name).value)}</span>
      <span class="coauthor-years">${esc(yearRange(firstYear, lastYear))}</span>
    </button>`;
  });
  return `<section class="section"><h3>${esc(t('coauthors'))}${infoHint(t('coauthorsHint'))}</h3><div class="coauthors">${rows.join('')}</div></section>`;
}

function postingCard(posting, entry, model) {
  const facts = [];
  if (posting.deadline) facts.push(deadlineFact(posting.deadline));
  if (posting.deadline_text) facts.push(`<span><span class="icon">${icon('calendar')}</span>${textHtml(posting.deadline_text)}</span>`);
  if (posting.start_from) facts.push(`<span><span class="icon">${icon('clock')}</span>${esc(t('startFrom', { date: formatDate(posting.start_from) }))}</span>`);
  if (posting.city || posting.location_note) {
    const city = posting.city ? textHtml(posting.city) : '';
    facts.push(`<span><span class="icon">${icon('pin')}</span>${city}${posting.location_note ? infoHint(pick(posting.location_note).value) : ''}</span>`);
  }
  const others = (posting.people ?? []).filter((member) => member.id !== entry.id || member.role !== 'pi');
  const people = others.map((member) => {
    const person = model.people.get(member.id);
    const label = member.id === entry.id ? '' : esc(person.name.en);
    return `<button class="person-link" type="button" data-select="${esc(member.id)}"${member.id === entry.id ? ' disabled' : ''}>${label}<span class="role">${esc(t(`role.${member.role}`))}</span></button>`;
  });
  const links = [posting.url ? textLink(posting.url, t('jobAd')) : '', posting.page ? textLink(posting.page, t('projectPage')) : ''].join('');
  const foot = links + topicChips(posting.topics, model.topics);
  return `<article class="card">
    <div class="card-head">${glyphSvg({ status: posting.status, level: 0, kind: entry.kind })}<div><div class="card-title">${textHtml(posting.title)}</div><div class="card-status">${esc(t(`status.${posting.status}`))}</div></div></div>
    ${facts.length ? `<div class="card-facts">${facts.join('')}</div>` : ''}
    ${posting.note ? `<p class="card-note">${textHtml(posting.note)}</p>` : ''}
    ${people.length ? `<div class="people-list">${people.join('')}</div>` : ''}
    ${foot ? `<div class="card-foot">${foot}</div>` : ''}
  </article>`;
}

function leadCard(lead) {
  return `<article class="card">
    ${lead.label ? `<div class="card-title">${textHtml(lead.label)}</div>` : ''}
    ${lead.deadline_text ? `<div class="card-facts"><span><span class="icon">${icon('calendar')}</span>${textHtml(lead.deadline_text)}</span></div>` : ''}
    ${lead.note ? `<p class="card-note">${textHtml(lead.note)}</p>` : ''}
    ${lead.url ? `<div class="card-foot">${textLink(lead.url, t('related'))}</div>` : ''}
  </article>`;
}

export function drawerHtml(entry, model) {
  const postings = entry.postings.length
    ? `<section class="section"><h3>${esc(t('postings'))}</h3>${entry.postings.map((posting) => postingCard(posting, entry, model)).join('')}</section>`
    : '';
  const lead = entry.lead ? `<section class="section"><h3>${esc(t('lead'))}</h3>${leadCard(entry.lead)}</section>` : '';
  return `${header(entry)}${about(entry, model.topics)}
    <div class="status-line">${glyphSvg({ status: entry.status, level: 0, kind: entry.kind })}<span>${esc(t(`status.${entry.status}`))}</span></div>
    ${postings}${lead}${coauthorsSection(entry, model.entriesById)}${institutionsSection(entry, model.institutions)}${honorsSection(entry)}${groupsSection(entry)}`;
}
