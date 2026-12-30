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
  loadLocalSolutionBank,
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
let aiDays = {};
let localBank = null;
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

let deferredInstallPrompt = null;

function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isUnlocked() {
  try {
    return localStorage.getItem(SESSION_UNLOCK_KEY) === '1';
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
    localStorage.removeItem(SESSION_UNLOCK_KEY);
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
    dailyDoneSlots: obj(parsed.dailyDoneSlots),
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
  return getDynamicDayPlan(Math.max(1, Number(dayNum) || 1), cfCatalog, aiDays, localBank);
}

function getQuestionById(qid) {
  // Always check active day FIRST so displayed language/code match what gets copied
  const active = getDayPlan(state.activeDay);
  for (const platform of ['leetcode', 'codeforces', 'codechef']) {
    const q = active[platform].find((item) => item.id === qid);
    if (q) return { q, platform, day: active.day };
  }
  for (const day of DAILY_PLAN) {
    for (const platform of ['leetcode', 'codeforces', 'codechef']) {
      const q = day[platform].find((item) => item.id === qid);
      if (q) return { q, platform, day: day.day };
    }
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

const IS_ANDROID = /Android/i.test(navigator.userAgent);

function buildDirectAppUrl(url, platform) {
  if (!IS_ANDROID || !isSafeUrl(url)) return url;
  const pkgMap = {
    leetcode: 'com.leetcode.android',
    linkedin: 'com.linkedin.android',
  };
  const pkg = pkgMap[platform];
  if (!pkg) return url;
  const withoutScheme = url.replace(/^https?:\/\//i, '');
  return `intent://${withoutScheme}#Intent;scheme=https;package=${pkg};S.browser_fallback_url=${encodeURIComponent(url)};end`;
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
  const today = getTodayKey();
  if (!state.dailyDoneSlots) state.dailyDoneSlots = {};
  if (!state.dailyDoneSlots[today]) state.dailyDoneSlots[today] = {};
  const slotKey = `d${state.activeDay}-${q.id}`;

  // Track unique lifetime solved count without double-counting
  const isNewUnique = !state.completedProblemIds[q.id];
  if (isNewUnique) {
    state.completedProblemIds[q.id] = true;
    state.profiles[platform].totalSolved = (Number(state.profiles[platform].totalSolved) || 0) + 1;
  }

  // Always allow each day's button to count once toward TODAY's 8/8 & green graph
  // (keeps streak working forever even after Day 499+ wraparound!)
  if (!state.dailyDoneSlots[today][slotKey]) {
    state.dailyDoneSlots[today][slotKey] = true;
    const c = { ...getDayCounts(today) };
    c[platform] = (Number(c[platform]) || 0) + 1;
    state.dailyCounts[today] = c;
    state.logs.unshift({
      id: `${Date.now()}-${q.id}`,
      date: today,
      platform,
      title: q.title,
      difficulty: q.difficulty,
      url: q.url,
    });
  }
  saveState();
}

function getDropdownHint(platform, label) {
  if (platform === 'codeforces') {
    if (label === 'C++') return 'GNU G++20';
    if (label === 'Python') return 'Python 3';
    if (label === 'C') return 'GNU GCC C11';
    if (label === 'Java') return 'Java 21';
    if (label === 'Rust') return 'Rust';
  }
  return label;
}

function getSolutionPayload(q) {
  // If fetched from a GitHub repo with a single real language, ALWAYS use that exact code & language!
  if (q.language && (q.code || q.cpp)) {
    return { code: q.code || q.cpp, label: q.language };
  }
  const lang = state.solutionLang === 'py' ? 'py' : 'cpp';
  return { code: q[lang], label: lang === 'py' ? 'Python' : 'C++' };
}

async function launchQuestion(qid, skipWindowOpen = false) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform } = found;
  const { code, label } = getSolutionPayload(q);

  // Only call window.open when triggered from a non-anchor button (like modal Copy & Open).
  // Real <a href="..."> taps let Android App Links jump straight into the native LeetCode app!
  if (!skipWindowOpen && isSafeUrl(q.url)) {
    window.open(q.url, '_blank', 'noopener,noreferrer');
  }

  const copied = await copyToClipboard(code);
  markSolved(platform, q);
  renderAll();
  showToast(copied ? `📋 ${label} copied! Paste in ${PLATFORMS[platform].name}.` : `↗ Opened ${q.title}`);
}

function openCodeDialog(qid) {
  const found = getQuestionById(qid);
  if (!found) return;
  const { q, platform, day } = found;
  activeDialogQ = q.id;
  const { code, label } = getSolutionPayload(q);

  let githubUrl = '';
  if (q.sourceRepo) {
    githubUrl = `https://github.com/${q.sourceRepo}`;
  } else if (platform === 'leetcode') {
    const slugMatch = q.url.match(/\/problems\/([^/]+)/);
    const slug = slugMatch ? slugMatch[1] : '';
    githubUrl = slug
      ? `https://github.com/AnasImloul/Leetcode-Solutions`
      : 'https://github.com/AnasImloul/Leetcode-Solutions';
  } else if (platform === 'codeforces') {
    githubUrl = 'https://github.com/ShazidMashrafi/Codeforces';
  } else {
    githubUrl = 'https://github.com/hhhrrrttt222111/CodeChef';
  }

  const hint = getDropdownHint(platform, label);
  document.getElementById('code-dialog-badge').textContent = `Day ${day} · ${PLATFORMS[platform].name} · Select: ${hint}`;
  document.getElementById('code-dialog-title').textContent = q.title;
  document.getElementById('code-dialog-body').textContent = code;
  document.getElementById('code-dialog-github').href = githubUrl;
  document.getElementById('code-dialog-github').textContent = `Source Repo ↗`;
  document.getElementById('code-dialog-copy-open').textContent = `Copy ${label} & Open ↗`;
  document.getElementById('code-dialog').showModal();
}

/* ---- Rendering ---- */
function applyTheme() {
  const dark = state.theme === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.getElementById('theme-toggle').textContent = dark ? '☀️' : '🌙';
}

function generateDynamicTip(dayPlan) {
  const all = [...dayPlan.leetcode, ...dayPlan.codeforces, ...dayPlan.codechef];
  const titles = all.map((q) => (q.title || '').toLowerCase()).join(' ');
  const langSet = new Set(all.map((q) => getSolutionPayload(q).label));
  const langs = Array.from(langSet).join(' & ');
  const focus = dayPlan.leetcode[0]?.title || dayPlan.codeforces[0]?.title || 'today’s set';

  if (/(tree|bst|node|trie)/.test(titles)) {
    return `For tree problems like ${focus}, write down the base case for a null node before anything else.`;
  }
  if (/(graph|bfs|dfs|island|path|route|network|cycle)/.test(titles)) {
    return `Always mark nodes visited the moment you push them to the queue or stack—it avoids silent loops.`;
  }
  if (/(dp|dynamic|climb|coin|knapsack|subseq|lis|lcs|edit distance|jump|house robber|paint)/.test(titles)) {
    return `Start DP by defining what one state means in plain words; the transition usually follows right after.`;
  }
  if (/(binary search|search|kth|median|bound|rotated)/.test(titles)) {
    return `Check your loop condition and mid update once before submitting binary search—off-by-one bugs hide there.`;
  }
  if (/(stack|parenthes|bracket|queue|heap|priority|lru)/.test(titles)) {
    return `A stack or heap often turns a messy scanning problem into a single clean pass.`;
  }
  if (/(matrix|grid|board|spiral|square|maze)/.test(titles)) {
    return `Test grid problems on a 1x1 and 2x2 case first so boundary checks don’t surprise you.`;
  }
  if (/(string|palindrom|anagram|word|char|substring|prefix|text)/.test(titles)) {
    return `String bugs usually come from edge lengths like 0 or 1—check those right after reading the input.`;
  }
  if (/(bit|xor|mask|binary|and|or)/.test(titles)) {
    return `For bit problems like ${focus}, testing 3–4 binary numbers on paper makes the pattern click fast.`;
  }
  if (/(math|prime|gcd|mod|sum|count|number|digit|div|factor|pair)/.test(titles)) {
    return `Watch out for integer overflow—switch to long long in C++ whenever products or sums can grow big.`;
  }
  if (/(sort|interval|merge|greedy|meeting)/.test(titles)) {
    return `Sorting the input first often exposes a simple greedy rule you can prove in two lines.`;
  }

  const rotated = [
    `Solving ${focus} reminded me to trace one small example by hand before touching the keyboard.`,
    `Today’s mix (${langs}) went smoother once I checked constraints before picking the data structure.`,
    `Writing out the edge cases for ${focus} first saved me from at least one wrong submission.`,
    `Small habit that helps: after getting Accepted on ${focus}, look back at why the time complexity works.`,
  ];
  return rotated[(dayPlan.day - 1) % rotated.length];
}

function getTipForDay(dayPlan) {
  const savedTip = state.customTips[String(dayPlan.day)];
  if (savedTip !== undefined) return savedTip;
  if (DEFAULT_DAY_TIPS[dayPlan.day]) return DEFAULT_DAY_TIPS[dayPlan.day];
  return generateDynamicTip(dayPlan);
}

function buildLinkedInPost(dayPlan, tipText) {
  const lcNames = dayPlan.leetcode.map((q) => q.title).join(', ');
  const cfNames = dayPlan.codeforces.map((q) => q.title.replace(' · ', ' ')).join(', ');
  const ccNames = dayPlan.codechef.map((q) => q.title.replace(' · ', ' ')).join(', ');
  const postDay = Math.max(calculateStreak(), dayPlan.day);
  const tip = (tipText || getTipForDay(dayPlan)).trim();

  const openers = [
    `8 problems done today. Streak: Day ${postDay}.`,
    `Showed up and cleared today’s 8-problem set (Day ${postDay}).`,
    `Kept the coding streak moving — Day ${postDay}, 8/8 wrapped.`,
    `Another solid practice session in the books. Day ${postDay} (8 problems).`,
    `Finished today’s 8 reps before calling it a day. Streak: Day ${postDay}.`,
    `Day ${postDay} locked in. 4 LeetCode, 2 Codeforces, 2 CodeChef.`,
  ];
  const closers = [
    `Back at it tomorrow.`,
    `Same time tomorrow.`,
    `One day at a time.`,
    `On to the next set tomorrow.`,
    `Showing up again tomorrow.`,
  ];
  const opener = openers[(dayPlan.day - 1) % openers.length];
  const closer = closers[(dayPlan.day - 1) % closers.length];

  return [
    opener,
    ``,
    `Today I solved:`,
    `LeetCode (4): ${lcNames}`,
    `Codeforces (2): ${cfNames}`,
    `CodeChef (2): ${ccNames}`,
    ``,
    `Tip of the day: ${tip}`,
    ``,
    closer,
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
          const { label: qLang } = getSolutionPayload(q);
          const safeUrl = isSafeUrl(q.url) ? escapeHtml(buildDirectAppUrl(q.url, s.id)) : '#';
          let cfSubmitUrl = '';
          if (s.id === 'codeforces') {
            const m = q.url.match(/\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)/);
            if (m) cfSubmitUrl = `https://codeforces.com/problemset/submit/${m[1]}/${m[2]}`;
          }
          return `
            <div class="q-row ${cfSubmitUrl ? 'has-submit' : ''}">
              <a
                href="${safeUrl}"
                ${IS_ANDROID && s.id === 'leetcode' ? '' : 'target="_blank" rel="noopener noreferrer"'}
                class="q-big-btn ${s.short} ${isDone ? 'done' : ''}"
                data-launch="${escapeHtml(q.id)}"
              >
                <div class="q-big-meta">
                  <span>Q${i + 1} · ${escapeHtml(getDropdownHint(s.id, qLang))}</span>
                  <span>${isDone ? '✓ Done' : `Copy ${escapeHtml(qLang)} + Open ↗`}</span>
                </div>
                <div class="q-big-title">${escapeHtml(q.title)}</div>
              </a>
              <button type="button" class="q-code-btn" data-view="${escapeHtml(q.id)}" aria-label="View code for ${escapeHtml(q.title)}">
                Code
              </button>
              ${cfSubmitUrl ? `<a href="${escapeHtml(cfSubmitUrl)}" target="_blank" rel="noopener noreferrer" data-launch="${escapeHtml(q.id)}" class="q-code-btn submit-link" aria-label="Copy solution and open Codeforces submit page for ${escapeHtml(q.title)}">Submit</a>` : ''}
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

  // Keep LinkedIn button opening native Android app directly via intent://
  const liBtn = document.getElementById('btn-linkedin-post');
  if (liBtn && IS_ANDROID) {
    liBtn.href = buildDirectAppUrl(LINKEDIN_COMPOSE_URL, 'linkedin');
    liBtn.removeAttribute('target');
    liBtn.removeAttribute('rel');
  }

  // LinkedIn post (always syncs with today's exact questions + tailored Tip of the Day)
  const tipInput = document.getElementById('linkedin-tip-input');
  const tipVal = getTipForDay(dayPlan);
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
  if (localBank) {
    const total = localBank.leetcode.length + localBank.codeforces.length + localBank.codechef.length + 40;
    cfInfo.textContent = `kishannishad · ${total.toLocaleString()} local solutions ready (no API)`;
  } else {
    const readyDays = DAILY_PLAN.length + Object.keys(aiDays).length;
    cfInfo.textContent = `kishannishad · ${readyDays} days with built-in solutions`;
  }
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
        localStorage.setItem(SESSION_UNLOCK_KEY, '1');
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

  // Register Service Worker so Android/Chrome installs as a full standalone app (no URL bar!)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Install / Add to Home Screen button (auto-hides once installed)
  const installBtn = document.getElementById('btn-install-app');
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (installBtn && !isRunningStandalone()) {
    if (isIOS) installBtn.hidden = false;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (!isRunningStandalone()) installBtn.hidden = false;
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installBtn.hidden = true;
      showToast('✅ CodeMaster installed!');
    });
    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        if (outcome === 'accepted') installBtn.hidden = true;
      } else if (isIOS) {
        showToast('Tap Share (⬆️) → "Add to Home Screen"');
      } else {
        showToast('Open browser menu (⋮) → "Install app"');
      }
    });
  }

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
    if (launch) return launchQuestion(launch.dataset.launch, launch.tagName === 'A');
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
    // Real <a href> handles opening LinkedIn natively so Android App Links open the LinkedIn app!
    const ok = await copyToClipboard(text);
    showToast(ok ? '📋 Post copied! Paste in LinkedIn.' : '↗ Opened LinkedIn');
  });

  document.getElementById('btn-download-ics').addEventListener('click', downloadICS);
  document.getElementById('btn-renew-now').addEventListener('click', () => renewToNextDay(true));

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

  // Load the built-in deduplicated local solution bank immediately (ZERO API calls!)
  loadLocalSolutionBank().then((bank) => {
    if (bank) {
      localBank = bank;
      renderAll();
    }
  });

  // Also load pre-built GitHub Actions feed for already-solved CF IDs
  loadGeneratedDailyFeed().then((feed) => {
    if (feed) {
      if (Array.isArray(feed.solvedIds)) {
        for (const id of feed.solvedIds) state.completedProblemIds[id] = true;
      }
      if (typeof feed.cfSolvedByUser === 'number' && feed.cfSolvedByUser > state.profiles.codeforces.totalSolved) {
        state.profiles.codeforces.totalSolved = feed.cfSolvedByUser;
      }
      if (feed.aiDays && typeof feed.aiDays === 'object') {
        aiDays = feed.aiDays;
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
