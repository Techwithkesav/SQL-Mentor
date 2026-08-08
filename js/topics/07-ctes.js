export default {
  id: 'ctes',
  title: 'Common Table Expressions (CTEs)',
  level: 'Advanced',
  summary: 'Name your subqueries and stack them like steps — readable, testable, multi-stage SQL.',
  tables: ['employees', 'orders', 'order_items', 'customers'],
  lesson: {
    intro: `Subqueries are powerful, but nested three levels deep they get genuinely hard to read — you end up scanning
      inward from the middle of a query to figure out what actually runs first. A <strong>Common Table Expression</strong>
      (CTE), written with <code>WITH</code>, solves this by letting you name a subquery and pull it up to the top of
      your query as its own clearly-labeled step. Instead of one tangled block, you get a sequence of small, named,
      readable stages — closer to how you'd actually explain the logic out loud to a coworker. CTEs don't let you do
      anything a subquery couldn't already do; what they buy you is readability, and for a report anyone else will
      ever need to maintain, that's not a small thing.`,
    sections: [
      {
        heading: '1. The WITH clause — naming a subquery',
        body: `<code>WITH name AS (subquery)</code> goes before your main <code>SELECT</code>, and gives that subquery
          a name you then reference in the query below, exactly as if it were a real table. It runs once, produces a
          result, and that result is what the rest of the query works against.`,
        example: {
          sql: `WITH high_earners AS (\n  SELECT first_name, last_name, salary\n  FROM employees\n  WHERE salary > (SELECT AVG(salary) FROM employees)\n)\nSELECT * FROM high_earners;`,
          explanation: `The CTE named high_earners computes the above-average-salary employees exactly once. The final
            SELECT then just reads from it by name — the complicated part is fully separated from how you use the result.`,
        },
      },
      {
        heading: '2. Why CTEs beat deeply nested subqueries',
        body: `Compare reading a subquery buried inside a <code>WHERE</code> clause versus reading a <code>WITH</code>
          block at the top of your query: the CTE version reads top-to-bottom, each step named for what it computes.
          That's not just aesthetic — it means you can run <em>just</em> the CTE's <code>SELECT</code> on its own to
          sanity-check it in isolation, before trusting it inside a bigger query. This "build and verify one step at a
          time" workflow is exactly the habit from the very first lesson of this course, now applied to
          multi-stage queries.`,
        example: {
          sql: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total\n  FROM order_items\n  GROUP BY order_id\n)\nSELECT * FROM order_totals WHERE order_total > 200;`,
          explanation: `You could paste just the inner SELECT (without the WITH wrapper) and run it standalone to check
            the per-order totals look right, before adding the WHERE filter on top. That kind of incremental testing is
            much more awkward with a subquery buried three parentheses deep.`,
        },
      },
      {
        heading: '3. Chaining multiple CTEs',
        body: `You can define more than one CTE, separated by commas, and later CTEs can reference earlier ones — each
          stage building on the last. This is how you break a genuinely multi-step calculation (aggregate, then
          aggregate again, then filter) into a readable pipeline instead of one deeply nested block.`,
        example: {
          sql: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total\n  FROM order_items GROUP BY order_id\n),\ncustomer_totals AS (\n  SELECT o.customer_id, SUM(ot.order_total) AS total_spent\n  FROM orders o\n  JOIN order_totals ot ON o.order_id = ot.order_id\n  GROUP BY o.customer_id\n)\nSELECT * FROM customer_totals ORDER BY total_spent DESC LIMIT 5;`,
          explanation: `order_totals computes a per-order sum first; customer_totals then joins that result to orders and
            re-aggregates up to the customer level. Each CTE does one clear job, and the final SELECT just ranks the
            finished result — three readable stages instead of one nested mess.`,
        },
      },
      {
        heading: '4. CTEs with JOIN and GROUP BY — reusable computed tables',
        body: `A CTE that computes something once — like a per-department average — can be joined against your main
          table just like a lookup table, which is often cleaner than a correlated subquery doing the same
          per-department math for every single outer row.`,
        example: {
          sql: `WITH department_avg AS (\n  SELECT department_id, AVG(salary) AS avg_salary\n  FROM employees GROUP BY department_id\n)\nSELECT e.first_name, e.last_name, e.salary, d.avg_salary\nFROM employees e\nJOIN department_avg d ON e.department_id = d.department_id\nWHERE e.salary > d.avg_salary;`,
          explanation: `department_avg computes one average per department, one time. The main query then JOINs to it
            like a lookup table and filters — the same result as a correlated subquery from the last topic, arguably
            easier to read because the average is computed in its own clearly-labeled step.`,
        },
      },
      {
        heading: '5. A taste of recursion — WITH RECURSIVE',
        body: `Some data is inherently hierarchical — an employee's manager, who has their own manager, and so on up
          the chain. A normal query can't "walk up" an arbitrary number of levels, but <code>WITH RECURSIVE</code>
          can: it defines a starting point, then a rule for finding "the next level," and repeats that rule until
          nothing new is found. This is genuinely advanced SQL — most analysts use it rarely — but it's the correct
          tool the moment you need to trace a chain of unknown length, like an org chart or a category tree.`,
        example: {
          sql: `WITH RECURSIVE chain AS (\n  SELECT employee_id, first_name, manager_id, 0 AS level\n  FROM employees WHERE employee_id = 2\n  UNION ALL\n  SELECT e.employee_id, e.first_name, e.manager_id, chain.level + 1\n  FROM employees e\n  JOIN chain ON e.employee_id = chain.manager_id\n)\nSELECT * FROM chain;`,
          explanation: `The first part (before UNION ALL) is the starting row — employee 2. The second part repeatedly
            finds "whoever manages the last row we found" and adds them with an incremented level, stopping naturally
            once someone has no manager left to find.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: making last week\'s report readable',
      narrative: `Remember the "who earns above their department average" query from the Subqueries topic? It worked,
        but a coworker at <strong>NorthStar Retail Co.</strong> pings you: <em>"I need to tweak this next quarter, but
        I can't follow the nested subquery — can you rewrite it so I can actually read what it's doing?"</em> This is
        exactly the job CTEs are for: same logic, dramatically more readable.`,
      steps: [
        {
          label: 'Step 1 — pull the correlated subquery into a named CTE',
          sql: `WITH department_avg AS (\n  SELECT department_id, AVG(salary) AS avg_salary\n  FROM employees\n  GROUP BY department_id\n)\nSELECT e.first_name, e.last_name, e.department_id, e.salary\nFROM employees e\nJOIN department_avg d ON e.department_id = d.department_id\nWHERE e.salary > d.avg_salary\nORDER BY e.department_id;`,
          explanation: `Same result as the correlated subquery version, but now department_avg is a clearly labeled,
            independently readable step — your coworker can see exactly what "department average" means without
            mentally tracing a nested WHERE clause.`,
        },
        {
          label: 'Step 2 — chain a second CTE for a spend-ranking report',
          sql: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total\n  FROM order_items GROUP BY order_id\n),\ncustomer_totals AS (\n  SELECT o.customer_id, SUM(ot.order_total) AS total_spent\n  FROM orders o\n  JOIN order_totals ot ON o.order_id = ot.order_id\n  GROUP BY o.customer_id\n)\nSELECT * FROM customer_totals ORDER BY total_spent DESC LIMIT 5;`,
          explanation: `Two clean stages: compute per-order totals, then roll those up per customer. Each CTE name —
            order_totals, customer_totals — documents itself; nobody has to guess what the nested block was for.`,
        },
      ],
      takeaway: `Nothing about the underlying logic changed between the subquery version and the CTE version — same
        database, same answer. What changed is that the next person (quite possibly you, in six months) can read the
        query top-to-bottom like a set of labeled steps instead of reverse-engineering nested parentheses. That
        readability is the entire value proposition of CTEs.`,
    },
    tips: [
      'A CTE runs once and can be treated like a real table for the rest of the query — join it, filter it, select from it.',
      'When a calculation needs more than one aggregation step (aggregate, then aggregate the aggregate), chain CTEs instead of nesting subqueries — it keeps each step testable on its own.',
      "You can't put a window function or aggregate directly in WHERE — a CTE (or subquery) that computes the value first, filtered by the outer query after, is the standard workaround. You'll use this constantly once you reach Window Functions.",
      'WITH RECURSIVE is for genuinely hierarchical or chain-like data (org charts, category trees, folder structures) — reach for it specifically when the depth of the relationship is unknown ahead of time.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'Using a CTE named high_earners, find employees earning above the overall average salary. Return first_name, last_name, salary.',
      hint: 'WITH high_earners AS (...) SELECT * FROM high_earners;',
      tables: ['employees'],
      referenceQuery: `WITH high_earners AS (\n  SELECT first_name, last_name, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees)\n)\nSELECT * FROM high_earners;`,
      orderMatters: false,
      successTips: [
        "Correct — that's the most basic CTE shape: name the computation, then select from it.",
      ],
      explanation: 'The CTE computes above-average employees once; the outer SELECT * simply reads the finished result.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Using a CTE named order_totals, compute the total (quantity × unit_price) per order from order_items, then return only orders with a total above 200. Return order_id and order_total.',
      hint: 'Build the SUM/GROUP BY inside the CTE, then filter with a plain WHERE on the outer SELECT.',
      tables: ['order_items'],
      referenceQuery: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total FROM order_items GROUP BY order_id\n)\nSELECT order_id, order_total FROM order_totals WHERE order_total > 200;`,
      orderMatters: false,
      successTips: [
        'Correct — filtering on a CTE\'s computed column is just a normal WHERE, no HAVING needed, because the aggregation already finished inside the CTE.',
      ],
      explanation: 'The CTE aggregates order_items into one total per order; the outer WHERE then filters that already-computed total.',
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: "Using a CTE named department_avg (department_id, avg_salary), find employees earning more than their own department's average. Return first_name, last_name, department_id, salary.",
      hint: 'Compute the per-department average in the CTE, then JOIN employees to it and compare.',
      tables: ['employees'],
      referenceQuery: `WITH department_avg AS (\n  SELECT department_id, AVG(salary) AS avg_salary FROM employees GROUP BY department_id\n)\nSELECT e.first_name, e.last_name, e.department_id, e.salary\nFROM employees e\nJOIN department_avg d ON e.department_id = d.department_id\nWHERE e.salary > d.avg_salary;`,
      orderMatters: false,
      successTips: [
        'Correct — this is the CTE+JOIN rewrite of the correlated subquery from the Subqueries topic. Same answer, arguably easier to follow.',
      ],
      explanation: 'department_avg computes one average per department; joining it to employees lets you compare each employee directly against their own department\'s number.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Using two chained CTEs — order_totals (per order) and customer_totals (per customer) — find the top 5 customers by total amount spent. Return customer_id and total_spent, highest first.',
      hint: 'order_totals sums order_items per order_id; customer_totals joins that to orders and sums again per customer_id.',
      tables: ['order_items', 'orders'],
      referenceQuery: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total FROM order_items GROUP BY order_id\n),\ncustomer_totals AS (\n  SELECT o.customer_id, SUM(ot.order_total) AS total_spent\n  FROM orders o JOIN order_totals ot ON o.order_id = ot.order_id\n  GROUP BY o.customer_id\n)\nSELECT customer_id, total_spent FROM customer_totals ORDER BY total_spent DESC LIMIT 5;`,
      orderMatters: true,
      successTips: [
        "That's real CTE chaining — the second CTE builds directly on the first's result. This two-stage aggregation pattern is extremely common in spend/revenue reporting.",
      ],
      explanation: 'order_totals rolls order_items up to one total per order; customer_totals joins that to orders and rolls up again to one total per customer, ready to rank.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Using a CTE to find customers with 2 or more orders, then join it to customers to show their names. Return customer_name and order_count.',
      hint: 'WITH frequent_customers AS (... GROUP BY customer_id HAVING COUNT(*) >= 2) then JOIN to customers.',
      tables: ['orders', 'customers'],
      referenceQuery: `WITH frequent_customers AS (\n  SELECT customer_id, COUNT(*) AS order_count FROM orders GROUP BY customer_id HAVING COUNT(*) >= 2\n)\nSELECT c.customer_name, f.order_count FROM customers c JOIN frequent_customers f ON c.customer_id = f.customer_id;`,
      orderMatters: false,
      successTips: [
        'Correct — computing the aggregate in a CTE first, then joining for display columns, keeps the aggregation logic and the "make it readable" step cleanly separated.',
      ],
      explanation: 'The CTE isolates repeat customers by ID and count; joining to customers afterward attaches the readable name without complicating the aggregation itself.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: 'Using a CTE, compute the number of orders placed in each calendar month, then return only months with more than 4 orders. Return order_month and order_count, sorted by order_month.',
      hint: 'Aggregate by strftime month inside the CTE, then filter with a plain WHERE outside — not HAVING, since the aggregation already happened.',
      tables: ['orders'],
      referenceQuery: `WITH monthly_counts AS (\n  SELECT strftime('%m', order_date) AS order_month, COUNT(*) AS order_count FROM orders GROUP BY order_month\n)\nSELECT order_month, order_count FROM monthly_counts WHERE order_count > 4 ORDER BY order_month;`,
      orderMatters: true,
      successTips: [
        "Exactly — once the counting happens inside the CTE, filtering on the result is just an ordinary WHERE. That's a subtle but important difference from HAVING, which only applies during the aggregation step itself.",
      ],
      explanation: 'monthly_counts aggregates once per month; the outer WHERE order_count > 4 then filters that already-finished result, no HAVING required.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: 'Using two chained CTEs — product_sales (total quantity per product) and top_products (the top 3 from it) — return the top 3 best-selling products. Return product_id and total_qty.',
      hint: 'product_sales does the GROUP BY/SUM; top_products selects from product_sales with ORDER BY ... LIMIT 3.',
      tables: ['order_items'],
      referenceQuery: `WITH product_sales AS (\n  SELECT product_id, SUM(quantity) AS total_qty FROM order_items GROUP BY product_id\n),\ntop_products AS (\n  SELECT product_id, total_qty FROM product_sales ORDER BY total_qty DESC LIMIT 3\n)\nSELECT * FROM top_products;`,
      orderMatters: true,
      successTips: [
        'Correct — this is the same best-sellers report from the Aggregations topic, now built as an explicit two-stage CTE pipeline instead of one query doing everything at once.',
      ],
      explanation: 'product_sales aggregates total quantity per product; top_products then narrows that already-aggregated result down to the top 3 by total_qty.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "Using WITH RECURSIVE, find employee_id 8's full management chain — themselves and every manager above them, up to the top. Return employee_id, first_name, last_name, level, where level starts at 0 for the employee themselves and increases by 1 per level up.",
      hint: 'Start the recursive CTE with WHERE employee_id = 8 at level 0, then repeatedly join employees to the CTE on e.employee_id = chain.manager_id, incrementing level.',
      tables: ['employees'],
      referenceQuery: `WITH RECURSIVE chain AS (\n  SELECT employee_id, first_name, last_name, manager_id, 0 AS level\n  FROM employees WHERE employee_id = 8\n  UNION ALL\n  SELECT e.employee_id, e.first_name, e.last_name, e.manager_id, chain.level + 1\n  FROM employees e\n  JOIN chain ON e.employee_id = chain.manager_id\n)\nSELECT employee_id, first_name, last_name, level FROM chain ORDER BY level;`,
      orderMatters: true,
      successTips: [
        "That's a genuine recursive CTE, working correctly — the rarest and most advanced pattern in this entire course. You just walked an unknown-depth hierarchy with pure SQL.",
      ],
      explanation: 'The base case starts at employee 8, level 0. The recursive part repeatedly finds whoever manages the last row found, incrementing level, and naturally stops once it reaches someone with no manager (manager_id IS NULL, which matches nothing further).',
    },
  ],
};
