// Builds a demo project by copying the website starter and applying an overlay (config, theme, pages).
// Usage: node scripts/make-demo.mjs <trades|salon|accountants|all> [--starter dir] [--out dir]
import { cp, readFile, writeFile, readdir, rm, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
export const DEFAULT_STARTER = process.env.BLYNT_STARTER_DIR || path.resolve(ROOT, '..', 'blynt-website-starter');
export async function demoNames() { return (await readdir(path.join(ROOT, 'overlays'), { withFileTypes: true })).filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name).sort(); }

export async function makeDemo({ name, starterDir = DEFAULT_STARTER, outDir = path.join(ROOT, 'out') }) {
  if (!(await demoNames()).includes(name)) throw new Error('unknown demo "' + name + '" (choose ' + (await demoNames()).join(', ') + ')');
  if (!existsSync(path.join(starterDir, 'scripts', 'build.mjs'))) throw new Error('starter not found at ' + starterDir + ' (set BLYNT_STARTER_DIR or --starter)');
  const dest = path.join(outDir, name);
  await rm(dest, { recursive: true, force: true }); await mkdir(dest, { recursive: true });
  await cp(starterDir, dest, { recursive: true, filter: (src) => !/[\\/](dist|node_modules|\.git|out|qa-results\.json|maintenance-output)$/.test(src) });
  for (const layer of ['_common', name]) await cp(path.join(ROOT, 'overlays', layer), dest, { recursive: true, force: true, filter: (src) => !/[\\/]theme\.json$/.test(src) });

  // theme tokens
  const theme = JSON.parse(await readFile(path.join(ROOT, 'overlays', name, 'theme.json'), 'utf8'));
  const baseCss = path.join(dest, 'src', 'css', 'base.css'); let css = await readFile(baseCss, 'utf8');
  for (const [token, value] of Object.entries(theme)) {
    const re = new RegExp('(' + token.replace(/[-]/g, '\\-') + ':\\s*)#[0-9a-fA-F]{6}');
    if (!re.test(css)) throw new Error('theme token not found in base.css: ' + token);
    css = css.replace(re, '$1' + value);
  }
  await writeFile(baseCss, css);

  // extra css: appended to components.css, then removed
  const cssDir = path.join(dest, 'src', 'css'); let components = await readFile(path.join(cssDir, 'components.css'), 'utf8');
  for (const f of (await readdir(cssDir)).filter((n) => n.endsWith('.extra.css')).sort()) { components += '\n' + (await readFile(path.join(cssDir, f), 'utf8')); await rm(path.join(cssDir, f)); }
  await writeFile(path.join(cssDir, 'components.css'), components);

  const starterVersion = JSON.parse(await readFile(path.join(starterDir, 'package.json'), 'utf8')).version;
  await writeFile(path.join(dest, 'STARTER_VERSION'), starterVersion + '\n');
  await writeFile(path.join(dest, 'DEMO.md'), '# ' + name + ' demo\n\nBuilt by `blynt-demos` from starter ' + starterVersion + '. Sample content for a fictional business; not a real business and not for publication as one.\nRebuild: `node scripts/make-demo.mjs ' + name + '` in blynt-demos, then in the output folder `node --test`, `node scripts/build.mjs`, `node scripts/check.mjs --strict`.\n');
  return { dest, starterVersion };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2); const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const target = argv[0];
  if (!target) { console.error('usage: node scripts/make-demo.mjs <name|all> [--starter dir] [--out dir]'); process.exit(3); }
  const names = target === 'all' ? await demoNames() : [target];
  try { for (const name of names) { const r = await makeDemo({ name, starterDir: flag('--starter') ? path.resolve(flag('--starter')) : DEFAULT_STARTER, outDir: flag('--out') ? path.resolve(flag('--out')) : undefined }); console.log('made ' + name + ' at ' + path.relative(process.cwd(), r.dest) + ' (starter ' + r.starterVersion + ')'); } }
  catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
}
