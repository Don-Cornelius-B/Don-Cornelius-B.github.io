// Fails if the exported site in out/ contains the test-only hook. Run after `npm run build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const hits = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|txt)$/.test(name) && readFileSync(p, 'utf8').includes('__cityTest')) hits.push(p);
  }
};
walk('out');
if (hits.length) {
  console.error('Test-only hook found in production output:\n' + hits.join('\n'));
  process.exit(1);
}
console.log('Production output has no test hook.');
