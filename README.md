# SQL Mentor — Learn SQL for Data Analysts

An interactive, self-contained SQL learning platform: lessons, live practice questions, and instant graded feedback — all running entirely in your browser, no backend required.

## Features

- 10 topics, beginner → advanced (SELECT/WHERE, aggregations, JOINs, string & date functions, CASE, subqueries, CTEs, window functions, set operations, self-joins), 8 practice questions each ranked easy → hard
- Every lesson includes live-executed examples and a real-world business scenario
- Practice questions are graded by running your query and a reference query against the same live database and comparing results — with specific, human feedback on what went wrong
- Progress saved locally in your browser (no account needed)
- Light/dark mode

## Tech

Vanilla HTML/CSS/JS — no build step, no framework. SQL runs entirely client-side via [sql.js](https://github.com/sql-js/sql.js) (SQLite compiled to WebAssembly). The SQL editor is [CodeMirror 5](https://codemirror.net/5/). All dependencies are vendored locally in `vendor/` — nothing is fetched from a CDN at runtime.

## Running locally

Any static file server works, e.g.:

```bash
python -m http.server 8420
```

Then open `http://localhost:8420`.
