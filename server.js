import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool } from './db.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// ===== Settings =====
app.get('/', (req, res) => {
  res.send('Fish Feed Tracker API');
});
app.get('/api/settings', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT `key`, value FROM settings');
    const obj = {};
    rows.forEach(r => { obj[r.key] = r.value; });
    if (!obj.kg_per_sack) obj.kg_per_sack = '20';
    res.json(obj);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/settings', async (req, res) => {
  try {
    const entries = Object.entries(req.body || {});
    for (const [key, value] of entries) {
      await pool.query(
        'INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
        [key, String(value)]
      );
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ===== Cages =====
app.get('/api/cages', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cages ORDER BY id');
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/cages', async (req, res) => {
  try {
    const { name, note } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });
    const [r] = await pool.query('INSERT INTO cages (name, note) VALUES (?, ?)', [name, note || null]);
    res.json({ id: r.insertId, name, note });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/cages/:id', async (req, res) => {
  try {
    const { name, note } = req.body;
    await pool.query('UPDATE cages SET name=?, note=? WHERE id=?', [name, note || null, req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/cages/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM cages WHERE id=?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ===== Feed Logs =====
app.get('/api/logs', async (req, res) => {
  try {
    const { from, to, cage_id, q } = req.query;
    const where = [];
    const params = [];
    if (from) { where.push('log_date >= ?'); params.push(from); }
    if (to)   { where.push('log_date <= ?'); params.push(to); }
    if (cage_id) { where.push('cage_id = ?'); params.push(cage_id); }
    if (q)    { where.push('(note LIKE ?)'); params.push(`%${q}%`); }
    const sql = `
      SELECT l.*, c.name AS cage_name
      FROM feed_logs l
      LEFT JOIN cages c ON c.id = l.cage_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY log_date DESC, l.id DESC
    `;
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/logs', async (req, res) => {
  try {
    const { log_date, cage_id, sacks, dead_fish, note } = req.body;
    if (!log_date || !cage_id) return res.status(400).json({ error: 'log_date and cage_id required' });
    const [r] = await pool.query(
      'INSERT INTO feed_logs (log_date, cage_id, sacks, dead_fish, note) VALUES (?, ?, ?, ?, ?)',
      [log_date, cage_id, sacks || 0, dead_fish || 0, note || null]
    );
    res.json({ id: r.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/logs/:id', async (req, res) => {
  try {
    const { log_date, cage_id, sacks, dead_fish, note } = req.body;
    await pool.query(
      'UPDATE feed_logs SET log_date=?, cage_id=?, sacks=?, dead_fish=?, note=? WHERE id=?',
      [log_date, cage_id, sacks || 0, dead_fish || 0, note || null, req.params.id]
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/logs/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM feed_logs WHERE id=?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ===== Dashboard summaries =====
app.get('/api/summary/monthly', async (req, res) => {
  try {
    const { year } = req.query;
    const y = year || new Date().getFullYear();
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(log_date, '%Y-%m') AS month,
              SUM(sacks) AS sacks,
              SUM(dead_fish) AS dead
       FROM feed_logs
       WHERE YEAR(log_date) = ?
       GROUP BY month
       ORDER BY month`, [y]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/summary/daily', async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows] = await pool.query(
      `SELECT log_date, SUM(sacks) AS sacks, SUM(dead_fish) AS dead
       FROM feed_logs
       WHERE log_date BETWEEN ? AND ?
       GROUP BY log_date
       ORDER BY log_date`,
      [from, to]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/summary/by-cage', async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows] = await pool.query(
      `SELECT c.id, c.name,
              COALESCE(SUM(l.sacks),0) AS sacks,
              COALESCE(SUM(l.dead_fish),0) AS dead
       FROM cages c
       LEFT JOIN feed_logs l ON l.cage_id = c.id
         AND l.log_date BETWEEN ? AND ?
       GROUP BY c.id, c.name
       ORDER BY c.id`,
      [from, to]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`✅ Backend running on http://localhost:${PORT}`));
