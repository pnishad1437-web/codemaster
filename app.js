import {
  PLATFORMS,
  DAILY_TOTAL_GOAL,
  TRIPLE_CROWN_BONUS_XP,
  MASTERY_UNITS,
  LINKEDIN_COMPOSE_URL,
  DEFAULT_DAY_TIPS,
  getTodayKey,
  getDateKeyOffset,
  getISTTimeHHMM,
  getISTDateKey,
  getRenewalCycleKey,
  createDefaultState,
} from './data.js';
import { DAILY_PLAN } from './dailyPlan.js';
import {
  TARGET_TOTAL_QUESTIONS,
  MAX_DAYS,
  loadCachedCFCatalog,
  loadGeneratedDailyFeed,
  fetchLiveCFCatalog,
  getDynamicDayPlan,
} from './catalog.js';

const STORAGE_KEY = 'codemaster_state_v1';
let state = loadState();
let cfCatalog = loadCachedCFCatalog();
let activeNode = null;
let activeSolutionQuestion = null;
let toastTimer = null;

function sanitizeState(parsed) {
  const def = createDefaultState();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return def;
  const cleanHandle = (val, fallback) => (typeof val === 'string' ? val : fallback);
  return {
    ...def,
    ...parsed,
    profiles: {
      leetcode: {
        ...def.profiles.leetcode,
        ...(parsed.profiles?.leetcode || {}),
        handle: cleanHandle(parsed.profiles?.leetcode?.handle, def.profiles.leetcode.handle),
      },
      codeforces: {
        ...def.profiles.codeforces,
        ...(parsed.profiles?.codeforces || {}),
        handle: cleanHandle(parsed.profiles?.codeforces?.handle, def.profiles.codeforces.handle),
      },
      codechef: {
        ...def.profiles.codechef,
        ...(parsed.profiles?.codechef || {}),
        handle: cleanHandle(parsed.profiles?.codechef?.handle, def.profiles.codechef.handle),
      },
    },
    calcRates: { ...def.calcRates, ...(parsed.calcRates || {}) },
    customTips: parsed.customTips && typeof parsed.customTips === 'object' ? parsed.customTips : {},
    completedProblemIds: parsed.completedProblemIds && typeof parsed.completedProblemIds === 'object' ? parsed.completedProblemIds : {},
    dailyCounts: parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? parsed.dailyCounts : {},
    bonusDays: parsed.bonusDays && typeof parsed.bonusDays === 'object' ? parsed.bonusDays : {},
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

function getDayCounts(dateKey) {
  return state.dailyCounts[dateKey] || { leetcode: 0, codeforces: 0, codechef: 0 };
}

function setDayCounts(dateKey, counts) {
  state.dailyCounts[dateKey] = {
    leetcode: Math.max(0, Number(counts.leetcode) || 0),
    codeforces: Math.max(0, Number(counts.codeforces) || 0),
    codechef: Math.max(0, Number(counts.codechef) || 0),
  };
}

function getTotalForDay(dateKey) {
  const c = getDayCounts(dateKey);
  return c.leetcode + c.codeforces + c.codechef;
}

function isTripleCrown(dateKey) {
  const c = getDayCounts(dateKey);
  return (
    c.leetcode >= PLATFORMS.leetcode.dailyGoal &&
    c.codeforces >= PLATFORMS.codeforces.dailyGoal &&
    c.codechef >= PLATFORMS.codechef.dailyGoal
  );
}

function calculateXPForDay(dateKey) {
  const c = getDayCounts(dateKey);
  let xp =
    c.leetcode * PLATFORMS.leetcode.xpPerSolve +
    c.codeforces * PLATFORMS.codeforces.xpPerSolve +
    c.codechef * PLATFORMS.codechef.xpPerSolve;
  if (isTripleCrown(dateKey)) xp += TRIPLE_CROWN_BONUS_XP;
  return xp;
}

function calculateTotalXP() {
  return Object.keys(state.dailyCounts).reduce((sum, key) => sum + calculateXPForDay(key), 0);
}

function calculateStreak() {
  let streak = 0;
  let offset = 0;
  if (getTotalForDay(getTodayKey()) === 0) {
    offset = 1;
  }
  while (getTotalForDay(getDateKeyOffset(offset)) > 0) {
    streak += 1;
    offset += 1;
  }
  return streak;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

/* Confetti burst when completing daily quota or Triple Crown */
function launchConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = (canvas.width = window.innerWidth);
  const h = (canvas.height = window.innerHeight);
  const colors = ['#58cc02', '#ff9600', '#1cb0f6', '#ce82ff', '#ffe066'];
  const pieces = Array.from({ length: 70 }, () => ({
    x: w * 0.5 + (Math.random() - 0.5) * 200,
    y: h * 0.35,
    vx: (Math.random() - 0.5) * 11,
    vy: -Math.random() * 11 - 3,
    size: Math.random() * 8 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.3,
  }));

  let frame = 0;
  function tick() {
    frame += 1;
    ctx.clearRect(0, 0, w, h);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.32;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    if (frame < 75) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, w, h);
  }
  requestAnimationFrame(tick);
}

/* Adjust today's count for a platform */
function adjustToday(platform, delta, optionalLog = null) {
  const today = getTodayKey();
  const prevCounts = getDayCounts(today);
  const prevTotal = prevCounts.leetcode + prevCounts.codeforces + prevCounts.codechef;
  const wasCrown = isTripleCrown(today);

  const nextCounts = { ...prevCounts };
  const actualNext = Math.max(0, nextCounts[platform] + delta);
  const actualDelta = actualNext - nextCounts[platform];
  if (actualDelta === 0) return;

  nextCounts[platform] = actualNext;
  setDayCounts(today, nextCounts);

  // Keep lifetime total solved in sync when incrementing/decrementing manually
  state.profiles[platform].totalSolved = Math.max(
    0,
    (Number(state.profiles[platform].totalSolved) || 0) + actualDelta
  );

  if (optionalLog && actualDelta > 0) {
    state.logs.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: today,
      platform,
      title: optionalLog.title || `${PLATFORMS[platform].name} Problem`,
      difficulty: optionalLog.difficulty || '',
      url: optionalLog.url || '',
      createdAt: new Date().toISOString(),
    });
  }

  const nowCrown = isTripleCrown(today);
  const nextTotal = nextCounts.leetcode + nextCounts.codeforces + nextCounts.codechef;

  if (!wasCrown && nowCrown && !state.bonusDays[today]) {
    state.bonusDays[today] = true;
    showToast(`🎉 Triple Crown! All 3 quotas done (+${TRIPLE_CROWN_BONUS_XP} bonus XP)!`);
    launchConfetti();
  } else if (actualDelta > 0) {
    const p = PLATFORMS[platform];
    if (nextCounts[platform] === p.dailyGoal) {
      showToast(`✅ ${p.name} daily quota complete (${p.dailyGoal}/${p.dailyGoal})!`);
      launchConfetti();
    } else if (prevTotal < DAILY_TOTAL_GOAL && nextTotal >= DAILY_TOTAL_GOAL) {
      showToast(`🔥 8/8 daily goal hit!`);
      launchConfetti();
    } else {
      showToast(`+${p.xpPerSolve} XP · ${p.name} logged`);
    }
  }

  saveState();
  renderAll();
}

