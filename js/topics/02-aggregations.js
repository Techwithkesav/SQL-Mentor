export default {
  id: 'aggregations',
  title: 'Aggregations & Grouping',
  level: 'Beginner → Intermediate',
  summary: 'Turn hundreds of rows into the summary numbers stakeholders actually ask for.',
  tables: ['orders', 'employees', 'products', 'order_items'],
  lesson: {
    intro: `Nobody in a leadership meeting asks "can you show me every row in the orders table." They ask "how many
      orders did we close this month," "what's our average deal size," "which department is spending the most on
      salaries." Those are all the same shape of question: take a pile of individual rows and collapse them into one
      meaningful number — or one number <em>per category</em>. That collapsing operation is what aggregation does, and
      it is arguably the single most-used skill in analyst SQL. If SELECT/WHERE was about finding the right rows,
      GROUP BY is about summarizing them into something a human can act on in five seconds.`,
    sections: [
      {
        heading: '1. The five core aggregate functions',
        body: `<code>COUNT(*)</code> — how many rows<br>
          <code>SUM(column)</code> — total of a numeric column<br>
          <code>AVG(column)</code> — average of a numeric column<br>
          <code>MIN(column)</code> / <code>MAX(column)</code> — smallest / largest value<br>
          On their own (no <code>GROUP BY</code>), these collapse the <em>entire table</em> into a single row — useful
          for a quick "what's our overall number" sanity check before you slice anything by category.
          <br><br>
          A distinction worth knowing cold: <code>COUNT(*)</code> counts every row, full stop, including rows with
          missing data. <code>COUNT(column_name)</code> counts only the rows where that specific column is <em>not</em>
          NULL. On messy real-world data these two numbers can differ, and that gap is itself useful information —
          if <code>COUNT(*)</code> is 500 but <code>COUNT(email)</code> is 420, you just learned 80 customers have no
          email on file, which is exactly the kind of thing a data-quality audit is looking for.`,
        example: {
          sql: `SELECT COUNT(*) AS total_orders, AVG(quantity) AS avg_qty\nFROM order_items;`,
          explanation: `<code>COUNT(*)</code> counts every row in order_items. <code>AVG(quantity)</code> averages the quantity column
            across all of them. <code>AS</code> just renames the output column so it reads clearly.`,
        },
      },
      {
        heading: '2. GROUP BY — one summary row per category',
        body: `<code>GROUP BY column</code> splits the table into buckets — one bucket per distinct value of that column
          — then applies your aggregate function <em>within each bucket separately</em>. This is the step that turns
          "what's the total?" into "what's the total, broken out by department / status / category / month?" — which
          is almost always the more useful question in practice.
          <br><br>
          The rule to memorize: every column in your <code>SELECT</code> list that isn't wrapped in an aggregate
          function <em>must</em> appear in <code>GROUP BY</code>. SQLite is lenient and will let you break this rule
          silently, picking an arbitrary row's value — but Postgres and MySQL (in strict mode) will flat-out reject the
          query. Building the habit now saves you a confusing bug later when you move to a "real" production database.`,
        example: {
          sql: `SELECT status, COUNT(*) AS order_count\nFROM orders\nGROUP BY status;`,
          explanation: `SQL buckets every order by its <code>status</code> value ('Completed', 'Pending', etc.), then counts
            how many rows fall into each bucket. One output row per distinct status.`,
        },
      },
      {
        heading: '3. HAVING — filtering the groups themselves',
        body: `Here's the part that trips almost everyone up at first: <code>WHERE</code> filters <em>individual rows</em>
          <strong>before</strong> grouping happens. <code>HAVING</code> filters <em>the finished groups</em>
          <strong>after</strong> aggregation is done. If your condition needs to look at an aggregate result — "groups
          with a count over 3," "categories averaging more than $50" — that condition physically cannot go in
          <code>WHERE</code>, because at the point <code>WHERE</code> runs, the aggregate hasn't been computed yet.
          SQL will throw an error like "misuse of aggregate function" if you try. This single rule — <em>row-level
          condition → WHERE, group-level condition → HAVING</em> — resolves 90% of the confusion people have with
          GROUP BY.`,
        example: {
          sql: `SELECT customer_id, COUNT(*) AS order_count\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 2;`,
          explanation: `First every order is grouped by customer_id and counted. Only <em>after</em> that, HAVING keeps
            just the customers whose group had 2 or more orders.`,
        },
      },
      {
        heading: '4. Putting it together with ORDER BY',
        body: `You can sort by an aggregate result too — extremely common for "who are our top customers by spend" or
          "which category sells the most" type questions, where the whole point of the report is the ranking, not just
          the raw numbers. Clause order stays fixed no matter how many pieces you're combining:
          <code>WHERE → GROUP BY → HAVING → ORDER BY → LIMIT</code>. Read a query with all five clauses top to bottom
          and you're literally reading the order operations happen in — filter rows, bucket them, filter buckets, sort
          buckets, cut down to the top N.`,
        example: {
          sql: `SELECT product_id, SUM(quantity) AS total_sold\nFROM order_items\nGROUP BY product_id\nORDER BY total_sold DESC\nLIMIT 5;`,
          explanation: `Groups every line item by product, sums the quantity sold per product, sorts highest-selling first,
            and keeps the top 5 — a classic "best sellers" report. Note it only has product_id, not a product name yet —
            we'll fix that with JOINs in the very next topic.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the Monday standup pulse-check',
      narrative: `It's Monday morning at <strong>NorthStar Retail Co.</strong> and the VP of Sales pings you before the
        team standup: <em>"Before I walk in there — give me a 2-minute pulse. How are our orders trending status-wise
        (are we losing a lot to cancellations?), and while you're at it, what's actually selling? I want a couple of
        numbers I can say out loud in the meeting."</em>
        <br><br>
        No dashboard exists for this yet — it's on you, right now, with SQL. Let's build the answer.`,
      steps: [
        {
          label: 'Step 1 — how healthy is the order pipeline?',
          sql: `SELECT status, COUNT(*) AS order_count\nFROM orders\nGROUP BY status\nORDER BY order_count DESC;`,
          explanation: `One glance at this and you can say something concrete in standup: "most orders complete
            successfully, a handful are pending, and cancellations/refunds are a small minority." That's exactly the
            kind of sentence a VP wants — a number-backed, one-breath summary, not a spreadsheet dump.`,
        },
        {
          label: 'Step 2 — which products are actually moving?',
          sql: `SELECT product_id, SUM(quantity) AS total_units_sold\nFROM order_items\nGROUP BY product_id\nORDER BY total_units_sold DESC\nLIMIT 5;`,
          explanation: `This answers "what's selling" in terms of raw volume. It's genuinely useful — but notice you can
            only report "product 5 is our top seller," not its actual name. That's a real limitation of aggregation
            alone: order_items only stores product_id, not product_name. You'd have to keep a mental lookup table, which
            doesn't scale. Hold that frustration — it's exactly what the JOINs topic solves next.`,
        },
        {
          label: 'Step 3 — flag anything that needs attention',
          sql: `SELECT customer_id, COUNT(*) AS order_count\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 3\nORDER BY order_count DESC;`,
          explanation: `As a bonus for the standup, HAVING lets you surface your most frequent repeat customers in one
            query — useful context if the VP asks "who are our power users?" on the spot.`,
        },
      ],
      takeaway: `In under three queries you turned two raw transactional tables into standup-ready talking points — no
        spreadsheet, no dashboard tool, just GROUP BY doing the collapsing for you. Notice the natural next question
        that came up on its own: "what's this product's actual name?" That's not a coincidence — it's exactly the gap
        JOINs exist to close, which is where this course goes next.`,
    },
    tips: [
      'WHERE filters rows before grouping; HAVING filters groups after aggregation. If you need COUNT()/SUM()/AVG() in your condition, it must be HAVING.',
      'Every non-aggregated column in SELECT must appear in GROUP BY, or SQLite will let it slide but most databases (Postgres, MySQL strict mode) will error — get in the habit now.',
      'COUNT(*) counts rows including NULLs; COUNT(column_name) skips NULLs in that column. They can give different answers on messy data — and that gap itself is often a useful signal.',
      'If a "top N by category" report only shows you IDs instead of names, that\'s a sign you need to JOIN to a lookup table next, not that your aggregation is wrong.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'How many orders exist for each status? Return status and a count, named order_count.',
      hint: 'GROUP BY status, and COUNT(*) AS order_count.',
      tables: ['orders'],
      referenceQuery: `SELECT status, COUNT(*) AS order_count FROM orders GROUP BY status;`,
      orderMatters: false,
      successTips: [
        "Nailed it. This exact shape — GROUP BY a category, COUNT(*) — is the most common query an analyst writes.",
      ],
      explanation: 'GROUP BY status buckets the orders table by status; COUNT(*) counts rows in each bucket.',
      commonMistakes: [
        {
          test: (u) => !u.columns.some((c) => c.toLowerCase().includes('count')) && u.rows.length > 0,
          message: "Make sure you're aliasing your count column as order_count (COUNT(*) AS order_count) so it's clearly labeled.",
        },
      ],
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'What is the total salary cost (SUM of salary) per department? Return department_id and total_salary.',
      hint: 'GROUP BY department_id, SUM(salary) AS total_salary.',
      tables: ['employees'],
      referenceQuery: `SELECT department_id, SUM(salary) AS total_salary FROM employees GROUP BY department_id;`,
      orderMatters: false,
      successTips: [
        'Correct — SUM inside a GROUP BY is exactly how "total cost per category" reports are built.',
      ],
      explanation: 'SUM(salary) adds up salaries within each department_id bucket created by GROUP BY.',
    },
    {
      id: 'q3',
      difficulty: 'easy',
      prompt: 'What is the average unit_price of products in each category? Return category and avg_price, rounded is not required.',
      hint: 'GROUP BY category, AVG(unit_price) AS avg_price.',
      tables: ['products'],
      referenceQuery: `SELECT category, AVG(unit_price) AS avg_price FROM products GROUP BY category;`,
      orderMatters: false,
      successTips: [
        'Correct! AVG() per category is exactly how you\'d spot which product category is priced highest on average.',
      ],
      explanation: 'AVG(unit_price) computes the mean price within each category bucket formed by GROUP BY.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Find customers who have placed 3 or more orders. Return customer_id and their order count as order_count.',
      hint: 'This condition uses COUNT(), so it belongs in HAVING, not WHERE.',
      tables: ['orders'],
      referenceQuery: `SELECT customer_id, COUNT(*) AS order_count FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3;`,
      orderMatters: false,
      successTips: [
        "Exactly — HAVING COUNT(*) >= 3 filters the groups after counting. Using WHERE here would have thrown an error.",
      ],
      explanation: 'You must GROUP BY customer_id and COUNT(*) first, then HAVING COUNT(*) >= 3 keeps only the frequent customers.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Find the top 3 products by total quantity sold across all order_items. Return product_id and total_qty, highest first.',
      hint: 'GROUP BY product_id, SUM(quantity), then ORDER BY ... DESC LIMIT 3.',
      tables: ['order_items'],
      referenceQuery: `SELECT product_id, SUM(quantity) AS total_qty FROM order_items GROUP BY product_id ORDER BY total_qty DESC LIMIT 3;`,
      orderMatters: true,
      successTips: [
        "That's a real best-sellers report: GROUP BY + SUM + ORDER BY DESC + LIMIT. You'll write this pattern constantly.",
      ],
      explanation: 'Group line items by product, sum quantity per product, sort descending, keep the top 3.',
    },
    {
      id: 'q6',
      difficulty: 'medium',
      prompt: 'Excluding department 6 (HR), find the average salary per department. Return department_id and avg_salary.',
      hint: 'The department exclusion is a row-level condition — it belongs in WHERE, filtering happens before GROUP BY.',
      tables: ['employees'],
      referenceQuery: `SELECT department_id, AVG(salary) AS avg_salary FROM employees WHERE department_id <> 6 GROUP BY department_id;`,
      orderMatters: false,
      successTips: [
        'Correct — WHERE trimmed the rows first, then GROUP BY bucketed and averaged what was left. That ordering is exactly how the database actually executes it.',
      ],
      explanation: 'WHERE department_id <> 6 removes HR rows before grouping even happens, so department 6 never shows up in the output at all.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: 'Find every department whose average salary exceeds $80,000. Return department_id and avg_salary.',
      hint: 'The condition needs the aggregate result itself (AVG), so it must go in HAVING, not WHERE.',
      tables: ['employees'],
      referenceQuery: `SELECT department_id, AVG(salary) AS avg_salary FROM employees GROUP BY department_id HAVING AVG(salary) > 80000;`,
      orderMatters: false,
      successTips: [
        "Exactly — HAVING isn't just for COUNT(), it works with any aggregate. AVG(salary) > 80000 filters groups after the average is computed.",
      ],
      explanation: 'GROUP BY department_id computes one average per department; HAVING AVG(salary) > 80000 then keeps only the well-paid departments.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: 'Among orders that are NOT Cancelled, find every customer with 3 or more such orders. Return customer_id and order_count, highest count first.',
      hint: 'This needs all four pieces working together: WHERE to drop cancelled orders, GROUP BY to bucket by customer, HAVING to keep frequent ones, ORDER BY to rank them.',
      tables: ['orders'],
      referenceQuery: `SELECT customer_id, COUNT(*) AS order_count FROM orders WHERE status <> 'Cancelled' GROUP BY customer_id HAVING COUNT(*) >= 3 ORDER BY order_count DESC;`,
      orderMatters: true,
      successTips: [
        "That's the full pipeline in one query: WHERE → GROUP BY → HAVING → ORDER BY, each clause doing exactly the job it's built for. This is what a real analyst query looks like.",
      ],
      explanation: 'WHERE removes cancelled orders first, GROUP BY buckets what remains by customer, HAVING keeps only customers with 3+ orders left, and ORDER BY ranks them by count.',
    },
  ],
};
