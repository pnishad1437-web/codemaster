// Daily 11:59 PM IST renewal script run by GitHub Actions (ZERO API KEY NEEDED!).
// Fetches REAL, unique, non-repeating solutions directly from the 3 user-provided repos:
//   - LeetCode:   https://github.com/AnasImloul/Leetcode-Solutions
//   - Codeforces: https://github.com/ShazidMashrafi/Codeforces
//   - CodeChef:   https://github.com/hhhrrrttt222111/CodeChef
// Automatically detects and records the exact programming language of every solution.

import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAILY_PLAN } from '../dailyPlan.js';

const CF_HANDLE = 'kishannishad';
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = resolve(__dirname, '../generated/daily-feed.json');
const CACHE_ROOT = resolve(__dirname, '../.cache-repos');
const GH_HEADERS = {
  Accept: 'application/vnd.github.v3+json',
  'User-Agent': 'codemaster-daily-bot',
};

const EXT_TO_LANG = {
  cpp: 'C++',
  cc: 'C++',
  cxx: 'C++',
  py: 'Python',
  java: 'Java',
  js: 'JavaScript',
  ts: 'TypeScript',
  c: 'C',
  go: 'Go',
  rs: 'Rust',
  kt: 'Kotlin',
  cs: 'C#',
  rb: 'Ruby',
  swift: 'Swift',
  php: 'PHP',
};

function detectLang(filename) {
  const m = String(filename || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!m) return null;
  return EXT_TO_LANG[m[1]] || null;
}

