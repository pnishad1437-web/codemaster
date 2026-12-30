// Daily 11:59 PM IST renewal script run by GitHub Actions.
// Fetches the latest unsolved rated Codeforces problems for `kishannishad`
// strictly sorted ascending by rating, and writes ./generated/daily-feed.json
// so the Vercel-deployed app loads instantly with fresh non-repeating questions.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAILY_PLAN } from '../dailyPlan.js';

const CF_HANDLE = 'kishannishad';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = resolve(__dirname, '../generated/daily-feed.json');

function getISTTimestamp() {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
}

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function loadExistingFeed() {
  try {
    const raw = await readFile(OUT_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function generateCppWithGemini(prompt) {
  if (!GEMINI_API_KEY) return null;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) return null;
  return JSON.parse(text);
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function slugToTitle(slug) {
  return slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function cleanLeetCodeCpp(rawCpp) {
  // Keep clean Solution class without giant leading comment blocks if overly verbose
  const idx = rawCpp.indexOf('class Solution');
  return (idx >= 0 ? rawCpp.slice(idx) : rawCpp).trim();
}

async function buildNextDayFromGitHub(dayNum, cfPair, usedIds) {
  // Zero-API-key mode: pull 4 real unique LeetCode C++ solutions directly from kamyu104/LeetCode-Solutions
  const listRes = await fetch('https://api.github.com/repos/kamyu104/LeetCode-Solutions/contents/C%2B%2B', {
    headers: { Accept: 'application/vnd.github.v3+json', 'User-Agent': 'codemaster-daily-bot' },
    signal: AbortSignal.timeout(20000),
  });
  if (!listRes.ok) throw new Error(`GitHub contents HTTP ${listRes.status}`);
  const files = await listRes.json();

  const lcPicked = [];
  for (const f of files) {
    if (lcPicked.length >= 4) break;
    if (!f?.name?.endsWith('.cpp')) continue;
    const slug = f.name.replace(/\.cpp$/, '');
    const id = `lc-gh-${slug}`;
    if (usedIds.has(id) || usedIds.has(`lc-${slug}`)) continue;
    try {
      const rawCpp = await fetchText(
        `https://raw.githubusercontent.com/kamyu104/LeetCode-Solutions/master/C%2B%2B/${encodeURIComponent(f.name)}`
      );
      const cpp = cleanLeetCodeCpp(rawCpp);
      if (cpp && cpp.includes('class Solution')) {
        lcPicked.push({
          id,
          title: slugToTitle(slug),
          difficulty: 'Track',
          url: `https://leetcode.com/problems/${slug}/`,
          cpp,
        });
        usedIds.add(id);
      }
    } catch {
      // Skip unreadable file and try next
    }
  }

  if (lcPicked.length === 0) return null;

  const cfTemplate = `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // Open View Code -> GitHub C++ Repo for reference if needed\n    return 0;\n}`;
  const ccBand = dayNum <= 60 ? '0-500' : dayNum <= 120 ? '500-800' : '800-1200';
  const ccMin = dayNum <= 60 ? 0 : dayNum <= 120 ? 500 : 800;
  const ccMax = dayNum <= 60 ? 500 : dayNum <= 120 ? 800 : 1200;
  const ccOffset = (dayNum - DAILY_PLAN.length - 1) * 2;

  return {
    day: dayNum,
    theme: `Day ${dayNum} · GitHub C++ Auto-Feed · CF ${cfPair[0].difficulty} · CC ${ccBand}`,
    leetcode: lcPicked,
    codeforces: cfPair.map((p) => ({
      id: p.id,
      title: p.title,
      difficulty: p.difficulty,
      url: p.url,
      cpp: cfTemplate,
    })),
    codechef: [0, 1].map((i) => ({
      id: `cc-slot-${10 + ccOffset + i + 1}`,
      title: `CC #${10 + ccOffset + i + 1} · ${ccBand} Band`,
      difficulty: ccBand,
      url: `https://www.codechef.com/practice?rating_min=${ccMin}&rating_max=${ccMax}`,
      cpp: cfTemplate,
    })),
    tip: 'Read the problem constraints first, trace one small example by hand, then code cleanly.',
  };
}

async function buildNextAIDay(dayNum, existingAiDays, nextCFProblems, usedIds) {
  if (!GEMINI_API_KEY) return null;
  if (existingAiDays[String(dayNum)]) return existingAiDays[String(dayNum)];

  const cf1 = nextCFProblems[0];
  const cf2 = nextCFProblems[1];
  const usedList = Array.from(usedIds).slice(-60).join(', ');
  const lcDiff = dayNum <= 125 ? 'Easy' : dayNum <= 375 ? 'Medium' : 'Hard';
  const ccBand = dayNum <= 60 ? '0-500' : dayNum <= 120 ? '500-800' : '800-1200';

  const prompt = `Generate a JSON object for Day ${dayNum} of a daily competitive programming streak.
Already used problem IDs (DO NOT REPEAT): ${usedList}

Include:
- "leetcode": array of 4 REAL ${lcDiff} LeetCode problems (unique, not repeated), each with:
  { "id": "lc-<number>", "title": "<number>. <Name>", "difficulty": "${lcDiff}", "url": "https://leetcode.com/problems/<slug>/", "cpp": "<complete clean LeetCode C++ class Solution>" }
- "codeforces": array of 2 C++ solutions for these EXACT Codeforces problems:
  1. ${cf1.id} | ${cf1.title} | ${cf1.url} | rating ${cf1.difficulty}
  2. ${cf2.id} | ${cf2.title} | ${cf2.url} | rating ${cf2.difficulty}
  Each item: { "id": "<exact id>", "title": "<exact title>", "difficulty": "<rating>", "url": "<exact url>", "cpp": "<complete Fast I/O C++17 main() solution>" }
- "codechef": array of 2 REAL ${ccBand} rating CodeChef practice problems (unique, not repeated), each with:
  { "id": "cc-<slug-lower>", "title": "<CODE> · <Name>", "difficulty": "${ccBand}", "url": "https://www.codechef.com/problems/<CODE>", "cpp": "<complete Fast I/O C++17 main() solution>" }
- "tip": one short direct sentence takeaway (no buzzwords).

Return strictly valid JSON only.`;

  const result = await generateCppWithGemini(prompt);
  if (
    result &&
    Array.isArray(result.leetcode) &&
    Array.isArray(result.codeforces) &&
    Array.isArray(result.codechef)
  ) {
    return {
      day: dayNum,
      theme: `Day ${dayNum} · LC ${lcDiff} · CF ${cf1.difficulty} · CC ${ccBand}`,
      leetcode: result.leetcode,
      codeforces: result.codeforces,
      codechef: result.codechef,
      tip: typeof result.tip === 'string' ? result.tip : '',
    };
  }
  return null;
}

async function main() {
  const existing = await loadExistingFeed();
  const curatedIds = new Set(
    DAILY_PLAN.flatMap((d) => [...d.leetcode, ...d.codeforces, ...d.codechef].map((q) => q.id))
  );
  const solvedCF = new Set(existing?.solvedIds || []);

  // 1. Fetch user's already-accepted Codeforces problems so we NEVER repeat them
  try {
    const statusJson = await fetchJson(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(CF_HANDLE)}&from=1&count=10000`
    );
    if (statusJson.status === 'OK' && Array.isArray(statusJson.result)) {
      solvedCF.clear();
      for (const sub of statusJson.result) {
        if (sub.verdict === 'OK' && sub.problem?.contestId && sub.problem?.index) {
          solvedCF.add(`cf-${sub.problem.contestId}${String(sub.problem.index).toLowerCase()}`);
        }
      }
    }
  } catch (err) {
    console.warn('Warning: keeping previous solvedIds (user.status failed):', err.message);
  }

  // 2. Fetch full Codeforces rated problemset sorted ascending by rating
  const probJson = await fetchJson('https://codeforces.com/api/problemset.problems');
  if (probJson.status !== 'OK' || !Array.isArray(probJson.result?.problems)) {
    throw new Error('Unexpected Codeforces problemset response');
  }

  const allRated = probJson.result.problems.filter(
    (p) => p.contestId && p.index && p.rating && p.name
  );

  const nextProblems = allRated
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
    .filter((p) => !curatedIds.has(p.id) && !solvedCF.has(p.id))
    .slice(0, 1000);

  // 3. Build the next day's full C++ solutions:
  //    - Uses Gemini API if GEMINI_API_KEY secret is set
  //    - Otherwise ZERO-API-KEY mode pulls real LeetCode C++ solutions directly from GitHub!
  const aiDays = existing?.aiDays && typeof existing.aiDays === 'object' ? { ...existing.aiDays } : {};
  if (nextProblems.length >= 2) {
    const usedIds = new Set([...curatedIds, ...solvedCF]);
    Object.values(aiDays).forEach((d) => {
      [...(d.leetcode || []), ...(d.codeforces || []), ...(d.codechef || [])].forEach((q) => {
        if (q?.id) usedIds.add(q.id);
      });
    });

    const highestDay = Math.max(
      DAILY_PLAN.length,
      ...Object.keys(aiDays).map((k) => Number(k) || 0)
    );
    const targetDay = highestDay + 1;
    const cfOffset = (targetDay - DAILY_PLAN.length - 1) * 2;
    const cfPair = nextProblems.slice(cfOffset, cfOffset + 2);
    if (cfPair.length === 2) {
      try {
        let built = null;
        if (GEMINI_API_KEY) {
          built = await buildNextAIDay(targetDay, aiDays, cfPair, usedIds);
          if (built) console.log(`Generated Day ${targetDay} full C++ solutions via Gemini!`);
        } else {
          built = await buildNextDayFromGitHub(targetDay, cfPair, usedIds);
          if (built) console.log(`Built Day ${targetDay} with REAL GitHub C++ solutions (ZERO API key)!`);
        }
        if (built) {
          aiDays[String(targetDay)] = built;
        }
      } catch (err) {
        console.warn(`Warning: auto-feed generation skipped for Day ${targetDay}:`, err.message);
      }
    }
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    updatedAtIST: `${getISTTimestamp()} IST`,
    cfHandle: CF_HANDLE,
    cfTotalRated: allRated.length,
    cfSolvedByUser: solvedCF.size,
    solvedIds: Array.from(solvedCF),
    codeforcesQueue: nextProblems,
    aiDays,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Updated daily-feed.json: ${nextProblems.length} unsolved CF problems, ${Object.keys(aiDays).length} AI days with full C++ solutions.`
  );
}

main().catch((err) => {
  console.error('Daily refresh failed:', err);
  process.exit(1);
});
