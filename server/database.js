import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER_DIR = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(SERVER_DIR, '.env') });
const required = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_DATABASE'];
const missing = required.filter(name => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing MySQL configuration: ${missing.join(', ')}. Set these values in server/.env.`);
}

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  supportBigNumbers: true,
  bigNumberStrings: false
});

let databaseAvailable = false;

export function isDatabaseAvailable() {
  return databaseAvailable;
}

const schema = [
  `CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash CHAR(128) NOT NULL,
    password_salt CHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    KEY sessions_user_idx (user_id),
    CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    KEY reset_tokens_user_idx (user_id),
    CONSTRAINT reset_tokens_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS help_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    page VARCHAR(64) NOT NULL,
    question VARCHAR(1000) NOT NULL,
    answer LONGTEXT NOT NULL,
    sources LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    KEY help_user_idx (user_id, created_at),
    CONSTRAINT help_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS scenario_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    state_code VARCHAR(16) NOT NULL,
    inputs LONGTEXT NOT NULL,
    result LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    KEY scenarios_user_idx (user_id, created_at),
    CONSTRAINT scenarios_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];

export async function initializeDatabase() {
  const connection = await pool.getConnection();
  try {
    for (const statement of schema) await connection.execute(statement);
    databaseAvailable = true;
  } finally {
    connection.release();
  }
}

export async function get(sql, values = []) {
  const [rows] = await pool.execute(sql, values);
  return rows[0] || null;
}

export async function all(sql, values = []) {
  const [rows] = await pool.execute(sql, values);
  return rows;
}

export async function run(sql, values = []) {
  const [result] = await pool.execute(sql, values);
  return result;
}

export function closeDatabase() {
  return pool.end();
}
