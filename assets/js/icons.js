// The line icons of aegis-bench-site's src/ui/icons.tsx: 16px drawings with a 1.4 stroke in the text colour.
import { esc } from './i18n.js';

const PATHS = {
  search: '<circle cx="7" cy="7" r="4.75"/><path d="m10.5 10.5 3 3"/>',
  close: '<path d="m4 4 8 8M12 4 4 12"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  minus: '<path d="M3.5 8h9"/>',
  theme: '<circle cx="8" cy="8" r="6.25"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor"/>',
  link: '<path d="M5.5 3.5h7v7M12.5 3.5l-9 9"/>',
  info: '<circle cx="8" cy="8" r="6.25"/><path d="M8 7.25v3.75M8 5h.01"/>',
  chevron: '<path d="m4.5 6.25 3.5 3.5 3.5-3.5"/>',
  topic: '<path d="M2.5 2.5h5l6 6-5 5-6-6z"/><path d="M5.25 5.25h.01"/>',
  coauthors: '<circle cx="3.75" cy="12.25" r="1.75"/><circle cx="12.25" cy="3.75" r="1.75"/><path d="M5 11Q5 5 11 5"/>',
  scholar: '<path d="M8 3 1.75 6.25 8 9.5l6.25-3.25z"/><path d="M4.25 7.6v3.15c1 .9 2.3 1.5 3.75 1.5s2.75-.6 3.75-1.5V7.6M14.25 6.25v3.5"/>',
  papers: '<path d="M4 2h5.5L12 4.5V14H4z"/><path d="M6 7h4M6 9.5h4M6 12h2.5"/>',
  fellow: '<path d="M5 1.75 7 6.6M11 1.75 9 6.6"/><circle cx="8" cy="10.25" r="3.75"/>',
  pin: '<path d="M8 14.25s4.5-4.2 4.5-7.75a4.5 4.5 0 0 0-9 0c0 3.55 4.5 7.75 4.5 7.75z"/><circle cx="8" cy="6.5" r="1.6"/>',
  calendar: '<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.75h11M5.5 2v3M10.5 2v3"/>',
  clock: '<circle cx="8" cy="8" r="6.25"/><path d="M8 4.75V8l2.25 1.5"/>',
  building: '<path d="M2 14h12M3.5 14V6.5L8 3.5l4.5 3V14M6.25 14v-3.5h3.5V14"/>',
  group: '<circle cx="6" cy="5.5" r="2.25"/><path d="M2 13.5c0-2.2 1.8-4 4-4s4 1.8 4 4M10.5 3.5a2.25 2.25 0 0 1 0 4.4M12 9.75c1.2.6 2 1.9 2 3.75"/>',
  person: '<circle cx="8" cy="5.5" r="2.75"/><path d="M3 14c0-2.75 2.25-5 5-5s5 2.25 5 5"/>',
  globe: '<circle cx="8" cy="8" r="6.25"/><path d="M1.75 8h12.5M8 1.75c1.7 1.8 2.5 3.9 2.5 6.25S9.7 12.45 8 14.25C6.3 12.45 5.5 10.35 5.5 8S6.3 3.55 8 1.75z"/>',
  briefcase: '<rect x="2" y="5" width="12" height="8.5" rx="1.5"/><path d="M5.75 5V3.5a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1V5M2 9h12"/>',
  layers: '<path d="m8 2 6 3-6 3-6-3z"/><path d="m2 8 6 3 6-3M2 11l6 3 6-3"/>',
  fit: '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>',
};
// Pictures with a right way up keep it when an icon button turns its icon on hover; arrows nudge their way instead.
const UPRIGHT = new Set(['plus', 'minus', 'fit', 'layers', 'person', 'globe', 'briefcase', 'building', 'group', 'topic', 'coauthors', 'scholar', 'papers']);

export function icon(name) {
  const attribute = name === 'link' ? ' data-direction="up-right"' : UPRIGHT.has(name) ? ' data-upright' : '';
  return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${attribute}>${PATHS[name]}</svg>`;
}

/** The ⓘ that holds an explanatory sentence, shown when it is hovered or focused. */
export function infoHint(hint) {
  return `<span class="info" tabindex="0" data-hint="${esc(hint)}"><span class="icon">${icon('info')}</span></span>`;
}

export function hydrateIcons(root) {
  for (const element of root.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
}