/* Switch tabs */
function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `panel-${tabName}`);
  });
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* Render Header, Rings, Quick Trio & Right Rail */
function renderHeaderAndSummary() {
  const today = getTodayKey();
  const c = getDayCounts(today);
  const totalToday = c.leetcode + c.codeforces + c.codechef;
  const pct = Math.min(100, Math.round((totalToday / DAILY_TOTAL_GOAL) * 100));
  const streak = calculateStreak();
  const xp = calculateTotalXP();
  const todayXp = calculateXPForDay(today);

  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  document.getElementById('today-date-label').textContent = `Today · ${dateLabel}`;

  // Ring
  const ring = document.getElementById('daily-ring');
  ring.setAttribute('value', String(pct));
  ring.setAttribute('aria-valuetext', `${totalToday} of ${DAILY_TOTAL_GOAL} problems solved today`);
  document.getElementById('ring-count').textContent = `${totalToday}/${DAILY_TOTAL_GOAL}`;

  // Stats pills
  document.getElementById('d-streak').textContent = String(streak);
  document.getElementById('d-xp').textContent = String(xp);
  document.getElementById('d-shields').textContent = String(state.shields);
  document.getElementById('m-streak').textContent = String(streak);
  document.getElementById('m-xp').textContent = String(xp);
  document.getElementById('m-daily').textContent = `${totalToday}/${DAILY_TOTAL_GOAL}`;
  document.getElementById('nav-quest-badge').textContent = `${totalToday}/${DAILY_TOTAL_GOAL}`;
  document.getElementById('today-xp-pill').textContent = `${todayXp} XP today`;

  // Daily trio quick cards
  const map = [
    ['leetcode', 'lc'],
    ['codeforces', 'cf'],
    ['codechef', 'cc'],
  ];
  map.forEach(([id, short]) => {
    const p = PLATFORMS[id];
    const count = c[id];
    document.getElementById(`tile-${short}-count`).textContent = `${count} / ${p.dailyGoal}`;
    const bar = document.getElementById(`tile-${short}-bar`);
    bar.max = p.dailyGoal;
    bar.value = Math.min(p.dailyGoal, count);
    const tile = document.querySelector(`.platform-tile.${short}`);
    if (tile) tile.classList.toggle('done', count >= p.dailyGoal);
  });

  // Right rail quests
  const railQuests = document.getElementById('rail-quests');
  railQuests.innerHTML = map
    .map(([id, short]) => {
      const p = PLATFORMS[id];
      const count = c[id];
      return `
        <div class="quest-row">
          <div class="quest-row-top">
            <span>${p.name}</span>
            <span>${count} / ${p.dailyGoal}</span>
          </div>
          <progress class="pbar pbar-${short}" value="${Math.min(p.dailyGoal, count)}" max="${p.dailyGoal}" aria-label="${p.name} daily quest"></progress>
        </div>
      `;
    })
    .join('');

  // Right rail lifetime totals
  const railTotals = document.getElementById('rail-totals');
  railTotals.innerHTML = map
    .map(([id, short]) => {
      const p = PLATFORMS[id];
      const solved = Number(state.profiles[id].totalSolved) || 0;
      const goalPct = ((solved / p.totalArchive) * 100).toFixed(1);
      return `
        <div class="quest-row">
          <div class="quest-row-top">
            <span>${p.name}</span>
            <span>${solved.toLocaleString()} / ${p.totalArchive.toLocaleString()} (${goalPct}%)</span>
          </div>
          <progress class="pbar pbar-${short}" value="${Math.min(p.totalArchive, solved)}" max="${p.totalArchive}" aria-label="${p.name} total progress"></progress>
        </div>
      `;
    })
    .join('');

  // Right rail profiles
  const railProfiles = document.getElementById('rail-profiles');
  railProfiles.innerHTML = map
    .map(([id]) => {
      const p = PLATFORMS[id];
      const prof = state.profiles[id];
      const handle = prof.handle ? `@${prof.handle}` : 'Not linked';
      const url = prof.handle ? `${p.profileBase}${encodeURIComponent(prof.handle)}` : p.practiceUrl;
      return `
        <li class="rail-profile-item">
          <span>${p.name}</span>
          <a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(handle)}</a>
        </li>
      `;
    })
    .join('');
}

/* Render Duolingo-Style Winding Mastery Path */
function renderPath() {
  const container = document.getElementById('path-container');
  const offsets = [0, 42, -38, 28, -32];

  container.innerHTML = MASTERY_UNITS.map((unit) => {
    const nodesHtml = unit.nodes
      .map((node, idx) => {
        const p = PLATFORMS[node.platform];
        const solved = Number(state.profiles[node.platform].totalSolved) || 0;
        const completed = solved >= node.requirement;
        const offset = offsets[idx % offsets.length];
        const statusClass = completed ? 'completed' : p.colorClass;
        return `
          <div class="path-node-wrap" style="--offset: ${offset}px">
            <button
              type="button"
              class="path-node ${statusClass}"
              data-node-id="${node.id}"
              aria-label="${escapeHtml(node.title)} — ${solved} of ${node.requirement} ${p.name} problems solved"
            >
              ${completed ? '✓' : node.icon}
            </button>
            <span class="path-node-label">${escapeHtml(node.title)}</span>
            <span class="path-node-sub">${p.short}: ${Math.min(solved, node.requirement)} / ${node.requirement}</span>
          </div>
        `;
      })
      .join('');

    return `
      <section class="unit-block">
        <div class="unit-banner ${unit.color}">
          <div>
            <h2>${escapeHtml(unit.title)}</h2>
            <p>${escapeHtml(unit.subtitle)}</p>
          </div>
        </div>
        <div class="unit-nodes">${nodesHtml}</div>
      </section>
    `;
  }).join('');
}

