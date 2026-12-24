const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dir = process.env.DB_DIR || path.join(__dirname, '..', 'db');
fs.mkdirSync(dir, { recursive: true });
const db = new Database(path.join(dir, 'ernestos.sqlite'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS signups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    program TEXT,
    experience TEXT,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEFAULT_SITE = {
  announcement: { text: '', until: '' },
  schedule: {
    Mon: '', Tue: "Women's 9:00 AM · Functional 10:30 AM · Adult 6:30 PM", Wed: '',
    Thu: 'Adult Boxing 6:30 PM', Fri: 'Conditioning 5:30 PM', Sat: "Women's Boxing 9:00 AM", Sun: '',
  },
  scheduleNote: 'Open gym & youth times: see the latest post or call (207) 747-1948.',
};

function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return DEFAULT_SITE[key];
  try { return JSON.parse(row.value); } catch { return DEFAULT_SITE[key]; }
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
}

const STATUSES = ['new', 'contacted', 'booked', 'joined', 'closed'];

module.exports = {
  STATUSES,
  DAYS,
  getSite() {
    return {
      announcement: getSetting('announcement'),
      schedule: { ...DEFAULT_SITE.schedule, ...getSetting('schedule') },
      scheduleNote: getSetting('scheduleNote'),
    };
  },
  saveSite({ announcement, schedule, scheduleNote }) {
    const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (announcement) {
      const until = /^\d{4}-\d{2}-\d{2}$/.test(announcement.until || '') ? announcement.until : '';
      setSetting('announcement', { text: clip(announcement.text, 240), until });
    }
    if (schedule) {
      const next = {};
      DAYS.forEach(d => { next[d] = clip(schedule[d], 160); });
      setSetting('schedule', next);
    }
    if (typeof scheduleNote === 'string') setSetting('scheduleNote', clip(scheduleNote, 240));
    return this.getSite();
  },
  insertSignup(s) {
    return db.prepare(`INSERT INTO signups (name, phone, email, program, experience, message)
      VALUES (@name, @phone, @email, @program, @experience, @message)`).run(s);
  },
  listSignups() {
    return db.prepare('SELECT * FROM signups ORDER BY datetime(created_at) DESC').all();
  },
  updateSignup(id, { status, notes }) {
    const row = db.prepare('SELECT * FROM signups WHERE id = ?').get(id);
    if (!row) return null;
    const next = {
      status: STATUSES.includes(status) ? status : row.status,
      notes: typeof notes === 'string' ? notes.slice(0, 2000) : row.notes,
    };
    db.prepare('UPDATE signups SET status = ?, notes = ? WHERE id = ?').run(next.status, next.notes, id);
    return { ...row, ...next };
  },
  deleteSignup(id) {
    return db.prepare('DELETE FROM signups WHERE id = ?').run(id).changes > 0;
  },
};
