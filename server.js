require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let pool = null;
let dbReady = false;

if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
} else {
  console.warn('WARNING: DATABASE_URL is not set. API routes will fail until it is configured.');
}

async function initDB() {
  if (!pool) return false;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS players (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        city VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_players_score ON players (score DESC)
    `);
    dbReady = true;
    console.log('Database connected and tables ready');
    return true;
  } catch (err) {
    console.error('Database init failed:', err.message);
    return false;
  }
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', db: dbReady });
});

app.post('/api/register', async (req, res) => {
  if (!dbReady) {
    return res.status(503).json({ error: 'Database not configured. Set DATABASE_URL on Render.' });
  }
  try {
    const { name, city, phone } = req.body;
    if (!name?.trim() || !city?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Name, city, and phone are required' });
    }
    const result = await pool.query(
      'INSERT INTO players (name, city, phone, score) VALUES ($1, $2, $3, 0) RETURNING id, name, city, phone',
      [name.trim(), city.trim(), phone.trim()]
    );
    res.json({ player: result.rows[0] });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register player' });
  }
});

app.post('/api/score', async (req, res) => {
  if (!dbReady) {
    return res.status(503).json({ error: 'Database not configured' });
  }
  try {
    const { playerId, score } = req.body;
    if (!playerId || score == null) {
      return res.status(400).json({ error: 'Player ID and score are required' });
    }
    const result = await pool.query(
      'UPDATE players SET score = $1 WHERE id = $2 RETURNING id, name, city, phone, score',
      [Math.max(0, score), playerId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Player not found' });
    }
    res.json({ player: result.rows[0] });
  } catch (err) {
    console.error('Score error:', err);
    res.status(500).json({ error: 'Failed to save score' });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  if (!dbReady) {
    return res.status(503).json({ error: 'Database not configured' });
  }
  try {
    const result = await pool.query(
      'SELECT id, name, city, phone, score, created_at FROM players WHERE score > 0 ORDER BY score DESC, created_at ASC LIMIT 20'
    );
    res.json({ leaderboard: result.rows });
  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function start() {
  await initDB();
  app.listen(PORT, HOST, () => {
    console.log(`Catch the Item running on ${HOST}:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
