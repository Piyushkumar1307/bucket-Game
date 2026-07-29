require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function initDB() {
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
}

app.post('/api/register', async (req, res) => {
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

initDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Catch the Item running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init failed:', err);
    process.exit(1);
  });