/* Render Quests Tab (7-Day Chart + Solve Log) */
function renderQuestsTab() {
  const chart = document.getElementById('week-chart');
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = getDateKeyOffset(i);
    const total = getTotalForDay(key);
    const d = new Date(`${key}T00:00:00`);
    const label = i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' });
    days.push({ key, total, label });
  }
  const maxVal = Math.max(DAILY_TOTAL_GOAL, ...days.map((d) => d.total));

  chart.innerHTML = days
    .map((d) => {
      const hPct = Math.round((d.total / maxVal) * 100);
      return `
        <div class="week-col">
          <span class="week-count">${d.total}</span>
          <div class="week-bar-track" title="${d.key}: ${d.total} solves">
            <div class="week-bar-fill ${d.total >= DAILY_TOTAL_GOAL ? 'goal-met' : ''}" style="block-size: ${hPct}%"></div>
          </div>
          <span class="week-day">${d.label}</span>
        </div>
      `;
    })
    .join('');

  const logList = document.getElementById('solve-log');
  document.getElementById('log-count-label').textContent = `${state.logs.length} ${state.logs.length === 1 ? 'entry' : 'entries'}`;

  if (state.logs.length === 0) {
    logList.innerHTML = `<li class="muted small">No problems logged with titles yet. Use the form above or tap +1 Solve on the Path tab!</li>`;
    return;
  }

  logList.innerHTML = state.logs
    .slice(0, 30)
    .map((entry) => {
      const p = PLATFORMS[entry.platform] || PLATFORMS.leetcode;
      const safeTitle = escapeHtml(entry.title);
      const titleHtml = entry.url && isSafeUrl(entry.url)
        ? `<a href="${escapeHtml(entry.url)}" target="_blank" rel="noopener noreferrer">${safeTitle} ↗</a>`
        : safeTitle;
      const diffText = entry.difficulty ? ` · ${escapeHtml(entry.difficulty)}` : '';
      return `
        <li class="log-item">
          <span class="log-tag ${entry.platform}">${p.short}</span>
          <div class="log-body">
            <div class="log-title">${titleHtml}</div>
            <div class="log-meta">${entry.date}${diffText}</div>
          </div>
          <button type="button" class="log-del" data-delete-log="${entry.id}" aria-label="Delete log entry">✕</button>
        </li>
      `;
    })
    .join('');
}

/* Render Stats Tab (Calculator, Lifetime Bars, Heatmap) */
function renderStatsTab() {
  const rates = state.calcRates;
  document.getElementById('calc-lc-rate').value = String(rates.leetcode);
  document.getElementById('calc-cf-rate').value = String(rates.codeforces);
  document.getElementById('calc-cc-rate').value = String(rates.codechef);
  document.getElementById('calc-lc-rate-val').textContent = String(rates.leetcode);
  document.getElementById('calc-cf-rate-val').textContent = String(rates.codeforces);
  document.getElementById('calc-cc-rate-val').textContent = String(rates.codechef);

  const results = document.getElementById('calc-results');
  const rows = ['leetcode', 'codeforces', 'codechef'].map((id) => {
    const p = PLATFORMS[id];
    const solved = Number(state.profiles[id].totalSolved) || 0;
    const remaining = Math.max(0, p.totalArchive - solved);
    const days = Math.ceil(remaining / Math.max(1, rates[id]));
    const years = (days / 365).toFixed(1);
    return { p, remaining, days, years, id };
  });

  results.innerHTML = rows
    .map(
      (r) => `
      <div class="calc-box">
        <span class="kpi-label txt-${r.p.colorClass}">${r.p.name}</span>
        <strong>${r.years} yrs</strong>
        <span class="muted small">${r.days.toLocaleString()} days (${r.remaining.toLocaleString()} left)</span>
      </div>
    `
    )
    .join('');

  const lifetimeBars = document.getElementById('lifetime-bars');
  lifetimeBars.innerHTML = ['leetcode', 'codeforces', 'codechef']
    .map((id) => {
      const p = PLATFORMS[id];
      const solved = Number(state.profiles[id].totalSolved) || 0;
      const pct = ((solved / p.totalArchive) * 100).toFixed(2);
      return `
        <div class="lifetime-row">
          <div class="lifetime-head">
            <span>${p.name}</span>
            <span>${solved.toLocaleString()} / ${p.totalArchive.toLocaleString()} (${pct}%)</span>
          </div>
          <progress class="pbar pbar-${p.colorClass}" value="${Math.min(p.totalArchive, solved)}" max="${p.totalArchive}" aria-label="${p.name} lifetime archive progress"></progress>
        </div>
      `;
    })
    .join('');

  // 12-week heatmap (84 days)
  const heatmap = document.getElementById('heatmap');
  let colsHtml = '';
  for (let w = 11; w >= 0; w--) {
    let cellsHtml = '';
    for (let d = 6; d >= 0; d--) {
      const key = getDateKeyOffset(w * 7 + d);
      const total = getTotalForDay(key);
      let lvl = '';
      if (total >= 8) lvl = 'l4';
      else if (total >= 5) lvl = 'l3';
      else if (total >= 3) lvl = 'l2';
      else if (total >= 1) lvl = 'l1';
      cellsHtml += `<div class="heat-cell ${lvl}" title="${key}: ${total} solved"></div>`;
    }
    colsHtml += `<div class="heat-col">${cellsHtml}</div>`;
  }
  heatmap.innerHTML = colsHtml;
}

