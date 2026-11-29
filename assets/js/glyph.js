// The mark of a point: its core shows the recruitment status, the decoration around it the honour level.
const CORE_RADIUS = [3.6, 4, 4.2, 4.4, 4.6];
/** How far each level's mark reaches from its centre, which is also the room it takes on the map. */
export const GLYPH_RADIUS = [4.6, 7.2, 9.8, 11.4, 12.8];

function rays(count, from, to, offset) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + offset;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return `<line class="deco ray" x1="${(cos * from).toFixed(2)}" y1="${(sin * from).toFixed(2)}" x2="${(cos * to).toFixed(2)}" y2="${(sin * to).toFixed(2)}"/>`;
  }).join('');
}

const DECORATIONS = [
  () => '',
  () => '<circle class="deco ring-1" r="6.6"/>',
  () => `<circle class="deco ring-1" r="6.6"/>${rays(4, 8, 9.8, Math.PI / 4)}`,
  () => `<circle class="deco ring-1" r="6.6"/><circle class="deco ring-2" r="8.6"/>${rays(8, 9.6, 11.4, Math.PI / 8)}`,
  () => `<circle class="halo" r="12.8"/><circle class="loop-ring" r="6.6"/>${rays(12, 8.6, 10.6, 0)}<circle class="orbit" r="12.2"/>`,
];

function shape(kind, r, className) {
  return kind === 'unit'
    ? `<rect class="${className}" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" rx="1.4"/>`
    : `<circle class="${className}" r="${r}"/>`;
}

function leftHalf(kind, r) {
  return kind === 'unit'
    ? `<rect class="dot" x="${-r}" y="${-r}" width="${r}" height="${2 * r}"/>`
    : `<path class="dot" d="M0 ${-r}A${r} ${r} 0 0 0 0 ${r}Z"/>`;
}

function core(status, kind, r) {
  const dot = `<circle class="dot" r="${(r * 0.42).toFixed(2)}"/>`;
  const slash = r * 0.72;
  const parts = {
    open: shape(kind, r, 'core fill'),
    rolling: shape(kind, r - 0.7, 'core outline thick'),
    group: shape(kind, r, 'core outline') + leftHalf(kind, r),
    unverified: shape(kind, r, 'core outline') + dot,
    closed: shape(kind, r, 'core outline') + `<line class="slash" x1="${-slash}" y1="${slash}" x2="${slash}" y2="${-slash}"/>`,
    potential: shape(kind, r, 'core outline'),
    inactive: shape(kind, r - 0.4, 'core outline dotted'),
  };
  return `<g data-status="${status}">${parts[status]}</g>`;
}

/** The mark's SVG, centred on the origin. */
export function glyph({ status, level, kind = 'person' }) {
  return `<g class="glyph">${DECORATIONS[level]()}${core(status, kind, CORE_RADIUS[level])}</g>`;
}

/** A mark as a standalone SVG element, for the legend, the tooltip and the details. */
export function glyphSvg(mark, reach = GLYPH_RADIUS[4] + 1) {
  return `<svg viewBox="${-reach} ${-reach} ${2 * reach} ${2 * reach}" aria-hidden="true">${glyph(mark)}</svg>`;
}
