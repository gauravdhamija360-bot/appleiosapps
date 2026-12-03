import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { config } from './config.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

export const query = (text, params) => pool.query(text, params);

async function waitForDatabase(retries = 30) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === retries) throw err;
      console.log(`[db] waiting for database (${attempt}/${retries})…`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

/** Create tables and make sure the configured admin agent exists. */
export async function initDatabase() {
  await waitForDatabase();
  const schema = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
  await pool.query(schema);

  const { adminEmail, adminPassword, adminName } = config;
  const existing = await query('SELECT id FROM agents WHERE email = $1', [adminEmail]);
  if (existing.rowCount === 0) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await query('INSERT INTO agents (name, email, password_hash) VALUES ($1, $2, $3)', [
      adminName,
      adminEmail,
      hash,
    ]);
    console.log(`[db] created admin agent ${adminEmail}`);
  }
  console.log('[db] schema ready');
}
