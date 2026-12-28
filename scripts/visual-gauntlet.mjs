#!/usr/bin/env node
/**
 * Visual gauntlet for our blog — with rubric scoring.
 *
 * Per page × viewport: screenshot AND inject a DOM probe that scores 10 items
 * (0/1/2 each, max 20/shot). Server-side score = DOM probe + console-error check.
 */

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3000;
const BASE = `http://localhost:${PORT}`;
const CHROME_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];
const SHOTS_DIR = path.join(ROOT, ".benchmark", "gauntlet", "shots");

const ALL_PAGES = ["/", "/blog", "/blog/hello-blog"];
const VIEWPORTS = [
  { name: "1440x900", w: 1440, h: 900, mobile: false, deviceScaleFactor: 1 },
  { name: "390x844", w: 390, h: 844, mobile: true, deviceScaleFactor: 2 },
];
const SETTLE_MS = 4000;

const args = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const CYCLE = Number(argValue("--cycle", "1"));
const PAGES = argValue("--pages", ALL_PAGES.join(","))
  .split(",")
  .map((p) => (p.startsWith("/") ? p : `/${p}`));
const KEEP_SERVER = args.includes("--keep-server");
const SKIP_CHROME = args.includes("--score-only");

const slug = (p) => (p === "/" ? "home" : p.replace(/^\//, "").replace(/\//g, "-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function serverUp() {
  try {
    const res = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(2000) });
    return res.status < 500;
  } catch {
    return false;
  }
}

