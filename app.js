import {
  PLATFORMS,
  LINKEDIN_COMPOSE_URL,
  DEFAULT_DAY_TIPS,
  getTodayKey,
  getDateKeyOffset,
  getISTDateKey,
  getISTTimeHHMM,
  getRenewalCycleKey,
  createDefaultState,
} from './data.js';
import { DAILY_PLAN } from './dailyPlan.js';
import {
  loadCachedCFCatalog,
  loadGeneratedDailyFeed,
  fetchLiveCFCatalog,
  getDynamicDayPlan,
} from './catalog.js';

const STORAGE_KEY = 'codemaster_state_v1';
const SESSION_UNLOCK_KEY = 'codemaster_unlocked_v1';
const LOCK_SALT = 'cm-kishan-v1-salt-9f3a';
// Salted SHA-256 hashes (plaintext password is NEVER stored in the repo)
const EXPECTED_USER_HASH = '633a539c561321fd9a09f7d8184b6b33bc615c97c77ba2b0ad9a177bf60d07ee';
const EXPECTED_PASS_HASH = '540fac09ba283821646cbd4fd8a6ce85f854f16eb3db19335da9ce412940c043';

let failedAttempts = 0;
let lockedUntil = 0;
let state = loadState();
let cfCatalog = loadCachedCFCatalog();
let activeDialogQ = null;
let toastTimer = null;

/* ---- Lock / Auth Gate (Client-side SHA-256) ---- */
async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isUnlocked() {
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

function showUnlockedUI() {
  document.getElementById('lock-screen').hidden = true;
  document.getElementById('app-root').hidden = false;
}

function lockApp() {
  try {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch {
    // ignore
  }
  document.getElementById('lock-user').value = '';
  document.getElementById('lock-pass').value = '';
  document.getElementById('lock-error').hidden = true;
  document.getElementById('app-root').hidden = true;
  document.getElementById('lock-screen').hidden = false;
}

/* ---- State & Persistence ---- */
function sanitizeState(parsed) {
  const def = createDefaultState();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return def;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  return {
    ...def,
    ...parsed,
    activeDay: Math.max(1, Number(parsed.activeDay) || 1),
    solutionLang: parsed.solutionLang === 'py' ? 'py' : 'cpp',
    reminderTime: typeof parsed.reminderTime === 'string' && parsed.reminderTime ? parsed.reminderTime : '23:59',
    customTips: obj(parsed.customTips),
    completedProblemIds: obj(parsed.completedProblemIds),
    dailyCounts: obj(parsed.dailyCounts),
    bonusDays: obj(parsed.bonusDays),
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    profiles: {
      leetcode: { ...def.profiles.leetcode, ...obj(parsed.profiles?.leetcode) },
      codeforces: { ...def.profiles.codeforces, ...obj(parsed.profiles?.codeforces) },
      codechef: { ...def.profiles.codechef, ...obj(parsed.profiles?.codechef) },
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota / private mode errors
  }
}

function getDayCounts(dateKey) {
  return state.dailyCounts[dateKey] || { leetcode: 0, codeforces: 0, codechef: 0 };
}

function getTotalForDay(dateKey) {
  const c = getDayCounts(dateKey);
  return (Number(c.leetcode) || 0) + (Number(c.codeforces) || 0) + (Number(c.codechef) || 0);
}

function calculateStreak() {
  let streak = 0;
  let offset = getTotalForDay(getTodayKey()) === 0 ? 1 : 0;
  while (getTotalForDay(getDateKeyOffset(offset)) > 0) {
    streak += 1;
    offset += 1;
  }
  return streak;
}

function getDayPlan(dayNum) {
  return getDynamicDayPlan(Math.max(1, Number(dayNum) || 1), cfCatalog);
}

function getQuestionById(qid) {
  for (const day of DAILY_PLAN) {
    for (const platform of ['leetcode', 'codeforces', 'codechef']) {
      const q = day[platform].find((item) => item.id === qid);
      if (q) return { q, platform, day: day.day };
    }
  }
  const active = getDayPlan(state.activeDay);
  for (const platform of ['leetcode', 'codeforces', 'codechef']) {
    const q = active[platform].find((item) => item.id === qid);
    if (q) return { q, platform, day: active.day };
  }
  return null;
}

/* ---- Helpers ---- */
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

function markSolved(platform, q) {
  if (state.completedProblemIds[q.id]) return;
  state.completedProblemIds[q.id] = true;
  const today = getTodayKey();
  const c = { ...getDayCounts(today) };
  c[platform] = (Number(c[platform]) || 0) + 1;
  state.dailyCounts[today] = c;
  state.profiles[platform].totalSolved = (Number(state.profiles[platform].totalSolved) || 0) + 1;
  state.logs.unshift({
    id: `${Date.now()}-${q.id}`,
    date: today,
    platform,
    title: q.title,
    difficulty: q.difficulty,
    url: q.url,
  });
  saveState();
}

async function launchQuestion(qid) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform } = found;
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  const langLabel = lang === 'py' ? 'Python' : 'C++';

  // Open synchronously so mobile popup blockers allow it
  if (isSafeUrl(q.url)) {
    window.open(q.url, '_blank', 'noopener,noreferrer');
  }

  const copied = await copyToClipboard(q[lang]);
  markSolved(platform, q);
  renderAll();
  showToast(copied ? `📋 ${langLabel} copied! Paste in ${PLATFORMS[platform].name}.` : `↗ Opened ${q.title}`);
}

function openCodeDialog(qid) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform, day } = found;
  activeDialogQ = q.id;
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';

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

  document.getElementById('code-dialog-badge').textContent = `Day ${day} · ${PLATFORMS[platform].name}`;
  document.getElementById('code-dialog-title').textContent = q.title;
  document.getElementById('code-dialog-body').textContent = q[lang];
  document.getElementById('code-dialog-github').href = githubUrl;
  document.getElementById('code-dialog-copy-open').textContent = `Copy ${lang === 'py' ? 'Py' : 'C++'} & Open ↗`;
  document.getElementById('code-dialog').showModal();
}