/* Render Profiles Tab */
function renderProfilesTab() {
  const map = [
    ['leetcode', 'lc'],
    ['codeforces', 'cf'],
    ['codechef', 'cc'],
  ];
  map.forEach(([id, short]) => {
    const p = PLATFORMS[id];
    const prof = state.profiles[id];
    document.getElementById(`input-${short}-handle`).value = prof.handle || '';
    document.getElementById(`input-${short}-total`).value = String(prof.totalSolved || 0);
    const link = document.getElementById(`link-${short}-profile`);
    link.href = prof.handle ? `${p.profileBase}${encodeURIComponent(prof.handle)}` : p.practiceUrl;
    const statusEl = document.getElementById(`${short}-sync-status`);
    if (prof.lastSync) {
      statusEl.textContent = `Last synced ${new Date(prof.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else if (prof.handle) {
      statusEl.textContent = `Linked: @${prof.handle}`;
    } else {
      statusEl.textContent = id === 'codeforces' ? 'Live API sync ready' : 'Enter handle or manual total';
    }
  });

  const cfMeta = document.getElementById('cf-meta');
  const cf = state.profiles.codeforces;
  if (cf.rating) {
    cfMeta.textContent = `Rating: ${cf.rating} (${cf.rank || 'rated'})`;
  } else {
    cfMeta.textContent = '';
  }
}

/* Extract handle if user pastes a full URL */
function extractHandle(raw, platform) {
  const val = raw.trim();
  if (!val) return '';
  try {
    if (val.startsWith('http://') || val.startsWith('https://')) {
      const u = new URL(val);
      const parts = u.pathname.split('/').filter(Boolean);
      if (platform === 'leetcode' && parts[0] === 'u' && parts[1]) return parts[1];
      if (platform === 'codeforces' && parts[0] === 'profile' && parts[1]) return parts[1];
      if (platform === 'codechef' && parts[0] === 'users' && parts[1]) return parts[1];
      return parts[parts.length - 1] || '';
    }
  } catch {
    // fall through
  }
  return val.replace(/^@/, '').replace(/\/+$/, '');
}

function saveProfilesFromInputs() {
  state.profiles.leetcode.handle = extractHandle(
    document.getElementById('input-lc-handle').value,
    'leetcode'
  );
  state.profiles.leetcode.totalSolved = Math.max(
    0,
    Number(document.getElementById('input-lc-total').value) || 0
  );

  state.profiles.codeforces.handle = extractHandle(
    document.getElementById('input-cf-handle').value,
    'codeforces'
  );
  state.profiles.codeforces.totalSolved = Math.max(
    0,
    Number(document.getElementById('input-cf-total').value) || 0
  );

  state.profiles.codechef.handle = extractHandle(
    document.getElementById('input-cc-handle').value,
    'codechef'
  );
  state.profiles.codechef.totalSolved = Math.max(
    0,
    Number(document.getElementById('input-cc-total').value) || 0
  );

  saveState();
  renderAll();
}

/* Sync Codeforces live via official public API */
async function syncProfiles() {
  saveProfilesFromInputs();
  const cfHandle = state.profiles.codeforces.handle;
  const lcHandle = state.profiles.leetcode.handle;
  let messages = [];

  if (cfHandle) {
    try {
      const [infoRes, statusRes] = await Promise.all([
        fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(cfHandle)}`),
        fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(cfHandle)}&from=1&count=10000`),
      ]);
      if (!infoRes.ok || !statusRes.ok) {
        throw new Error('Codeforces API HTTP error');
      }
      const infoJson = await infoRes.json();
      const statusJson = await statusRes.json();
      if (infoJson.status === 'OK' && statusJson.status === 'OK') {
        const user = infoJson.result[0];
        const solvedSet = new Set();
        const todaySet = new Set();
        const today = getTodayKey();
        for (const sub of statusJson.result) {
          if (sub.verdict === 'OK' && sub.problem) {
            const key = `${sub.problem.contestId || 'p'}-${sub.problem.index}`;
            solvedSet.add(key);
            const appId = `cf-${sub.problem.contestId || 'p'}${String(sub.problem.index).toLowerCase()}`;
            state.completedProblemIds[appId] = true;
            const subDate = new Date(sub.creationTimeSeconds * 1000);
            const subKey = `${subDate.getFullYear()}-${String(subDate.getMonth() + 1).padStart(2, '0')}-${String(subDate.getDate()).padStart(2, '0')}`;
            if (subKey === today) todaySet.add(key);
          }
        }
        // Remove already-solved problems from the live CF queue so they are never repeated
        if (cfCatalog.length > 0) {
          cfCatalog = cfCatalog.filter((p) => !state.completedProblemIds[p.id]);
        }
        state.profiles.codeforces.totalSolved = solvedSet.size;
        state.profiles.codeforces.rating = user.rating || null;
        state.profiles.codeforces.rank = user.rank || '';
        state.profiles.codeforces.lastSync = new Date().toISOString();

        const todayCounts = getDayCounts(today);
        if (todaySet.size > todayCounts.codeforces) {
          todayCounts.codeforces = todaySet.size;
          setDayCounts(today, todayCounts);
        }
        messages.push(`CF synced: ${solvedSet.size} solved`);
      } else {
        messages.push('CF handle not found');
      }
    } catch {
      messages.push('CF sync failed (network/API)');
    }
  }

  // Best-effort LeetCode community proxy (falls back silently if blocked)
  if (lcHandle) {
    try {
      const res = await fetch(`https://leetcode-stats-api.herokuapp.com/${encodeURIComponent(lcHandle)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success' && typeof data.totalSolved === 'number') {
          state.profiles.leetcode.totalSolved = data.totalSolved;
          state.profiles.leetcode.lastSync = new Date().toISOString();
          messages.push(`LC synced: ${data.totalSolved} solved`);
        }
      }
    } catch {
      // keep manual value
    }
  }

  if (messages.length === 0) {
    showToast('Add your Codeforces handle on Profiles tab to live sync!');
  } else {
    showToast(messages.join(' · '));
  }

  saveState();
  renderAll();
}

