import fs from 'node:fs';

const env = Object.fromEntries(
  fs
    .readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.split('=')[0].trim(), l.split('=').slice(1).join('=').trim()]),
);
const base = `http://localhost:${env.PORT}`;

async function main() {
  const hello = await fetch(`${base}/`).then((r) => r.text()).catch((e) => `ERR ${e.message}`);
  console.log('GET / =>', hello);

  const loginRes = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }),
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const token = (setCookie.match(/access_token=([^;]+)/) || [])[1];
  console.log('POST /auth/login =>', loginRes.status, '| token acquired:', !!token);
  if (!token) {
    console.log(await loginRes.text());
    process.exit(1);
  }
  const H = { Authorization: `Bearer ${token}` };

  const cacheInfo = await fetch(`${base}/cache`, { headers: H });
  console.log('GET /cache =>', cacheInfo.status, JSON.stringify(await cacheInfo.json()));

  const keys = await fetch(`${base}/cache/keys?pattern=crawler*`, { headers: H });
  console.log('GET /cache/keys?pattern=crawler* =>', keys.status, JSON.stringify(await keys.json()));

  const delRes = await fetch(`${base}/cache/keys`, {
    method: 'DELETE',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ keys: ['__techfilm_test__'] }),
  });
  console.log('DELETE /cache/keys =>', delRes.status, JSON.stringify(await delRes.json()));

  if (process.argv.includes('--flush')) {
    const flush = await fetch(`${base}/cache`, { method: 'DELETE', headers: H });
    console.log('DELETE /cache (flush) =>', flush.status, JSON.stringify(await flush.json()));
  } else {
    console.log('DELETE /cache (flush) => SKIPPED (pass --flush to enable)');
  }

  const noAuth = await fetch(`${base}/cache`);
  console.log('GET /cache (no token) =>', noAuth.status, '(expected 401)');
}

main().catch((e) => {
  console.error('LIVE TEST FAILED:', e.message);
  process.exit(1);
});