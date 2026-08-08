import selectFiltering from './01-select-filtering.js';
import aggregations from './02-aggregations.js';
import joins from './03-joins.js';
import stringDateFunctions from './04-string-date-functions.js';
import caseExpressions from './05-case-expressions.js';
import subqueries from './06-subqueries.js';
import ctes from './07-ctes.js';
import windowFunctions from './08-window-functions.js';
import setOperations from './09-set-operations.js';
import selfJoins from './10-self-joins.js';

// Ordered curriculum. Add new topic modules here as they're authored —
// nothing else in the app needs to change to pick them up.
export const TOPICS = [
  selectFiltering,
  aggregations,
  joins,
  stringDateFunctions,
  caseExpressions,
  subqueries,
  ctes,
  windowFunctions,
  setOperations,
  selfJoins,
];