/* Modal dialog helpers */
function openNodeDialog(nodeId) {
  let foundNode = null;
  let foundUnit = null;
  for (const u of MASTERY_UNITS) {
    const n = u.nodes.find((item) => item.id === nodeId);
    if (n) {
      foundNode = n;
      foundUnit = u;
      break;
    }
  }
  if (!foundNode) return;
  activeNode = foundNode;

  const p = PLATFORMS[foundNode.platform];
  const solved = Number(state.profiles[foundNode.platform].totalSolved) || 0;

  document.getElementById('node-dialog-badge').textContent = foundUnit.title.split('·')[0].trim();
  document.getElementById('node-dialog-title').textContent = foundNode.title;
  document.getElementById('node-dialog-desc').textContent = foundNode.desc;
  document.getElementById('node-dialog-meta').textContent = `${p.name} progress: ${solved.toLocaleString()} / ${foundNode.requirement.toLocaleString()} solved`;

  document.getElementById('node-dialog-links').innerHTML = foundNode.links
    .map(
      (l) => `<a href="${l.url}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost small">${escapeHtml(l.label)} ↗</a>`
    )
    .join('');

  document.getElementById('node-dialog-log').textContent = `+1 Solve on ${p.name}`;
  document.getElementById('node-dialog').showModal();
}

/* Theme */
function applyTheme() {
  const isDark = state.theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.getElementById('theme-icon').textContent = isDark ? '☀️' : '🌙';
  document.getElementById('theme-label').textContent = isDark ? 'Light Mode' : 'Dark Mode';
}

/* Utilities */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/* Copy text to clipboard with fallback */
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

function getDayPlan(dayNum) {
  const safeDay = Math.max(1, Number(dayNum) || 1);
  return getDynamicDayPlan(safeDay, cfCatalog);
}

function getQuestionById(qid) {
  for (const day of DAILY_PLAN) {
    for (const platform of ['leetcode', 'codeforces', 'codechef']) {
      const q = day[platform].find((item) => item.id === qid);
      if (q) return { q, platform, day: day.day };
    }
  }
  const activePlan = getDayPlan(state.activeDay);
  for (const platform of ['leetcode', 'codeforces', 'codechef']) {
    const q = activePlan[platform].find((item) => item.id === qid);
    if (q) return { q, platform, day: activePlan.day };
  }
  return null;
}

function renderLaunchpad() {
  const dayPlan = getDayPlan(state.activeDay);
  state.activeDay = dayPlan.day;
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  const langLabel = lang === 'py' ? 'Python' : 'C++';

  document.getElementById('day-theme-label').textContent = `Day ${dayPlan.day} · ${dayPlan.theme}`;
  document.getElementById('day-current-label').textContent = `Day ${dayPlan.day} · ∞`;
  document.getElementById('day-prev').disabled = dayPlan.day <= 1;
  document.getElementById('day-next').disabled = false;

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  // Update 4,000-problem milestone progress bar (continues endlessly past 4,000)
  const completedCount = Object.values(state.completedProblemIds).filter(Boolean).length;
  const journeyBar = document.getElementById('journey-progress-bar');
  const journeyLabel = document.getElementById('journey-progress-label');
  if (journeyBar && journeyLabel) {
    journeyBar.max = TARGET_TOTAL_QUESTIONS;
    journeyBar.value = Math.min(TARGET_TOTAL_QUESTIONS, completedCount);
    const cfStatus = cfCatalog.length > 0 ? `${cfCatalog.length.toLocaleString()} unsolved CF problems queued` : 'using offline CF track';
    journeyLabel.textContent = `${completedCount.toLocaleString()} unique solved (milestone ${TARGET_TOTAL_QUESTIONS.toLocaleString()}) · ${cfStatus}`;
  }

  // Sliding window of day jump pills (shows Days 1-5 + nearby days, never stops)
  const pillDays = new Set([1, 2, 3, 4, 5]);
  for (let d = Math.max(1, dayPlan.day - 2); d <= dayPlan.day + 2; d++) {
    pillDays.add(d);
  }
  const sortedPillDays = Array.from(pillDays).sort((a, b) => a - b);

  const pillsEl = document.getElementById('day-pills');
  pillsEl.innerHTML = sortedPillDays.map((dayNum) => {
    const d = getDayPlan(dayNum);
    const allQs = [...d.leetcode, ...d.codeforces, ...d.codechef];
    const doneCount = allQs.filter((q) => state.completedProblemIds[q.id]).length;
    const allDone = doneCount === allQs.length;
    const isActive = d.day === dayPlan.day;
    return `
      <button
        type="button"
        class="day-chip ${isActive ? 'active' : ''} ${allDone ? 'all-done' : ''}"
        data-day-jump="${d.day}"
      >
        Day ${d.day} ${allDone ? '✓' : `(${doneCount}/${allQs.length})`}
      </button>
    `;
  }).join('');

  // 3 platform sections: LC (4), CF (2), CC (2)
  const sectionsEl = document.getElementById('launch-sections');
  const groups = [
    { id: 'leetcode', label: 'LeetCode', countText: '4 Questions', short: 'lc' },
    { id: 'codeforces', label: 'Codeforces', countText: '2 Questions', short: 'cf' },
    { id: 'codechef', label: 'CodeChef', countText: '2 Questions', short: 'cc' },
  ];

  sectionsEl.innerHTML = groups
    .map((g) => {
      const qs = dayPlan[g.id];
      const doneInGroup = qs.filter((q) => state.completedProblemIds[q.id]).length;
      const cardsHtml = qs
        .map((q, idx) => {
          const isDone = Boolean(state.completedProblemIds[q.id]);
          return `
            <div class="q-card">
              <button
                type="button"
                class="q-launch-btn ${g.short} ${isDone ? 'done' : ''}"
                data-launch-qid="${q.id}"
                aria-label="Open ${escapeHtml(q.title)} and copy ${langLabel} solution"
              >
                <div class="q-btn-top">
                  <span>Q${idx + 1} · ${escapeHtml(q.difficulty)}</span>
                  <span>${isDone ? '✓ Done' : '↗ Open + Copy'}</span>
                </div>
                <div class="q-btn-title">${escapeHtml(q.title)}</div>
                <div class="q-btn-sub">${langLabel} solution copies to clipboard</div>
              </button>
              <div class="q-mini-actions">
                <button type="button" class="q-mini-btn" data-copy-qid="${q.id}">Copy ${langLabel}</button>
                <button type="button" class="q-mini-btn" data-view-qid="${q.id}">View Code</button>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="launch-group">
          <div class="launch-group-head">
            <span class="launch-group-title txt-${g.short}">${g.label}</span>
            <span class="launch-count-badge">${doneInGroup} / ${qs.length} done</span>
          </div>
          <div class="launch-grid ${g.short}">${cardsHtml}</div>
        </div>
      `;
    })
    .join('');
}

async function handleLaunchQuestion(qid) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform } = found;
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  const langLabel = lang === 'py' ? 'Python' : 'C++';
  const code = q[lang];

  // Open tab synchronously inside user gesture so popup blockers allow it
  if (isSafeUrl(q.url)) {
    window.open(q.url, '_blank', 'noopener,noreferrer');
  }

  const copied = await copyToClipboard(code);

  // Mark done once (never double-count repeats)
  if (!state.completedProblemIds[q.id]) {
    state.completedProblemIds[q.id] = true;
    adjustToday(platform, 1, {
      title: q.title,
      difficulty: q.difficulty,
      url: q.url,
    });
  } else {
    saveState();
    renderAll();
  }

  showToast(
    copied
      ? `📋 ${langLabel} solution copied! Paste in ${PLATFORMS[platform].name}.`
      : `↗ Opened ${q.title}`
  );
}

