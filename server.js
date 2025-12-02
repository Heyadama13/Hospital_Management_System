const express = require('express');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_in_production';
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'hms.db');

// Ensure data directory exists
fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });

// Initialize DB (creates file if missing)
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) return console.error('Failed to open DB:', err);
  console.log('Connected to SQLite DB at', DB_PATH);
});

// Create tables if they don't exist
const schemas = [
  `CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'staff',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );`,
  `CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    department TEXT,
    date TEXT,
    time TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );`,
  `CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    dob TEXT,
    gender TEXT,
    contact TEXT,
    medical_history TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );`
];

db.serialize(() => {
  schemas.forEach((s) => db.run(s));
  // Ensure 'role' column exists for older DBs: add if missing
  db.all("PRAGMA table_info(users);", (err, cols) => {
    if (!err && Array.isArray(cols)) {
      const hasRole = cols.some(c => c.name === 'role');
      if (!hasRole) {
        console.log('Adding missing role column to users table');
        db.run("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'staff';");
      }
    }
  });
});

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static site files
app.use(express.static(path.join(__dirname)));

// API endpoints
app.post('/api/contact', (req, res) => {
  const { name, email, phone, message } = req.body;
  if (!name || !email || !message) return res.status(400).json({ error: 'Missing required fields' });

  const stmt = db.prepare('INSERT INTO contacts (name,email,phone,message) VALUES (?,?,?,?)');
  stmt.run(name, email, phone || '', message, function (err) {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ success: true, id: this.lastID });
  });
  stmt.finalize();
});

app.post('/api/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Missing required fields' });
  // Hash the password before storing
  const role = req.body.role || 'staff';
  bcrypt.hash(password, 10, (err, hash) => {
    if (err) return res.status(500).json({ error: 'Hashing error' });
    const stmt = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)');
    stmt.run(name, email, hash, role, function (err) {
      if (err) {
        if (err.code === 'SQLITE_CONSTRAINT') return res.status(409).json({ error: 'Email already registered' });
        return res.status(500).json({ error: 'DB error' });
      }
      res.json({ success: true, id: this.lastID });
    });
    stmt.finalize();
  });
});

// Simple login endpoint (demo): checks email + password stored in users table
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing email or password' });

  db.get('SELECT id,name,email,password FROM users WHERE email = ? LIMIT 1', [email], (err, row) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });

    // Compare hashed password
    bcrypt.compare(password, row.password, (bErr, same) => {
      if (bErr) return res.status(500).json({ error: 'Auth error' });
      if (!same) return res.status(401).json({ error: 'Invalid credentials' });

      // Load role (if present)
      db.get('SELECT role FROM users WHERE id = ? LIMIT 1', [row.id], (rErr, rRow) => {
        const role = (rRow && rRow.role) ? rRow.role : 'staff';
        // Issue JWT
        const token = jwt.sign({ id: row.id, email: row.email, name: row.name, role }, JWT_SECRET, { expiresIn: '6h' });
        res.json({ success: true, token, user: { id: row.id, name: row.name, email: row.email, role } });
      });
    });
  });
});

// Middleware to verify JWT
function verifyToken(req, res, next) {
  const auth = req.headers['authorization'] || '';
  const parts = auth.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return res.status(401).json({ error: 'Invalid authorization header' });
  const token = parts[1];
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ error: 'Invalid or expired token' });
    req.user = decoded;
    next();
  });
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (req.user.role !== role) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}

// Verify endpoint: returns decoded token user info
app.get('/api/verify', verifyToken, (req, res) => {
  res.json({ success: true, user: req.user });
});

app.post('/api/appointment', (req, res) => {
  const { patient_name, email, phone, department, date, time, notes } = req.body;
  if (!patient_name || !department || !date) return res.status(400).json({ error: 'Missing required fields' });

  const stmt = db.prepare('INSERT INTO appointments (patient_name,email,phone,department,date,time,notes) VALUES (?,?,?,?,?,?,?)');
  stmt.run(patient_name, email || '', phone || '', department, date, time || '', notes || '', function (err) {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ success: true, id: this.lastID });
  });
  stmt.finalize();
});

app.post('/api/patient', (req, res) => {
  const { name, dob, gender, contact, medical_history } = req.body;
  if (!name) return res.status(400).json({ error: 'Missing required fields' });

  const stmt = db.prepare('INSERT INTO patients (name,dob,gender,contact,medical_history) VALUES (?,?,?,?,?)');
  stmt.run(name, dob || '', gender || '', contact || '', medical_history || '', function (err) {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ success: true, id: this.lastID });
  });
  stmt.finalize();
});

// Simple admin-ish endpoints to view records (no auth in this demo)
app.get('/api/contacts', (req, res) => {
  db.all('SELECT * FROM contacts ORDER BY created_at DESC LIMIT 100', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(rows);
  });
});

app.get('/api/appointments', (req, res) => {
  db.all('SELECT * FROM appointments ORDER BY created_at DESC LIMIT 100', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(rows);
  });
});

// Admin-ish endpoints (demo): list users and patients
app.get('/api/users', verifyToken, requireRole('admin'), (req, res) => {
  db.all('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC LIMIT 200', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(rows);
  });
});

app.get('/api/patients', verifyToken, requireRole('admin'), (req, res) => {
  db.all('SELECT * FROM patients ORDER BY created_at DESC LIMIT 200', (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(rows);
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Static files served from project root.');
});
