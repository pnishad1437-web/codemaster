export const PLATFORMS = {
  leetcode: {
    id: 'leetcode',
    name: 'LeetCode',
    short: 'LC',
    colorClass: 'lc',
    dailyGoal: 4,
    xpPerSolve: 20,
    totalArchive: 4110,
    profileBase: 'https://leetcode.com/u/',
    practiceUrl: 'https://leetcode.com/problemset/',
  },
  codeforces: {
    id: 'codeforces',
    name: 'Codeforces',
    short: 'CF',
    colorClass: 'cf',
    dailyGoal: 2,
    xpPerSolve: 30,
    totalArchive: 11550,
    profileBase: 'https://codeforces.com/profile/',
    practiceUrl: 'https://codeforces.com/problemset',
  },
  codechef: {
    id: 'codechef',
    name: 'CodeChef',
    short: 'CC',
    colorClass: 'cc',
    dailyGoal: 2,
    xpPerSolve: 25,
    totalArchive: 5000,
    profileBase: 'https://www.codechef.com/users/',
    practiceUrl: 'https://www.codechef.com/practice',
  },
};

export const DAILY_TOTAL_GOAL = 8; // 4 LC + 2 CF + 2 CC
export const TRIPLE_CROWN_BONUS_XP = 50;

export const MASTERY_UNITS = [
  {
    id: 'unit-1',
    title: 'Unit 1 · Daily Warmup & Momentum',
    subtitle: 'Build an unbreakable 4 LC + 2 CF + 2 CC habit',
    color: 'green',
    nodes: [
      {
        id: 'u1-n1',
        title: 'Arrays & Hashing Sprint',
        platform: 'leetcode',
        icon: '🧩',
        requirement: 25,
        desc: 'Knock out foundational Two Pointers, Prefix Sums, and HashMap problems on LeetCode.',
        links: [
          { label: 'LeetCode Arrays Tag', url: 'https://leetcode.com/tag/array/' },
          { label: 'Hash Table Tag', url: 'https://leetcode.com/tag/hash-table/' },
        ],
      },
      {
        id: 'u1-n2',
        title: 'CF 800–1000 Speed Run',
        platform: 'codeforces',
        icon: '⚡',
        requirement: 20,
        desc: 'Build implementation speed on Codeforces Div 4 / Div 3 A & B problems.',
        links: [
          { label: 'CF 800–1000 Filter', url: 'https://codeforces.com/problemset?tags=800-1000' },
        ],
      },
      {
        id: 'u1-n3',
        title: 'CC 500–1000 Starter Path',
        platform: 'codechef',
        icon: '🍳',
        requirement: 20,
        desc: 'Warm up with math, loops, and basic greedy problems on CodeChef.',
        links: [
          { label: 'CodeChef Practice', url: 'https://www.codechef.com/practice' },
        ],
      },
    ],
  },
  {
    id: 'unit-2',
    title: 'Unit 2 · Core Interview & Contest Patterns',
    subtitle: 'Master the high-leverage patterns used everywhere',
    color: 'lc',
    nodes: [
      {
        id: 'u2-n1',
        title: 'Sliding Window & Binary Search',
        platform: 'leetcode',
        icon: '🔎',
        requirement: 100,
        desc: 'Solve classic Medium LeetCode problems with O(n) windows and binary search on answer.',
        links: [
          { label: 'Sliding Window', url: 'https://leetcode.com/tag/sliding-window/' },
          { label: 'Binary Search', url: 'https://leetcode.com/tag/binary-search/' },
        ],
      },
      {
        id: 'u2-n2',
        title: 'CF 1100–1300 Greedy & Math',
        platform: 'codeforces',
        icon: '🧠',
        requirement: 75,
        desc: 'Sharpen constructive thinking and number theory on Div 2 B / Div 3 C problems.',
        links: [
          { label: 'CF 1100–1300', url: 'https://codeforces.com/problemset?tags=1100-1300' },
        ],
      },
      {
        id: 'u2-n3',
        title: 'CC 1000–1400 Star Builder',
        platform: 'codechef',
        icon: '⭐',
        requirement: 75,
        desc: 'Push toward 2★–3★ on CodeChef with sorting, bitwise tricks, and prefix sums.',
        links: [
          { label: 'CodeChef 1★ to 2★', url: 'https://www.codechef.com/practice' },
        ],
      },
    ],
  },
  {
    id: 'unit-3',
    title: 'Unit 3 · Trees, Graphs & Dynamic Programming',
    subtitle: 'Level up from solver to strategist',
    color: 'cf',
    nodes: [
      {
        id: 'u3-n1',
        title: 'Trees, Graphs & DP Core',
        platform: 'leetcode',
        icon: '🌳',
        requirement: 300,
        desc: 'Tackle DFS/BFS, shortest paths, memoization, and tabulation across LeetCode Mediums.',
        links: [
          { label: 'Dynamic Programming', url: 'https://leetcode.com/tag/dynamic-programming/' },
          { label: 'Graphs', url: 'https://leetcode.com/tag/graph/' },
        ],
      },
      {
        id: 'u3-n2',
        title: 'CF 1400–1600 Specialist Push',
        platform: 'codeforces',
        icon: '🚀',
        requirement: 200,
        desc: 'Solve DP, combinatorics, and graph problems to stabilize at Specialist / Expert level.',
        links: [
          { label: 'CF 1400–1600', url: 'https://codeforces.com/problemset?tags=1400-1600' },
        ],
      },
      {
        id: 'u3-n3',
        title: 'CC 1400–1800 Rated Climb',
        platform: 'codechef',
        icon: '🔥',
        requirement: 200,
        desc: 'Master CodeChef Div 2 C/D problems involving trees, DP, and modular arithmetic.',
        links: [
          { label: 'CodeChef Practice', url: 'https://www.codechef.com/practice' },
        ],
      },
    ],
  },
  {
    id: 'unit-4',
    title: 'Unit 4 · Grand Archive Mastery',
    subtitle: 'Long-horizon milestones across 4,110+ LC · 11,550+ CF · 5,000+ CC',
    color: 'cc',
    nodes: [
      {
        id: 'u4-n1',
        title: 'LeetCode 1,000 Club',
        platform: 'leetcode',
        icon: '👑',
        requirement: 1000,
        desc: 'Break the 1,000-problem milestone on LeetCode (~24% of the full archive).',
        links: [
          { label: 'LeetCode Problemset', url: 'https://leetcode.com/problemset/' },
        ],
      },
      {
        id: 'u4-n2',
        title: 'Codeforces 1,000 Club',
        platform: 'codeforces',
        icon: '🏆',
        requirement: 1000,
        desc: 'Hit 1,000 unique accepted problems on Codeforces.',
        links: [
          { label: 'Codeforces Problemset', url: 'https://codeforces.com/problemset' },
        ],
      },
      {
        id: 'u4-n3',
        title: 'CodeChef 1,000 Club',
        platform: 'codechef',
        icon: '💎',
        requirement: 1000,
        desc: 'Complete 1,000 problems across CodeChef practice and archived contests.',
        links: [
          { label: 'CodeChef Practice', url: 'https://www.codechef.com/practice' },
        ],
      },
    ],
  },
];