function openSolutionDialog(qid) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform, day } = found;
  activeNode = null;
  activeSolutionQuestion = { q, platform };
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  const langLabel = lang === 'py' ? 'Python' : 'C++';

  document.getElementById('node-dialog-badge').textContent = `Day ${day} · ${PLATFORMS[platform].name}`;
  document.getElementById('node-dialog-title').textContent = q.title;
  document.getElementById('node-dialog-desc').textContent = `${langLabel} reference solution (Difficulty: ${q.difficulty}). Click Copy & Open to paste directly.`;

  const metaEl = document.getElementById('node-dialog-meta');
  metaEl.innerHTML = `<pre class="code-preview"><code>${escapeHtml(q[lang])}</code></pre>`;

  // Build GitHub C++ solution link
  let githubUrl = '';
  if (platform === 'leetcode') {
    const slugMatch = q.url.match(/\/problems\/([^/]+)/);
    const slug = slugMatch ? slugMatch[1] : '';
    githubUrl = slug
      ? `https://github.com/kamyu104/LeetCode-Solutions/blob/master/C%2B%2B/${encodeURIComponent(slug)}.cpp`
      : 'https://github.com/kamyu104/LeetCode-Solutions/tree/master/C%2B%2B';
  } else {
    githubUrl = `https://github.com/search?q=${encodeURIComponent(q.title.split('·')[0].trim() + ' ' + PLATFORMS[platform].name + ' cpp')}&type=code`;
  }

  document.getElementById('node-dialog-links').innerHTML = `
    <a href="${escapeHtml(q.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost small">Open Direct Problem ↗</a>
    <a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost small">GitHub C++ Repo ↗</a>
  `;
  document.getElementById('node-dialog-log').textContent = `Copy ${langLabel} & Open`;
  document.getElementById('node-dialog').showModal();
}

/* Auto-advance to the next day at 11:59 PM IST (23:59 Asia/Kolkata) */
function renewToNextDay(notify = false) {
  state.activeDay += 1;
  state.lastRenewalKey = getRenewalCycleKey();
  saveState();
  renderLaunchpad();
  renderLinkedInCard();
  if (notify) {
    showToast(`🆕 Day ${state.activeDay} is ready! 8 unique questions + C++ loaded.`);
    const todayIST = getISTDateKey();
    if (
      state.reminderEnabled &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      state.lastNotifiedDate !== todayIST
    ) {
      state.lastNotifiedDate = todayIST;
      saveState();
      sendReminderNotification(false);
    }
  }
}

function checkDailyRenewalIST() {
  const currentCycle = getRenewalCycleKey();
  if (!state.lastRenewalKey) {
    state.lastRenewalKey = currentCycle;
    saveState();
    return;
  }
  if (state.lastRenewalKey !== currentCycle) {
    renewToNextDay(true);
  }
}

/* Daily 11:59 PM IST Reminder helpers */
function updateReminderUI() {
  const btn = document.getElementById('btn-toggle-reminder');
  const timeInput = document.getElementById('reminder-time');
  const statusEl = document.getElementById('reminder-status');
  if (!btn || !timeInput || !statusEl) return;

  timeInput.value = state.reminderTime || '23:59';
  const [hh, mm] = timeInput.value.split(':').map(Number);
  const displayTime = new Date(2026, 0, 1, hh, mm).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const istNow = getISTTimeHHMM();

  if (!('Notification' in window)) {
    btn.textContent = 'Use Calendar (.ics)';
    statusEl.textContent = `Browser notifications aren't supported here — tap "Add to Calendar (.ics)" for guaranteed daily ${displayTime} IST phone alarms.`;
  } else if (Notification.permission === 'denied') {
    btn.textContent = 'Notifications Blocked';
    statusEl.textContent = `Notifications are blocked in browser settings. Re-enable them or use "Add to Calendar (.ics)" for reliable daily ${displayTime} IST phone alarms.`;
  } else if (state.reminderEnabled && Notification.permission === 'granted') {
    btn.textContent = 'Alert On ✓';
    statusEl.textContent = `Armed for ${displayTime} IST daily (now ${istNow} IST). Next day's 8 questions & C++ solutions renew automatically at 11:59 PM IST.`;
  } else {
    btn.textContent = `Enable ${displayTime} IST Alert`;
    statusEl.textContent = `Questions & C++ solutions renew every day at 11:59 PM IST (now ${istNow} IST). Enable alerts or add the .ics calendar reminder for phone alarms.`;
  }
}

function sendReminderNotification(isTest = false) {
  if (!('Notification' in window)) {
    showToast('Your browser does not support notifications — use Add to Calendar (.ics)!');
    return;
  }
  if (Notification.permission !== 'granted') {
    showToast('Please enable notification permission first.');
    return;
  }
  const dayPlan = getDayPlan(state.activeDay);
  const title = isTest
    ? 'CodeMaster Test Alert 🔔'
    : `Day ${dayPlan.day} Ready! 8 Questions Loaded`;
  const body = '4 LeetCode + 2 Codeforces + 2 CodeChef with C++ solutions are ready to copy & paste anytime.';
  try {
    new Notification(title, { body });
  } catch {
    // Android Chrome forbids direct `new Notification()` without a Service Worker
    showToast('On mobile, use "Add to Calendar (.ics)" for reliable daily phone alarms!');
  }
}

