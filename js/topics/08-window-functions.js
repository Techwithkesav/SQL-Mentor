export default {
  id: 'window-functions',
  title: 'Window Functions',
  level: 'Advanced',
  summary: 'Rank, compare, and run totals across rows — without collapsing your data the way GROUP BY does.',
  tables: ['employees', 'order_items'],
  lesson: {
    intro: `GROUP BY has a real limitation: it collapses your rows down to one per group, which means you lose the
      individual detail the moment you aggregate. But plenty of real questions need both at once — "show me every
      employee, AND their rank within their department" — one row per employee, with a group-aware calculation
      attached. That's exactly what a <strong>window function</strong> does: it computes something across a set of
      related rows (a "window") without collapsing anything. Every original row survives, just with an extra computed
      column riding alongside it. This is genuinely advanced SQL, and it's also one of the highest-leverage skills you
      can have as an analyst — ranking, running totals, and period-over-period comparisons all run through window functions.`,
    sections: [
      {
        heading: '1. The OVER() clause — the core idea',
        body: `Any window function is a normal-looking function followed by <code>OVER(...)</code>, and that
          <code>OVER(...)</code> is what makes it a window function instead of a regular aggregate. Without it,
          <code>AVG(salary)</code> collapses everything into one row. With <code>OVER()</code>, the exact same idea —
          "compute this across a set of rows" — happens <em>without collapsing anything</em>, and the result is
          attached to every individual row instead.`,
        example: {
          sql: `SELECT first_name, last_name, salary,\n  ROW_NUMBER() OVER (ORDER BY salary DESC) AS salary_rank\nFROM employees\nLIMIT 6;`,
          explanation: `Every employee row survives — nothing is collapsed. ROW_NUMBER() OVER (ORDER BY salary DESC)
            just adds a new column ranking each row by salary, highest first, with 1 being the top earner.`,
        },
      },
      {
        heading: '2. RANK() vs DENSE_RANK() — how ties are handled',
        body: `<code>ROW_NUMBER()</code> always gives distinct, sequential numbers, even to tied rows (arbitrarily
          breaking the tie). <code>RANK()</code> gives tied rows the <em>same</em> rank, but then skips the next
          number(s) — so two rows tied for rank 6 are followed by rank 8, not 7. <code>DENSE_RANK()</code> also gives
          tied rows the same rank, but doesn't skip anything afterward — two rows tied for rank 6 are followed by rank
          7. Which one you want depends on the question: "who's #3 overall" behaves differently under each.`,
        example: {
          sql: `SELECT first_name, last_name, salary,\n  RANK() OVER (ORDER BY salary DESC) AS salary_rank\nFROM employees\nORDER BY salary DESC\nLIMIT 8;`,
          explanation: `Watch for the tied salaries in this result — RANK() gives them the exact same rank number, and
            the rank after the tie jumps forward to account for how many rows tied, unlike ROW_NUMBER which would have
            kept counting 1, 2, 3... with no gaps at all.`,
        },
      },
      {
        heading: '3. PARTITION BY — resetting the window per group',
        body: `Add <code>PARTITION BY column</code> inside <code>OVER(...)</code> and the window function restarts its
          calculation separately for each distinct value of that column — exactly like GROUP BY creates separate
          buckets, except here every original row is still kept. This is how you answer "rank within each department"
          instead of "rank across the whole company."`,
        example: {
          sql: `SELECT first_name, last_name, department_id, salary,\n  ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\nFROM employees\nORDER BY department_id, dept_rank;`,
          explanation: `PARTITION BY department_id means the ranking restarts at 1 for every new department — each
            department gets its own #1 earner, its own #2, and so on, all while every employee row stays visible.`,
        },
      },
      {
        heading: '4. Running totals and comparing to neighboring rows',
        body: `A regular aggregate inside <code>OVER (ORDER BY column)</code> — with no PARTITION BY — computes a
          <strong>running total</strong>: each row's value plus everything before it in the specified order.
          <code>LAG(column) OVER (ORDER BY ...)</code> pulls in the <em>previous</em> row's value for comparison
          (<code>LEAD()</code> does the same for the <em>next</em> row) — exactly what you need for "how does this
          month compare to last month" style analysis.`,
        example: {
          sql: `SELECT order_item_id, quantity,\n  SUM(quantity) OVER (ORDER BY order_item_id) AS running_qty\nFROM order_items\nLIMIT 8;`,
          explanation: `Each row's running_qty is the sum of its own quantity plus every row before it, in order_item_id
            order — a genuine running total, computed without any GROUP BY or self-join.`,
        },
      },
      {
        heading: '5. The gotcha: window functions can\'t be filtered in WHERE',
        body: `This trips up almost everyone the first time: <code>WHERE dept_rank = 1</code> will fail, because
          <code>WHERE</code> runs <em>before</em> window functions are computed — the rank simply doesn't exist yet at
          that point in execution. The fix is exactly the pattern from the CTEs topic: compute the window function in
          a CTE (or subquery) first, then filter in an outer query that runs against the already-computed result.`,
        example: {
          sql: `WITH ranked AS (\n  SELECT first_name, last_name, department_id, salary,\n    ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\n  FROM employees\n)\nSELECT * FROM ranked WHERE dept_rank = 1;`,
          explanation: `The CTE computes dept_rank for every row first. Only then does the outer WHERE dept_rank = 1
            filter down to just the top earner in each department — this two-step shape is required any time you want
            to filter on a window function's result.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: rank without losing the roster',
      narrative: `Leadership at <strong>NorthStar Retail Co.</strong> asks for two things in the same meeting:
        <em>"Rank everyone by salary company-wide so I can see where the gaps are — but don't collapse the list, I
        still want every name. And separately, tell me who the single top earner is in EACH department."</em> A
        GROUP BY could answer the second half alone, but it would destroy the individual employee rows needed for the
        first half. This is exactly the situation window functions exist for.`,
      steps: [
        {
          label: 'Step 1 — rank everyone, company-wide, roster intact',
          sql: `SELECT first_name, last_name, department_id, salary,\n  RANK() OVER (ORDER BY salary DESC) AS company_rank\nFROM employees\nORDER BY company_rank;`,
          explanation: `Every single employee is still in the output — RANK() just adds a column. Compare this to a
            GROUP BY approach, which could never have produced a full roster like this.`,
        },
        {
          label: 'Step 2 — rank within each department instead',
          sql: `SELECT first_name, last_name, department_id, salary,\n  ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\nFROM employees\nORDER BY department_id, dept_rank;`,
          explanation: `Adding PARTITION BY department_id resets the ranking at the start of every department — dept_rank
            1 now means "top earner in THIS department," not company-wide.`,
        },
        {
          label: 'Step 3 — isolate just the department leaders',
          sql: `WITH dept_ranked AS (\n  SELECT first_name, last_name, department_id, salary,\n    ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\n  FROM employees\n)\nSELECT first_name, last_name, department_id, salary FROM dept_ranked WHERE dept_rank = 1;`,
          explanation: `Since WHERE can't filter on a window function directly, Step 2's query is wrapped in a CTE first.
            The outer query then keeps only dept_rank = 1 — exactly one row per department, the answer to the second half
            of leadership's ask.`,
        },
      ],
      takeaway: `Notice the two answers came from nearly the same query, just with PARTITION BY added and, for the final
        ask, a CTE wrapper to allow filtering. That's the general shape of window function work: start from "rank/compare
        across everything," narrow to "within each group" with PARTITION BY, and wrap in a CTE the moment you need to
        filter the result.`,
    },
    tips: [
      'A window function (OVER(...)) computes across related rows WITHOUT collapsing them — GROUP BY always collapses; window functions never do.',
      "ROW_NUMBER() always gives unique numbers even on ties; RANK() leaves gaps after ties; DENSE_RANK() doesn't. Pick based on whether you want those gaps.",
      'PARTITION BY resets a window function per group, the same mental model as GROUP BY, but rows are never removed.',
      "You cannot filter directly on a window function's result in WHERE — compute it in a CTE or subquery first, then filter in the outer query.",
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'Rank all employees by salary, highest first, using ROW_NUMBER(). Return first_name, last_name, salary, salary_rank.',
      hint: 'ROW_NUMBER() OVER (ORDER BY salary DESC) AS salary_rank',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, salary, ROW_NUMBER() OVER (ORDER BY salary DESC) AS salary_rank FROM employees;`,
      orderMatters: false,
      successTips: [
        "Correct — that's the simplest window function shape: a function, OVER, and an ORDER BY inside the parentheses.",
      ],
      explanation: 'ROW_NUMBER() OVER (ORDER BY salary DESC) assigns 1, 2, 3... to every row in descending salary order, with no rows collapsed.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Rank all employees by salary using RANK() instead of ROW_NUMBER(), to see how tied salaries are handled. Return first_name, last_name, salary, salary_rank.',
      hint: 'Same shape as before, just swap in RANK().',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, salary, RANK() OVER (ORDER BY salary DESC) AS salary_rank FROM employees;`,
      orderMatters: false,
      successTips: [
        "Correct — look closely at the two employees tied at the same salary: RANK() gave them identical rank numbers and then skipped ahead, unlike ROW_NUMBER()'s always-unique numbering.",
      ],
      explanation: 'RANK() OVER (ORDER BY salary DESC) gives tied rows the same rank, then leaves a gap in the numbering equal to how many rows tied.',
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: "Rank employees by salary WITHIN their own department (not company-wide). Return first_name, last_name, department_id, salary, dept_rank.",
      hint: 'Add PARTITION BY department_id inside the OVER(...) clause.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, department_id, salary, ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank FROM employees;`,
      orderMatters: false,
      successTips: [
        'Correct — PARTITION BY is doing exactly what GROUP BY would do to define the buckets, except every row survives instead of collapsing.',
      ],
      explanation: 'PARTITION BY department_id resets the ROW_NUMBER() count back to 1 at the start of every department.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Find the single highest-paid employee in EACH department. Return first_name, last_name, department_id, salary.',
      hint: 'Window functions can\'t be filtered in WHERE directly — compute the PARTITION BY rank in a CTE first, then filter for rank = 1 in the outer query.',
      tables: ['employees'],
      referenceQuery: `WITH dept_ranked AS (\n  SELECT first_name, last_name, department_id, salary,\n    ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\n  FROM employees\n)\nSELECT first_name, last_name, department_id, salary FROM dept_ranked WHERE dept_rank = 1;`,
      orderMatters: false,
      successTips: [
        "That's the required two-step pattern: window function in a CTE, filter in the outer query. You'll use this shape constantly once you start filtering on ranks.",
      ],
      explanation: 'The CTE computes a per-department salary rank for every employee; the outer WHERE dept_rank = 1 then isolates just the top earner in each department.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Compute a running total of quantity across order_items, ordered by order_item_id. Return order_item_id, quantity, running_qty.',
      hint: 'SUM(quantity) OVER (ORDER BY order_item_id) — no PARTITION BY needed, you want one continuous running total.',
      tables: ['order_items'],
      referenceQuery: `SELECT order_item_id, quantity, SUM(quantity) OVER (ORDER BY order_item_id) AS running_qty FROM order_items;`,
      orderMatters: false,
      successTips: [
        'Correct — an aggregate function with ORDER BY (and no PARTITION BY) inside OVER() is exactly how a running total is built.',
      ],
      explanation: 'SUM(quantity) OVER (ORDER BY order_item_id) adds up quantity for every row up to and including the current one, in order_item_id order.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: "Within each department, ordered by hire_date, show each employee's salary alongside the PREVIOUS employee's salary (by hire date) in the same department. Return first_name, last_name, department_id, hire_date, salary, prev_salary.",
      hint: 'LAG(salary) OVER (PARTITION BY department_id ORDER BY hire_date) AS prev_salary',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, department_id, hire_date, salary, LAG(salary) OVER (PARTITION BY department_id ORDER BY hire_date) AS prev_salary FROM employees;`,
      orderMatters: false,
      successTips: [
        "Exactly — LAG() is how you build any 'compared to the previous one' analysis, like month-over-month or, here, hire-order-over-hire-order.",
      ],
      explanation: 'PARTITION BY department_id keeps the comparison within each department; ORDER BY hire_date defines "previous" as the employee hired just before this one; LAG(salary) pulls that prior row\'s salary in. The very first hire in each department has no prior row, so prev_salary is NULL there.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: 'Within each product category, find the top 2 highest-priced products using DENSE_RANK(). Return product_name, category, unit_price, price_rank.',
      hint: 'Compute DENSE_RANK() OVER (PARTITION BY category ORDER BY unit_price DESC) in a CTE, then filter WHERE price_rank <= 2 in the outer query.',
      tables: ['products'],
      referenceQuery: `WITH ranked AS (\n  SELECT product_name, category, unit_price,\n    DENSE_RANK() OVER (PARTITION BY category ORDER BY unit_price DESC) AS price_rank\n  FROM products\n)\nSELECT product_name, category, unit_price, price_rank FROM ranked WHERE price_rank <= 2;`,
      orderMatters: false,
      successTips: [
        "That's PARTITION BY, DENSE_RANK, and the CTE-filter pattern all working together — a genuinely advanced query, and a very real 'top N per group' business report.",
      ],
      explanation: 'DENSE_RANK() PARTITION BY category ranks products within their own category by price with no gaps after ties; the CTE wrapper lets the outer query filter on price_rank <= 2, which WHERE couldn\'t do directly on the raw window function.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "Compute each order's total value (sum of quantity × unit_price from order_items), then rank orders by that total using RANK(), highest first. Return order_id, order_total, value_rank, for only the top 5.",
      hint: 'First aggregate order_items into a per-order total in a CTE, then apply RANK() OVER (ORDER BY order_total DESC) in a second step, then filter to the top 5.',
      tables: ['order_items'],
      referenceQuery: `WITH order_totals AS (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total FROM order_items GROUP BY order_id\n),\nranked_orders AS (\n  SELECT order_id, order_total, RANK() OVER (ORDER BY order_total DESC) AS value_rank FROM order_totals\n)\nSELECT order_id, order_total, value_rank FROM ranked_orders WHERE value_rank <= 5;`,
      orderMatters: false,
      successTips: [
        "That's aggregation, a window function, and a filtered CTE chain all combined in one query — this is genuinely advanced-analyst-level SQL, and you just wrote it.",
      ],
      explanation: 'order_totals aggregates order_items per order first; ranked_orders applies RANK() on top of that already-aggregated result; the final SELECT filters to value_rank <= 5, the required workaround since RANK() can\'t be filtered directly in WHERE.',
    },
  ],
};
