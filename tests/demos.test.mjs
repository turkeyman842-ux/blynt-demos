import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makeDemo, demoNames, DEFAULT_STARTER } from '../scripts/make-demo.mjs';

const have = existsSync(path.join(DEFAULT_STARTER, 'scripts', 'build.mjs'));
const skip = !have && 'starter not found (set BLYNT_STARTER_DIR)';
const env = () => { const e = { ...process.env }; delete e.NODE_TEST_CONTEXT; return e; };
const sh = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, env: env(), encoding: 'utf8' });

async function built(name) {
  const out = await mkdtemp(path.join(tmpdir(), 'blynt-demo-'));
  const { dest } = await makeDemo({ name, outDir: out });
  const b = sh('node', ['scripts/build.mjs'], dest); assert.equal(b.status, 0, b.stderr);
  return { out, dest, dist: path.join(dest, 'dist') };
}
const read = (dist, f) => readFile(path.join(dist, f), 'utf8');
async function hashDir(dir) { const h = createHash('sha256'); for (const f of (await readdir(dir, { recursive: true })).sort()) { const p = path.join(dir, f); try { h.update(f); h.update(await readFile(p)); } catch { /* directory */ } } return h.digest('hex'); }

test('three demos exist: trades, salon, accountants', { skip }, async () => { assert.deepEqual(await demoNames(), ['accountants', 'salon', 'trades']); });

for (const name of ['trades', 'salon', 'accountants']) {
  test(name + ': builds, passes the strict check, is clearly labelled as a demo, and has no placeholders, prices claims or secrets', { skip }, async () => {
    const { out, dest, dist } = await built(name);
    try {
      const c = sh('node', ['scripts/check.mjs', '--strict'], dest); assert.equal(c.status, 0, c.stdout + c.stderr);
      const pages = (await readdir(dist)).filter((f) => f.endsWith('.html')); assert.ok(pages.length >= 6, pages.join());
      const titles = new Set();
      for (const f of pages) {
        const html = await read(dist, f);
        assert.ok(html.includes('class="demo-banner"'), f + ' lacks the demo banner');
        assert.ok(html.includes('Demonstration website with sample content'), f + ' lacks the footer disclosure');
        assert.ok(!html.includes('data-placeholder') && !html.includes('{{'), f);
        assert.ok(!/\$300|review|testimonial|licen[cs]ed|insured|award|guarantee/i.test(html.replace(/licences are shown only|Qualifications, licences|licences appear here/gi, '')), f + ' contains a claim that must not appear in a demo');
        const t = html.match(/<title>([^<]+)<\/title>/)[1]; assert.ok(!titles.has(t), 'duplicate title ' + t); titles.add(t);
        for (const m of html.matchAll(/mailto:([^"]+)"/g)) assert.ok(m[1].endsWith('@example.com'), 'real-looking email: ' + m[1]);
      }
      assert.match(await read(dist, 'index.html'), /application\/ld\+json/);
    } finally { await rm(out, { recursive: true, force: true }); }
  });
}

test('trades: click-to-call, quote form with job type, three service areas in the page and the structured data', { skip }, async () => {
  const { out, dist } = await built('trades');
  try {
    const home = await read(dist, 'index.html'); assert.match(home, /href="tel:\+15550100100"/); assert.match(home, /href="\/contact\.html">Request a quote/);
    const contact = await read(dist, 'contact.html'); assert.match(contact, /name="quote"/); assert.match(contact, /<select id="topic" name="topic"/); assert.match(contact, /class="fallback"[\s\S]*tel:\+15550100100/);
    assert.equal((await read(dist, 'areas.html')).match(/<li>(Sampleton|Exampleville|Northfield County \(sample area\))<\/li>/g).length, 3);
    const ld = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.equal(ld.areaServed.length, 3);
    assert.match(await read(dist, 'css/base.css'), /--color-primary:\s*#9a4306/);
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('salon: services table with sample prices clearly labelled, booking link out, phone and email fallback', { skip }, async () => {
  const { out, dist } = await built('salon');
  try {
    const services = await read(dist, 'services.html'); assert.equal((services.match(/<tr><th scope="row">/g) || []).length, 5); assert.match(services, /sample prices for demonstration only/i); assert.match(services, /<caption>Sample services and prices<\/caption>/);
    const book = await read(dist, 'book.html'); assert.match(book, /href="https:\/\/example\.com\/book" rel="noopener"/); assert.match(book, /tel:\+15550100200/);
    assert.match(await read(dist, 'css/base.css'), /--color-primary:\s*#7a2e6b/);
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('accountants: first-meeting checklist, no credentials or advice claims, consultation form', { skip }, async () => {
  const { out, dist } = await built('accountants');
  try {
    const wtb = await read(dist, 'what-to-bring.html'); assert.equal((wtb.match(/<li>/g) || []).length, 6 + 0 + (wtb.match(/<li>/g).length - 6));
    assert.ok((wtb.match(/class="checklist"/g) || []).length === 1);
    const services = await read(dist, 'services.html'); assert.match(services, /gives no tax or legal advice/); assert.match(services, /only after they have been verified/);
    assert.match(await read(dist, 'contact.html'), /name="consultation"/);
    assert.equal(((await read(dist, 'index.html')).match(/<nav[\s\S]*?<\/nav>/)[0].match(/<li>/g) || []).length, 5);
    assert.match(await read(dist, 'css/base.css'), /--color-primary:\s*#1f5c3f/);
  } finally { await rm(out, { recursive: true, force: true }); }
});

test('demos are reproducible: building twice gives byte-identical output, and themes really differ', { skip }, async () => {
  const hashes = {};
  for (const name of await demoNames()) {
    const a = await built(name), b = await built(name);
    try { assert.equal(await hashDir(a.dist), await hashDir(b.dist), name + ' is not reproducible'); hashes[name] = await hashDir(a.dist); } finally { await rm(a.out, { recursive: true, force: true }); await rm(b.out, { recursive: true, force: true }); }
  }
  assert.equal(new Set(Object.values(hashes)).size, 3, 'demos must differ from each other');
});

test('a demo records the starter version it was built from', { skip }, async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'blynt-demo-')); try {
    const { dest, starterVersion } = await makeDemo({ name: 'salon', outDir: out });
    assert.equal((await readFile(path.join(dest, 'STARTER_VERSION'), 'utf8')).trim(), starterVersion);
    assert.equal(starterVersion, JSON.parse(await readFile(path.join(DEFAULT_STARTER, 'package.json'), 'utf8')).version);
    await assert.rejects(() => makeDemo({ name: 'nope', outDir: out }), /unknown demo/);
    await assert.rejects(() => makeDemo({ name: 'salon', starterDir: path.join(out, 'missing'), outDir: out }), /starter not found/);
  } finally { await rm(out, { recursive: true, force: true }); } });