/* ---- Rendering ---- */
function applyTheme() {
  const dark = state.theme === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.getElementById('theme-toggle').textContent = dark ? '☀️' : '🌙';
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

function renderAll() {
  applyTheme();
  const dayPlan = getDayPlan(state.activeDay);
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  const langLabel = lang === 'py' ? 'Python' : 'C++';
  const todayTotal = getTotalForDay(getTodayKey());
  const uniqueTotal = Object.values(state.completedProblemIds).filter(Boolean).length;
  const streak = calculateStreak();

  document.getElementById('today-label').textContent = `Day ${dayPlan.day} · ${todayTotal}/8 today`;
  document.getElementById('stat-streak').textContent = String(streak);
  document.getElementById('stat-today').textContent = `${todayTotal}/8`;
  document.getElementById('stat-unique').textContent = String(uniqueTotal);
  document.getElementById('day-label').textContent = `Day ${dayPlan.day}`;
  document.getElementById('day-prev').disabled = dayPlan.day <= 1;
  document.getElementById('day-theme').textContent = dayPlan.theme;
  document.getElementById('ist-clock').textContent = `${getISTTimeHHMM()} IST`;

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  // 7-Day Mobile-First Green Streak Graph
  const graphEl = document.getElementById('streak-graph');
  if (graphEl) {
    let completedDays = 0;
    let html = '';
    for (let i = 6; i >= 0; i--) {
      const key = getDateKeyOffset(i);
      const total = getTotalForDay(key);
      const pct = Math.min(100, Math.round((total / 8) * 100));
      const d = new Date(`${key}T00:00:00`);
      const dayLabel = i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' });
      const complete = total >= 8;
      if (complete) completedDays += 1;
      const cls = [
        'sg-col',
        complete ? 'complete' : total > 0 ? 'partial' : '',
        i === 0 ? 'today' : '',
      ].filter(Boolean).join(' ');
      html += `
        <div class="${cls}" title="${escapeHtml(key)}: ${total}/8 solved">
          <div class="sg-bar-wrap">
            <div class="sg-bar-fill" style="block-size: ${pct}%"></div>
            <span class="sg-mark">${complete ? '✓' : total > 0 ? `${total}` : '·'}</span>
          </div>
          <span class="sg-day">${escapeHtml(dayLabel)}</span>
        </div>
      `;
    }
    graphEl.innerHTML = html;
    const sub = document.getElementById('graph-subtitle');
    if (sub) sub.textContent = `${completedDays}/7 days green`;
  }

  // Big question sections: 4 LC + 2 CF + 2 CC
  const sections = [
    { id: 'leetcode', title: 'LeetCode', short: 'lc' },
    { id: 'codeforces', title: 'Codeforces', short: 'cf' },
    { id: 'codechef', title: 'CodeChef', short: 'cc' },
  ];

  document.getElementById('question-sections').innerHTML = sections
    .map((s) => {
      const qs = dayPlan[s.id];
      const doneCount = qs.filter((q) => state.completedProblemIds[q.id]).length;
      const rows = qs
        .map((q, i) => {
          const isDone = Boolean(state.completedProblemIds[q.id]);
          return `
            <div class="q-row">
              <button type="button" class="q-big-btn ${s.short} ${isDone ? 'done' : ''}" data-launch="${escapeHtml(q.id)}">
                <div class="q-big-meta">
                  <span>Q${i + 1} · ${escapeHtml(q.difficulty)}</span>
                  <span>${isDone ? '✓ Done' : `Copy ${langLabel} + Open ↗`}</span>
                </div>
                <div class="q-big-title">${escapeHtml(q.title)}</div>
              </button>
              <button type="button" class="q-code-btn" data-view="${escapeHtml(q.id)}" aria-label="View code for ${escapeHtml(q.title)}">
                Code
              </button>
            </div>
          `;
        })
        .join('');

      return `
        <section class="q-section">
          <div class="q-section-head">
            <h2 class="${s.short}">${s.title}</h2>
            <span class="q-count-pill">${doneCount} / ${qs.length}</span>
          </div>
          <div class="q-list">${rows}</div>
        </section>
      `;
    })
    .join('');

  // LinkedIn post
  const tipInput = document.getElementById('linkedin-tip-input');
  const savedTip = state.customTips[String(dayPlan.day)];
  const tipVal = savedTip !== undefined ? savedTip : (DEFAULT_DAY_TIPS[dayPlan.day] || '');
  if (document.activeElement !== tipInput) tipInput.value = tipVal;
  document.getElementById('linkedin-post-preview').value = buildLinkedInPost(dayPlan, tipVal);

  // Reminder status
  const remBtn = document.getElementById('btn-toggle-reminder');
  const statusEl = document.getElementById('reminder-status');
  if (!('Notification' in window)) {
    remBtn.textContent = 'No Browser Alert';
    statusEl.textContent = 'Tap "Add Phone Alarm (.ics)" for guaranteed daily 11:59 PM IST reminders.';
  } else if (Notification.permission === 'denied') {
    remBtn.textContent = 'Blocked';
    statusEl.textContent = 'Browser alerts blocked. Use "Add Phone Alarm (.ics)" for guaranteed 11:59 PM IST alarms.';
  } else if (state.reminderEnabled && Notification.permission === 'granted') {
    remBtn.textContent = 'Alert On ✓';
    statusEl.textContent = 'Daily 11:59 PM IST alert is on. Add Phone Alarm (.ics) for closed-app phone alerts.';
  } else {
    remBtn.textContent = 'Browser Alert';
    statusEl.textContent = 'Questions renew daily at 11:59 PM IST. Tap Add Phone Alarm (.ics) for guaranteed phone alerts.';
  }

  // Sync info
  const cfInfo = document.getElementById('cf-sync-info');
  const cfSolved = state.profiles.codeforces.totalSolved || 0;
  const cfQueueText = cfCatalog.length > 0 ? `${cfCatalog.length.toLocaleString()} unsolved CF queued` : 'offline CF track';
  cfInfo.textContent = `kishannishad · ${cfSolved} CF solved · ${cfQueueText}`;
}

/* ---- 11:59 PM IST Renewal & RFC 5545 .ics Alarm ---- */
function renewToNextDay(notify = false) {
  state.activeDay += 1;
  state.lastRenewalKey = getRenewalCycleKey();
  saveState();
  renderAll();
  if (notify) {
    showToast(`🆕 Day ${state.activeDay} ready! 8 questions loaded.`);
    const todayIST = getISTDateKey();
    if (
      state.reminderEnabled &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      state.lastNotifiedDate !== todayIST
    ) {
      state.lastNotifiedDate = todayIST;
      saveState();
      sendNotification(false);
    }
  }
}

function checkRenewalAndClock() {
  const cycle = getRenewalCycleKey();
  if (!state.lastRenewalKey) {
    state.lastRenewalKey = cycle;
    saveState();
  } else if (state.lastRenewalKey !== cycle) {
    renewToNextDay(true);
  }

  const clockEl = document.getElementById('ist-clock');
  if (clockEl) clockEl.textContent = `${getISTTimeHHMM()} IST`;

  if (state.reminderEnabled && 'Notification' in window && Notification.permission === 'granted') {
    const todayIST = getISTDateKey();
    if (getISTTimeHHMM() >= '23:59' && state.lastNotifiedDate !== todayIST) {
      state.lastNotifiedDate = todayIST;
      saveState();
      sendNotification(false);
    }
  }
}

function sendNotification(isTest) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    showToast('Use "Add Phone Alarm (.ics)" for reliable daily alarms.');
    return;
  }
  const title = isTest ? 'CodeMaster Test Alert 🔔' : `Day ${state.activeDay} Ready!`;
  const body = '4 LeetCode + 2 Codeforces + 2 CodeChef waiting for you.';
  try {
    new Notification(title, { body });
  } catch {
    showToast('On mobile, use "Add Phone Alarm (.ics)" for daily alarms!');
  }
}

