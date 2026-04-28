const express = require('express');
const router = express.Router();
const { getDb } = require('../database');
const crypto = require('crypto');

// Middleware for basic auth
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Admin"');
    return res.status(401).json({ error: 'Auth required' });
  }

  const base64 = authHeader.split(' ')[1];
  const credentials = Buffer.from(base64, 'base64').toString('ascii');
  const [username, password] = credentials.split(':');
  
  const bcrypt = require('bcryptjs');
  const db = getDb();
  const admin = await db.get('SELECT * FROM admins WHERE username = ?', [username]);
  
  if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  next();
}

// Track visitor (public)
router.post('/track', async (req, res) => {
  try {
    const { email, name, page_url, referrer } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
    const user_agent = req.headers['user-agent'];
    
    const visitor_id = crypto
      .createHash('md5')
      .update(`${ip}_${user_agent}`)
      .digest('hex');

    const db = getDb();
    const existing = await db.get('SELECT * FROM visitors WHERE visitor_id = ?', [visitor_id]);
    
    if (existing) {
      await db.run(`
        UPDATE visitors 
        SET last_visit = CURRENT_TIMESTAMP,
            visit_count = visit_count + 1,
            email = COALESCE(?, email),
            name = COALESCE(?, name),
            page_url = ?,
            referrer = ?
        WHERE visitor_id = ?
      `, [email, name, page_url, referrer, visitor_id]);
      
      res.json({ success: true, visitor_id, visit_count: existing.visit_count + 1 });
    } else {
      await db.run(`
        INSERT INTO visitors (visitor_id, email, name, ip, user_agent, page_url, referrer, first_visit, last_visit, visit_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 1)
      `, [visitor_id, email, name, ip, user_agent, page_url, referrer]);
      
      res.json({ success: true, visitor_id, visit_count: 1 });
    }
  } catch (error) {
    console.error('Tracking error:', error);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Get leaderboard (protected)
router.get('/leaderboard', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const visitors = await db.all(`
      SELECT id, name, email, visit_count, 
             datetime(first_visit) as first_visit, 
             datetime(last_visit) as last_visit, 
             page_url, ip
      FROM visitors 
      ORDER BY visit_count DESC, last_visit DESC
    `);
    
    const stats = await db.get(`
      SELECT 
        COUNT(*) as total_visitors,
        SUM(visit_count) as total_visits,
        AVG(visit_count) as avg_visits_per_user,
        SUM(CASE WHEN email IS NOT NULL AND email != '' THEN 1 ELSE 0 END) as identified_visitors
      FROM visitors
    `);
    
    res.json({ success: true, stats, visitors });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch' });
  }
});

// Get visitor stats
router.get('/stats/:visitorId', async (req, res) => {
  try {
    const db = getDb();
    const visitor = await db.get(
      'SELECT visit_count, first_visit, last_visit FROM visitors WHERE visitor_id = ?',
      [req.params.visitorId]
    );
    res.json({ success: true, ...visitor });
  } catch (error) {
    res.json({ success: false, visit_count: 0 });
  }
});

// Save application
router.post('/applications', async (req, res) => {
  try {
    const { name, role, email, question, visitor_id } = req.body;
    const db = getDb();
    await db.run(
      `INSERT INTO applications (name, role, email, question, visitor_id) VALUES (?, ?, ?, ?, ?)`,
      [name, role, email, question, visitor_id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save' });
  }
});

// Export CSV (protected)
router.get('/export/csv', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const visitors = await db.all(`
      SELECT name, email, visit_count, first_visit, last_visit, page_url, ip
      FROM visitors ORDER BY last_visit DESC
    `);
    
    let csv = 'Name,Email,Visit Count,First Visit,Last Visit,Page URL,IP Address\n';
    visitors.forEach(v => {
      csv += `"${v.name || ''}","${v.email || ''}",${v.visit_count},"${v.first_visit}","${v.last_visit}","${v.page_url || ''}","${v.ip || ''}"\n`;
    });
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=visitors.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: 'Export failed' });
  }
});

module.exports = router;