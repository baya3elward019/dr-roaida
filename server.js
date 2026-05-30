/**
 * Simple local server for the Diabetes Patient Management System.
 *
 * This server only serves the app files. Patient data is stored in the
 * browser through localStorage, so no database or SMS provider is required.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// --- SQLite setup ---
const DB_PATH = path.join(__dirname, 'data.db');
const dbExists = fs.existsSync(DB_PATH);
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to open database:', err.message);
    process.exit(1);
  }
});

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age INTEGER,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
});

// Simple API for patients
app.get('/api/patients', (req, res) => {
  db.all('SELECT * FROM patients ORDER BY id DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.post('/api/patients', (req, res) => {
  const { name, age, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const stmt = db.prepare('INSERT INTO patients (name, age, notes) VALUES (?, ?, ?)');
  stmt.run(name, age || null, notes || null, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM patients WHERE id = ?', [this.lastID], (e, row) => {
      if (e) return res.status(500).json({ error: e.message });
      res.status(201).json(row);
    });
  });
  stmt.finalize();
});

app.put('/api/patients/:id', (req, res) => {
  const { id } = req.params;
  const { name, age, notes } = req.body;
  db.run(
    'UPDATE patients SET name = ?, age = ?, notes = ? WHERE id = ?',
    [name, age || null, notes || null, id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'not found' });
      db.get('SELECT * FROM patients WHERE id = ?', [id], (e, row) => {
        if (e) return res.status(500).json({ error: e.message });
        res.json(row);
      });
    }
  );
});

app.delete('/api/patients/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM patients WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });
});


app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Diabetes Patient Management System',
    timestamp: new Date().toISOString()
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log('');
  console.log('Diabetes Patient Management System');
  console.log('=====================================');
  console.log(`Server running on: http://localhost:${PORT}`);
  console.log('=====================================');
  console.log('');
});

module.exports = app;
