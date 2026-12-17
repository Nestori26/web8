/**
 * Сервер портфолио проектов (Вариант 17)
 * Express + встроенный node:sqlite (Node.js 22+)
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Автосоздание БД при первом запуске ──────────────────────────────────────
const dbDir = path.join(__dirname, 'db');
const dbPath = path.join(dbDir, 'portfolio.db');

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    description TEXT,
    tech_stack  TEXT    NOT NULL,
    link        TEXT,
    date        TEXT    NOT NULL
  );
`);

// Демо-данные, если таблица пустая
const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM projects').get();
if (countRow.cnt === 0) {
  const insert = db.prepare(`
    INSERT INTO projects (title, description, tech_stack, link, date)
    VALUES (?, ?, ?, ?, ?)
  `);
  const demo = [
    ['ToDo приложение', 'Классический трекер задач с приоритетами, фильтрами и модальными окнами. Реализован полный CRUD.', 'HTML, CSS, JavaScript, Node.js, Express, SQLite', 'https://github.com/example/todo-app', '2025-11-15'],
    ['Каталог товаров', 'Интернет-магазин с категориями, фильтрацией по цене и поиском. Пагинация и корзина (имитация).', 'HTML, CSS, JavaScript, Express, SQLite', 'https://github.com/example/shop-catalog', '2025-10-20'],
    ['Дневник тренировок', 'Логирование активности, статистика по периодам, прогресс-бар достижения цели.', 'HTML, CSS, JavaScript, Node.js, SQLite', 'https://github.com/example/workout-diary', '2025-09-05'],
    ['Библиотека книг', 'Учёт книг со статусами, выдача/возврат, подсветка просроченных.', 'HTML, CSS, JavaScript, Express, SQLite', 'https://github.com/example/library', '2025-08-12'],
    ['Watchlist фильмов', 'Персональный список фильмов с табами статусов и сортировкой по году.', 'HTML, CSS, JavaScript, Node.js, Express', 'https://github.com/example/watchlist', '2025-07-28'],
    ['Бюджет-трекер', 'Учёт доходов и расходов, диаграммы, баланс по категориям.', 'HTML, CSS, JavaScript, Express, SQLite', 'https://github.com/example/budget', '2025-06-14']
  ];
  for (const row of demo) insert.run(...row);
  console.log('БД создана, добавлено ' + demo.length + ' демо-проектов');
}

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Валидация ───────────────────────────────────────────────────────────────
function validateProject(body, isUpdate = false) {
  const errors = [];

  if (!isUpdate || body.title !== undefined) {
    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('title обязателен и не может быть пустым');
    } else if (body.title.trim().length > 200) {
      errors.push('title не должен превышать 200 символов');
    }
  }

  if (body.description != null && typeof body.description !== 'string') {
    errors.push('description должен быть строкой');
  }

  if (!isUpdate || body.tech_stack !== undefined) {
    if (!body.tech_stack || typeof body.tech_stack !== 'string' || !body.tech_stack.trim()) {
      errors.push('tech_stack обязателен и не может быть пустым');
    }
  }

  if (body.link !== undefined && body.link !== null && body.link !== '') {
    try {
      new URL(body.link);
    } catch {
      errors.push('link должен быть корректным URL');
    }
  }

  if (!isUpdate || body.date !== undefined) {
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      errors.push('date обязателен (формат YYYY-MM-DD)');
    } else if (isNaN(new Date(body.date).getTime())) {
      errors.push('date содержит некорректную дату');
    }
  }

  return errors;
}

// ─── GET /api/projects ───────────────────────────────────────────────────────
app.get('/api/projects', (req, res) => {
  try {
    const { q, tech, sort = 'date_desc' } = req.query;

    let sql = 'SELECT * FROM projects WHERE 1=1';
    const params = [];

    if (q && String(q).trim()) {
      sql += ' AND title LIKE ?';
      params.push('%' + String(q).trim() + '%');
    }

    if (tech && String(tech).trim()) {
      sql += ' AND tech_stack LIKE ?';
      params.push('%' + String(tech).trim() + '%');
    }

    const sortMap = {
      date_desc: 'date DESC, id DESC',
      date_asc: 'date ASC, id ASC',
      title_asc: 'title ASC',
      title_desc: 'title DESC'
    };
    sql += ' ORDER BY ' + (sortMap[sort] || sortMap.date_desc);

    const projects = db.prepare(sql).all(...params);
    res.json({ ok: true, data: projects, total: projects.length });
  } catch (err) {
    console.error('GET /api/projects:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── GET /api/projects/:id ───────────────────────────────────────────────────
app.get('/api/projects/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ ok: false, error: 'Некорректный id' });
    }

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!project) {
      return res.status(404).json({ ok: false, error: 'Проект не найден' });
    }

    res.json({ ok: true, data: project });
  } catch (err) {
    console.error('GET /api/projects/:id:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── POST /api/projects ──────────────────────────────────────────────────────
app.post('/api/projects', (req, res) => {
  try {
    const errors = validateProject(req.body, false);
    if (errors.length) {
      return res.status(400).json({ ok: false, error: errors.join('; ') });
    }

    const { title, description = '', tech_stack, link = '', date } = req.body;

    const result = db.prepare(`
      INSERT INTO projects (title, description, tech_stack, link, date)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      title.trim(),
      (description || '').trim(),
      tech_stack.trim(),
      (link || '').trim(),
      date
    );

    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error('POST /api/projects:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── PUT /api/projects/:id ───────────────────────────────────────────────────
app.put('/api/projects/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ ok: false, error: 'Некорректный id' });
    }

    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Проект не найден' });
    }

    const errors = validateProject(req.body, true);
    if (errors.length) {
      return res.status(400).json({ ok: false, error: errors.join('; ') });
    }

    const title = req.body.title !== undefined ? req.body.title.trim() : existing.title;
    const description = req.body.description !== undefined ? (req.body.description || '').trim() : existing.description;
    const tech_stack = req.body.tech_stack !== undefined ? req.body.tech_stack.trim() : existing.tech_stack;
    const link = req.body.link !== undefined ? (req.body.link || '').trim() : existing.link;
    const date = req.body.date !== undefined ? req.body.date : existing.date;

    db.prepare(`
      UPDATE projects
      SET title = ?, description = ?, tech_stack = ?, link = ?, date = ?
      WHERE id = ?
    `).run(title, description, tech_stack, link, date, id);

    const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error('PUT /api/projects/:id:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── DELETE /api/projects/:id ────────────────────────────────────────────────
app.delete('/api/projects/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ ok: false, error: 'Некорректный id' });
    }

    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Проект не найден' });
    }

    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    res.json({ ok: true, message: 'Проект удалён', data: existing });
  } catch (err) {
    console.error('DELETE /api/projects/:id:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── GET /api/techs ──────────────────────────────────────────────────────────
app.get('/api/techs', (req, res) => {
  try {
    const rows = db.prepare('SELECT tech_stack FROM projects').all();
    const set = new Set();
    rows.forEach((r) => {
      r.tech_stack.split(',').forEach((t) => {
        const clean = t.trim();
        if (clean) set.add(clean);
      });
    });
    const techs = Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
    res.json({ ok: true, data: techs });
  } catch (err) {
    console.error('GET /api/techs:', err);
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  }
});

// ─── Fallback ────────────────────────────────────────────────────────────────
app.get((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Запуск ──────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(' Сервер запущен: http://localhost:' + PORT);
  console.log(' БД: ' + dbPath);
});