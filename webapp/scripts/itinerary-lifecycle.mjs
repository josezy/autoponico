#!/usr/bin/env node
/**
 * Creates a throwaway mother itinerary, restarts it, then deletes it.
 * Requires DATABASE_URL and the Next app on ITINERARY_BASE_URL (default http://127.0.0.1:3000).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.ITINERARY_BASE_URL || 'http://127.0.0.1:3000';

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, options);
  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${pathname} ${response.status}: ${body.error || text}`);
  return body;
}

async function main() {
  loadEnvFile(path.join(root, '.env'));
  loadEnvFile(path.join(root, '.env.local'));
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const tooLong = await fetch(`${base}/api/itineraries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      templateId: 'cannabis-mother',
      name: 'Demasiado largo',
      startDate: '2026-01-01',
      parameters: { includeEstablishment: true, germinationMethod: 'x'.repeat(2001) },
    }),
  });
  assert(tooLong.status === 400, `expected 400 for a long germination method, got ${tooLong.status}`);

  const created = await api('/api/itineraries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      templateId: 'cannabis-mother',
      name: `Lifecycle ${Date.now()}`,
      startDate: '2026-01-01',
      location: 'Balcón de prueba',
      quantity: 1,
      parameters: { includeEstablishment: true, genetics: 'Prueba', germinationMethod: 'Topper de prueba, servilleta y spray 🌱' },
    }),
  });
  const id = created.id;
  console.log('created', id);

  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082', 'hex');
  const form = new FormData();
  form.set('file', new Blob([png], { type: 'image/png' }), 'leaf.png');
  const uploaded = await api(`/api/itineraries/${id}/photos`, { method: 'POST', body: form });
  await api(`/api/itineraries/${id}/logs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ logDate: '2026-01-02', notes: 'antes', photoKey: uploaded.key, actions: [], issues: [] }),
  });
  const photoPath = path.join(root, 'data', 'photos', uploaded.key);
  assert(fs.existsSync(photoPath), `photo missing before restart: ${photoPath}`);

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const beforeTasks = await client.query('SELECT count(*)::int AS n, min(due_date) AS first FROM itinerary_tasks WHERE itinerary_id = $1', [id]);
  const method = await client.query(
    `SELECT p.summary, t.details
     FROM itinerary_phases p
     JOIN itinerary_tasks t ON t.itinerary_id = p.itinerary_id AND t.task_key = 'germinate'
     WHERE p.itinerary_id = $1 AND p.phase_key = 'germination'`,
    [id],
  );
  assert(method.rows[0]?.summary === 'Topper de prueba, servilleta y spray 🌱', 'phase did not store the germination method');
  assert(method.rows[0]?.details === 'Topper de prueba, servilleta y spray 🌱', 'day-0 task did not store the germination method');

  const restarted = await api(`/api/itineraries/${id}/restart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate: '2026-06-01' }),
  });
  assert(restarted.startDate === '2026-06-01', 'restart did not keep the requested start date');

  const after = await client.query(
    `SELECT i.id, i.name, i.template_id, i.start_date::text AS start_date, i.status,
        (SELECT count(*)::int FROM daily_logs d WHERE d.itinerary_id = i.id) AS logs,
        (SELECT count(*)::int FROM clone_batches b WHERE b.itinerary_id = i.id) AS batches,
        (SELECT count(*)::int FROM metric_actuals m WHERE m.itinerary_id = i.id) AS actuals,
        (SELECT count(*)::int FROM itinerary_tasks t WHERE t.itinerary_id = i.id) AS tasks,
        (SELECT min(t.due_date)::text FROM itinerary_tasks t WHERE t.itinerary_id = i.id) AS first_task
     FROM itineraries i WHERE i.id = $1`,
    [id],
  );
  const row = after.rows[0];
  assert(row, 'itinerary disappeared on restart');
  assert(row.id === id, 'restart changed the id');
  assert(row.template_id === 'cannabis-mother', 'restart changed the template');
  assert(row.start_date === '2026-06-01', `start date is ${row.start_date}`);
  assert(row.status === 'active', 'restart did not mark the plan active');
  assert(row.logs === 0 && row.batches === 0 && row.actuals === 0, 'old log, batches, or actuals survived');
  assert(row.tasks > 0, 'restart created no tasks');
  assert(row.first_task >= '2026-06-01', `first task ${row.first_task} is before the new start`);
  assert(row.first_task !== beforeTasks.rows[0].first, 'task dates did not move');
  const methodAfter = await client.query(
    `SELECT p.summary FROM itinerary_phases p WHERE p.itinerary_id = $1 AND p.phase_key = 'germination'`,
    [id],
  );
  assert(methodAfter.rows[0]?.summary === 'Topper de prueba, servilleta y spray 🌱', 'restart dropped the germination method');
  assert(!fs.existsSync(photoPath), 'photo file survived the restart');

  const uploadedAgain = await api(`/api/itineraries/${id}/photos`, { method: 'POST', body: form });
  const secondPath = path.join(root, 'data', 'photos', uploadedAgain.key);
  await api(`/api/itineraries/${id}/logs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ logDate: '2026-06-02', notes: 'después', photoKey: uploadedAgain.key, actions: [], issues: [] }),
  });
  assert(fs.existsSync(secondPath), 'second photo was not stored');

  await api(`/api/itineraries/${id}`, { method: 'DELETE' });
  const gone = await client.query('SELECT 1 FROM itineraries WHERE id = $1', [id]);
  const children = await client.query(
    `SELECT
       (SELECT count(*)::int FROM itinerary_tasks WHERE itinerary_id = $1) AS tasks,
       (SELECT count(*)::int FROM daily_logs WHERE itinerary_id = $1) AS logs,
       (SELECT count(*)::int FROM stored_photos WHERE itinerary_id = $1) AS photos`,
    [id],
  );
  assert(gone.rowCount === 0, 'itinerary row survived delete');
  assert(children.rows[0].tasks === 0 && children.rows[0].logs === 0 && children.rows[0].photos === 0, 'child rows survived delete');
  assert(!fs.existsSync(secondPath), 'photo file survived delete');
  await client.end();
  console.log('delete and restart ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