function getISTTimestamp() {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function loadExistingFeed() {
  try {
    return JSON.parse(await readFile(OUT_FILE, 'utf8'));
  } catch {
    return null;
  }
}

// Fast local-clone readers (zero GitHub API calls / zero rate limits!)
async function fetchLeetCodeLocal(rootDir, usedIds, count = 4) {
  const picked = [];
  const letters = (await readdir(rootDir, { withFileTypes: true })).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  for (const letter of letters) {
    if (picked.length >= count) break;
    const letterPath = join(rootDir, letter.name);
    const probs = (await readdir(letterPath, { withFileTypes: true })).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    for (const prob of probs) {
      if (picked.length >= count) break;
      const slug = prob.name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
      const id = `lc-repo-${slug}`;
      if (!slug || usedIds.has(id) || usedIds.has(`lc-${slug}`)) continue;
      const probPath = join(letterPath, prob.name);
      const files = (await readdir(probPath, { withFileTypes: true })).filter((f) => f.isFile() && detectLang(f.name));
      if (files.length === 0) continue;
      const chosen = files.find((f) => /\.cpp$/i.test(f.name)) || files[0];
      const code = (await readFile(join(probPath, chosen.name), 'utf8')).trim();
      if (!code || code.length < 15) continue;
      const language = detectLang(chosen.name);
      picked.push({
        id,
        title: prob.name,
        difficulty: language,
        language,
        sourceRepo: 'AnasImloul/Leetcode-Solutions',
        url: `https://leetcode.com/problems/${slug}/`,
        code,
        cpp: code,
        py: code,
      });
      usedIds.add(id);
    }
  }
  return picked;
}

async function fetchCodeforcesLocal(rootDir, usedIds, count = 2) {
  const picked = [];
  const folders = (await readdir(rootDir, { withFileTypes: true })).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  for (const folder of folders) {
    if (picked.length >= count) break;
    const m = folder.name.trim().match(/^(\d+)\s+([A-Za-z0-9]+)\s*-\s*(.+)$/);
    if (!m) continue;
    const contestId = m[1], index = m[2].toUpperCase(), name = m[3].trim();
    const id = `cf-${contestId}${index.toLowerCase()}`;
    if (usedIds.has(id)) continue;
    const folderPath = join(rootDir, folder.name);
    const files = (await readdir(folderPath, { withFileTypes: true })).filter((f) => f.isFile() && detectLang(f.name));
    if (files.length === 0) continue;
    const chosen = files.find((f) => /\.cpp$/i.test(f.name)) || files[0];
    const code = (await readFile(join(folderPath, chosen.name), 'utf8')).trim();
    if (!code || code.length < 15) continue;
    const language = detectLang(chosen.name);
    picked.push({
      id,
      title: `${contestId}${index} · ${name}`,
      difficulty: language,
      language,
      sourceRepo: 'ShazidMashrafi/Codeforces',
      url: `https://codeforces.com/problemset/problem/${contestId}/${index}`,
      code,
      cpp: code,
      py: code,
    });
    usedIds.add(id);
  }
  return picked;
}

async function fetchCodeChefLocal(rootDir, usedIds, count = 2) {
  const picked = [];
  const folders = (await readdir(rootDir, { withFileTypes: true })).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  for (const folder of folders) {
    if (picked.length >= count) break;
    const codeMatch = folder.name.match(/\(([A-Za-z0-9_]+)\)/);
    if (!codeMatch) continue;
    const problemCode = codeMatch[1].toUpperCase();
    const id = `cc-${problemCode.toLowerCase()}`;
    if (usedIds.has(id)) continue;
    const folderPath = join(rootDir, folder.name);
    const files = (await readdir(folderPath, { withFileTypes: true })).filter((f) => f.isFile() && detectLang(f.name));
    if (files.length === 0) continue;
    const chosen = files.find((f) => /\.cpp$/i.test(f.name)) || files[0];
    const code = (await readFile(join(folderPath, chosen.name), 'utf8')).trim();
    if (!code || code.length < 15) continue;
    const language = detectLang(chosen.name);
    picked.push({
      id,
      title: `${problemCode} · ${folder.name.replace(/\s*\([^)]+\)/, '').trim()}`,
      difficulty: language,
      language,
      sourceRepo: 'hhhrrrttt222111/CodeChef',
      url: `https://www.codechef.com/problems/${problemCode}`,
      code,
      cpp: code,
      py: code,
    });
    usedIds.add(id);
  }
  return picked;
}

// Pick 4 unique LeetCode solutions from AnasImloul/Leetcode-Solutions
async function fetchLeetCodeFromRepo(usedIds, count = 4) {
  const picked = [];
  const letters = await fetchJson(
    'https://api.github.com/repos/AnasImloul/Leetcode-Solutions/contents/scripts/algorithms',
    GH_HEADERS
  );
  const dirs = letters.filter((x) => x.type === 'dir');

  for (const letter of dirs) {
    if (picked.length >= count) break;
    const problems = await fetchJson(letter.url, GH_HEADERS);
    for (const prob of problems) {
      if (picked.length >= count) break;
      if (prob.type !== 'dir') continue;

      const slug = prob.name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      const id = `lc-repo-${slug}`;
      if (!slug || usedIds.has(id) || usedIds.has(`lc-${slug}`)) continue;

      try {
        const files = await fetchJson(prob.url, GH_HEADERS);
        // Prefer C++ if present, otherwise take any supported language!
        const solFiles = files.filter((f) => f.type === 'file' && detectLang(f.name));
        if (solFiles.length === 0) continue;
        const chosen = solFiles.find((f) => /\.cpp$/i.test(f.name)) || solFiles[0];
        const code = (await fetchText(chosen.download_url)).trim();
        if (!code || code.length < 15) continue;

        const language = detectLang(chosen.name);
        picked.push({
          id,
          title: prob.name,
          difficulty: language,
          language,
          sourceRepo: 'AnasImloul/Leetcode-Solutions',
          url: `https://leetcode.com/problems/${slug}/`,
          code,
          cpp: code,
          py: code,
        });
        usedIds.add(id);
      } catch {
        // skip unreadable folder
      }
    }
  }
  return picked;
}

// Pick 2 unique Codeforces solutions from ShazidMashrafi/Codeforces
async function fetchCodeforcesFromRepo(usedIds, count = 2) {
  const picked = [];
  const folders = await fetchJson(
    'https://api.github.com/repos/ShazidMashrafi/Codeforces/contents/Codes',
    GH_HEADERS
  );

  for (const folder of folders) {
    if (picked.length >= count) break;
    if (folder.type !== 'dir') continue;

    // Parse folder like "1 A - Theatre Square" or "1006 C - Three Parts of the Array"
    const m = folder.name.trim().match(/^(\d+)\s+([A-Za-z0-9]+)\s*-\s*(.+)$/);
    if (!m) continue;
    const contestId = m[1];
    const index = m[2].toUpperCase();
    const name = m[3].trim();
    const id = `cf-${contestId}${index.toLowerCase()}`;
    if (usedIds.has(id)) continue;

    try {
      const files = await fetchJson(folder.url, GH_HEADERS);
      const solFiles = files.filter((f) => f.type === 'file' && detectLang(f.name));
      if (solFiles.length === 0) continue;
      const chosen = solFiles.find((f) => /\.cpp$/i.test(f.name)) || solFiles[0];
      const code = (await fetchText(chosen.download_url)).trim();
      if (!code || code.length < 15) continue;

      const language = detectLang(chosen.name);
      picked.push({
        id,
        title: `${contestId}${index} · ${name}`,
        difficulty: language,
        language,
        sourceRepo: 'ShazidMashrafi/Codeforces',
        url: `https://codeforces.com/problemset/problem/${contestId}/${index}`,
        code,
        cpp: code,
        py: code,
      });
      usedIds.add(id);
    } catch {
      // skip
    }
  }
  return picked;
}

// Pick 2 unique CodeChef solutions from hhhrrrttt222111/CodeChef
async function fetchCodeChefFromRepo(usedIds, count = 2) {
  const picked = [];
  const folders = await fetchJson(
    'https://api.github.com/repos/hhhrrrttt222111/CodeChef/contents/Beginner',
    GH_HEADERS
  );

  for (const folder of folders) {
    if (picked.length >= count) break;
    if (folder.type !== 'dir') continue;

    // Parse folder like "A - Books (BIT2A)" or "ATM (HS08TEST)"
    const codeMatch = folder.name.match(/\(([A-Za-z0-9_]+)\)/);
    if (!codeMatch) continue;
    const problemCode = codeMatch[1].toUpperCase();
    const id = `cc-${problemCode.toLowerCase()}`;
    if (usedIds.has(id)) continue;

    try {
      const files = await fetchJson(folder.url, GH_HEADERS);
      const solFiles = files.filter((f) => f.type === 'file' && detectLang(f.name));
      if (solFiles.length === 0) continue;
      const chosen = solFiles.find((f) => /\.cpp$/i.test(f.name)) || solFiles[0];
      const code = (await fetchText(chosen.download_url)).trim();
      if (!code || code.length < 15) continue;

      const language = detectLang(chosen.name);
      picked.push({
        id,
        title: `${problemCode} · ${folder.name.replace(/\s*\([^)]+\)/, '').trim()}`,
        difficulty: language,
        language,
        sourceRepo: 'hhhrrrttt222111/CodeChef',
        url: `https://www.codechef.com/problems/${problemCode}`,
        code,
        cpp: code,
        py: code,
      });
      usedIds.add(id);
    } catch {
      // skip
    }
  }
  return picked;
}

async function main() {
  const existing = await loadExistingFeed();
  const curatedIds = new Set(
    DAILY_PLAN.flatMap((d) => [...d.leetcode, ...d.codeforces, ...d.codechef].map((q) => q.id))
  );
  const solvedCF = new Set(existing?.solvedIds || []);

  // 1. Refresh solved Codeforces IDs for kishannishad (best effort)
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
    console.warn('Warning: keeping previous solvedIds:', err.message);
  }

  // 2. Keep previously generated AI/Repo days & compute used IDs so NOTHING repeats
  const aiDays = existing?.aiDays && typeof existing.aiDays === 'object' ? { ...existing.aiDays } : {};
  // Replace old Day 6 placeholder if it lacked real CF/CC solutions
  if (aiDays['6'] && !aiDays['6'].codeforces?.[0]?.sourceRepo) {
    delete aiDays['6'];
  }

  const usedIds = new Set([...curatedIds, ...solvedCF]);
  for (const d of Object.values(aiDays)) {
    for (const q of [...(d.leetcode || []), ...(d.codeforces || []), ...(d.codechef || [])]) {
      if (q?.id) usedIds.add(q.id);
    }
  }

  const highestDay = Math.max(
    DAILY_PLAN.length,
    ...Object.keys(aiDays).map((k) => Number(k) || 0)
  );
  const targetDay = highestDay + 1;

  // 3. Fetch real solutions from shallow-cloned repos (fast, ZERO API rate limits!)
  //    or fall back to GitHub API when running without local clones.
  const lcLocal = join(CACHE_ROOT, 'lc/scripts/algorithms');
  const cfLocal = join(CACHE_ROOT, 'cf/Codes');
  const ccLocal = join(CACHE_ROOT, 'cc/Beginner');

  const [lc, cf, cc] = await Promise.all([
    existsSync(lcLocal) ? fetchLeetCodeLocal(lcLocal, usedIds, 4) : fetchLeetCodeFromRepo(usedIds, 4),
    existsSync(cfLocal) ? fetchCodeforcesLocal(cfLocal, usedIds, 2) : fetchCodeforcesFromRepo(usedIds, 2),
    existsSync(ccLocal) ? fetchCodeChefLocal(ccLocal, usedIds, 2) : fetchCodeChefFromRepo(usedIds, 2),
  ]);

  if (lc.length > 0 && cf.length > 0 && cc.length > 0) {
    aiDays[String(targetDay)] = {
      day: targetDay,
      theme: `Day ${targetDay} · Real Solutions from Your 3 GitHub Repos`,
      leetcode: lc,
      codeforces: cf,
      codechef: cc,
      tip: 'Read the constraints, check the language label, trace one example by hand, then submit cleanly.',
    };
    console.log(
      `Built Day ${targetDay} with REAL solutions: LC=${lc.map((x) => x.language).join('/')}, CF=${cf.map((x) => x.language).join('/')}, CC=${cc.map((x) => x.language).join('/')}`
    );
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    updatedAtIST: `${getISTTimestamp()} IST`,
    cfHandle: CF_HANDLE,
    cfSolvedByUser: solvedCF.size,
    solvedIds: Array.from(solvedCF),
    codeforcesQueue: existing?.codeforcesQueue || [],
    aiDays,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved daily-feed.json (${Object.keys(aiDays).length} repo-powered days ready).`);
}

main().catch((err) => {
  console.error('Daily refresh failed:', err);
  process.exit(1);
});