export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateKeyOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const LINKEDIN_PROFILE_URL = 'https://www.linkedin.com/in/kishannishad';
export const LINKEDIN_COMPOSE_URL = 'https://www.linkedin.com/feed/?shareActive=true';

export const DEFAULT_DAY_TIPS = {
  1: 'A hash map turns most nested-loop lookup problems into one clean pass.',
  2: 'Binary search only works smoothly when you stay strict about your left and right boundaries.',
  3: 'A write pointer lets you rearrange arrays in place with O(1) extra space.',
  4: 'XOR cancels out duplicates cleanly—and Kadane’s rule is just extend or start fresh.',
  5: 'Prefix and suffix passes let you skip division and still get everything you need in O(n).',
};

export function getISTDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getISTTimeHHMM(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const mm = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hh}:${mm}`;
}

// Compute the "cycle key" that rolls over every day at 11:59 PM IST (23:59).
// At 23:59 IST and after, the next day's questions are already ready!
export function getRenewalCycleKey(date = new Date()) {
  const hhmm = getISTTimeHHMM(date);
  const istKey = getISTDateKey(date);
  if (hhmm >= '23:59') {
    return `${istKey}-ready-next`;
  }
  return istKey;
}

export function createDefaultState() {
  return {
    theme: 'light',
    activeDay: 1,
    solutionLang: 'cpp',
    lastRenewalKey: getRenewalCycleKey(),
    reminderEnabled: false,
    reminderTime: '23:59',
    lastNotifiedDate: null,
    customTips: {}, // { '1': 'my tip...' }
    completedProblemIds: {}, // { 'lc-1': true, 'cf-4a': true, ... }
    bonusDays: {}, // { 'YYYY-MM-DD': true } when triple crown awarded
    shields: 2,
    dailyCounts: {
      // 'YYYY-MM-DD': { leetcode: 0, codeforces: 0, codechef: 0 }
    },
    logs: [
      // { id, date, platform, title, difficulty, url, createdAt }
    ],
    profiles: {
      leetcode: { handle: 'officialkishannishad', totalSolved: 0, lastSync: null },
      codeforces: { handle: 'kishannishad', totalSolved: 0, rating: null, rank: '', lastSync: null },
      codechef: { handle: 'kishannishad', totalSolved: 0, lastSync: null },
    },
    calcRates: {
      leetcode: 4,
      codeforces: 2,
      codechef: 2,
    },
  };
}
