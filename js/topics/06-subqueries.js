export default {
  id: 'subqueries',
  title: 'Subqueries',
  level: 'Intermediate → Advanced',
  summary: 'Answer questions where the comparison value is itself a query result, not a fixed number.',
  tables: ['employees', 'orders', 'customers', 'products', 'order_items'],
  lesson: {
    intro: `Some business questions can't be answered with a fixed number. "Who earns more than average?" — you don't
      know the average until you compute it. "Which customers have never ordered?" — you need the full list of
      customers who <em>have</em> ordered before you can find who's missing. A <strong>subquery</strong> is a query
      nested inside another query, used exactly where a value or a list would normally go. It lets you say "compare
      against whatever this other query returns" instead of hardcoding a number you'd have to update by hand every
      time the data changes. This is where SQL stops being about static filters and starts being genuinely dynamic.`,
    sections: [
      {
        heading: '1. Scalar subqueries — a subquery that returns one value',
        body: `The simplest subquery returns exactly one row and one column — a single value — and can be used anywhere
          a single value would normally go, most often in a <code>WHERE</code> comparison. <code>WHERE salary &gt;
          (SELECT AVG(salary) FROM employees)</code> reads almost like English: "where salary is greater than
          whatever the average salary is." The database computes the subquery first, gets one number back, then runs
          the outer query's filter using that number.`,
        example: {
          sql: `SELECT first_name, last_name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);`,
          explanation: `The subquery in parentheses runs first and produces one number — the company-wide average
            salary. The outer query then filters employees against that number, exactly like it would against any
            literal value.`,
        },
      },
      {
        heading: '2. Subqueries in WHERE with IN — checking against a dynamic list',
        body: `When a subquery returns multiple rows of a single column, you can check membership against it with
          <code>IN</code>, the same way you'd check against a literal list like <code>IN ('USA', 'Canada')</code> —
          except now the list itself comes from live data instead of being typed by hand.`,
        example: {
          sql: `SELECT customer_name\nFROM customers\nWHERE customer_id IN (SELECT customer_id FROM orders);`,
          explanation: `The subquery returns every customer_id that appears in the orders table (with duplicates,
            which IN doesn't care about). The outer query keeps any customer whose ID shows up anywhere in that list —
            in other words, every customer who has placed at least one order.`,
        },
      },
      {
        heading: '3. NOT IN and the NULL trap',
        body: `<code>NOT IN</code> is the natural way to ask "find rows that DON'T appear in this list" — but it hides
          a dangerous gotcha. If the subquery's result contains even a single <code>NULL</code>, <code>NOT IN</code>
          silently returns <strong>zero rows for the entire query</strong>, no error, no warning. This happens because
          SQL can't prove your value is different from an unknown NULL, so the whole comparison collapses to unknown.
          In this course's data it's safe (customer_id is never NULL in orders), but in real, messier data this bug is
          infamous — it's why many analysts default to <code>NOT EXISTS</code> instead, which doesn't have this
          failure mode at all and is usually just as readable.`,
        example: {
          sql: `SELECT product_name\nFROM products\nWHERE product_id NOT IN (SELECT product_id FROM order_items);`,
          explanation: `This finds products that never appear in any order_items row — products that have literally
            never been ordered. It works correctly here because order_items.product_id is never NULL; if it could be,
            this query would need a WHERE product_id IS NOT NULL added inside the subquery to stay safe.`,
        },
      },
      {
        heading: '4. Correlated subqueries — the inner query "sees" the outer row',
        body: `A <strong>correlated</strong> subquery references a column from the outer query, which means it can't
          be computed once and reused — it has to run again for every single row of the outer query, each time using
          that row's own values. This is how you answer "compare each row to its OWN group's average," not the
          overall average — the exact upgrade from "who earns more than the company average" to "who earns more than
          their own department's average."`,
        example: {
          sql: `SELECT e.first_name, e.last_name, e.department_id, e.salary\nFROM employees e\nWHERE e.salary > (\n  SELECT AVG(salary) FROM employees e2 WHERE e2.department_id = e.department_id\n);`,
          explanation: `For every employee row (aliased e), the inner subquery recomputes the average salary — but only
            for employees in that same department_id (e2.department_id = e.department_id links it back to the outer
            row). Each department effectively gets its own private average to compare against.`,
        },
      },
      {
        heading: '5. Subqueries in FROM — treating a query result as a table',
        body: `A subquery can also sit in the <code>FROM</code> clause, standing in for a table — this is called a
          <strong>derived table</strong>. It's how you build a multi-step calculation: compute something first (like a
          per-order total), give it a name with <code>AS</code>, then query that computed result like it was a real
          table, filtering or joining against it further.`,
        example: {
          sql: `SELECT order_id, order_total\nFROM (\n  SELECT order_id, SUM(quantity * unit_price) AS order_total\n  FROM order_items\n  GROUP BY order_id\n) AS order_totals\nWHERE order_total > 300;`,
          explanation: `The inner query computes a total per order and is given the name order_totals. The outer query
            then treats order_totals exactly like a real table — selecting from it and filtering on order_total, a
            column that didn't exist anywhere until the subquery computed it.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the "above average" comparison',
      narrative: `Finance at <strong>NorthStar Retail Co.</strong> emails you: <em>"Quick compensation check — who's
        earning above the company average? And actually, a fairer comparison: who's earning above their OWN
        department's average, since Engineering and Support obviously pay differently."</em> That word "average" is
        exactly why this needs a subquery — it's not a number you can type into the query, it has to be computed from
        the same data you're filtering.`,
      steps: [
        {
          label: 'Step 1 — what even is the company-wide average?',
          sql: `SELECT AVG(salary) AS company_avg FROM employees;`,
          explanation: `Before filtering anything, see the number you'll be comparing against. This scalar query is
            exactly what you'll drop into a WHERE clause next — no need to hardcode the result by hand.`,
        },
        {
          label: 'Step 2 — who\'s above the company-wide average?',
          sql: `SELECT first_name, last_name, department_id, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);`,
          explanation: `The scalar subquery from Step 1 is dropped directly into WHERE. Now the comparison always
            stays correct even if salaries change later — there's no stale hardcoded number to forget to update.`,
        },
        {
          label: 'Step 3 — the fairer, per-department comparison',
          sql: `SELECT e.first_name, e.last_name, e.department_id, e.salary\nFROM employees e\nWHERE e.salary > (\n  SELECT AVG(salary) FROM employees e2 WHERE e2.department_id = e.department_id\n)\nORDER BY e.department_id;`,
          explanation: `This is a correlated subquery — it reruns per employee, comparing each one only against their
            own department's average. Compare the result to Step 2: some employees who looked "average" company-wide
            are actually above average within their own, lower-paying department, and vice versa.`,
        },
      ],
      takeaway: `Step 2 and Step 3 answer two genuinely different business questions with nearly identical SQL — the
        only change is whether the subquery is correlated to the outer row or not. That one-word difference (adding
        <code>WHERE e2.department_id = e.department_id</code>) is the entire gap between "average" and "fair
        average," which is exactly the kind of nuance a good analyst catches before shipping a report.`,
    },
    tips: [
      'A subquery that returns one value (scalar) can go anywhere a literal number or string would; a subquery returning a list of values needs IN, NOT IN, EXISTS, or NOT EXISTS.',
      'NOT IN silently returns zero rows for everything if its subquery result contains a NULL — prefer NOT EXISTS for "doesn\'t exist" checks unless you\'re certain the column can\'t be NULL.',
      "A correlated subquery re-runs once per outer row — that's what lets it compare each row to its own group instead of one fixed number.",
      'A subquery in FROM (a derived table) needs an alias (AS something) — that alias is how the outer query refers to it, exactly like a table name.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'Find employees who earn more than the overall average salary. Return first_name, last_name, salary.',
      hint: 'Put a scalar subquery — SELECT AVG(salary) FROM employees — on the right side of a > comparison in WHERE.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees);`,
      orderMatters: false,
      successTips: [
        'Correct — that\'s the simplest and most common subquery shape: a single computed value used directly in a comparison.',
      ],
      explanation: 'The subquery computes one number, the company-wide average salary, which the outer WHERE clause then compares every employee against.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Find all products priced above the average unit_price across all products. Return product_name, unit_price.',
      hint: 'Same pattern as the employee example, just on the products table.',
      tables: ['products'],
      referenceQuery: `SELECT product_name, unit_price FROM products WHERE unit_price > (SELECT AVG(unit_price) FROM products);`,
      orderMatters: false,
      successTips: [
        'Correct — once this pattern clicks, "above average" filters become a one-line subquery instead of a two-step manual process.',
      ],
      explanation: 'The subquery computes the average unit_price across every product; the outer query keeps only products priced above it.',
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: 'Find every customer who has placed at least one order, using a subquery (not a JOIN). Return customer_name.',
      hint: 'WHERE customer_id IN (SELECT customer_id FROM orders)',
      tables: ['customers', 'orders'],
      referenceQuery: `SELECT customer_name FROM customers WHERE customer_id IN (SELECT customer_id FROM orders);`,
      orderMatters: false,
      successTips: [
        'Correct — IN against a subquery checks membership in a dynamically computed list, exactly like IN against a hand-typed one.',
      ],
      explanation: 'The subquery returns every customer_id that appears anywhere in orders; IN keeps customers whose ID shows up in that list.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Find every customer who has NEVER placed an order, using NOT IN. Return customer_name.',
      hint: 'WHERE customer_id NOT IN (SELECT customer_id FROM orders) — safe here since orders.customer_id is never NULL.',
      tables: ['customers', 'orders'],
      referenceQuery: `SELECT customer_name FROM customers WHERE customer_id NOT IN (SELECT customer_id FROM orders);`,
      orderMatters: false,
      successTips: [
        "Correct — and notice this is a different technique reaching the exact same answer as the LEFT JOIN version from the JOINs topic. Multiple valid paths to one answer is normal in SQL.",
      ],
      explanation: 'The subquery lists every customer_id with at least one order; NOT IN keeps the customers whose ID never appears in that list.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Find every product that has never appeared in any order (never sold). Return product_name.',
      hint: 'WHERE product_id NOT IN (SELECT product_id FROM order_items)',
      tables: ['products', 'order_items'],
      referenceQuery: `SELECT product_name FROM products WHERE product_id NOT IN (SELECT product_id FROM order_items);`,
      orderMatters: false,
      successTips: [
        "Exactly — a genuinely useful real-world query: instantly surfaces dead inventory that isn't moving.",
      ],
      explanation: 'The subquery lists every product_id that has sold at least once; NOT IN isolates the product(s) that never appear there.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: "For each employee, check whether they earn more than their OWN department's average salary — not the company average. Return first_name, last_name, department_id, salary for employees who qualify.",
      hint: 'The subquery needs to reference the outer row\'s department_id to compute a per-department average — that\'s what makes it correlated.',
      tables: ['employees'],
      referenceQuery: `SELECT e.first_name, e.last_name, e.department_id, e.salary FROM employees e WHERE e.salary > (SELECT AVG(salary) FROM employees e2 WHERE e2.department_id = e.department_id);`,
      orderMatters: false,
      successTips: [
        "That's a correlated subquery, done right — it recomputes per row, giving each department its own fair comparison instead of one company-wide bar.",
      ],
      explanation: 'The inner subquery is correlated via e2.department_id = e.department_id, so it recalculates a fresh average for each employee\'s own department before comparing.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: "Using EXISTS, find every customer who has placed at least one 'Completed' order. Return customer_name.",
      hint: 'WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = \'Completed\')',
      tables: ['customers', 'orders'],
      referenceQuery: `SELECT c.customer_name FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'Completed');`,
      orderMatters: false,
      successTips: [
        'Correct — EXISTS just asks "does at least one matching row exist?" and stops looking the moment it finds one, which is often both clearer and safer than an equivalent IN.',
      ],
      explanation: "EXISTS is correlated (o.customer_id = c.customer_id) and only needs to find ONE matching Completed order per customer to include that customer in the result — the SELECT 1 inside is just a placeholder, its value is never used.",
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: 'Using a subquery in FROM, compute each order\'s total value (sum of quantity × unit_price from order_items), then keep only orders with a total above 300. Return order_id and order_total.',
      hint: 'Build the per-order totals in a subquery, alias it, then filter the outer query on order_total.',
      tables: ['order_items'],
      referenceQuery: `SELECT order_id, order_total FROM (SELECT order_id, SUM(quantity * unit_price) AS order_total FROM order_items GROUP BY order_id) AS order_totals WHERE order_total > 300;`,
      orderMatters: false,
      successTips: [
        "That's a derived table doing real work — computing an aggregate first, then filtering on the aggregate as if it were an ordinary column. This exact shape is everywhere in analyst reporting.",
      ],
      explanation: 'The inner query aggregates order_items into one total per order and is aliased order_totals; the outer query then filters that computed result on order_total > 300.',
    },
  ],
};
