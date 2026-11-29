// The map: land drawn once and scaled by the zoom, points laid out in screen space around their institutions so that
// the points of one place spread out instead of covering one another at every zoom level.
import { GLYPH_RADIUS, glyph } from './glyph.js';

const { d3, topojson } = window;
const ZOOM_EXTENT = [0.8, 4000];
const LAYOUT_TICKS = 160;
const SETTLE_MS = 380;
const LABEL_FONT = '500 12px "Hanken Grotesk", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const LABEL_GAP = 12;
/** Room left around a framed region for the points that spread out from its institutions. */
const FRAME_MARGIN = 36;
/** How far a co-author link bows out from the straight line, as a share of its length. */
const LINK_BEND = 0.25;
/** Stroke widths of a co-author link, from one joint paper to the most any pair has. */
const LINK_WIDTHS = [1, 4];

/** [west, south, east, north] of each quick view. */
export const REGIONS = {
  all: null,
  europe: [-10.5, 36, 26, 60.5],
  uk: [-5.5, 50.3, 1.8, 56.6],
  'east-asia': [112, 20.5, 142, 39.5],
  'hong-kong': [114.08, 22.26, 114.32, 22.44],
  singapore: [103.64, 1.27, 103.99, 1.43],
};

export async function createMap(container, { entries, padding, labelOf, onSelect, onHover, onUserMove }) {
  const topology = await fetch('assets/vendor/world-50m.json').then((response) => {
    if (!response.ok) throw new Error(`world map: ${response.status}`);
    return response.json();
  });
  const land = topojson.feature(topology, topology.objects.land);
  const borders = topojson.mesh(topology, topology.objects.countries, (a, b) => a !== b);

  const svg = d3.select(container).append('svg');
  const world = svg.append('g');
  const spherePath = world.append('path').attr('class', 'sphere');
  const graticulePath = world.append('path').attr('class', 'graticule');
  const landPath = world.append('path').attr('class', 'land');
  const borderPath = world.append('path').attr('class', 'borders');
  const linkLayer = svg.append('g');
  const leaderLayer = svg.append('g');
  const anchorLayer = svg.append('g');
  const labelLayer = svg.append('g').attr('class', 'labels');
  const nodeLayer = svg.append('g');

  const projection = d3.geoNaturalEarth1();
  const geoPath = d3.geoPath(projection);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = LABEL_FONT;

  const nodes = entries.filter((entry) => entry.anchor).map((entry) => ({ id: entry.id, entry, r: GLYPH_RADIUS[entry.level] + 1, dx: 0, dy: 0 }));
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const mostPapers = d3.max(entries, (entry) => d3.max(entry.collaborators, (collaborator) => collaborator.papers)) ?? 1;
  const linkWidth = d3.scaleSqrt().domain([1, Math.max(mostPapers, 2)]).range(LINK_WIDTHS).clamp(true);
  let shown = nodes;
  let transform = d3.zoomIdentity;
  let lastBounds = null;
  let selectedId = null;
  /** The selected point while it has co-author links on the map. */
  let networkSource = null;

  const nodeSelection = nodeLayer.selectAll('g').data(nodes, (node) => node.id).join('g')
    .attr('class', 'node')
    .each(function remember(node) { node.element = this; })
    .html((node) => `<circle class="hit" r="${Math.max(node.r, 9)}"/><circle class="selection" r="${node.r + 2.5}"/><g class="body">${glyph({ status: node.entry.status, level: node.entry.level, kind: node.entry.kind })}</g>`)
    .on('click', (event, node) => { event.stopPropagation(); onSelect(node.id); })
    .on('pointerenter', (event, node) => onHover(node.entry, { x: node.x, y: node.y, r: node.r }))
    .on('pointerleave', () => onHover(null));
  const leaderSelection = leaderLayer.selectAll('line').data(nodes, (node) => node.id).join('line').attr('class', 'leader');
  let anchorSelection = anchorLayer.selectAll('circle');
  let linkSelection = linkLayer.selectAll('path');

  function anchorPoint(node) {
    return transform.apply(node.base);
  }

  function draw(selection, leaders) {
    selection.attr('transform', (node) => `translate(${node.x},${node.y})`);
    leaders
      .attr('x1', (node) => node.ax).attr('y1', (node) => node.ay)
      .attr('x2', (node) => node.x).attr('y2', (node) => node.y)
      .attr('stroke-opacity', (node) => (Math.hypot(node.dx, node.dy) > node.r + 2 ? 1 : 0));
  }

  /** Moves every point with its institution, keeping its spread in pixels; runs on every zoom frame. */
  function follow() {
    for (const node of shown) {
      [node.ax, node.ay] = anchorPoint(node);
      node.x = node.ax + node.dx;
      node.y = node.ay + node.dy;
    }
    draw(nodeSelection.filter((node) => node.visible), leaderSelection.filter((node) => node.visible));
    anchorSelection.attr('cx', (anchor) => transform.applyX(anchor.base[0])).attr('cy', (anchor) => transform.applyY(anchor.base[1]));
    drawLinks();
  }

  /** Where a point is drawn at this moment, which lags where it belongs while it glides into place. */
  function drawnPosition(node) {
    const { e, f } = node.element.transform.baseVal.getItem(0).matrix;
    return [e, f];
  }

  /** A quadratic curve between two points that always bows out to the same side of its direction. */
  function curve([x1, y1], [x2, y2]) {
    const cx = (x1 + x2) / 2 - (y2 - y1) * LINK_BEND;
    const cy = (y1 + y2) / 2 + (x2 - x1) * LINK_BEND;
    return `M${x1.toFixed(1)},${y1.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }

  function linkPath(link) {
    return curve(drawnPosition(networkSource), drawnPosition(link.node));
  }

  function drawLinks() {
    if (networkSource) linkSelection.attr('d', linkPath);
  }

  /**
   * Draws the links now and redraws them on every frame for as long as their points may still glide. The links'
   * transition starts after the points' transitions, so on each frame it runs after them and its last frame sees where
   * they end.
   */
  function trackLinks() {
    drawLinks();
    linkSelection.transition().duration(SETTLE_MS).attrTween('d', function followPoints() {
      const path = d3.select(this);
      return () => linkPath(path.datum());
    });
  }

  /** Links the selected point to its visible co-authors, raises them and dims every other point. */
  function showNetwork() {
    const source = nodesById.get(selectedId);
    const links = source?.visible
      ? source.entry.collaborators.map((collaborator) => ({ ...collaborator, node: nodesById.get(collaborator.id) })).filter((link) => link.node?.visible)
      : [];
    networkSource = links.length ? source : null;
    const linked = new Set(networkSource ? [source, ...links.map((link) => link.node)] : []);
    svg.attr('data-network', networkSource ? '' : null);
    nodeSelection.attr('data-linked', (node) => (linked.has(node) ? '' : null));
    leaderSelection.attr('data-linked', (node) => (linked.has(node) ? '' : null));
    nodeSelection.filter((node) => linked.has(node)).raise();
    nodeSelection.filter((node) => node.id === selectedId).raise();
    linkSelection = linkLayer.selectAll('path').data(links, (link) => link.pair)
      .join((enter) => enter.append('path').attr('class', 'link').attr('pathLength', 1), (update) => update, (exit) => exit.interrupt().remove())
      .attr('stroke-width', (link) => linkWidth(link.papers));
    trackLinks();
  }

  function seedSpread() {
    for (const members of d3.group(shown, (node) => node.entry.anchor.id).values()) {
      members.forEach((node, index) => {
        if (node.dx || node.dy || index === 0) return;
        node.dx = Math.cos(index * 2.4) * 4 * Math.sqrt(index);
        node.dy = Math.sin(index * 2.4) * 4 * Math.sqrt(index);
      });
    }
  }

  /** Spreads the points of the current view so none covers another, then glides them there. */
  function settle(animate) {
    seedSpread();
    for (const node of shown) {
      [node.ax, node.ay] = anchorPoint(node);
      node.x = node.ax + node.dx;
      node.y = node.ay + node.dy;
      node.vx = 0;
      node.vy = 0;
    }
    const simulation = d3.forceSimulation(shown)
      .force('x', d3.forceX((node) => node.ax).strength(0.22))
      .force('y', d3.forceY((node) => node.ay).strength(0.22))
      .force('collide', d3.forceCollide((node) => node.r).iterations(3))
      .stop();
    simulation.tick(LAYOUT_TICKS);
    for (const node of shown) {
      node.dx = node.x - node.ax;
      node.dy = node.y - node.ay;
    }
    const visibleNodes = nodeSelection.filter((node) => node.visible);
    const visibleLeaders = leaderSelection.filter((node) => node.visible);
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate && !reduceMotion) {
      draw(visibleNodes.transition().duration(SETTLE_MS).ease(d3.easeCubicOut), visibleLeaders.transition().duration(SETTLE_MS).ease(d3.easeCubicOut));
      trackLinks();
    } else {
      draw(visibleNodes, visibleLeaders);
      drawLinks();
    }
    placeLabels();
  }

  /** Names the institutions with the most points first, skipping a name that would overlap one already placed. */
  function placeLabels() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    const placed = [];
    const clusters = [...d3.group(shown, (node) => node.entry.anchor.id).values()]
      .map((members) => ({
        institution: members[0].entry.anchor,
        count: members.length,
        x: members[0].ax,
        y: members[0].ay + d3.max(members, (node) => Math.hypot(node.dx, node.dy) + node.r) + LABEL_GAP,
      }))
      .sort((a, b) => b.count - a.count);
    for (const cluster of clusters) {
      const label = labelOf(cluster.institution);
      const labelWidth = measure.measureText(`${label.name}${label.rank ? ` ${label.rank}` : ''}`).width + 6;
      const box = { left: cluster.x - labelWidth / 2, right: cluster.x + labelWidth / 2, top: cluster.y - 11, bottom: cluster.y + 4 };
      const inside = box.left > 0 && box.right < width && box.top > 0 && box.bottom < height;
      const free = placed.every((other) => box.right < other.left || box.left > other.right || box.bottom < other.top || box.top > other.bottom);
      if (inside && free) placed.push({ ...box, ...cluster, label });
    }
    labelLayer.selectAll('text').data(placed, (item) => item.institution.id).join('text')
      .attr('class', 'place-label')
      .attr('text-anchor', 'middle')
      .attr('x', (item) => item.x)
      .attr('y', (item) => item.y)
      .html((item) => `${escapeXml(item.label.name)}${item.label.rank ? `<tspan class="rank" dx="4">${escapeXml(item.label.rank)}</tspan>` : ''}`);
  }

  function escapeXml(value) {
    return value.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
  }

  function drawAnchors() {
    const anchors = [...new Map(shown.map((node) => [node.entry.anchor.id, { id: node.entry.anchor.id, base: node.base }])).values()];
    anchorSelection = anchorLayer.selectAll('circle').data(anchors, (anchor) => anchor.id).join('circle').attr('class', 'anchor').attr('r', 1.8);
  }

  const zoom = d3.zoom()
    .scaleExtent(ZOOM_EXTENT)
    .clickDistance(4)
    .on('start', () => {
      nodeSelection.interrupt();
      leaderSelection.interrupt();
      linkSelection.interrupt();
      labelLayer.attr('data-moving', '');
    })
    .on('zoom', (event) => {
      transform = event.transform;
      world.attr('transform', transform);
      follow();
      if (event.sourceEvent) onUserMove();
    })
    .on('end', () => {
      labelLayer.attr('data-moving', null);
      settle(true);
    });
  svg.call(zoom).on('dblclick.zoom', null);
  svg.on('click', () => onSelect(null));

  function project() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    projection.fitExtent([[0, 0], [width, height]], { type: 'Sphere' });
    spherePath.attr('d', geoPath({ type: 'Sphere' }));
    graticulePath.attr('d', geoPath(d3.geoGraticule10()));
    landPath.attr('d', geoPath(land));
    borderPath.attr('d', geoPath(borders));
    for (const node of nodes) node.base = projection([node.entry.anchor.coordinates.lon, node.entry.anchor.coordinates.lat]);
  }

  function shownBounds() {
    const lons = shown.map((node) => node.entry.anchor.coordinates.lon);
    const lats = shown.map((node) => node.entry.anchor.coordinates.lat);
    return lons.length ? [d3.min(lons), d3.min(lats), d3.max(lons), d3.max(lats)] : [-170, -60, 170, 75];
  }

  function transformFor([west, south, east, north]) {
    const corners = d3.cross(d3.range(5).map((i) => west + ((east - west) * i) / 4), d3.range(5).map((i) => south + ((north - south) * i) / 4)).map((point) => projection(point));
    const [x0, x1] = d3.extent(corners, (point) => point[0]);
    const [y0, y1] = d3.extent(corners, (point) => point[1]);
    const pad = padding();
    const availableWidth = container.clientWidth - pad.left - pad.right - 2 * FRAME_MARGIN;
    const availableHeight = container.clientHeight - pad.top - pad.bottom - 2 * FRAME_MARGIN;
    const k = Math.min(Math.max(Math.min(availableWidth / Math.max(x1 - x0, 1e-6), availableHeight / Math.max(y1 - y0, 1e-6)), ZOOM_EXTENT[0]), ZOOM_EXTENT[1]);
    const centerX = pad.left + FRAME_MARGIN + availableWidth / 2;
    const centerY = pad.top + FRAME_MARGIN + availableHeight / 2;
    return d3.zoomIdentity.translate(centerX - (k * (x0 + x1)) / 2, centerY - (k * (y0 + y1)) / 2).scale(k);
  }

  function frameBounds(bounds, duration = 750) {
    lastBounds = bounds;
    svg.transition().duration(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration).call(zoom.transform, transformFor(bounds));
  }

  function frame(region) {
    frameBounds(REGIONS[region] ?? shownBounds());
  }

  function setVisible(ids) {
    for (const node of nodes) node.visible = ids.has(node.id);
    shown = nodes.filter((node) => node.visible);
    nodeSelection.attr('display', (node) => (node.visible ? null : 'none'));
    leaderSelection.attr('display', (node) => (node.visible ? null : 'none'));
    drawAnchors();
    follow();
    showNetwork();
    settle(true);
  }

  function select(id) {
    selectedId = id;
    highlight(null);
    nodeSelection.attr('data-selected', (node) => (node.id === id ? '' : null));
    showNetwork();
  }

  /** Picks one co-author's link and point out of the network, or none. */
  function highlight(id) {
    const linked = linkSelection.data().some((link) => link.id === id);
    svg.attr('data-focus', linked ? '' : null);
    linkSelection.attr('data-highlighted', (link) => (link.id === id ? '' : null));
    nodeSelection.attr('data-hovered', (node) => (linked && node.id === id ? '' : null));
  }

  /** Pans so that a point lies inside the part of the map that the panels leave open. */
  function reveal(id) {
    const node = nodes.find((candidate) => candidate.id === id && candidate.visible);
    if (!node) return;
    const pad = padding();
    const left = pad.left + FRAME_MARGIN;
    const right = container.clientWidth - pad.right - FRAME_MARGIN;
    const top = pad.top + FRAME_MARGIN;
    const bottom = container.clientHeight - pad.bottom - FRAME_MARGIN;
    if (node.x > left && node.x < right && node.y > top && node.y < bottom) return;
    const shiftX = (left + right) / 2 - node.x;
    const shiftY = (top + bottom) / 2 - node.y;
    svg.transition().duration(600).call(zoom.translateBy, shiftX / transform.k, shiftY / transform.k);
  }

  function zoomBy(factor) {
    svg.transition().duration(350).call(zoom.scaleBy, factor);
  }

  let size = `${container.clientWidth}x${container.clientHeight}`;
  function resize() {
    const next = `${container.clientWidth}x${container.clientHeight}`;
    if (next === size) return;
    size = next;
    project();
    svg.call(zoom.transform, transformFor(lastBounds ?? shownBounds()));
  }

  project();
  for (const node of nodes) node.visible = true;
  drawAnchors();
  new ResizeObserver(resize).observe(container);
  return { setVisible, select, highlight, reveal, frame, frameBounds, zoomBy, refreshLabels: placeLabels };
}
