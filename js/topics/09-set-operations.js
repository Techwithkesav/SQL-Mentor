export default {
  id: 'set-operations',
  title: 'Set Operations',
  level: 'Advanced',
  summary: 'Combine, intersect, or subtract entire query results — treat your queries like sets, not just row filters.',
  tables: ['employees', 'departments', 'customers', 'orders', 'order_items'],
  lesson: {
    intro: `Every filter you've written so far has combined conditions with <code>AND</code> / <code>OR</code> inside a
      single query. Set operations work at a different level entirely: they combine the <em>results</em> of two whole,
      separate queries — as if each query produced a list, and you're now doing list math on top of them. This
      matters most when a question is naturally phrased as "people in list A, OR people in list B" where A and B come
      from meaningfully different logic (not just two conditions on the same table) — building a mailing list from two
      criteria, or finding customers who satisfy two very different checks at once. SQL gives you three operators for
      this: <code>UNION</code> (combine), <code>INTERSECT</code> (overlap), and <code>EXCEPT</code> (subtract).`,
    sections: [
      {
        heading: '1. UNION — combining two result sets, deduplicated',
        body: `<code>UNION</code> stacks the results of two <code>SELECT</code> queries into one list and automatically
          removes exact duplicate rows — even if the same row came from both queries. This is genuinely useful when a
          business question is an "either/or": customers matching criteria A, or customers matching criteria B, listed
          once each even if someone matches both.`,
        example: {
          sql: `SELECT department_id FROM employees WHERE salary > 100000\nUNION\nSELECT department_id FROM departments WHERE location = 'Chicago';`,
          explanation: `The first query finds departments with at least one employee earning over $100k; the second
            finds departments located in Chicago. UNION combines both lists into one, and any department_id satisfying
            BOTH conditions still appears only once — that's the dedup behavior in action.`,
        },
      },
      {
        heading: '2. UNION ALL — the same combination, but keeping every row',
        body: `<code>UNION ALL</code> does the identical combination but skips the deduplication step, so duplicate
          rows are kept. Two consequences: the row count can genuinely differ from <code>UNION</code> when the two
          queries overlap, and <code>UNION ALL</code> is cheaper to run, since the database doesn't have to scan for
          and remove duplicates. If you already know your two queries can't produce overlapping rows, always prefer
          <code>UNION ALL</code> — there's no reason to pay for a dedup pass you don't need.`,
        example: {
          sql: `SELECT department_id FROM employees WHERE salary > 100000\nUNION ALL\nSELECT department_id FROM departments WHERE location = 'Chicago';`,
          explanation: `Same two queries as before, but now any department satisfying both conditions shows up TWICE —
            compare the row count here to the UNION version above and you'll see the difference directly.`,
        },
      },
      {
        heading: '3. The one hard rule: columns must line up',
        body: `Every query combined with a set operation must return the <strong>same number of columns</strong>, in
          compatible types, in the same order. The column <em>names</em> in the final result come from the first
          query — SQL doesn't check that your second query's column is even conceptually the same thing, only that the
          position and type line up. Combining a list of names with a list of prices would run without error and
          produce nonsense — this is on you to get right, not something the database will catch.`,
        example: {
          sql: `SELECT customer_name AS name FROM customers WHERE country = 'USA'\nUNION\nSELECT customer_name AS name FROM customers WHERE country = 'Canada';`,
          explanation: `Both queries return exactly one column of the same type, so they combine cleanly. The output
            column is named "name" — taken from the FIRST query's alias, regardless of what the second query called it.`,
        },
      },
      {
        heading: '4. INTERSECT — only rows in BOTH result sets',
        body: `<code>INTERSECT</code> keeps only the rows that appear in <em>both</em> queries — the overlap. This is
          how you answer "who satisfies condition A AND condition B" when A and B come from genuinely different
          queries (not just two WHERE conditions you could AND together on one table).`,
        example: {
          sql: `SELECT customer_id FROM customers WHERE country = 'USA'\nINTERSECT\nSELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 2;`,
          explanation: `The first query lists USA customer_ids; the second lists customer_ids with 2+ orders (a
            GROUP BY/HAVING result). INTERSECT keeps only IDs appearing in both — USA customers who are ALSO repeat
            buyers, a genuinely different question than either query could answer alone.`,
        },
      },
      {
        heading: '5. EXCEPT — rows in the first query but not the second',
        body: `<code>EXCEPT</code> keeps rows from the first query that do <em>not</em> appear in the second — a
          subtraction. It's the set-based sibling of the <code>NOT IN</code> / <code>NOT EXISTS</code> patterns from
          the Subqueries topic, and often reads more clearly for "find the gap" questions, especially when what you're
          comparing already looks like two independent lists rather than a natural subquery.`,
        example: {
          sql: `SELECT product_id FROM products\nEXCEPT\nSELECT product_id FROM order_items;`,
          explanation: `Every product_id, minus every product_id that has ever appeared in an order. What's left is
            exactly the products that have never sold a single unit — dead inventory, surfaced in two lines of SQL.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: building the VIP outreach list',
      narrative: `Marketing at <strong>NorthStar Retail Co.</strong> is planning a loyalty campaign and hands you
        three separate criteria for "VIP": customers who've spent over $300 total, customers with 3 or more orders,
        and — as a stretch goal — customers based in the USA (a regional promo running alongside it). They want ONE
        deduplicated list for the broad outreach email, and a SEPARATE, smaller list of customers who qualify on
        <em>multiple</em> criteria at once, for a more personal phone follow-up.`,
      steps: [
        {
          label: 'Step 1 — define "big spender" and "frequent orderer" as their own queries',
          sql: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n),\nbig_spenders AS (\n  SELECT customer_id FROM customer_spend WHERE total_spent > 300\n),\nfrequent_orderers AS (\n  SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3\n)\nSELECT * FROM big_spenders;`,
          explanation: `Before combining anything, each criterion is built as its own clean, independently-checkable CTE
            — exactly the CTE habit from two topics ago, now setting up the set operations that follow.`,
        },
        {
          label: 'Step 2 — the broad outreach list: anyone matching ANY criterion',
          sql: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n),\nbig_spenders AS (SELECT customer_id FROM customer_spend WHERE total_spent > 300),\nfrequent_orderers AS (SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3)\nSELECT customer_id FROM big_spenders\nUNION\nSELECT customer_id FROM frequent_orderers;`,
          explanation: `UNION combines the two lists and automatically removes anyone who'd otherwise show up twice for
            matching both criteria — exactly the deduplicated broad list marketing asked for.`,
        },
        {
          label: 'Step 3 — the priority list: customers matching BOTH criteria',
          sql: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n),\nbig_spenders AS (SELECT customer_id FROM customer_spend WHERE total_spent > 300),\nfrequent_orderers AS (SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3)\nSELECT customer_id FROM big_spenders\nINTERSECT\nSELECT customer_id FROM frequent_orderers;`,
          explanation: `Same two CTEs, but INTERSECT instead of UNION — now only customers satisfying BOTH criteria
            survive. This is the small, high-confidence list worth a personal phone call instead of a mass email.`,
        },
      ],
      takeaway: `Notice the CTEs didn't change between Step 2 and Step 3 — only the operator between them did. That's
        the real power of thinking in sets: once "big spenders" and "frequent orderers" exist as clean, independent
        queries, UNION, INTERSECT, and EXCEPT let you ask combine, overlap, or subtract questions about them without
        rewriting any of the underlying logic.`,
    },
    tips: [
      'UNION removes duplicate rows across both queries; UNION ALL keeps everything. Default to UNION ALL whenever you know the two queries can\'t overlap — it\'s cheaper and the result is identical.',
      'Every query in a set operation needs the same number of columns, in compatible types, in the same order — SQL checks the shape, not whether the columns mean the same thing.',
      'INTERSECT answers "in both"; EXCEPT answers "in the first but not the second." Both are often cleaner than an equivalent NOT IN / NOT EXISTS once you\'re combining two genuinely separate queries.',
      'Build each side of a set operation as its own CTE first and sanity-check it alone — exactly like any multi-step query — before combining them with UNION/INTERSECT/EXCEPT.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: "Combine department_ids that have at least one employee earning over $100,000 with department_ids located in 'Chicago', as one deduplicated list using UNION. Return department_id.",
      hint: 'Write each condition as its own SELECT department_id query, then combine with UNION.',
      tables: ['employees', 'departments'],
      referenceQuery: `SELECT department_id FROM employees WHERE salary > 100000 UNION SELECT department_id FROM departments WHERE location = 'Chicago';`,
      orderMatters: false,
      successTips: [
        'Correct — and notice any department satisfying both conditions still only appears once. That\'s UNION\'s automatic deduplication at work.',
      ],
      explanation: 'Two independent queries — high earners\' departments, and Chicago departments — are combined with UNION, which merges and deduplicates the results.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: "Repeat the previous combined list, but with UNION ALL instead of UNION — this time any department satisfying both conditions should appear twice. Return department_id.",
      hint: 'Exact same two queries, just change UNION to UNION ALL.',
      tables: ['employees', 'departments'],
      referenceQuery: `SELECT department_id FROM employees WHERE salary > 100000 UNION ALL SELECT department_id FROM departments WHERE location = 'Chicago';`,
      orderMatters: false,
      successTips: [
        'Correct — comparing this row count to the UNION version is the clearest way to actually see the deduplication difference for yourself.',
      ],
      explanation: 'UNION ALL keeps every row from both queries, including a department_id that legitimately satisfies both conditions and therefore appears in both source queries.',
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: "Find customer_id values for customers who are BOTH based in 'USA' AND have placed 2 or more orders, using INTERSECT (not AND).",
      hint: 'Write the USA filter as one SELECT customer_id query and the order-count check as another, then INTERSECT them.',
      tables: ['customers', 'orders'],
      referenceQuery: `SELECT customer_id FROM customers WHERE country = 'USA' INTERSECT SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 2;`,
      orderMatters: false,
      successTips: [
        "Correct — INTERSECT found the overlap between two genuinely different queries (a simple filter and a GROUP BY/HAVING result) that couldn't have been combined with a plain AND.",
      ],
      explanation: 'The first query lists USA customer_ids; the second lists customer_ids with 2+ orders; INTERSECT keeps only IDs present in both results.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: "Find employee_id values for employees who are NOT a manager to anyone else, using EXCEPT.",
      hint: 'Start from every employee_id, then subtract every employee_id that appears as someone else\'s manager_id.',
      tables: ['employees'],
      referenceQuery: `SELECT employee_id FROM employees EXCEPT SELECT manager_id FROM employees WHERE manager_id IS NOT NULL;`,
      orderMatters: false,
      successTips: [
        "Exactly — EXCEPT subtracted the 'is a manager' list from the full employee list, leaving only individual contributors. Notice this uses the same manager_id self-reference you'll dig into further in the Self-Joins topic.",
      ],
      explanation: 'The first query lists every employee_id; the second lists every employee_id that appears as a manager_id somewhere; EXCEPT removes the second list from the first.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Find every product_id that has NEVER appeared in an order, using EXCEPT.',
      hint: 'All products, minus every product_id that shows up in order_items.',
      tables: ['products', 'order_items'],
      referenceQuery: `SELECT product_id FROM products EXCEPT SELECT product_id FROM order_items;`,
      orderMatters: false,
      successTips: [
        'Correct — the same "never sold" answer as the NOT IN version from the Subqueries topic, reached with a set operation instead.',
      ],
      explanation: 'EXCEPT subtracts every product_id that appears in order_items from the full list of product_ids, leaving only products that have never sold.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: "Using a CTE for each order's total value (quantity × unit_price summed per order, joined up to customer), find customer_id values for 'big spenders' (total spent over 300) who are NOT based in the USA. Use EXCEPT.",
      hint: 'Build a big_spenders CTE (customer_id where total_spent > 300), then EXCEPT it against USA customer_ids.',
      tables: ['orders', 'order_items', 'customers'],
      referenceQuery: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n),\nbig_spenders AS (\n  SELECT customer_id FROM customer_spend WHERE total_spent > 300\n)\nSELECT customer_id FROM big_spenders\nEXCEPT\nSELECT customer_id FROM customers WHERE country = 'USA';`,
      orderMatters: false,
      successTips: [
        "That's a real multi-stage analysis: a CTE builds the 'big spender' definition, then EXCEPT filters out an entire region from it. This exact shape — define a segment, then exclude another — is common in targeting and exclusion-list work.",
      ],
      explanation: 'The CTE computes each customer\'s total spend and filters to big spenders; EXCEPT then removes any customer_id that also appears in the USA customer list, leaving big spenders based outside the USA.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: "Build a deduplicated VIP outreach list: customer_id values for customers who are big spenders (total spent over 300) OR frequent orderers (3+ orders) OR based in the USA. Use UNION across three queries.",
      hint: 'Define each criterion as its own SELECT customer_id query (a spend CTE is needed for the first one), then UNION all three.',
      tables: ['orders', 'order_items', 'customers'],
      referenceQuery: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n)\nSELECT customer_id FROM customer_spend WHERE total_spent > 300\nUNION\nSELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3\nUNION\nSELECT customer_id FROM customers WHERE country = 'USA';`,
      orderMatters: false,
      successTips: [
        'Correct — three independent criteria, combined into one clean deduplicated list with two UNIONs chained together. This is precisely how a real "anyone matching any of these segments" marketing list gets built.',
      ],
      explanation: 'Each UNION merges in one more criterion\'s customer_id list; any customer matching more than one criterion is still only counted once in the final result.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "Find the highest-priority VIP list: customer_id values for customers who are BOTH big spenders (total spent over 300) AND frequent orderers (3+ orders). Use INTERSECT.",
      hint: 'Same two criteria as the outreach list, but INTERSECT instead of UNION — you want the overlap, not the combination.',
      tables: ['orders', 'order_items'],
      referenceQuery: `WITH customer_spend AS (\n  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spent\n  FROM orders o JOIN order_items oi ON o.order_id = oi.order_id\n  GROUP BY o.customer_id\n)\nSELECT customer_id FROM customer_spend WHERE total_spent > 300\nINTERSECT\nSELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3;`,
      orderMatters: false,
      successTips: [
        "Correct — swapping UNION for INTERSECT on the exact same two criteria turned a broad marketing list into a small, high-confidence priority segment. That single-operator swap is the whole idea behind this topic.",
      ],
      explanation: 'The same two customer_id queries from the outreach list are combined with INTERSECT instead of UNION, keeping only customers who satisfy both the spend and frequency thresholds at once.',
    },
  ],
};
