// Shared in-browser SQLite database (sql.js / WebAssembly).
// One schema, reused by every topic, so learners build a mental model of one
// realistic dataset instead of re-learning a new toy table each lesson.

export const SCHEMA_SQL = `
CREATE TABLE departments (
  department_id   INTEGER PRIMARY KEY,
  department_name TEXT NOT NULL,
  location        TEXT NOT NULL
);

CREATE TABLE employees (
  employee_id   INTEGER PRIMARY KEY,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  department_id INTEGER REFERENCES departments(department_id),
  job_title     TEXT NOT NULL,
  hire_date     TEXT NOT NULL,
  salary        INTEGER NOT NULL,
  manager_id    INTEGER REFERENCES employees(employee_id)
);

CREATE TABLE customers (
  customer_id   INTEGER PRIMARY KEY,
  customer_name TEXT NOT NULL,
  country       TEXT NOT NULL,
  signup_date   TEXT NOT NULL
);

CREATE TABLE products (
  product_id   INTEGER PRIMARY KEY,
  product_name TEXT NOT NULL,
  category     TEXT NOT NULL,
  unit_price   REAL NOT NULL
);

CREATE TABLE orders (
  order_id    INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(customer_id),
  employee_id INTEGER REFERENCES employees(employee_id),
  order_date  TEXT NOT NULL,
  status      TEXT NOT NULL
);

CREATE TABLE order_items (
  order_item_id INTEGER PRIMARY KEY,
  order_id      INTEGER REFERENCES orders(order_id),
  product_id    INTEGER REFERENCES products(product_id),
  quantity      INTEGER NOT NULL,
  unit_price    REAL NOT NULL
);
`;

