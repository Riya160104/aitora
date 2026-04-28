const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');

let db;

async function initDatabase() {
  db = await open({
    filename: path.join(__dirname, 'visitors.db'),
    driver: sqlite3.Database
  });

  // Create visitors table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT UNIQUE NOT NULL,
      email TEXT,
      name TEXT,
      ip TEXT,
      user_agent TEXT,
      page_url TEXT,
      referrer TEXT,
      first_visit DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_visit DATETIME DEFAULT CURRENT_TIMESTAMP,
      visit_count INTEGER DEFAULT 1
    )
  `);

  // Create applications table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      role TEXT,
      email TEXT,
      question TEXT,
      visitor_id TEXT,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create admin table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL
    )
  `);

  // Insert default admin (CHANGE PASSWORD AFTER DEPLOY!)
  const adminExists = await db.get('SELECT * FROM admins WHERE username = ?', ['admin']);
  if (!adminExists) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await db.run('INSERT INTO admins (username, password_hash) VALUES (?, ?)', ['admin', hashedPassword]);
    console.log('⚠️ Default admin created: username=admin, password=admin123');
  }

  console.log('✅ Database initialized');
  return db;
}

function getDb() {
  return db;
}

module.exports = { initDatabase, getDb };