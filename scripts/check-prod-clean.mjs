// Fails if the exported site in out/ contains the test-only hook or the dev-only city sample. Run after `npm run build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const hits = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|txt)$/.test(name) && /__cityTest|__sample|illustrated|#c96f52/.test(readFileSync(p, 'utf8'))) hits.push(p);
  }
};
walk('out');
if (hits.length) {
  console.error('Test hook or city sample found in production output:\n' + hits.join('\n'));
  process.exit(1);
}
console.log('Production output has no test hook and no city sample.');
