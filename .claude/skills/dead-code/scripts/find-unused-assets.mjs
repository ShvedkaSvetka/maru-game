// Finds what code tools cannot see:
//   - images, sounds and other asset files that nothing mentions
//   - CSS classes, ids, data-* names, @keyframes and variables with no other side
//   - packages in the wrong section of package.json
// Names here are compared as text, so a hit is a lead to check, not proof.
// Only reads files, never changes them. Run from the project root:
//   node .claude/skills/dead-code/scripts/find-unused-assets.mjs [--json]
import {readdirSync, readFileSync} from 'node:fs';
import {basename, extname, join} from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', '.claude', '.qodo', '.DS_Store', 'package-lock.json']);
const TEXT = new Set(['.ts', '.js', '.mjs', '.html', '.css', '.md', '.json', '.yaml', '.yml', '.svg']);
const CODE = new Set(['.ts', '.js', '.mjs']);
const isTest = (path) => /\.(test|spec)\.[cm]?[jt]s$/.test(path);

const list = (folder) => readdirSync(folder, {withFileTypes: true}).flatMap((entry) => {
  if (SKIP.has(entry.name)) return [];
  const path = join(folder, entry.name);
  return entry.isDirectory() ? list(path) : [path];
});
const paths = list('.');
const texts = new Map(paths.filter((path) => TEXT.has(extname(path))).map((path) => [path, readFileSync(path, 'utf8')]));
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `name` as a whole word: `left` is not found inside `left-bar`. */
const has = (text, name) => new RegExp(`(?<![\\p{L}\\p{N}_-])${escape(name)}(?![\\p{L}\\p{N}_-])`, 'u').test(text);

// --- Asset files ------------------------------------------------------------

const assets = [];
for (const path of paths.filter((one) => /^(public|src|docs)\//.test(one) && !(CODE.has(extname(one)) || ['.css', '.html', '.md'].includes(extname(one))))) {
  const name = basename(path);
  const stem = name.slice(0, name.length - extname(name).length);
  const users = [...texts].filter(([user, text]) => user !== path && text.includes(name)).map(([user]) => user);
  const maybe = users.length ? [] : [...texts].filter(([user, text]) => user !== path && has(text, stem)).map(([user]) => user);
  const isShipped = users.some((user) => (user.startsWith('src/') && CODE.has(extname(user)) && !isTest(user) && extname(user) !== '.mjs') || user === 'index.html' || extname(user) === '.css');
  if (!isShipped && !(path.startsWith('docs/') && users.length)) assets.push({path, users, maybe});
}

// --- Styles and page names --------------------------------------------------

const code = [...texts].filter(([path]) => CODE.has(extname(path)) && path.startsWith('src/') && !isTest(path)).map(([, text]) => text).join('\n');
// Only words inside quotes can be names of classes and elements.
const quoted = (code.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? []).join('\n');
const camel = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
const pages = [...texts].filter(([path]) => path === 'index.html');
const page = pages.map(([, text]) => text).join('\n');
const sheets = [...texts].filter(([path]) => extname(path) === '.css');
const css = sheets.map(([, text]) => text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))).join('\n');
const selectors = css.replace(/\{[^{}]*\}/g, (block) => block.replace(/[^\n]/g, ' ')); // without the declarations
const cssPath = sheets.length === 1 ? sheets[0][0] : 'css';

const names = (text, pattern) => {
  const found = new Map();
  for (const match of text.matchAll(pattern)) for (const name of match[1].split(/\s+/).filter(Boolean)) if (!found.has(name)) found.set(name, lineOf(text, match.index));
  return found;
};
const pageClasses = names(page, /\bclass="([^"]*)"/g);
const pageIds = names(page, /\bid="([^"]*)"/g);
const pageData = names(page, /\bdata-([\w-]+)/g);
const inCode = (name) => has(quoted, name);
const dataInCode = (name) => inCode(name) || inCode(`data-${name}`) || new RegExp(`dataset(\\.${camel(name)}\\b|\\[)`).test(code);