export const SEED_SQL = `
INSERT INTO departments (department_id, department_name, location) VALUES
 (1, 'Sales', 'New York'),
 (2, 'Marketing', 'New York'),
 (3, 'Engineering', 'San Francisco'),
 (4, 'Customer Support', 'Austin'),
 (5, 'Finance', 'Chicago'),
 (6, 'HR', 'Chicago');

INSERT INTO employees (employee_id, first_name, last_name, department_id, job_title, hire_date, salary, manager_id) VALUES
 (1, 'Alice', 'Johnson', 1, 'Sales Manager', '2019-03-01', 95000, 16),
 (2, 'Brian', 'Lee', 1, 'Sales Rep', '2020-06-15', 62000, 1),
 (3, 'Carla', 'Gomez', 1, 'Sales Rep', '2021-01-10', 60000, 1),
 (4, 'David', 'Kim', 2, 'Marketing Manager', '2018-11-20', 90000, NULL),
 (5, 'Ella', 'Fitzgerald', 2, 'Marketing Specialist', '2021-04-05', 58000, 4),
 (6, 'Frank', 'Ocean', 3, 'Engineering Manager', '2017-08-12', 130000, NULL),
 (7, 'Grace', 'Hopper', 3, 'Senior Engineer', '2018-02-01', 135000, 6),
 (8, 'Henry', 'Ford', 3, 'Software Engineer', '2022-03-14', 95000, 6),
 (9, 'Irene', 'Adler', 3, 'Software Engineer', '2022-07-19', 97000, 6),
 (10, 'Jack', 'Sparrow', 4, 'Support Manager', '2019-09-09', 78000, NULL),
 (11, 'Karen', 'White', 4, 'Support Rep', '2020-12-01', 48000, 10),
 (12, 'Liam', 'Neeson', 4, 'Support Rep', '2023-01-15', 46000, 10),
 (13, 'Maria', 'Garcia', 5, 'Finance Manager', '2016-05-23', 105000, NULL),
 (14, 'Nathan', 'Drake', 5, 'Financial Analyst', '2021-10-11', 72000, 13),
 (15, 'Olivia', 'Pope', 6, 'HR Manager', '2018-01-08', 88000, NULL),
 (16, 'Patricia', 'Nguyen', 1, 'VP of Sales', '2015-02-10', 150000, NULL);

INSERT INTO customers (customer_id, customer_name, country, signup_date) VALUES
 (1, 'Blue Horizon Retail', 'USA', '2021-01-15'),
 (2, 'Nordic Home Goods', 'Sweden', '2020-11-02'),
 (3, 'Sakura Electronics', 'Japan', '2022-03-20'),
 (4, 'Maple Leaf Traders', 'Canada', '2019-07-08'),
 (5, 'Outback Supply Co', 'Australia', '2021-09-30'),
 (6, 'Silver State Mercantile', 'USA', '2022-01-11'),
 (7, 'Rio Grande Imports', 'Brazil', '2020-05-17'),
 (8, 'Highland Goods', 'United Kingdom', '2023-02-01'),
 (9, 'Desert Bloom LLC', 'USA', '2021-12-05'),
 (10, 'Alpine Traders', 'Switzerland', '2022-08-19'),
 (11, 'Coral Bay Distributors', 'Australia', '2023-05-10'),
 (12, 'Golden Gate Wholesale', 'USA', '2020-02-27'),
 (13, 'Sierra Peak Distributors', 'Mexico', '2023-06-01'),
 (14, 'Ganges Retail Group', 'India', '2023-07-12');

INSERT INTO products (product_id, product_name, category, unit_price) VALUES
 (1, 'Wireless Mouse', 'Electronics', 19.99),
 (2, 'Mechanical Keyboard', 'Electronics', 59.99),
 (3, '27-inch Monitor', 'Electronics', 219.99),
 (4, 'USB-C Hub', 'Electronics', 34.99),
 (5, 'Standing Desk', 'Furniture', 349.99),
 (6, 'Ergonomic Chair', 'Furniture', 259.99),
 (7, 'Desk Lamp', 'Furniture', 29.99),
 (8, 'Bookshelf', 'Furniture', 89.99),
 (9, 'Notebook Pack', 'Office Supplies', 8.99),
 (10, 'Pen Set', 'Office Supplies', 12.49),
 (11, 'Sticky Notes', 'Office Supplies', 4.99),
 (12, 'Whiteboard', 'Office Supplies', 45.00),
 (13, 'Cotton T-Shirt', 'Apparel', 15.99),
 (14, 'Hoodie', 'Apparel', 39.99),
 (15, 'Baseball Cap', 'Apparel', 17.99),
 (16, 'Desk Organizer', 'Office Supplies', 14.99);

INSERT INTO orders (order_id, customer_id, employee_id, order_date, status) VALUES
 (1, 1, 2, '2023-01-05', 'Completed'),
 (2, 2, 3, '2023-01-09', 'Completed'),
 (3, 3, 2, '2023-01-15', 'Completed'),
 (4, 1, 1, '2023-01-20', 'Cancelled'),
 (5, 4, 3, '2023-02-02', 'Completed'),
 (6, 5, 2, '2023-02-10', 'Completed'),
 (7, 6, 1, '2023-02-14', 'Pending'),
 (8, 2, 3, '2023-02-18', 'Completed'),
 (9, 7, 2, '2023-02-25', 'Completed'),
 (10, 8, 3, '2023-03-01', 'Completed'),
 (11, 9, 1, '2023-03-05', 'Refunded'),
 (12, 3, 2, '2023-03-09', 'Completed'),
 (13, 10, 3, '2023-03-15', 'Completed'),
 (14, 1, 2, '2023-03-20', 'Completed'),
 (15, 11, 1, '2023-03-28', 'Pending'),
 (16, 4, 3, '2023-04-02', 'Completed'),
 (17, 12, 2, '2023-04-08', 'Completed'),
 (18, 5, 1, '2023-04-15', 'Completed'),
 (19, 6, 3, '2023-04-20', 'Cancelled'),
 (20, 7, 2, '2023-04-25', 'Completed'),
 (21, 2, 1, '2023-05-02', 'Completed'),
 (22, 8, 3, '2023-05-10', 'Completed'),
 (23, 9, 2, '2023-05-15', 'Completed'),
 (24, 10, 1, '2023-05-22', 'Pending'),
 (25, 11, 3, '2023-05-30', 'Completed');

INSERT INTO order_items (order_item_id, order_id, product_id, quantity, unit_price) VALUES
 (1, 1, 1, 2, 19.99), (2, 1, 9, 3, 8.99),
 (3, 2, 5, 1, 349.99),
 (4, 3, 2, 1, 59.99), (5, 3, 11, 5, 4.99),
 (6, 4, 3, 1, 219.99),
 (7, 5, 6, 2, 259.99), (8, 5, 7, 1, 29.99),
 (9, 6, 13, 4, 15.99), (10, 6, 14, 2, 39.99),
 (11, 7, 4, 3, 34.99),
 (12, 8, 1, 1, 19.99), (13, 8, 2, 1, 59.99),
 (14, 9, 15, 6, 17.99), (15, 9, 9, 2, 8.99),
 (16, 10, 3, 2, 219.99),
 (17, 11, 5, 1, 349.99),
 (18, 12, 8, 1, 89.99), (19, 12, 10, 3, 12.49),
 (20, 13, 6, 1, 259.99), (21, 13, 7, 2, 29.99),
 (22, 14, 1, 3, 19.99), (23, 14, 4, 1, 34.99),
 (24, 15, 12, 2, 45.00),
 (25, 16, 2, 2, 59.99), (26, 16, 11, 10, 4.99),
 (27, 17, 3, 1, 219.99), (28, 17, 9, 4, 8.99),
 (29, 18, 5, 1, 349.99), (30, 18, 6, 1, 259.99),
 (31, 19, 13, 2, 15.99),
 (32, 20, 14, 3, 39.99), (33, 20, 15, 1, 17.99),
 (34, 21, 1, 4, 19.99), (35, 21, 2, 1, 59.99),
 (36, 22, 8, 1, 89.99), (37, 22, 10, 2, 12.49),
 (38, 23, 3, 1, 219.99), (39, 23, 4, 2, 34.99),
 (40, 24, 7, 3, 29.99), (41, 24, 9, 1, 8.99),
 (42, 25, 6, 1, 259.99), (43, 25, 13, 3, 15.99), (44, 25, 14, 1, 39.99);
`;