function checkReminderClock() {
  // Always check 11:59 PM IST auto-renewal
  checkDailyRenewalIST();

  if (!state.reminderEnabled) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const curIST = getISTTimeHHMM();
  const todayIST = getISTDateKey();
  if (curIST >= (state.reminderTime || '23:59') && state.lastNotifiedDate !== todayIST) {
    state.lastNotifiedDate = todayIST;
    saveState();
    sendReminderNotification(false);
  }
}

function downloadReminderICS() {
  const timeVal = state.reminderTime || '23:59';
  const [hh, mm] = timeVal.split(':');
  const istDate = getISTDateKey().replace(/-/g, '');
  const dtStart = `${istDate}T${hh}${mm}00`;
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const displayTime = new Date(2026, 0, 1, Number(hh), Number(mm)).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CodeMaster//Daily Renewal Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    'UID:codemaster-daily-ist@codemaster.app',
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:CodeMaster: Daily 8 Questions Ready (4 LC + 2 CF + 2 CC)',
    `DESCRIPTION:Your daily questions and C++ solutions renew at ${displayTime} IST. Open CodeMaster anytime to copy and submit.`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Your daily 8 coding problems + C++ solutions are ready!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'codemaster-daily-reminder.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Calendar reminder (${displayTime} IST .ics) downloaded!`);
}

function buildLinkedInPost(dayPlan, tipText) {
  const lcNames = dayPlan.leetcode.map((q) => q.title).join(', ');
  const cfNames = dayPlan.codeforces.map((q) => q.title.replace(' · ', ' ')).join(', ');
  const ccNames = dayPlan.codechef.map((q) => q.title.replace(' · ', ' ')).join(', ');
  const streak = Math.max(calculateStreak(), 1);
  const tip = (tipText || DEFAULT_DAY_TIPS[dayPlan.day] || 'Small daily reps beat weekend marathons.').trim();

  return [
    `Day ${streak} of solving 8 coding problems a day.`,
    ``,
    `Today I solved:`,
    `LeetCode (4): ${lcNames}`,
    `Codeforces (2): ${cfNames}`,
    `CodeChef (2): ${ccNames}`,
    ``,
    `Tip of the day: ${tip}`,
    ``,
    `Showing up again tomorrow.`,
    ``,
    `#100DaysOfCode #CodingStreak #DSA #LeetCode #Codeforces #CodeChef`,
  ].join('\n');
}

function renderLinkedInCard() {
  const tipInput = document.getElementById('linkedin-tip-input');
  const previewEl = document.getElementById('linkedin-post-preview');
  if (!tipInput || !previewEl) return;

  const dayPlan = getDayPlan(state.activeDay);
  const savedTip = state.customTips[String(dayPlan.day)];
  const tipValue = savedTip !== undefined ? savedTip : (DEFAULT_DAY_TIPS[dayPlan.day] || '');

  if (document.activeElement !== tipInput) {
    tipInput.value = tipValue;
  }
  previewEl.value = buildLinkedInPost(dayPlan, tipValue);
}

function renderAll() {
  applyTheme();
  renderHeaderAndSummary();
  renderLaunchpad();
  renderLinkedInCard();
  updateReminderUI();
  renderPath();
  renderQuestsTab();
  renderStatsTab();
  renderProfilesTab();
}

