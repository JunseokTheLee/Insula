// Sitewide network page: every user, mapped by follow relationships.
// Needs js/graph-common.js for truncateLabel and js/common.js for
// fetchAllRows/selectProfiles/shownName/getSiteSettings, both loaded first.
"use strict";

let globalGraphSim = null;
let globalGraphToken = 0; // guards against a stale fetch finishing after a newer one started
let globalZoomBehavior = null; // set whenever the graph has nodes, so the toolbar buttons have something to drive
let globalFitAllView = null; // set alongside globalZoomBehavior — what the reset button calls
let globalRotationTimer = null;
// Set while a graph is on screen, so the "everyone / my network" switch can
// drive the same selection a node click makes. null before the first load
// and whenever the graph is empty.
let globalSelectNode = null;
let globalGraphNodeIds = new Set();
// Re-labels the switch from the graph's current selection. Set alongside
// globalSelectNode, for the auth listener at the bottom of this file.
let globalSyncViewTab = null;

// ---------- everyone / my network ----------
// "My network" is the selection a click on your own node already produces:
// you and the people you are connected to, highlighted and zoomed to fit,
// everyone else dimmed. Reusing that instead of filtering the data keeps one
// code path — and keeps the rest of the site visible around the edges, which
// is the point of a network view.
function setNetworkViewTab(which) {
  const all = document.getElementById('networkViewAll');
  const mine = document.getElementById('networkViewMine');
  if (!all || !mine) return;
  // Both false is a real state: looking at someone else's local network is
  // neither "everyone" nor "mine".
  all.setAttribute('aria-pressed', String(which === 'all'));
  mine.setAttribute('aria-pressed', String(which === 'mine'));
}
// Called from applySelection so the switch also reflects a plain node click:
// selecting your own node IS "my network", selecting someone else's is
// neither, and clearing the selection is "everyone".
function syncNetworkViewTab(selectedId) {
  setNetworkViewTab(selectedId == null ? 'all' : (selectedId === me.id ? 'mine' : null));
}
function showEveryoneNetwork() {
  if (globalSelectNode) globalSelectNode(null);
}
function showMyNetwork() {
  if (!me.id) { openAuthModal(); return; }
  // Graph not in yet (still loading, or nothing to draw). A member's page
  // opens on their own network by itself once it arrives, so a tap now —
  // the old habit of pressing this first — needs no answer, and "you're not
  // on the network" would be wrong.
  if (!globalSelectNode) return;
  // No profile row yet (brand-new account mid-onboarding) — there is no node
  // to centre on, so say so rather than silently doing nothing.
  if (!globalGraphNodeIds.has(me.id)) { toast(tr('networkNoMeYet')); return; }
  globalSelectNode(me.id);
}
document.getElementById('networkViewAll').onclick = showEveryoneNetwork;
document.getElementById('networkViewMine').onclick = showMyNetwork;
function stopGlobalGraph() {
  if (globalGraphSim) { globalGraphSim.stop(); globalGraphSim = null; }
  if (globalRotationTimer) { globalRotationTimer.stop(); globalRotationTimer = null; }
}
// Stashed right before navigating to a profile from a node click below, and
// consumed on the next load of this page (see loadGlobalNetwork) — lets the
// profile page's "Back" button return here with that same person's local
// network still selected/zoomed instead of the default view.
const NETWORK_SELECTION_KEY = 'weavoNetworkSelectedId';
// The stash is only honoured when this load is a trip back through history —
// the profile page's "Back" runs history.back(), as do the browser and app
// back gestures. Someone who goes on from that profile any other way leaves
// the stash behind, and their next visit from the nav bar must open on the
// default view, not on whoever they clicked last time.
function cameBackToNetworkPage() {
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type) return nav.type === 'back_forward';
    return !!performance.navigation && performance.navigation.type === 2; // TYPE_BACK_FORWARD, older WebKit
  } catch (e) { return false; }
}
const GLOBAL_GRAPH_ZOOM_STEP = 1.4;
document.getElementById('globalGraph-zoom-in').onclick = () => {
  if (!globalZoomBehavior) return;
  d3.select('#globalGraphSvg').transition().duration(150).call(globalZoomBehavior.scaleBy, GLOBAL_GRAPH_ZOOM_STEP);
};
document.getElementById('globalGraph-zoom-out').onclick = () => {
  if (!globalZoomBehavior) return;
  d3.select('#globalGraphSvg').transition().duration(150).call(globalZoomBehavior.scaleBy, 1 / GLOBAL_GRAPH_ZOOM_STEP);
};
document.getElementById('globalGraph-zoom-reset').onclick = () => {
  if (!globalFitAllView) return;
  globalFitAllView();
};
// One of five pastels for whoever has no photo, always the same one for the
// same person — the artist list picks it the same way (js/artists.js).
function personTone(id) {
  let n = 0;
  for (const ch of String(id)) n += ch.charCodeAt(0);
  return n % 5;
}
function globalNodeRadius(d) { return Math.max(9, Math.min(24, 9 + Math.sqrt(d.degree || 1) * 3.2)); }
// Every follow across the whole app, collapsed into an undirected pair per
// two users with a direction flag each way, so A-followed-B and B-followed-A
// (independent facts, same as the per-profile graph) render as one mutual
// link instead of two overlapping ones.
async function fetchGlobalGraphData() {
  weavoMark('network:fetch');
  // Both reads go through fetchAllRows: PostgREST caps a response at 1,000
  // rows and reports no error, so past a thousand members (or follows) the
  // graph would quietly drop people and links — and someone whose own node
  // was dropped would find "My network" answering that they aren't on the
  // network at all (CLAUDE.md 7).
  //
  // Sort keys have to be UNIQUE or rows repeat/vanish across page
  // boundaries. profiles uses its primary key (the default orderBy 'id').
  // user_saves has NO id column — its primary key is (saver_id, saved_id) —
  // so .order('saved_id') here combines with fetchAllRows' own
  // .order('saver_id') into order=saved_id,saver_id, which is exactly that
  // key. Leaving the default 'id' would fail outright with 42703.
  //
  // The English page shows English names (common.js "English names and
  // bios"). The check is for an older common.js, which can answer for a
  // minute after a deploy (CLAUDE.md 12). A name is a label and nothing more:
  // where somebody stands and how big they are comes from the order of the
  // ids and from the follows, so it is the same in both languages.
  const english = typeof selectProfiles === 'function';
  const profileCols = 'id,username,avatar_url';
  const readProfiles = cols => fetchAllRows(() => sb.from('profiles').select(cols, { count: 'exact' }));
  const [{ data: rows, error }, { data: profiles, error: profErr }] = await Promise.all([
    fetchAllRows(
      () => sb.from('user_saves')
        .select('saver_id,saved_id', { count: 'exact' })
        .order('saved_id', { ascending: true }),
      { orderBy: 'saver_id' }
    ),
    english ? selectProfiles(profileCols, readProfiles) : readProfiles(profileCols),
  ]);
  if (error) { console.error('load global network error:', error); return { nodes: [], links: [] }; }
  if (profErr) { console.error('load global network profiles error:', profErr); return { nodes: [], links: [] }; }
  if (!profiles || !profiles.length) return { nodes: [], links: [] };

  const visibleProfiles = profiles.filter(p => !isUserBlocked(p.id));

  const pairs = new Map(); // "smallerId|largerId" -> {a,b,aToB,bToA}
  for (const row of (rows || [])) {
    const followerId = row.saver_id, followedId = row.saved_id;
    if (!followerId || !followedId || followerId === followedId) continue;
    if (isUserBlocked(followerId) || isUserBlocked(followedId)) continue;
    const [a, b] = followerId < followedId ? [followerId, followedId] : [followedId, followerId];
    let p = pairs.get(`${a}|${b}`);
    if (!p) { p = { a, b, aToB: false, bToA: false }; pairs.set(`${a}|${b}`, p); }
    if (followerId === a) p.aToB = true; else p.bToA = true;
  }

  const degree = new Map();
  for (const p of pairs.values()) {
    degree.set(p.a, (degree.get(p.a) || 0) + 1);
    degree.set(p.b, (degree.get(p.b) || 0) + 1);
  }

  // Every profile becomes a node — including ones with no follows yet, which
  // just render as isolated, unconnected nodes — since this is the sitewide
  // "every user" view, not just the users who happen to be connected.
  const nodes = visibleProfiles.map(p => ({
    id: p.id, label: (english ? shownName(p) : p.username) || tr('anonymous'), avatar_url: p.avatar_url || '', degree: degree.get(p.id) || 0,
  }));
  const links = [...pairs.values()].map(p => ({
    source: p.aToB ? p.a : p.b,
    target: p.aToB ? p.b : p.a,
    kind: (p.aToB && p.bToA) ? 'mutual' : 'out',
  }));
  return { nodes, links };
}
async function loadGlobalNetwork() {
  weavoMark('network:build');
  const token = ++globalGraphToken;
  const panel = document.getElementById('globalGraphPanel');
  const svgEl = document.getElementById('globalGraphSvg');
  const empty = document.getElementById('globalGraphEmpty');
  const zoomToolbar = document.getElementById('globalGraphZoomToolbar');
  const zoomLevelEl = document.getElementById('globalGraph-zoom-level');
  stopGlobalGraph();
  svgEl.innerHTML = '';
  empty.style.display = 'none';
  zoomToolbar.style.display = 'none';
  zoomLevelEl.textContent = '100%';
  globalZoomBehavior = null;
  globalFitAllView = null;
  globalSelectNode = null;
  globalSyncViewTab = null;
  globalGraphNodeIds = new Set();
  // Nothing is drawn until the data arrives, so neither view is on yet —
  // lighting "Everyone" here would flash the wrong one at a member, whose
  // page opens on their own network (end of this function). The markup
  // starts the same way.
  setNetworkViewTab(null);

  const [{ nodes, links }, orbitSettings] = await Promise.all([
    fetchGlobalGraphData(),
    // Options are a nice-to-have here — the graph must still draw if the
    // settings row is unreachable, or if a cached older common.js has no
    // getSiteSettings at all (CLAUDE.md 12: files can be mixed for a minute
    // right after a deploy). Either way fall back to an empty object and the
    // default speed below.
    Promise.resolve().then(() => typeof getSiteSettings === 'function' ? getSiteSettings() : {}).catch(() => ({})),
  ]);
  if (token !== globalGraphToken) return; // a newer load superseded this one
  // The whole map, unless the start selection at the end of this function
  // narrows it — that runs in this same synchronous pass, so this state is
  // never painted on the way there.
  setNetworkViewTab('all');

  empty.style.display = nodes.length ? 'none' : 'flex';
  if (!nodes.length) return;
  globalGraphNodeIds = new Set(nodes.map(n => n.id));

  // Built while link.source/link.target are still plain ids (before
  // d3.forceLink below mutates them in place into node object references),
  // so a click handler can cheaply ask "is this node the selected one, or
  // one hop from it" without walking the live simulation links.
  const neighborsOf = new Map();
  for (const l of links) {
    if (!neighborsOf.has(l.source)) neighborsOf.set(l.source, new Set());
    if (!neighborsOf.has(l.target)) neighborsOf.set(l.target, new Set());
    neighborsOf.get(l.source).add(l.target);
    neighborsOf.get(l.target).add(l.source);
  }
  // Until something is selected no connection lines are shown at all. The
  // page can open with a node already selected — a member's own, or the one
  // being returned to (end of this function). Otherwise the first click on a
  // node selects it (revealing its local network and zooming to fit), and a
  // second click, on that node or any node in its now-visible local network,
  // navigates to that person's profile.
  let selectedId = null;

  const width  = panel.clientWidth  || 900;
  const height = panel.clientHeight || 500;

  const svg = d3.select(svgEl).attr('viewBox', `0 0 ${width} ${height}`);
  const defs = svg.append('defs');
  const arrow = (id, fill) => defs.append('marker').attr('id', id)
    .attr('viewBox', '0 -5 10 10').attr('refX', 24).attr('refY', 0)
    .attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto-start-reverse')
    .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', fill);
  // The colours of the lines themselves (css/network.css): sand for a follow
  // one way, coral for a follow both ways.
  arrow('gg-arrow-out', '#b3843f');
  arrow('gg-arrow-in',  '#e2603f');

  const root = svg.append('g');
  const zoomBehavior = d3.zoom().scaleExtent([0.25, 3]).on('zoom', ev => {
    root.attr('transform', ev.transform);
    zoomLevelEl.textContent = Math.round(ev.transform.k * 100) + '%';
  });
  svg.call(zoomBehavior);
  globalZoomBehavior = zoomBehavior;
  zoomToolbar.style.display = 'flex';

  const link = root.append('g').selectAll('line').data(links).join('line')
    .attr('class', d => 'pg-link' + (d.kind === 'mutual' ? ' pg-mutual' : ''))
    .attr('marker-end', d => `url(#${d.kind === 'mutual' ? 'gg-arrow-in' : 'gg-arrow-out'})`)
    .attr('marker-start', d => d.kind === 'mutual' ? 'url(#gg-arrow-in)' : null);

  const node = root.append('g').selectAll('g').data(nodes).join('g').attr('class', 'pg-node');

  node.each(function (d) {
    const g = d3.select(this);
    const r = globalNodeRadius(d);
    // The lower lip every plump piece of the site has: one flat circle a
    // little further down. (A shadow filter on every node would be redrawn on
    // every frame of the orbit.)
    g.append('circle').attr('class', 'pg-lip').attr('r', r + 1).attr('cy', 3);
    if (d.avatar_url) {
      const clipId = 'gg-clip-' + d.id;
      defs.append('clipPath').attr('id', clipId).append('circle').attr('r', r);
      g.append('image').attr('href', cdnUrl(d.avatar_url))
        .attr('x', -r).attr('y', -r).attr('width', r * 2).attr('height', r * 2)
        .attr('clip-path', `url(#${clipId})`).attr('preserveAspectRatio', 'xMidYMid slice');
      g.append('circle').attr('class', 'pg-ring').attr('r', r);
    } else {
      g.append('circle').attr('class', `pg-ring pg-fallback tone-${personTone(d.id)}`).attr('r', r);
      g.append('text').attr('class', 'pg-fallback-label').attr('font-size', r * 1.15).text(d.label.charAt(0).toUpperCase());
    }
    g.append('title').text(d.label);
  });

  const label = root.append('g').selectAll('text').data(nodes).join('text')
    .attr('class', 'pg-label').text(d => truncateLabel(d.label))
    .attr('dy', d => globalNodeRadius(d) + 15);

  // Draws every node/link/label at its current display position — d.dispX/
  // dispY when the ambient orbit below has taken over that node, else
  // d.x/d.y straight from the simulation (before orbiting starts, and for
  // whichever node is actively being dragged). Only ever *translates* each
  // node/label — never rotates one — so avatar photos and label text stay
  // upright no matter where the node has orbited to.
  function render() {
    link.attr('x1', d => d.source.dispX ?? d.source.x).attr('y1', d => d.source.dispY ?? d.source.y)
        .attr('x2', d => d.target.dispX ?? d.target.x).attr('y2', d => d.target.dispY ?? d.target.y);
    node.attr('transform', d => `translate(${d.dispX ?? d.x},${d.dispY ?? d.y})`);
    label.attr('x', d => d.dispX ?? d.x).attr('y', d => d.dispY ?? d.y);
  }
  // No ambient drift here (unlike the profile page's own local graph) — it
  // never lets the simulation fully settle, so by the time a click's
  // zoom-to-fit transition finishes the nodes have already jittered away
  // from the box it was framed for, and keep drifting further off after.
  // Letting the simulation cool down and stop keeps node positions (and
  // therefore the zoom) stable once settled.
  const sim = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(90).strength(0.5))
    .force('charge', d3.forceManyBody().strength(-220))
    .force('collide', d3.forceCollide(d => globalNodeRadius(d) + 12))
    .force('x', d3.forceX(width / 2).strength(0.03))
    .force('y', d3.forceY(height / 2).strength(0.03))
    .on('tick', render);
  // See the matching comment in profile-view.js's renderProfileGraphFor:
  // paints real coordinates before the first paint so arrowheads aren't
  // stuck orientation-less on that initial zero-length-line frame.
  render();
  globalGraphSim = sim;

  // ---------- slow ambient orbit ----------
  // Each node drifts in a slow circle around the panel's center at its own
  // settled distance from it, so the layout's overall shape (well-
  // connected nodes clustered near the middle, others further out) is
  // preserved rather than spinning as one rigid disc — and each node keeps
  // its own randomized pace (roughly 0.5x-1.5x of the base rate, picked
  // once and kept for its lifetime), so the motion reads as individually
  // drifting nodes rather than a single mechanism. This only ever moves a
  // node's *position* (d.dispX/dispY, read by render() above) — never its
  // own local orientation — so avatar photos and label text stay upright
  // throughout. Positions are captured once the simulation actually
  // settles (see the sim.on('end', ...) below and the restore path further
  // down); computing them off the transient spawn-cluster positions would
  // orbit around the wrong center entirely.
  // One turn every 5 minutes at 1x. The site option multiplies it — the
  // page ships at 3x (a turn every 100 s), which reads as "alive" rather
  // than "did that move?". Admin → Site options → Network.
  const ORBIT_BASE_RAD_PER_MS = (2 * Math.PI) / (5 * 60 * 1000);
  const orbitSpeed = Math.min(20, Math.max(0.25, Number(orbitSettings.networkOrbitSpeed) || 3));
  let orbitsInitialized = false;
  let orbitLastElapsed = 0;
  function initOrbitForNode(n, cx, cy) {
    const dx = n.x - cx, dy = n.y - cy;
    n.orbitRadius = Math.hypot(dx, dy);
    n.orbitAngle = Math.atan2(dy, dx);
    if (n.orbitSpeedMul === undefined) n.orbitSpeedMul = 0.5 + Math.random();
  }
  function initOrbits() {
    const cx = width / 2, cy = height / 2;
    for (const n of nodes) initOrbitForNode(n, cx, cy);
  }
  sim.on('end', () => {
    if (orbitsInitialized) return; // only ever the initial settle now that dragging (and its re-baseline) is gone
    orbitsInitialized = true;
    initOrbits();
  });
  // Different nodes orbit at different radii and speeds (that's the whole
  // point — see above), so two of them are bound to cross paths and
  // visually collide sometimes. The collide force that kept nodes apart
  // during the initial settle isn't running any more (the simulation is
  // stopped), so each orbit frame gets its own cheap pairwise separation
  // pass: any pair closer than their combined radii gets nudged apart
  // along the line between them. Recomputed fresh every frame from each
  // node's ideal orbit position (never accumulated), so it reads as a
  // gentle, stable "make room" nudge rather than jitter — and it's O(n^2)
  // over a few dozen nodes, cheap at 60fps.
  const NODE_MIN_GAP = 6;
  function resolveOrbitOverlaps() {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.dispX - a.dispX, dy = b.dispY - a.dispY;
          const dist = Math.hypot(dx, dy);
          const minDist = globalNodeRadius(a) + globalNodeRadius(b) + NODE_MIN_GAP;
          if (dist >= minDist) continue;
          // Exactly-coincident nodes have no direction to separate along —
          // fall back to a stable, index-derived direction instead of
          // Math.random() so it doesn't jitter frame to frame.
          const nx = dist > 0.01 ? dx / dist : Math.cos(i - j);
          const ny = dist > 0.01 ? dy / dist : Math.sin(i - j);
          const push = (minDist - dist) / 2;
          a.dispX -= nx * push; a.dispY -= ny * push;
          b.dispX += nx * push; b.dispY += ny * push;
        }
      }
    }
  }
  globalRotationTimer = d3.timer(elapsed => {
    const dt = elapsed - orbitLastElapsed;
    orbitLastElapsed = elapsed;
    if (!orbitsInitialized || selectedId != null) return; // paused while zoomed in on a selection, so the fitted frame stays put
    const cx = width / 2, cy = height / 2;
    for (const n of nodes) {
      n.orbitAngle += dt * ORBIT_BASE_RAD_PER_MS * orbitSpeed * n.orbitSpeedMul;
      n.dispX = cx + n.orbitRadius * Math.cos(n.orbitAngle);
      n.dispY = cy + n.orbitRadius * Math.sin(n.orbitAngle);
    }
    resolveOrbitOverlaps();
    render();
  });

  // Highlights the selected node + its direct neighbors, dims everyone
  // else, and reveals only the connection lines touching the selected
  // node — links stay invisible (see .pg-link in network.css) until
  // something is selected.
  function applySelection() {
    const neighbors = selectedId ? (neighborsOf.get(selectedId) || new Set()) : new Set();
    const isLocal = id => id === selectedId || neighbors.has(id);
    node.classed('pg-selected', d => d.id === selectedId);
    node.classed('pg-dimmed', d => selectedId != null && !isLocal(d.id));
    label.classed('pg-dimmed', d => selectedId != null && !isLocal(d.id));
    link.classed('pg-link-visible', l => selectedId != null && (l.source.id === selectedId || l.target.id === selectedId));
    if (selectedId) zoomToLocalNetwork(isLocal);
    syncNetworkViewTab(selectedId);
  }
  // Shared "pan/scale to fit this set of points" math — pts are current
  // on-screen display positions (dispX/dispY ?? x/y), not raw simulation
  // coordinates, so the fit always matches what's actually rendered right
  // now (e.g. mid-orbit), not where the simulation originally laid a node.
  const FIT_PADDING = 90;
  function fitTransformFor(pts) {
    const minX = Math.min(...pts.map(p => p.x)) - FIT_PADDING, maxX = Math.max(...pts.map(p => p.x)) + FIT_PADDING;
    const minY = Math.min(...pts.map(p => p.y)) - FIT_PADDING, maxY = Math.max(...pts.map(p => p.y)) + FIT_PADDING;
    const scale = Math.max(0.25, Math.min(3, Math.min(width / (maxX - minX), height / (maxY - minY))));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    return d3.zoomIdentity.translate(width / 2, height / 2).scale(scale).translate(-cx, -cy);
  }
  function currentPoint(n) { return { x: n.dispX ?? n.x, y: n.dispY ?? n.y }; }
  // Pans/scales the view to fit the selected node + its direct neighbors —
  // a one-time fit against their current display positions rather than
  // something that keeps following the (gently, perpetually orbiting)
  // layout afterward.
  function zoomToLocalNetwork(isLocal) {
    const pts = nodes.filter(n => isLocal(n.id)).map(currentPoint);
    if (!pts.length) return;
    svg.transition().duration(400).call(zoomBehavior.transform, fitTransformFor(pts));
  }
  // What the toolbar's reset/100% button drives — fits every node in the
  // graph into view, rather than just snapping back to a literal 1:1 zoom
  // at the origin (which, on a graph this size, usually only showed a
  // corner of it).
  function zoomToFitAll() {
    const pts = nodes.map(currentPoint);
    if (!pts.length) return;
    svg.transition().duration(400).call(zoomBehavior.transform, fitTransformFor(pts));
  }
  globalFitAllView = zoomToFitAll;
  // Clearing the selection only un-dims; the view also has to pull back out,
  // which is what the toolbar's reset button does.
  globalSelectNode = id => {
    selectedId = id;
    applySelection();
    if (id == null) zoomToFitAll();
  };
  globalSyncViewTab = () => syncNetworkViewTab(selectedId);

  node.on('click', (ev, d) => {
    ev.stopPropagation();
    const neighbors = neighborsOf.get(selectedId);
    if (selectedId != null && (d.id === selectedId || (neighbors && neighbors.has(d.id)))) {
      sessionStorage.setItem(NETWORK_SELECTION_KEY, d.id);
      location.href = profileUrl(d.id);
      return;
    }
    selectedId = d.id;
    applySelection();
  });
  // Clicking empty canvas clears the selection, hiding the connection
  // lines again — node clicks above stop propagation, so this only fires
  // on an actual background click.
  svg.on('click', () => {
    if (selectedId == null) return;
    selectedId = null;
    applySelection();
  });

  // Which local network the page opens on.
  // 1. The profile page's "Back" button (or browser back) returning here
  //    restores the one we navigated away from. Every load consumes the
  //    stash, but only a trip back through history uses it (see
  //    cameBackToNetworkPage).
  // 2. Any other visit (nav-bar link, reload) opens a signed-in member on
  //    their own network — what people come to this page to look at, with
  //    "Everyone" one tap away. A stash whose person has since left the
  //    graph (blocked, deleted) falls through to this too.
  // 3. A guest, or a member with no profile row yet, has no node to centre
  //    on and keeps the whole map.
  let restoreId = null;
  try {
    const stashed = sessionStorage.getItem(NETWORK_SELECTION_KEY);
    if (stashed) sessionStorage.removeItem(NETWORK_SELECTION_KEY);
    if (stashed && cameBackToNetworkPage()) restoreId = stashed;
  } catch (e) { /* storage blocked: nothing can have been stashed */ }
  const startId = [restoreId, me.id].find(id => id && globalGraphNodeIds.has(id));
  if (startId) {
    // Right now the nodes are still sitting at their transient spawn
    // positions (a small spiral near the origin) — the simulation's
    // internal timer hasn't run a single frame yet, since that's
    // scheduled async and this is still the same synchronous pass that
    // just created it. Zooming to fit against those would frame the
    // spawn cluster, not the actual laid-out graph, landing far off
    // target. Fast-forward through the settle synchronously (same
    // ~300-tick run the default alphaDecay converges in on its own) so
    // the zoom below is computed against final positions instead —
    // this also means the page shows the already-settled local network
    // immediately, with no visible whole-graph spring-into-place first.
    sim.stop();
    for (let i = 0; i < 300 && sim.alpha() > sim.alphaMin(); i++) sim.tick();
    render();
    // Bypassing the normal async settle above means the sim.on('end', ...)
    // listener never fires here — do its job explicitly so orbiting is
    // ready (and paused, since selectedId is about to be set) same as it
    // would be after an organic settle.
    orbitsInitialized = true;
    initOrbits();
    selectedId = startId;
    applySelection();
  }
}

// Signing out doesn't reload the page (auth.js), and a member's page opens on
// their own network, so without this the switch would go on saying "My
// network" to a guest. Only the label is re-read, never the view: auth.js
// fires this on token refreshes and brief null sessions too, and pulling the
// zoom back out on one of those would undo what the member was looking at.
document.addEventListener('weavo:authchange', () => { if (globalSyncViewTab) globalSyncViewTab(); });
authReady.then(() => loadGlobalNetwork());