function downloadICS() {
  const istDate = getISTDateKey().replace(/-/g, '');
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CodeMaster//Daily Alarm//EN',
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
    `DTSTART;TZID=Asia/Kolkata:${istDate}T235900`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:CodeMaster: Solve 4 LC + 2 CF + 2 CC',
    'DESCRIPTION:Your daily 8 questions + C++ solutions renewed at 11:59 PM IST.',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your daily 8 coding problems!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'codemaster-1159pm-ist.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Phone alarm (.ics) downloaded!');
}

/* ---- Codeforces Live Sync ---- */
async function syncCodeforces() {
  const handle = state.profiles.codeforces.handle || 'kishannishad';
  try {
    const res = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10000`);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    if (json.status !== 'OK') throw new Error('API error');
    const solved = new Set();
    for (const sub of json.result) {
      if (sub.verdict === 'OK' && sub.problem?.contestId && sub.problem?.index) {
        const key = `${sub.problem.contestId}-${sub.problem.index}`;
        solved.add(key);
        state.completedProblemIds[`cf-${sub.problem.contestId}${String(sub.problem.index).toLowerCase()}`] = true;
      }
    }
    state.profiles.codeforces.totalSolved = solved.size;
    saveState();
    renderAll();
    showToast(`CF synced: ${solved.size} solved!`);
  } catch {
    showToast('CF sync failed. Check internet.');
  }
}

/* ---- Init ---- */
function init() {
  // Lock form handler
  document.getElementById('lock-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('lock-error');
    const now = Date.now();
    if (now < lockedUntil) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      errEl.textContent = `Too many tries. Wait ${secs}s.`;
      errEl.hidden = false;
      return;
    }

    const nameVal = document.getElementById('lock-user').value.trim().toLowerCase();
    const passVal = document.getElementById('lock-pass').value;
    const [uHash, pHash] = await Promise.all([
      sha256Hex(`${LOCK_SALT}:${nameVal}`),
      sha256Hex(`${LOCK_SALT}:${passVal}`),
    ]);

    if (uHash === EXPECTED_USER_HASH && pHash === EXPECTED_PASS_HASH) {
      failedAttempts = 0;
      errEl.hidden = true;
      try {
        sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
      } catch {
        // ignore
      }
      showUnlockedUI();
      checkRenewalAndClock();
      renderAll();
    } else {
      failedAttempts += 1;
      if (failedAttempts >= 5) {
        lockedUntil = Date.now() + 30000;
        failedAttempts = 0;
        errEl.textContent = 'Too many wrong tries. Locked for 30s.';
      } else {
        errEl.textContent = 'Wrong name or password.';
      }
      errEl.hidden = false;
      document.getElementById('lock-pass').value = '';
    }
  });

  if (isUnlocked()) {
    showUnlockedUI();
  }

  document.getElementById('btn-lock').addEventListener('click', lockApp);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  document.getElementById('day-prev').addEventListener('click', () => {
    if (state.activeDay > 1) {
      state.activeDay -= 1;
      saveState();
      renderAll();
    }
  });
  document.getElementById('day-next').addEventListener('click', () => {
    state.activeDay += 1;
    saveState();
    renderAll();
  });

  document.addEventListener('click', (e) => {
    const launch = e.target.closest('[data-launch]');
    if (launch) return launchQuestion(launch.dataset.launch);
    const view = e.target.closest('[data-view]');
    if (view) return openCodeDialog(view.dataset.view);
    const lang = e.target.closest('[data-lang]');
    if (lang) {
      state.solutionLang = lang.dataset.lang;
      saveState();
      renderAll();
    }
  });

  document.getElementById('linkedin-tip-input').addEventListener('input', (e) => {
    const dp = getDayPlan(state.activeDay);
    state.customTips[String(dp.day)] = e.target.value;
    saveState();
    document.getElementById('linkedin-post-preview').value = buildLinkedInPost(dp, e.target.value);
  });

  document.getElementById('btn-linkedin-post').addEventListener('click', async () => {
    const text = document.getElementById('linkedin-post-preview').value;
    window.open(LINKEDIN_COMPOSE_URL, '_blank', 'noopener,noreferrer');
    const ok = await copyToClipboard(text);
    showToast(ok ? '📋 Post copied! Paste in LinkedIn.' : '↗ Opened LinkedIn');
  });

  document.getElementById('btn-download-ics').addEventListener('click', downloadICS);
  document.getElementById('btn-renew-now').addEventListener('click', () => renewToNextDay(true));
  document.getElementById('btn-sync-cf').addEventListener('click', syncCodeforces);

  document.getElementById('btn-toggle-reminder').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('Use "Add Phone Alarm (.ics)" instead.');
      return;
    }
    if (state.reminderEnabled && Notification.permission === 'granted') {
      state.reminderEnabled = false;
      saveState();
      renderAll();
      return;
    }
    const perm = await Notification.requestPermission();
    state.reminderEnabled = perm === 'granted';
    saveState();
    renderAll();
    showToast(perm === 'granted' ? '🔔 Browser alert enabled!' : 'Blocked — use .ics phone alarm.');
  });

  document.getElementById('btn-test-reminder').addEventListener('click', async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    sendNotification(true);
  });

  document.getElementById('btn-export-data').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codemaster-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup saved!');
  });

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
          showToast('Invalid JSON file.');
        }
      } catch {
        showToast('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  const dialog = document.getElementById('code-dialog');
  document.getElementById('code-dialog-close').addEventListener('click', () => dialog.close());
  document.getElementById('code-dialog-copy-open').addEventListener('click', () => {
    if (activeDialogQ) {
      dialog.close();
      launchQuestion(activeDialogQ);
    }
  });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) {
        dialog.close();
      }
    });
  }

  checkRenewalAndClock();
  renderAll();
  setInterval(checkRenewalAndClock, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkRenewalAndClock();
  });

  // Load pre-built GitHub Actions feed first, fallback to live CF API
  loadGeneratedDailyFeed().then((feed) => {
    if (feed) {
      if (Array.isArray(feed.solvedIds)) {
        for (const id of feed.solvedIds) state.completedProblemIds[id] = true;
      }
      if (typeof feed.cfSolvedByUser === 'number' && feed.cfSolvedByUser > state.profiles.codeforces.totalSolved) {
        state.profiles.codeforces.totalSolved = feed.cfSolvedByUser;
      }
      cfCatalog = feed.codeforcesQueue;
      saveState();
      renderAll();
      return;
    }
    if (cfCatalog.length === 0) {
      fetchLiveCFCatalog(state.completedProblemIds)
        .then((list) => {
          cfCatalog = list;
          renderAll();
        })
        .catch(() => {});
    }
  });
}

init();