const styles = [];
const add = (kind, name, at, note) => styles.push({kind, name, at, note});
for (const [name, line] of names(selectors, /\.(-?[A-Za-z_][\w-]*)/g)) if (!pageClasses.has(name) && !inCode(name)) add('style for a class', `.${name}`, `${cssPath}:${line}`, 'no element ever gets this class');
for (const [name, line] of names(selectors, /#([A-Za-z_][\w-]*)/g)) if (!pageIds.has(name) && !inCode(name)) add('style for an id', `#${name}`, `${cssPath}:${line}`, 'no element has this id');
for (const [name, line] of names(selectors, /\[data-([\w-]+)/g)) if (!pageData.has(name) && !dataInCode(name)) add('style for data-*', `[data-${name}]`, `${cssPath}:${line}`, 'nothing sets it');
for (const [name, line] of names(css, /@keyframes\s+([\w-]+)/g)) if ((css.match(new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`, 'g')) ?? []).length < 2 && !inCode(name)) add('@keyframes', name, `${cssPath}:${line}`, 'no animation uses it');
for (const [name, line] of names(css, /(--[\w-]+)\s*:/g)) if (!css.includes(`var(${name}`) && !quoted.includes(name) && !page.includes(`var(${name}`)) add('CSS variable', name, `${cssPath}:${line}`, 'never used');
for (const [name, line] of pageClasses) if (!has(selectors, name) && !inCode(name)) add('class in the page', name, `index.html:${line}`, 'no style and no code uses it');
for (const [name, line] of pageIds) if (!has(selectors, name) && !inCode(name) && !new RegExp(`(for|aria-\\w+)="${escape(name)}"|#${escape(name)}\\b`).test(page)) add('id in the page', name, `index.html:${line}`, 'no style and no code uses it');
for (const [name, line] of pageData) if (!has(selectors, `data-${name}`) && !dataInCode(name)) add('data-* in the page', `data-${name}`, `index.html:${line}`, 'no style and no code uses it');

// --- package.json sections --------------------------------------------------

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const imported = {game: new Map(), tooling: new Map()};
for (const [path, text] of texts) {
  if (!CODE.has(extname(path))) continue;
  const side = path.startsWith('src/') && !isTest(path) && extname(path) !== '.mjs' ? 'game' : 'tooling';
  for (const match of text.matchAll(/^\s*(?:import|export)\s+(type\s)?(?:[^'";]*?\sfrom\s+)?['"]([^'".][^'"]*)['"]|\bimport\(\s*['"]([^'".][^'"]*)['"]/gm)) {
    if (match[1]) continue; // types vanish from the build
    const source = match[2] ?? match[3];
    const name = source.split('/').slice(0, source.startsWith('@') ? 2 : 1).join('/');
    if (!imported[side].has(name)) imported[side].set(name, `${path}:${lineOf(text, match.index + match[0].search(/\S/))}`);
  }
}
const packages = [];
for (const name of Object.keys(manifest.devDependencies ?? {})) if (imported.game.has(name)) packages.push({name, note: `in devDependencies, but the game imports it: ${imported.game.get(name)}`});
for (const name of Object.keys(manifest.dependencies ?? {})) if (!imported.game.has(name) && imported.tooling.has(name)) packages.push({name, note: `in dependencies, but only tests or tools import it: ${imported.tooling.get(name)}`});

// --- Output -----------------------------------------------------------------

if (process.argv.includes('--json')) console.log(JSON.stringify({assets, styles, packages}, null, 2));
else {
  console.log(`Asset files the game does not use (${assets.length})`);
  for (const {path, users, maybe} of assets) console.log(`  ${path}  ${users.length ? `mentioned only in: ${users.join(', ')}` : maybe.length ? `the name without extension appears in: ${maybe.join(', ')}` : 'not mentioned anywhere'}`);
  console.log(`\nStyles and page names without a match (${styles.length})`);
  for (const {kind, name, at, note} of styles) console.log(`  ${at}  ${name}  ${kind}: ${note}`);
  console.log(`\nPackages in the wrong section (${packages.length})`);
  for (const {name, note} of packages) console.log(`  ${name}  ${note}`);
}
