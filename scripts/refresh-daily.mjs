// Daily 11:59 PM IST renewal script run by GitHub Actions.
// Fetches the latest unsolved rated Codeforces problems for `kishannishad`
// strictly sorted ascending by rating, and writes ./generated/daily-feed.json
// so the Vercel-deployed app loads instantly with fresh non-repeating questions.

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAILY_PLAN } from '../dailyPlan.js';

const CF_HANDLE = 'kishannishad';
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

async function main() {
  const curatedCF = new Set(DAILY_PLAN.flatMap((d) => d.codeforces.map((q) => q.id)));
  const solvedCF = new Set();

  // 1. Fetch user's already-accepted Codeforces problems so we NEVER repeat them
  try {
    const statusJson = await fetchJson(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(CF_HANDLE)}&from=1&count=10000`
    );
    if (statusJson.status === 'OK' && Array.isArray(statusJson.result)) {
      for (const sub of statusJson.result) {
        if (sub.verdict === 'OK' && sub.problem?.contestId && sub.problem?.index) {
          solvedCF.add(`cf-${sub.problem.contestId}${String(sub.problem.index).toLowerCase()}`);
        }
      }
    }
  } catch (err) {
    console.warn('Warning: could not fetch user.status:', err.message);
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
    .filter((p) => !curatedCF.has(p.id) && !solvedCF.has(p.id))
    .slice(0, 1000);

  const payload = {
    updatedAt: new Date().toISOString(),
    updatedAtIST: `${getISTTimestamp()} IST`,
    cfHandle: CF_HANDLE,
    cfTotalRated: allRated.length,
    cfSolvedByUser: solvedCF.size,
    solvedIds: Array.from(solvedCF),
    codeforcesQueue: nextProblems,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Updated daily-feed.json: ${nextProblems.length} unsolved CF problems queued (${solvedCF.size} already solved by ${CF_HANDLE}).`
  );
}

main().catch((err) => {
  console.error('Daily refresh failed:', err);
  process.exit(1);
});