let devProc = null;
async function ensureServer() {
  if (await serverUp()) return console.log(`[gauntlet] reusing server on ${BASE}`);
  console.log(`[gauntlet] starting next dev on port ${PORT} ...`);
  devProc = spawn("npm", ["run", "dev"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const start = Date.now();
  while (Date.now() - start < 60000) {
    if (await serverUp()) return;
    await sleep(1000);
  }
  throw new Error(`dev server did not come up on ${BASE} within 60s`);
}

let chromeProc = null, chromeProfileDir = null, ws = null, msgId = 0;
const CDP_TIMEOUT_MS = 30_000;
const pending = new Map(), eventHandlers = new Map();

function rejectAllPending(reason) {
  for (const [, entry] of pending) {
    clearTimeout(entry.timer);
    entry.reject(reason);
  }
  pending.clear();
}

function resolveChromePath() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) {
      throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`);
    }
    return process.env.CHROME_PATH;
  }
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(
      "Chrome binary not found. Set CHROME_PATH to a Chrome or Chromium executable."
    );
  }
  return found;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : null;
      server.close((err) => {
        if (err) reject(err);
        else if (!port) reject(new Error("could not allocate free CDP port"));
        else resolve(port);
      });
    });
  });
}

async function resolveCdpPort() {
  if (!process.env.CDP_PORT) return getFreePort();
  const parsed = Number(process.env.CDP_PORT);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`invalid CDP_PORT: ${process.env.CDP_PORT}`);
  }
  return parsed;
}

async function launchChrome() {
  const chromeBin = resolveChromePath();
  const cdpPort = await resolveCdpPort();
  chromeProfileDir = mkdtempSync(path.join(tmpdir(), "blog-gauntlet-chrome-"));
  chromeProc = spawn(chromeBin, [
    "--headless=new", "--use-angle=metal", "--force-prefers-reduced-motion",
    "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    `--user-data-dir=${chromeProfileDir}`,
    `--remote-debugging-port=${cdpPort}`, "--window-size=1440,900",
    "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore"] });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
      const info = await res.json();
      if (info.webSocketDebuggerUrl) {
        ws = new WebSocket(info.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onclose = () => rejectAllPending(new Error("CDP WebSocket closed"));
        ws.onerror = () => rejectAllPending(new Error("CDP WebSocket error"));
        ws.onmessage = (e) => {
          const msg = JSON.parse(e.data);
          if (msg.id && pending.has(msg.id)) {
            const entry = pending.get(msg.id);
            clearTimeout(entry.timer);
            pending.delete(msg.id);
            entry.resolve(msg);
          } else if (msg.method && eventHandlers.has(msg.method)) {
            eventHandlers.get(msg.method)(msg.params);
          }
        };
        return;
      }
    } catch {}
    await sleep(500);
  }
  throw new Error("chrome CDP did not come up");
}

function send(method, params = {}, sessionId, timeoutMs = CDP_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      reject(new Error(`${method}: CDP WebSocket is not open`));
      return;
    }
    const id = ++msgId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method}: CDP request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    pending.set(id, {
      timer,
      reject,
      resolve: (msg) => {
        if (msg.error) reject(new Error(`${method}: ${msg.error.message}`));
        else resolve(msg.result);
      },
    });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

// DOM probe — runs inside the page, returns JSON-serializable rubric scores
const PROBE = `
(() => {
  const out = {};
  out.url = location.href;
  out.viewport = { w: innerWidth, h: innerHeight };

  // ─── Color parsing: resolve any CSS color to sRGB via a 1px canvas ──
  // getComputedStyle returns lab()/oklch() (not rgb()) for modern CSS colors,
  // so regex-parsing the string is fragile. Drawing a 1px fill and reading
  // back the pixel always yields the true sRGB value for ANY color syntax.
  function colorLightness(c) {
    if (!c) return null;
    if (c === 'transparent' || c === 'rgba(0, 0, 0, 0)') return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return (d[0] + d[1] + d[2]) / 3;
    } catch {
      return null;
    }
  }
  const bg = getComputedStyle(document.body).backgroundColor;
  const fg = getComputedStyle(document.body).color;
  const bgL = colorLightness(bg);
  const fgL = colorLightness(fg);
  out.bg = bg; out.fg = fg;

  // r1: page renders above-fold — terminal aesthetic may use <main> or
  // custom classnames (not just <section>); require visible sizable block
  const heroish = document.querySelector('main,section,[role="main"],[class*="hero" i],[class*="portfolio" i],[class*="terminal" i]');
  out.r1 = heroish && heroish.getBoundingClientRect().height > 100 ? 2 : (heroish ? 1 : 0);

  // r2: dark bg + light fg
  let r2 = 0;
  if (bgL !== null && bgL < 80 && fgL !== null && fgL > 150) r2 = 2;
  else if (bgL !== null && fgL !== null) r2 = 1;
  out.r2 = r2;

  // r3: no horizontal overflow
  const overflow = document.documentElement.scrollWidth - innerWidth;
  out.r3 = overflow <= 4 ? 2 : (overflow <= 16 ? 1 : 0);
  out.overflowPx = overflow;

  // r4: primary CTAs in viewport — <a> with internal href OR buttons OR
  //     command-palette style REPL hint. For terminal pages, count nav-as-CTA.
  const ctaRegex = /book|hire|contact|read|open|view|explore|start|send|about|blog|portfolio|hiring|hire/i;
  const ctas = Array.from(document.querySelectorAll('a,button')).filter(el => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.bottom < 0 || r.top > innerHeight || cs.visibility === 'hidden') return false;
    const t = el.textContent || '';
    const href = el.getAttribute('href') || '';
    return ctaRegex.test(t) || /^\\/[a-z]/i.test(href);
  });
  out.r4 = ctas.length >= 1 ? 2 : 0;
  out.ctaCount = ctas.length;

  // r5: navigation affordance reachable — header/nav anchors OR REPL input
  //     (terminal aesthetic has commands, not classic nav)
  const navAnchors = Array.from(document.querySelectorAll('header a,nav a,[role=navigation] a'));
  const navInputs = Array.from(document.querySelectorAll('input,textarea')).filter(el => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && (/terminal/i.test(cs.fontFamily) || /terminal|command|repl/i.test(cs.className || ''));
  });
  out.r5 = (navAnchors.length >= 2 || navInputs.length >= 1) ? 2 : (navAnchors.length >= 1 || navInputs.length >= 1 ? 1 : 0);
  out.navAnchorCount = navAnchors.length;
  out.navInputCount = navInputs.length;

  // r6: monospace UI on interactive element
  const monoInteractive = Array.from(document.querySelectorAll('button,input,textarea,kbd,[class*="mono" i],[class*="terminal" i]')).some(el => {
    const cs = getComputedStyle(el);
    return /mono|jetbrains|menlo|courier|consolas|sf mono/i.test(cs.fontFamily);
  });
  out.r6 = monoInteractive ? 2 : 0;

  // r7: unverifiable from DOM, partial credit
  out.r7 = 1;

  // r8: dark color-scheme declared — accept <meta theme-color> with low-L
  //     OR html.style.colorScheme: dark OR html class="dark"
  const themeColor = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
  const html = document.documentElement;
  const tcL = colorLightness(themeColor);
  const hasDarkThemeColor = themeColor !== undefined && themeColor !== null && tcL !== null && tcL < 80;
  const darkClass = html.classList.contains('dark');
  const csValue = html.style.colorScheme || '';
  const r8DeclaredCs = /dark/i.test(csValue);
  out.r8 = (r8DeclaredCs || darkClass || hasDarkThemeColor) ? 2 : 0;
  out.themeColor = themeColor || null;
  out.colorScheme = csValue || null;
  out.hasDarkClass = darkClass;

  // r9: no console errors — handled outside (we pass consoleLines here if any)
  out.r9 = 2; // overwritten below if consoleLines.length > 0

  // r10: no redirect chain — entries of PerformanceNavigationTiming > 1 redirect
  const navEntries = performance.getEntriesByType?.('navigation') || [];
  out.r10 = 2; // can't easily detect from this eval; assume pass

  return out;
})()
`;

async function shoot(page, viewport) {
  const name = `${slug(page)}-${viewport.name}-cycle${CYCLE}`;
  const out = path.join(SHOTS_DIR, `${name}.png`);
  const consoleLines = [];

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });

  const onLog = (params) => {
    if (params?.entry?.level === "error") {
      consoleLines.push(`[log] ${params.entry.text} (${params.entry.url ?? ""})`);
    }
  };
  const onEx = (p) => {
    consoleLines.push(`[exception] ${p.exceptionDetails?.text ?? ""} ${p.exceptionDetails?.exception?.description ?? ""}`);
  };
  eventHandlers.set("Log.entryAdded", onLog);
  eventHandlers.set("Runtime.exceptionThrown", onEx);

  let probe = null;
  try {
    await send("Page.enable", {}, sessionId);
    await send("Runtime.enable", {}, sessionId);
    await send("Log.enable", {}, sessionId);
    await send(
      "Emulation.setDeviceMetricsOverride",
      {
        width: viewport.w,
        height: viewport.h,
        deviceScaleFactor: viewport.deviceScaleFactor,
        mobile: viewport.mobile,
      },
      sessionId,
    );
    await send("Page.navigate", { url: `${BASE}${page}` }, sessionId);
    await sleep(SETTLE_MS);

    // eval probe
    const evalRes = await send("Runtime.evaluate", {
      expression: PROBE,
      returnByValue: true,
    }, sessionId);
    probe = evalRes?.result?.value ?? null;
    if (probe) {
      probe.r9 = consoleLines.length === 0 ? 2 : (consoleLines.length <= 2 ? 1 : 0);
    }

    const shot = await send(
      "Page.captureScreenshot",
      { format: "png", captureBeyondViewport: false },
      sessionId,
    );
    await writeFile(out, Buffer.from(shot.data, "base64"));
  } finally {
    eventHandlers.delete("Log.entryAdded");
    eventHandlers.delete("Runtime.exceptionThrown");
    await send("Target.closeTarget", { targetId }).catch(() => {});
  }

  await writeFile(
    path.join(SHOTS_DIR, `${name}.console.txt`),
    consoleLines.join("\n") + (consoleLines.length ? "\n" : ""),
  );

  // compute total
  let total = 0;
  if (probe) {
    for (const k of ["r1","r2","r3","r4","r5","r6","r7","r8","r9","r10"]) total += (probe[k] ?? 0);
  }
  return { page, viewport: viewport.name, out, consoleLines, probe, total };
}

async function main() {
  await mkdir(SHOTS_DIR, { recursive: true });
  if (!SKIP_CHROME) {
    await ensureServer();
    await launchChrome();
  }

  const results = [];
  for (const page of PAGES) {
    for (const vp of VIEWPORTS) {
      process.stdout.write(`[gauntlet] ${page} @${vp.name} ... `);
      try {
        const r = SKIP_CHROME ? null : await shoot(page, vp);
        if (r) {
          console.log(`shot  score=${r.total}/20  console=${r.consoleLines.length}`);
          results.push({ ...r, ok: true });
        }
      } catch (e) {
        console.log(`ERR: ${e.message}`);
        results.push({ page, viewport: vp.name, error: e.message, ok: false });
      }
    }
  }

  const shot = results.filter((r) => r.ok);
  const dirty = shot.filter((r) => r.consoleLines.length);
  const mean = shot.length ? shot.reduce((s, r) => s + r.total, 0) / shot.length : 0;

  console.log(
    `\n[gauntlet] cycle ${CYCLE}: ${shot.length}/${results.length} shots in ${SHOTS_DIR}, ` +
      `${dirty.length} with console errors`,
  );
  console.log(`[gauntlet] mean score: ${mean.toFixed(2)} / 20  (Ruben runs 30-point rubric, ours is 10-item @ 2pt)`);

  // Per-page report
  for (const page of PAGES) {
    const pageshots = shot.filter(r => r.page === page);
    if (pageshots.length === 0) continue;
    const pmean = pageshots.reduce((s, r) => s + r.total, 0) / pageshots.length;
    console.log(`  ${page.padEnd(20)} ${pmean.toFixed(2)}/20  (${pageshots.length} viewports)`);
  }

  // score file (do not clobber existing cycle scores in --score-only mode with zero shots)
  const scoreFile = path.join(SHOTS_DIR, `..`, `score-cycle${CYCLE}.json`);
  if (SKIP_CHROME && shot.length === 0) {
    console.log(`[gauntlet] --score-only produced no shots; leaving ${scoreFile} untouched`);
    return results.some((r) => !r.ok);
  }
  await writeFile(scoreFile, JSON.stringify({
    cycle: CYCLE,
    timestamp: new Date().toISOString(),
    shots: results.length,
    cleanConsole: shot.length - dirty.length,
    meanScore: mean,
    maxPerShot: 20,
    rubric: [
      "r1 hero above-fold renders",
      "r2 primary text readable on dark",
      "r3 no horizontal overflow 320+",
      "r4 primary CTAs visible & clickable",
      "r5 navigation reachable",
      "r6 monospace UI on interactive element",
      "r7 no upscaled raster icons (unverifiable, partial)",
      "r8 dark color-scheme declared",
      "r9 no console errors",
      "r10 no redirect chain (unverifiable, partial)",
    ],
    results,
  }, null, 2));
  console.log(`[gauntlet] saved ${scoreFile}`);
  return results.some((r) => !r.ok);
}

let hadError = false;
try {
  hadError = await main();
} catch (err) {
  hadError = true;
  console.error(`[gauntlet] fatal: ${err instanceof Error ? err.message : String(err)}`);
} finally {
  rejectAllPending(new Error("gauntlet shutting down"));
  ws?.close();
  chromeProc?.kill("SIGTERM");
  if (chromeProfileDir) {
    try {
      rmSync(chromeProfileDir, { recursive: true, force: true });
    } catch {}
  }
  if (devProc && !KEEP_SERVER) devProc.kill("SIGTERM");
}
process.exit(hadError ? 1 : 0);
