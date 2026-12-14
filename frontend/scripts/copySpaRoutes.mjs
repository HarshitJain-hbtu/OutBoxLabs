import fs from 'node:fs';
import path from 'node:path';

for (const route of ['login', 'dashboard']) {
  const dir = path.join('dist', route);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join('dist', 'index.html'), path.join(dir, 'index.html'));
}
