const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');

const portalJs = fs.readFileSync(path.join(root, 'portal/portal.js'), 'utf8');
const portalCss = fs.readFileSync(path.join(root, 'portal/portal.css'), 'utf8');
const siteCss = fs.readFileSync(path.join(root, 'assets/css/style.css'), 'utf8');

assert.match(portalJs, /customer:\s*\[\s*\['overview', 'Home'\],\s*\['applications', 'Applications'\],\s*\['queries', 'Enquiries'\],\s*\['pending-actions', 'Pending actions'\],\s*\['documents', 'Documents'/);
assert.match(portalJs, /id="portalProfileToggle"/);
assert.doesNotMatch(portalJs, /id="portalProfilePop"/, 'profile identity should not open a dropdown');
assert.match(portalJs, /portal-signout-btn/, 'sign out should be placed in the portal header');
assert.match(portalJs, /id="signOut"/);
assert.match(portalJs, /if \(signOutButton\) signOutButton\.onclick/);
assert.match(portalCss, /portal-nav-divider/);
assert.match(portalCss, /portal-signout-btn/);
assert.match(portalCss, /\.portal-customer \.portal-side-foot\[hidden\]/);
assert.match(siteCss, /\.logo-group img\s*\{[^}]*width:\s*158px;[^}]*height:\s*76px;[^}]*object-fit:\s*contain/s);

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith('.html')) htmlFiles.push(full);
  }
}
walk(root);
let checked = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const start = html.indexOf('<section class="partners-band"');
  if (start < 0) continue;
  const end = html.indexOf('</section>', start);
  const section = html.slice(start, end < 0 ? undefined : end);
  const first = section.match(/<div class="logo-group">([\s\S]*?)<\/div>/);
  const second = section.match(/<div class="logo-group" aria-hidden="true">([\s\S]*?)<\/div>/);
  assert(first && second, `Partner marquee groups missing in ${path.relative(root, file)}`);
  const sources = group => [...group.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.deepStrictEqual(sources(second[1]), sources(first[1]), `Partner marquee clone differs in ${path.relative(root, file)}`);
  for (const src of sources(first[1])) assert(fs.existsSync(path.join(root, src)), `Missing partner logo ${src} in ${path.relative(root, file)}`);
  checked++;
}
assert(checked > 0, 'No partner marquees found');
console.log(`Partner logo consistency and customer profile menu checks passed (${checked} pages).`);
