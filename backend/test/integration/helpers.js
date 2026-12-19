// Starts the real API against the database in DATABASE_URL and gives tests a small fetch helper.
// Run with: npm run test:int (needs PostgreSQL; see README).
const { spawn } = require('child_process');
const path = require('path');

async function startServer(extraEnv = {}) {
  const port = 4100 + Math.floor(Math.random() * 800);
  const logs = [];
  const child = spawn(process.execPath, [path.join(__dirname, '../../src/index.js')], {
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => logs.push(String(d)));
  child.stderr.on('data', (d) => logs.push(String(d)));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  const call = async (method, p, body, token) => {
    const res = await fetch(base + p, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  };
  return { base, call, logs, stop: () => child.kill() };
}

const uniqueEmail = (tag) => `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;

module.exports = { startServer, uniqueEmail };
