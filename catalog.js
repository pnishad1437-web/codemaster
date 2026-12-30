// Endless 500-Day / 4,000-Unique-Problem Hierarchy Engine
// Days 1-5 use verified built-in solutions from dailyPlan.js.
// Days 6-500 scale strictly by difficulty/rating (Easy -> Medium -> Hard, 800 -> 2000+)
// and pull real Codeforces problems live from https://codeforces.com/api/problemset.problems.

import { DAILY_PLAN } from './dailyPlan.js';

export const TARGET_TOTAL_QUESTIONS = 4000;
export const MAX_DAYS = Infinity; // Never-ending daily streak (Day 1, Day 2, Day 3, ...)

const CF_CATALOG_KEY = 'codemaster_cf_catalog_v1';

const CPP_CF_TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int t = 1;
    // cin >> t;
    while (t--) {
        // Solve here
    }
    return 0;
}`;

const PY_CF_TEMPLATE = `import sys

def solve():
    data = sys.stdin.read().split()
    if not data:
        return
    # Solve here

if __name__ == "__main__":
    solve()`;

const CPP_LC_TEMPLATE = `class Solution {
public:
    // Open the GitHub C++ Repo link in View Code for reference solutions
};`;

const PY_LC_TEMPLATE = `class Solution:
    # Solve here
    pass`;

function getLCDifficultyForDay(day) {
  if (day <= 125) return 'Easy';
  if (day <= 375) return 'Medium';
  return 'Hard';
}

function getCFRatingForDay(day) {
  if (day <= 40) return 800;
  if (day <= 80) return 900;
  if (day <= 130) return 1000;
  if (day <= 180) return 1100;
  if (day <= 230) return 1200;
  if (day <= 280) return 1300;
  if (day <= 330) return 1400;
  if (day <= 380) return 1500;
  if (day <= 430) return 1600;
  if (day <= 470) return 1700;
  return 1800;
}

function getCCRatingBandForDay(day) {
  if (day <= 60) return { label: '0–500', min: 0, max: 500 };
  if (day <= 120) return { label: '500–800', min: 500, max: 800 };
  if (day <= 180) return { label: '800–1000', min: 800, max: 1000 };
  if (day <= 240) return { label: '1000–1200', min: 1000, max: 1200 };
  if (day <= 300) return { label: '1200–1400', min: 1200, max: 1400 };
  if (day <= 360) return { label: '1400–1600', min: 1400, max: 1600 };
  if (day <= 420) return { label: '1600–1800', min: 1600, max: 1800 };
  return { label: '1800–2200', min: 1800, max: 2200 };
}

export function loadCachedCFCatalog() {
  try {
    const raw = localStorage.getItem(CF_CATALOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadLocalSolutionBank() {
  try {
    const [lcRes, cfRes, ccRes] = await Promise.all([
      fetch('./data/bank/leetcode.json'),
      fetch('./data/bank/codeforces.json'),
      fetch('./data/bank/codechef.json'),
    ]);
    if (!lcRes.ok || !cfRes.ok || !ccRes.ok) return null;
    const [leetcode, codeforces, codechef] = await Promise.all([
      lcRes.json(),
      cfRes.json(),
      ccRes.json(),
    ]);
    // Exclude curated Days 1-5 problems so ZERO problems overlap between Days 1-5 and Day 6+
    const curatedIds = new Set(
      DAILY_PLAN.flatMap((d) => [...d.leetcode, ...d.codeforces, ...d.codechef].map((q) => q.id))
    );
    const curatedUrls = new Set(
      DAILY_PLAN.flatMap((d) => [...d.leetcode, ...d.codeforces, ...d.codechef].map((q) => q.url))
    );
    const dedup = (arr) => arr.filter((item) => !curatedIds.has(item.id) && !curatedUrls.has(item.url));
    return {
      leetcode: dedup(leetcode),
      codeforces: dedup(codeforces),
      codechef: dedup(codechef),
    };
  } catch {
    return null;
  }
}

export async function loadGeneratedDailyFeed() {
  try {
    const res = await fetch('./generated/daily-feed.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.codeforcesQueue)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchLiveCFCatalog(solvedIds = {}) {
  const res = await fetch('https://codeforces.com/api/problemset.problems');
  if (!res.ok) throw new Error('CF problemset API unavailable');
  const data = await res.json();
  if (data.status !== 'OK' || !Array.isArray(data.result?.problems)) {
    throw new Error('Unexpected CF response');
  }

  // Keep only rated problems, strictly sorted ascending by rating then contestId/index
  const curatedIds = new Set(
    DAILY_PLAN.flatMap((d) => d.codeforces.map((q) => q.id))
  );

  const problems = data.result.problems
    .filter((p) => p.contestId && p.index && p.rating && p.name)
    .sort((a, b) => {
      if (a.rating !== b.rating) return a.rating - b.rating;
      if (a.contestId !== b.contestId) return a.contestId - b.contestId;
      return String(a.index).localeCompare(String(b.index));
    })
    .map((p) => ({
      id: `cf-${p.contestId}${String(p.index).toLowerCase()}`,
      contestId: p.contestId,
      index: p.index,
      title: `${p.contestId}${p.index} · ${p.name}`,
      difficulty: String(p.rating),
      url: `https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`,
    }))
    .filter((p) => !curatedIds.has(p.id) && !solvedIds[p.id]);

  try {
    // Store first 3,000 locally to stay safely within browser localStorage limits;
    // full sorted list stays in memory for this session.
    localStorage.setItem(CF_CATALOG_KEY, JSON.stringify(problems.slice(0, 3000)));
  } catch {
    // Ignore storage quota errors
  }
  return problems;
}

export function getDynamicDayPlan(day, cfCatalog = [], aiDays = {}, localBank = null) {
  const curated = DAILY_PLAN.find((d) => d.day === day);
  if (curated) return curated;

  // Prefer the built-in deduplicated local solution bank (ZERO API calls, ZERO waiting!)
  if (localBank && Array.isArray(localBank.leetcode) && Array.isArray(localBank.codeforces) && Array.isArray(localBank.codechef)) {
    const offset = day - DAILY_PLAN.length - 1; // 0-based for Day 6+
    const pick = (arr, start, count) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        const item = arr[(start + i) % arr.length];
        if (!item) continue;
        out.push({
          ...item,
          difficulty: item.language,
          cpp: item.code,
          py: item.code,
        });
      }
      return out;
    };
    const lc = pick(localBank.leetcode, offset * 4, 4);
    const cf = pick(localBank.codeforces, offset * 2, 2);
    const cc = pick(localBank.codechef, offset * 2, 2);
    if (lc.length && cf.length && cc.length) {
      return {
        day,
        theme: `Local Bank · Day ${day} · Real Solutions (No API)`,
        leetcode: lc,
        codeforces: cf,
        codechef: cc,
        tip: 'Read the problem carefully, trace one small example by hand, check the language tag, then submit.',
      };
    }
  }

  const aiDay = aiDays && aiDays[String(day)];
  if (aiDay && Array.isArray(aiDay.leetcode) && Array.isArray(aiDay.codeforces) && Array.isArray(aiDay.codechef)) {
    return {
      ...aiDay,
      day,
      leetcode: aiDay.leetcode.map((q) => ({ ...q, py: q.py || q.cpp })),
      codeforces: aiDay.codeforces.map((q) => ({ ...q, py: q.py || q.cpp })),
      codechef: aiDay.codechef.map((q) => ({ ...q, py: q.py || q.cpp })),
    };
  }

  const lcDiff = getLCDifficultyForDay(day);
  const cfRating = getCFRatingForDay(day);
  const ccBand = getCCRatingBandForDay(day);
  const offset = day - DAILY_PLAN.length - 1; // 0-based for Day 6+

  // LeetCode: 4 unique slots per day in strict Easy -> Medium -> Hard progression
  const leetcode = Array.from({ length: 4 }, (_, i) => {
    const slotNum = 20 + offset * 4 + i + 1;
    return {
      id: `lc-slot-${slotNum}`,
      title: `LC #${slotNum} · ${lcDiff} Track`,
      difficulty: lcDiff,
      url: `https://leetcode.com/problemset/?difficulty=${lcDiff.toUpperCase()}&status=NOT_STARTED&page=${Math.floor(offset / 12) + 1}`,
      cpp: CPP_LC_TEMPLATE,
      py: PY_LC_TEMPLATE,
      isDynamic: true,
    };
  });

  // Codeforces: 2 unique real problems per day from live sorted catalog (rating ascending!)
  const cfStart = offset * 2;
  const codeforces = Array.from({ length: 2 }, (_, i) => {
    const real = cfCatalog[cfStart + i];
    if (real) {
      return {
        ...real,
        cpp: CPP_CF_TEMPLATE,
        py: PY_CF_TEMPLATE,
        isDynamic: true,
      };
    }
    const slotNum = 10 + offset * 2 + i + 1;
    return {
      id: `cf-slot-${slotNum}`,
      title: `CF #${slotNum} · Rating ${cfRating}`,
      difficulty: String(cfRating),
      url: `https://codeforces.com/problemset?tags=${cfRating}-${cfRating}`,
      cpp: CPP_CF_TEMPLATE,
      py: PY_CF_TEMPLATE,
      isDynamic: true,
    };
  });

  // CodeChef: 2 unique slots per day in strict ascending rating bands
  const codechef = Array.from({ length: 2 }, (_, i) => {
    const slotNum = 10 + offset * 2 + i + 1;
    return {
      id: `cc-slot-${slotNum}`,
      title: `CC #${slotNum} · ${ccBand.label} Band`,
      difficulty: ccBand.label,
      url: `https://www.codechef.com/practice?rating_min=${ccBand.min}&rating_max=${ccBand.max}`,
      cpp: CPP_CF_TEMPLATE,
      py: PY_CF_TEMPLATE,
      isDynamic: true,
    };
  });

  return {
    day,
    theme: `Hierarchy Track · LC ${lcDiff} · CF ${cfRating} · CC ${ccBand.label}`,
    leetcode,
    codeforces,
    codechef,
    isDynamic: true,
  };
}
