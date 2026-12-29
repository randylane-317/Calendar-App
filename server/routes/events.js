const router = require('express').Router();
const db = require('../db');
const { authenticate } = require('../middleware/auth');

function attachReminders(events) {
  return events.map(event => ({
    ...event,
    reminders: db.prepare('SELECT * FROM reminders WHERE event_id = ?').all(event.id),
  }));
}

const reminderKey = r => `${r.minutes_before}|${r.method || 'email'}`;

// The API returns one reminder row per user, so a client may echo the same setting back twice.
function uniqueReminders(reminders) {
  return [...new Map((reminders || []).map(r => [reminderKey(r), r])).values()];
}

// Make an event's reminders match the given settings, one row per user per setting.
// Rows that still apply are kept, so a reminder already sent is not sent again.
function syncRemindersForAllUsers(eventId, reminders) {
  const users = db.prepare('SELECT id FROM users').all();
  const missing = new Map();
  for (const r of uniqueReminders(reminders)) {
    for (const u of users) missing.set(`${u.id}|${reminderKey(r)}`, { user: u, reminder: r });
  }

  // Sent rows first: if duplicates exist, the sent one is the one to keep.
  const existing = db
    .prepare('SELECT * FROM reminders WHERE event_id = ? ORDER BY sent_at IS NULL, id')
    .all(eventId);
  const remove = db.prepare('DELETE FROM reminders WHERE id = ?');
  for (const row of existing) {
    if (!missing.delete(`${row.user_id}|${reminderKey(row)}`)) remove.run(row.id);
  }

  const insert = db.prepare(
    'INSERT INTO reminders (event_id, user_id, minutes_before, method) VALUES (?, ?, ?, ?)'
  );
  for (const { user, reminder } of missing.values()) {
    insert.run(eventId, user.id, reminder.minutes_before, reminder.method || 'email');
  }
}

// List all events
router.get('/', authenticate, (req, res) => {
  const events = db.prepare(`
    SELECT e.*,
      u.name  AS owner_name,
      u.color AS owner_color,
      cb.name AS created_by_name
    FROM events e
    LEFT JOIN users u  ON e.owner_id  = u.id
    LEFT JOIN users cb ON e.created_by = cb.id
    ORDER BY e.date ASC, e.start_time ASC
  `).all();
  res.json({ events: attachReminders(events) });
});

// Create event
router.post('/', authenticate, (req, res) => {
  const { title, date, start_time, end_time, notes, owner_id, reminders } = req.body;

  if (!title || !date) {
    return res.status(400).json({ error: 'Title and date are required' });
  }

  const result = db
    .prepare(`INSERT INTO events (title, date, start_time, end_time, notes, owner_id, created_by)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(title, date, start_time || null, end_time || null, notes || null, owner_id ?? null, req.user.id);

  const newId = Number(result.lastInsertRowid);
  syncRemindersForAllUsers(newId, reminders);

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(newId);
  res.status(201).json({
    event: { ...event, reminders: db.prepare('SELECT * FROM reminders WHERE event_id = ?').all(event.id) },
  });
});

// Update event
router.put('/:id', authenticate, (req, res) => {
  const eventId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  if (!existing) return res.status(404).json({ error: 'Event not found' });

  const { title, date, start_time, end_time, notes, owner_id, reminders } = req.body;

  db.prepare(`UPDATE events
              SET title = ?, date = ?, start_time = ?, end_time = ?, notes = ?,
                  owner_id = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`)
    .run(
      title       ?? existing.title,
      date        ?? existing.date,
      start_time  !== undefined ? start_time  : existing.start_time,
      end_time    !== undefined ? end_time    : existing.end_time,
      notes       !== undefined ? notes       : existing.notes,
      owner_id    !== undefined ? owner_id    : existing.owner_id,
      eventId
    );

  if (reminders !== undefined) {
    syncRemindersForAllUsers(eventId, reminders);
  }

  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);

  // A rescheduled event needs its reminders to fire again at the new time.
  if (updated.date !== existing.date || (updated.start_time || null) !== (existing.start_time || null)) {
    db.prepare('UPDATE reminders SET sent_at = NULL WHERE event_id = ?').run(eventId);
  }

  res.json({
    event: { ...updated, reminders: db.prepare('SELECT * FROM reminders WHERE event_id = ?').all(eventId) },
  });
});

// Delete event
router.delete('/:id', authenticate, (req, res) => {
  const eventId = Number(req.params.id);
  if (!db.prepare('SELECT id FROM events WHERE id = ?').get(eventId)) {
    return res.status(404).json({ error: 'Event not found' });
  }
  db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
  res.json({ ok: true });
});

module.exports = router;