const SQLJS_CDN = 'vendor/sqljs/';

let sqlJsPromise = null;
let baseDbBytes = null; // snapshot of a freshly-seeded DB, so we can reset fast

function loadSqlJs() {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({ locateFile: (file) => SQLJS_CDN + file });
  }
  return sqlJsPromise;
}

/** Creates a brand-new, freshly-seeded database instance. */
export async function createDatabase() {
  const SQL = await loadSqlJs();
  if (baseDbBytes) {
    return new SQL.Database(baseDbBytes);
  }
  const db = new SQL.Database();
  db.run(SCHEMA_SQL);
  db.run(SEED_SQL);
  baseDbBytes = db.export();
  return db;
}

/**
 * Runs arbitrary SQL and returns a normalized shape:
 *   { ok: true, columns: string[], rows: any[][] }
 *   { ok: false, error: string }
 * Only the LAST statement's result set is returned (matches how learners
 * expect "run my query" to behave even if they accidentally type a semicolon).
 */
export function runQuery(db, sql) {
  try {
    const trimmed = sql.trim();
    if (!trimmed) {
      return { ok: false, error: 'Write a query before running it.' };
    }
    const results = db.exec(trimmed);
    if (results.length === 0) {
      return { ok: true, columns: [], rows: [], empty: true };
    }
    const last = results[results.length - 1];
    return { ok: true, columns: last.columns, rows: last.values };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
}
