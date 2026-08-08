// Grades a learner's SQL against a live reference query run on the same
// database, then produces human, teachable feedback — never just "wrong".
import { runQuery } from './db.js';

function normalizeCell(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') {
    // Round to 6dp so AVG()/float rounding noise doesn't cause false negatives.
    return Number(v.toFixed(6)).toString();
  }
  return String(v).trim();
}

function normalizeRow(row) {
  return row.map(normalizeCell);
}

function rowsEqualUnordered(a, b) {
  if (a.length !== b.length) return false;
  const toKey = (r) => JSON.stringify(normalizeRow(r));
  const sortedA = a.map(toKey).sort();
  const sortedB = b.map(toKey).sort();
  return sortedA.every((v, i) => v === sortedB[i]);
}

function rowsEqualOrdered(a, b) {
  if (a.length !== b.length) return false;
  return a.every((row, i) => JSON.stringify(normalizeRow(row)) === JSON.stringify(normalizeRow(b[i])));
}

function columnsMatch(userCols, refCols) {
  if (userCols.length !== refCols.length) return false;
  return userCols.every((c, i) => c.toLowerCase() === refCols[i].toLowerCase());
}

function diagnoseSqlError(errorMessage) {
  const msg = errorMessage.toLowerCase();
  if (msg.includes('no such column')) {
    return "You referenced a column that doesn't exist (or misspelled one). Double-check the exact column names in the schema panel — SQL won't guess what you meant.";
  }
  if (msg.includes('no such table')) {
    return "You referenced a table that doesn't exist (or misspelled one). Check the table list in the schema panel.";
  }
  if (msg.includes('syntax error')) {
    return 'There\'s a syntax error — SQL keywords have a required order: SELECT ... FROM ... WHERE ... GROUP BY ... HAVING ... ORDER BY. Check for missing commas, quotes, or parentheses too.';
  }
  if (msg.includes('ambiguous column')) {
    return 'That column name exists in more than one table you joined. Prefix it with the table name or alias, e.g. orders.status.';
  }
  if (msg.includes('misuse of aggregate')) {
    return "You used an aggregate function (COUNT, SUM, AVG...) somewhere SQL doesn't allow it directly — usually this means you need HAVING instead of WHERE to filter on an aggregate.";
  }
  if (msg.includes('window') || msg.includes('misuse of window')) {
    return "You can't use a window function (ROW_NUMBER, RANK, LAG...) directly in a WHERE clause — the window hasn't been computed at that point in execution. Compute it in a CTE or subquery first, then filter in an outer query against that result.";
  }
  if (msg.includes('no such function')) {
    return "SQLite doesn't recognize that function name — double-check the spelling, or that it's actually supported (e.g. window functions need SQLite 3.25+, which this app has, but a typo'd name still won't resolve).";
  }
  if (msg.includes('circular reference') || msg.includes('recursive')) {
    return "There's an issue with your recursive CTE — make sure it has a base case (a starting SELECT before UNION ALL) and a recursive case that references the CTE's own name, joined in a way that eventually stops finding new rows.";
  }
  return `The database rejected this query: "${errorMessage}". Read the error closely — it usually points at the exact clause to fix.`;
}

/**
 * @param {Database} db - live sql.js database
 * @param {object} question - has referenceQuery, orderMatters, commonMistakes[]
 * @param {string} userSql
 * @returns {{correct: boolean, kind: string, title: string, message: string, detail?: string}}
 */
export function gradeAnswer(db, question, userSql) {
  const userResult = runQuery(db, userSql);

  if (!userResult.ok) {
    return {
      correct: false,
      kind: 'sql-error',
      title: "That query didn't run",
      message: diagnoseSqlError(userResult.error),
      detail: userResult.error,
    };
  }

  const refResult = runQuery(db, question.referenceQuery);
  if (!refResult.ok) {
    // Should never happen — reference queries are authored & tested — but fail loud in console.
    console.error('Reference query failed for question', question.id, refResult.error);
  }

  // Custom, topic-authored diagnostics get first say (most specific / most helpful).
  if (question.commonMistakes) {
    for (const mistake of question.commonMistakes) {
      if (mistake.test(userResult, refResult)) {
        return {
          correct: false,
          kind: 'common-mistake',
          title: 'Close, but not quite',
          message: mistake.message,
        };
      }
    }
  }

  if (!columnsMatch(userResult.columns, refResult.columns)) {
    return {
      correct: false,
      kind: 'column-mismatch',
      title: 'Column mismatch',
      message: `Your query returned ${userResult.columns.length} column(s): ${userResult.columns.join(', ') || '(none)'}. Expected ${refResult.columns.length}: ${refResult.columns.join(', ')}. Check your SELECT list.`,
    };
  }

  const rowsMatch = question.orderMatters
    ? rowsEqualOrdered(userResult.rows, refResult.rows)
    : rowsEqualUnordered(userResult.rows, refResult.rows);

  if (!rowsMatch) {
    if (userResult.rows.length !== refResult.rows.length) {
      const cmp = userResult.rows.length > refResult.rows.length ? 'more' : 'fewer';
      return {
        correct: false,
        kind: 'row-count-mismatch',
        title: 'Row count is off',
        message: `Your query returned ${userResult.rows.length} row(s), but ${cmp} were expected (${refResult.rows.length} row(s)). This usually means your WHERE/HAVING filter is missing, too loose, or too strict — or a JOIN is duplicating/dropping rows.`,
      };
    }
    if (question.orderMatters) {
      return {
        correct: false,
        kind: 'order-mismatch',
        title: 'Right rows, wrong order',
        message: 'You got the correct set of rows, but the question asked for a specific order. Add or fix your ORDER BY clause.',
      };
    }
    return {
      correct: false,
      kind: 'value-mismatch',
      title: 'Values don\'t match',
      message: 'You got the right number of rows and columns, but some of the actual values are wrong. Re-check your calculation, filter condition, or join logic.',
    };
  }

  return {
    correct: true,
    kind: 'correct',
    title: 'Correct!',
    message: question.successTips && question.successTips.length
      ? question.successTips[Math.floor(Math.random() * question.successTips.length)]
      : 'Nicely done.',
  };
}
