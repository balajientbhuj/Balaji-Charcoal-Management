// server.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const { stringify } = require('csv-stringify/sync');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_FILE = path.join(__dirname, 'data.json');
const VEH_FILE = path.join(__dirname, 'vehicles.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure file exists with initial structure
function ensureFile(filePath) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify({ lastId: 0, entries: [] }, null, 2), 'utf8');
  }
}
ensureFile(DATA_FILE);
ensureFile(VEH_FILE);

function readJSON(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    console.error('readJSON error', e);
    return { lastId: 0, entries: [] };
  }
}
function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}
function toNum(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

/* ------------------ Labour entries ------------------ */

// GET entries (filters: labour, month=YYYY-MM)
app.get('/api/entries', (req, res) => {
  const { labour, month } = req.query;
  const data = readJSON(DATA_FILE);
  let rows = data.entries.slice();
  if (labour) rows = rows.filter(r => (r.labourName || '').toLowerCase() === String(labour).toLowerCase());
  if (month) rows = rows.filter(r => r.date && r.date.slice(0,7) === month);
  rows.sort((a,b) => (b.date + b.id) .localeCompare(a.date + a.id));
  res.json(rows);
});

// GET single entry
app.get('/api/entries/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readJSON(DATA_FILE);
  const entry = data.entries.find(e => e.id === id);
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

// POST add entry (server computes totals)
app.post('/api/entries', (req, res) => {
  const body = req.body || {};
  const labourName = String(body.labourName || '').trim();
  if (!labourName) return res.status(400).json({ error: 'labourName required' });

  const motoMal = toNum(body.motoMal);
  const giti = toNum(body.giti);
  const pati = toNum(body.pati);
  const mood = toNum(body.mood);
  const palo = toNum(body.palo);
  const date = body.date || new Date().toISOString().slice(0,10);
  const notes = body.notes || '';

  const total = motoMal + giti + pati + mood;
  const grandTotal = total + palo;

  const data = readJSON(DATA_FILE);
  const id = (data.lastId || 0) + 1;
  const entry = { id, date, labourName, motoMal, giti, pati, mood, palo, total, grandTotal, notes };
  data.entries.push(entry);
  data.lastId = id;
  writeJSON(DATA_FILE, data);
  res.json({ success: true, entry });
});

// PUT update entry
app.put('/api/entries/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readJSON(DATA_FILE);
  const idx = data.entries.findIndex(e => e.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const body = req.body || {};
  const labourName = String(body.labourName || data.entries[idx].labourName).trim();
  if (!labourName) return res.status(400).json({ error: 'labourName required' });

  const motoMal = toNum(body.motoMal);
  const giti = toNum(body.giti);
  const pati = toNum(body.pati);
  const mood = toNum(body.mood);
  const palo = toNum(body.palo);
  const date = body.date || data.entries[idx].date;
  const notes = body.notes || data.entries[idx].notes || '';

  const total = motoMal + giti + pati + mood;
  const grandTotal = total + palo;

  const updated = { ...data.entries[idx], date, labourName, motoMal, giti, pati, mood, palo, total, grandTotal, notes };
  data.entries[idx] = updated;
  writeJSON(DATA_FILE, data);
  res.json({ success: true, entry: updated });
});

// DELETE entry
app.delete('/api/entries/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readJSON(DATA_FILE);
  const before = data.entries.length;
  data.entries = data.entries.filter(e => e.id !== id);
  if (data.entries.length === before) return res.status(404).json({ error: 'Not found' });
  writeJSON(DATA_FILE, data);
  res.json({ success: true });
});

// GET unique labour names
app.get('/api/labours', (req, res) => {
  const data = readJSON(DATA_FILE);
  const set = new Set();
  data.entries.forEach(e => {
    if (e.labourName) set.add(e.labourName.trim());
  });
  res.json(Array.from(set).sort((a,b) => a.localeCompare(b)));
});

// CSV export for entries
app.get('/api/entries.csv', (req, res) => {
  const { labour, month } = req.query;
  const data = readJSON(DATA_FILE);
  let rows = data.entries.slice();
  if (labour) rows = rows.filter(r => (r.labourName || '').toLowerCase() === String(labour).toLowerCase());
  if (month) rows = rows.filter(r => r.date && r.date.slice(0,7) === month);

  const columns = ['id','date','labourName','motoMal','giti','pati','mood','palo','total','grandTotal','notes'];
  const records = rows.map(r => columns.map(c => r[c] ?? ''));
  const csv = stringify(records, { header: true, columns });
  res.setHeader('Content-Disposition','attachment; filename="labour_entries.csv"');
  res.setHeader('Content-Type','text/csv');
  res.send(csv);
});

/* ------------------ Vehicle logs ------------------ */

// vehicle number regex: AA 12 BB 1234
const VEH_REGEX = /^[A-Z]{2} \d{2} [A-Z]{2} \d{4}$/;

app.get('/api/vehicles', (req, res) => {
  const { labour, month } = req.query;
  const data = readJSON(VEH_FILE);
  let rows = data.entries.slice();
  if (labour) rows = rows.filter(r => (r.labourName || '').toLowerCase() === String(labour).toLowerCase());
  if (month) rows = rows.filter(r => r.date && r.date.slice(0,7) === month);
  rows.sort((a,b) => (b.date + b.id).localeCompare(a.date + a.id));
  res.json(rows);
});

// GET single vehicle
app.get('/api/vehicles/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readJSON(VEH_FILE);
  const entry = data.entries.find(e => e.id === id);
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

// POST add vehicle
app.post('/api/vehicles', (req, res) => {
  const body = req.body || {};
  const labourName = String(body.labourName || '').trim();
  const vehicleNoRaw = String(body.vehicleNo || '').toUpperCase().trim();
  const vehicleNo = vehicleNoRaw.replace(/\s+/g, ' ');
  const status = String(body.status || '').trim();
  const date = body.date || new Date().toISOString().slice(0,10);
  const weight = toNum(body.weight);
  const notes = body.notes || '';

  if (!labourName) return res.status(400).json({ error: 'labourName required' });
  if (!VEH_REGEX.test(vehicleNo)) return res.status(400).json({ error: 'vehicleNo must be like "GJ 12 BY 6310"' });

  const data = readJSON(VEH_FILE);
  const id = (data.lastId || 0) + 1;
  const rec = { id, date, labourName, vehicleNo, status, weight, notes };
  data.entries.push(rec);
  data.lastId = id;
  writeJSON(VEH_FILE, data);
  res.json({ success: true, entry: rec });
});

// DELETE vehicle
app.delete('/api/vehicles/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readJSON(VEH_FILE);
  const before = data.entries.length;
  data.entries = data.entries.filter(e => e.id !== id);
  if (data.entries.length === before) return res.status(404).json({ error: 'Not found' });
  writeJSON(VEH_FILE, data);
  res.json({ success: true });
});

// CSV export vehicles
app.get('/api/vehicles.csv', (req, res) => {
  const { labour, month } = req.query;
  const data = readJSON(VEH_FILE);
  let rows = data.entries.slice();
  if (labour) rows = rows.filter(r => (r.labourName || '').toLowerCase() === String(labour).toLowerCase());
  if (month) rows = rows.filter(r => r.date && r.date.slice(0,7) === month);
  const columns = ['id','date','labourName','vehicleNo','status','weight','notes'];
  const records = rows.map(r => columns.map(c => r[c] ?? ''));
  const csv = stringify(records, { header: true, columns });
  res.setHeader('Content-Disposition','attachment; filename="vehicles.csv"');
  res.setHeader('Content-Type','text/csv');
  res.send(csv);
});

/* fallback */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
