/**
 * Инициализация базы данных SQLite
 * Использует встроенный модуль node:sqlite (Node.js 22+)
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.join(__dirname, 'portfolio.db');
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

const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM projects').get();
const count = countRow.cnt;

if (count === 0) {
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

  for (const row of demo) {
    insert.run(...row);
  }
  console.log(' Добавлено ' + demo.length + ' демо-проектов');
} else {
  console.log('ℹ В БД уже есть ' + count + ' записей');
}

db.close();
console.log(' База данных готова: ' + dbPath);