/* Wire up events */
function init() {
  // Navigation
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });
  document.querySelector('[data-nav="path"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    switchTab('path');
  });

  // Theme toggle
  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  // Quick +1 / -1 daily taps, launchpad buttons, node modal, delete log
  document.addEventListener('click', (e) => {
    const stepBtn = e.target.closest('[data-quick-delta]');
    if (stepBtn) {
      adjustToday(stepBtn.dataset.platform, Number(stepBtn.dataset.quickDelta));
      return;
    }

    const launchBtn = e.target.closest('[data-launch-qid]');
    if (launchBtn) {
      handleLaunchQuestion(launchBtn.dataset.launchQid);
      return;
    }

    const copyBtn = e.target.closest('[data-copy-qid]');
    if (copyBtn) {
      const found = getQuestionById(copyBtn.dataset.copyQid);
      if (found) {
        const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
        copyToClipboard(found.q[lang]).then((ok) => {
          showToast(ok ? `📋 Copied ${lang === 'py' ? 'Python' : 'C++'} solution for ${found.q.title}` : 'Could not copy to clipboard');
        });
      }
      return;
    }

    const viewBtn = e.target.closest('[data-view-qid]');
    if (viewBtn) {
      openSolutionDialog(viewBtn.dataset.viewQid);
      return;
    }

    const dayJumpBtn = e.target.closest('[data-day-jump]');
    if (dayJumpBtn) {
      state.activeDay = Number(dayJumpBtn.dataset.dayJump);
      saveState();
      renderLaunchpad();
      renderLinkedInCard();
      return;
    }

    const langBtn = e.target.closest('[data-lang]');
    if (langBtn) {
      state.solutionLang = langBtn.dataset.lang;
      saveState();
      renderLaunchpad();
      return;
    }

    const nodeBtn = e.target.closest('[data-node-id]');
    if (nodeBtn) {
      activeSolutionQuestion = null;
      openNodeDialog(nodeBtn.dataset.nodeId);
      return;
    }

    const delBtn = e.target.closest('[data-delete-log]');
    if (delBtn) {
      const id = delBtn.dataset.deleteLog;
      state.logs = state.logs.filter((item) => item.id !== id);
      saveState();
      renderQuestsTab();
      showToast('Entry removed');
    }
  });

  // Day Prev / Next
  document.getElementById('day-prev').addEventListener('click', () => {
    if (state.activeDay > 1) {
      state.activeDay -= 1;
      saveState();
      renderLaunchpad();
      renderLinkedInCard();
    }
  });
  document.getElementById('day-next').addEventListener('click', () => {
    if (state.activeDay < MAX_DAYS) {
      state.activeDay += 1;
      saveState();
      renderLaunchpad();
      renderLinkedInCard();
    }
  });

  // LinkedIn Daily Post controls
  document.getElementById('linkedin-tip-input').addEventListener('input', (e) => {
    const dayPlan = getDayPlan(state.activeDay);
    state.customTips[String(dayPlan.day)] = e.target.value;
    saveState();
    document.getElementById('linkedin-post-preview').value = buildLinkedInPost(dayPlan, e.target.value);
  });

  document.getElementById('btn-linkedin-copy').addEventListener('click', async () => {
    const text = document.getElementById('linkedin-post-preview').value;
    const ok = await copyToClipboard(text);
    showToast(ok ? '📋 LinkedIn post copied!' : 'Could not copy to clipboard');
  });

  document.getElementById('btn-linkedin-post').addEventListener('click', async () => {
    const text = document.getElementById('linkedin-post-preview').value;
    // Open LinkedIn synchronously so popup blockers allow it
    window.open(LINKEDIN_COMPOSE_URL, '_blank', 'noopener,noreferrer');
    const ok = await copyToClipboard(text);
    showToast(ok ? '📋 Post copied! Paste it in LinkedIn.' : '↗ Opened LinkedIn post box');
  });

  // Reminder controls
  document.getElementById('reminder-time').addEventListener('change', (e) => {
    state.reminderTime = e.target.value || '23:59';
    state.lastNotifiedDate = null;
    saveState();
    updateReminderUI();
  });

  document.getElementById('btn-renew-now').addEventListener('click', () => {
    renewToNextDay(true);
  });

  document.getElementById('btn-toggle-reminder').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications unavailable — click Add to Calendar (.ics)');
      return;
    }
    if (state.reminderEnabled && Notification.permission === 'granted') {
      state.reminderEnabled = false;
      saveState();
      updateReminderUI();
      showToast('Daily browser alert paused');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      state.reminderEnabled = true;
      saveState();
      updateReminderUI();
      showToast(`🔔 Daily alert set for ${state.reminderTime}!`);
    } else {
      showToast('Notification permission denied. Use Add to Calendar (.ics).');
    }
  });

  document.getElementById('btn-test-reminder').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications unavailable — use Add to Calendar (.ics)');
      return;
    }
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    sendReminderNotification(true);
  });

  document.getElementById('btn-download-ics').addEventListener('click', downloadReminderICS);

  // Check clock every 30 seconds (and on tab focus/visibility) for 11:59 PM IST renewal & alert
  setInterval(checkReminderClock, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkReminderClock();
  });
  window.addEventListener('focus', checkReminderClock);

  // Solve form
  document.getElementById('solve-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const platform = document.getElementById('solve-platform').value;
    const title = document.getElementById('solve-title').value.trim();
    const difficulty = document.getElementById('solve-diff').value.trim();
    const url = document.getElementById('solve-url').value.trim();
    adjustToday(platform, 1, { title, difficulty, url });
    e.target.reset();
  });

  // Pace calculator sliders
  ['lc', 'cf', 'cc'].forEach((short) => {
    const map = { lc: 'leetcode', cf: 'codeforces', cc: 'codechef' };
    document.getElementById(`calc-${short}-rate`).addEventListener('input', (e) => {
      state.calcRates[map[short]] = Number(e.target.value);
      saveState();
      renderStatsTab();
    });
  });

  // Profile actions
  document.getElementById('btn-save-profiles').addEventListener('click', () => {
    saveProfilesFromInputs();
    showToast('Profiles saved!');
  });
  document.getElementById('btn-sync-all').addEventListener('click', syncProfiles);
  document.getElementById('btn-hero-sync').addEventListener('click', () => {
    if (!state.profiles.codeforces.handle && !state.profiles.leetcode.handle) {
      switchTab('profiles');
      showToast('Enter your handles to sync!');
    } else {
      syncProfiles();
    }
  });

  // Export JSON
  document.getElementById('btn-export-data').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codemaster-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported!');
  });

  // Import JSON
  document.getElementById('input-import-data').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          state = sanitizeState(parsed);
          saveState();
          renderAll();
          showToast('Backup restored!');
        } else {
          showToast('Invalid JSON backup file');
        }
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // Dialog controls + light-dismiss fallback for Safari
  const dialog = document.getElementById('node-dialog');
  document.getElementById('node-dialog-close').addEventListener('click', () => dialog.close());
  document.getElementById('node-dialog-cancel').addEventListener('click', () => dialog.close());
  document.getElementById('node-dialog-log').addEventListener('click', () => {
    if (activeSolutionQuestion) {
      const qid = activeSolutionQuestion.q.id;
      dialog.close();
      handleLaunchQuestion(qid);
      return;
    }
    if (activeNode) {
      adjustToday(activeNode.platform, 1);
      dialog.close();
    }
  });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }

  // Fallback for CSS attr(value type(<number>)) in Safari
  const ring = document.getElementById('daily-ring');
  if (ring && !CSS.supports('width: attr(value type(<number>))')) {
    const observer = new MutationObserver(() => {
      ring.style.setProperty('--value', ring.getAttribute('value') || '0');
    });
    observer.observe(ring, { attributes: true, attributeFilter: ['value'] });
    ring.style.setProperty('--value', ring.getAttribute('value') || '0');
  }

  checkDailyRenewalIST();
  renderAll();

  // First try loading the GitHub Actions pre-built daily feed (instant on Vercel!),
  // then fall back to live Codeforces API if no feed file exists yet.
  loadGeneratedDailyFeed().then((feed) => {
    if (feed) {
      if (Array.isArray(feed.solvedIds)) {
        for (const id of feed.solvedIds) state.completedProblemIds[id] = true;
      }
      if (typeof feed.cfSolvedByUser === 'number' && feed.cfSolvedByUser > state.profiles.codeforces.totalSolved) {
        state.profiles.codeforces.totalSolved = feed.cfSolvedByUser;
      }
      cfCatalog = feed.codeforcesQueue.filter((p) => !state.completedProblemIds[p.id]);
      saveState();
      renderAll();
      return;
    }
    if (cfCatalog.length === 0) {
      fetchLiveCFCatalog(state.completedProblemIds)
        .then((list) => {
          cfCatalog = list;
          renderLaunchpad();
        })
        .catch(() => {
          // Offline fallback stays active
        });
    }
  });
}

init();
