export default {
  id: 'case-expressions',
  title: 'CASE Expressions',
  level: 'Intermediate',
  summary: 'Give SQL an if/else — turn raw numbers into the labels and buckets a business actually thinks in.',
  tables: ['employees', 'orders', 'products'],
  lesson: {
    intro: `Nobody in a business meeting thinks in raw salary numbers or unit prices — they think in "entry-level vs
      senior," "budget vs premium," "on-track vs at-risk." <code>CASE</code> is how you build that translation layer
      directly into a query: it's SQL's if/else, evaluated separately for every row, letting you turn a continuous
      number or a raw status code into the category label a stakeholder actually wants to see. It also unlocks one of
      the most powerful tricks in analyst SQL — conditional aggregation, which lets you build spreadsheet-style pivot
      tables (one row, several category columns) directly in a single query.`,
    sections: [
      {
        heading: '1. The basic shape: CASE WHEN ... THEN ... ELSE ... END',
        body: `<code>CASE</code> is evaluated once per row, checked top to bottom: the first <code>WHEN condition</code>
          that's true "wins" and its <code>THEN value</code> is used; if none match, <code>ELSE value</code> is used
          instead. The whole thing is just an expression — it slots into a <code>SELECT</code> list exactly like a
          column would.`,
        example: {
          sql: `SELECT first_name, last_name, job_title,\n  CASE\n    WHEN job_title LIKE '%Manager%' THEN 'Manager'\n    ELSE 'Individual Contributor'\n  END AS role_type\nFROM employees\nLIMIT 6;`,
          explanation: `For every row, SQL checks the WHEN condition. If job_title contains "Manager," role_type becomes
            'Manager'; otherwise it falls through to the ELSE branch, 'Individual Contributor'. Same query, same table,
            but now the output speaks in business terms instead of raw job titles.`,
        },
      },
      {
        heading: '2. Multiple branches — bucketing a continuous value',
        body: `You can stack as many <code>WHEN</code> branches as you need, and order matters: SQL stops at the first
          one that matches. This is exactly how you bucket a continuous number — salary, price, age, score — into
          readable bands. Write your conditions from most-specific (or a natural boundary order) so a row can't
          accidentally match the wrong branch first.`,
        example: {
          sql: `SELECT product_name, unit_price,\n  CASE\n    WHEN unit_price < 20 THEN 'Budget'\n    WHEN unit_price <= 100 THEN 'Mid'\n    ELSE 'Premium'\n  END AS price_tier\nFROM products\nLIMIT 6;`,
          explanation: `Each product's price is checked against the branches in order: under $20 is 'Budget', up to $100
            is 'Mid', anything left over falls to 'Premium' via ELSE. Notice the second condition only needs
            <code>&lt;= 100</code> — by the time SQL reaches it, anything under $20 has already been claimed by the first branch.`,
        },
      },
      {
        heading: '3. The ELSE gotcha — missing it returns NULL',
        body: `If you omit <code>ELSE</code> and no <code>WHEN</code> condition matches, the result is silently
          <code>NULL</code> — not an error, not a default, just a quiet gap in your output. This is sometimes exactly
          what you want (more on that in the next section), but if you're building a label for a report, forgetting
          <code>ELSE</code> means some rows will just show up blank with no explanation. Get in the habit of asking
          "what happens if none of my conditions match?" every time you write a CASE.`,
        example: {
          sql: `SELECT status, CASE WHEN status = 'Completed' THEN 'Fulfilled' END AS fulfillment_label\nFROM orders\nLIMIT 6;`,
          explanation: `Only 'Completed' orders get a label here — every other status (Pending, Cancelled, Refunded) falls
            through to an implicit NULL, since there's no ELSE. Scroll the results and you'll see exactly that gap.`,
        },
      },
      {
        heading: '4. Conditional aggregation — building a pivot table in one query',
        body: `Here's where CASE becomes genuinely powerful: put it <em>inside</em> an aggregate function.
          <code>SUM(CASE WHEN condition THEN 1 ELSE 0 END)</code> counts how many rows match a condition — but unlike
          <code>COUNT(*) ... GROUP BY status</code>, which gives you one row per status, this gives you one column per
          condition, all in a <em>single row</em>. That's the classic spreadsheet pivot-table shape, and it's exactly
          what most dashboard tools expect as input.`,
        example: {
          sql: `SELECT\n  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_count,\n  SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_count\nFROM orders;`,
          explanation: `For every row, each CASE checks one specific status and contributes 1 or 0. SUM() then adds those
            up — the net effect is two independent counts, side by side in one row, without any GROUP BY at all.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the compensation bands and the pivot request',
      narrative: `Two requests land in your inbox the same day at <strong>NorthStar Retail Co.</strong> HR says:
        <em>"For the compensation review, can you bucket everyone into pay bands — under 60k, 60-100k, over 100k? I
        don't want to eyeball a sorted salary list."</em> Separately, Sales asks: <em>"I want one number for completed
        orders and one number for everything else, side by side, so I can drop it straight into my slide — not a
        multi-row table I have to reformat."</em> Both requests are CASE, just used two different ways.`,
      steps: [
        {
          label: 'Step 1 — build the pay-band labels',
          sql: `SELECT first_name, last_name, salary,\n  CASE\n    WHEN salary < 60000 THEN 'Under 60k'\n    WHEN salary <= 100000 THEN '60k-100k'\n    ELSE 'Over 100k'\n  END AS salary_band\nFROM employees\nORDER BY salary DESC\nLIMIT 8;`,
          explanation: `Three WHEN branches turn a raw number into a band HR can scan instantly — no mental math needed
            while reading the report.`,
        },
        {
          label: 'Step 2 — count employees per band (turn it into a summary)',
          sql: `SELECT\n  CASE\n    WHEN salary < 60000 THEN 'Under 60k'\n    WHEN salary <= 100000 THEN '60k-100k'\n    ELSE 'Over 100k'\n  END AS salary_band,\n  COUNT(*) AS employee_count\nFROM employees\nGROUP BY salary_band;`,
          explanation: `The exact same CASE expression from Step 1 can be grouped on directly — SQL lets you GROUP BY a
            computed column, not just a raw one. Now HR gets a headcount per band instead of a per-employee list.`,
        },
        {
          label: 'Step 3 — the Sales pivot: two counts in one row',
          sql: `SELECT\n  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_count,\n  SUM(CASE WHEN status != 'Completed' THEN 1 ELSE 0 END) AS other_count\nFROM orders;`,
          explanation: `This is conditional aggregation instead of bucketing — no GROUP BY at all, just two independent
            SUM(CASE...) counts sitting side by side in a single row, exactly the "drop it in a slide" shape Sales asked for.`,
        },
      ],
      takeaway: `Same building block, two completely different jobs: CASE in a plain SELECT labels individual rows;
        CASE inside SUM()/COUNT() reshapes a whole table into a compact summary row. Once this clicks, you'll start
        seeing "pivot table" requests as just another SUM(CASE...) query instead of something you'd need a spreadsheet
        tool for.`,
    },
    tips: [
      "CASE checks branches top to bottom and stops at the first match — order your WHEN conditions deliberately, especially with overlapping ranges.",
      'Forgetting ELSE doesn\'t error, it silently produces NULL for any row that matches nothing — always ask "what falls through?"',
      'SUM(CASE WHEN condition THEN 1 ELSE 0 END) is the standard pattern for conditional counting — memorize this shape, you\'ll type it constantly.',
      'A CASE inside AVG() or SUM() that returns NULL for non-matching rows is often intentional: NULLs are automatically ignored by aggregate functions, which is exactly how you compute "average of only the matching rows" without a GROUP BY.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: "Label each employee as 'Manager' if their job_title contains 'Manager', otherwise 'Individual Contributor'. Return first_name, last_name, and the label as role_type.",
      hint: "CASE WHEN job_title LIKE '%Manager%' THEN 'Manager' ELSE 'Individual Contributor' END",
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, CASE WHEN job_title LIKE '%Manager%' THEN 'Manager' ELSE 'Individual Contributor' END AS role_type FROM employees;`,
      orderMatters: false,
      successTips: [
        "Correct — that's the most basic CASE shape: one condition, one THEN, one ELSE catching everything else.",
      ],
      explanation: "The WHEN condition checks for 'Manager' in job_title; anything that doesn't match falls through to the ELSE branch.",
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: "Label each order as 'Recent' if order_date is on or after '2023-04-01', otherwise 'Older'. Return order_id, order_date, and the label as recency.",
      hint: "CASE WHEN order_date >= '2023-04-01' THEN 'Recent' ELSE 'Older' END",
      tables: ['orders'],
      referenceQuery: `SELECT order_id, order_date, CASE WHEN order_date >= '2023-04-01' THEN 'Recent' ELSE 'Older' END AS recency FROM orders;`,
      orderMatters: false,
      successTips: [
        'Correct — date strings in YYYY-MM-DD format compare correctly with regular operators like >=, which is why this works without any date function.',
      ],
      explanation: "order_date >= '2023-04-01' is true for the newer half of the orders; everything else falls to ELSE 'Older'.",
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: "Bucket every employee's salary into a band: 'Under 60k' (below 60000), '60k-100k' (60000 to 100000), or 'Over 100k' (above 100000). Return first_name, last_name, salary, salary_band.",
      hint: 'Order your WHEN branches from lowest to highest so each one only needs to check one boundary.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, salary, CASE WHEN salary < 60000 THEN 'Under 60k' WHEN salary <= 100000 THEN '60k-100k' ELSE 'Over 100k' END AS salary_band FROM employees;`,
      orderMatters: false,
      successTips: [
        'Correct — three ordered branches turn a raw number into a band a stakeholder can scan instantly.',
      ],
      explanation: "Branches are checked top to bottom: under 60000 is caught first, up to 100000 next, and everything left over falls to ELSE 'Over 100k'.",
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: "Bucket every product into a price tier: 'Budget' (under $20), 'Mid' ($20 to $100), or 'Premium' (over $100). Return product_name, unit_price, price_tier.",
      hint: 'Same pattern as the salary band example — order matters.',
      tables: ['products'],
      referenceQuery: `SELECT product_name, unit_price, CASE WHEN unit_price < 20 THEN 'Budget' WHEN unit_price <= 100 THEN 'Mid' ELSE 'Premium' END AS price_tier FROM products;`,
      orderMatters: false,
      successTips: [
        'Correct — this is the exact CASE shape from the lesson, applied to a new column. Once the pattern clicks it transfers instantly.',
      ],
      explanation: "unit_price < 20 catches Budget items first, <= 100 catches Mid next, and ELSE handles anything left as Premium.",
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: "In a single row, show how many orders are 'Completed' versus how many are anything else. Return completed_count and other_count.",
      hint: 'SUM(CASE WHEN condition THEN 1 ELSE 0 END) — no GROUP BY needed for this one.',
      tables: ['orders'],
      referenceQuery: `SELECT SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_count, SUM(CASE WHEN status != 'Completed' THEN 1 ELSE 0 END) AS other_count FROM orders;`,
      orderMatters: false,
      successTips: [
        "Exactly right — that's conditional aggregation, the standard way to build a single-row pivot summary without touching GROUP BY.",
      ],
      explanation: 'Each CASE contributes 1 or 0 per row depending on the condition; SUM() adds those up into two independent counts in one row.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: "For each department_id, compute the average salary of ONLY employees whose job_title contains 'Manager'. Return department_id and avg_manager_salary.",
      hint: 'A CASE with no ELSE inside AVG() returns NULL for non-managers — and AVG() automatically ignores NULLs, which is exactly what you want here.',
      tables: ['employees'],
      referenceQuery: `SELECT department_id, AVG(CASE WHEN job_title LIKE '%Manager%' THEN salary END) AS avg_manager_salary FROM employees GROUP BY department_id;`,
      orderMatters: false,
      successTips: [
        "That's a subtle but powerful trick: a CASE with no ELSE deliberately returns NULL for rows you want AVG() to skip, letting you average just a subset without a separate WHERE-filtered query.",
      ],
      explanation: 'The CASE returns salary only for managers and NULL otherwise; AVG() ignores NULLs automatically, so the result is the average of managers only, computed per department by GROUP BY.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: "For every order_item, compute its line_total (quantity times unit_price) and flag it as 'High Value' if line_total is 100 or more, otherwise 'Standard'. Return order_item_id, line_total, value_flag.",
      hint: 'You can build the flag directly off the same expression: CASE WHEN quantity * unit_price >= 100 THEN ... — you don\'t need to compute line_total separately first.',
      tables: ['order_items'],
      referenceQuery: `SELECT order_item_id, quantity * unit_price AS line_total, CASE WHEN quantity * unit_price >= 100 THEN 'High Value' ELSE 'Standard' END AS value_flag FROM order_items;`,
      orderMatters: false,
      successTips: [
        'Correct — CASE conditions can use any expression, not just a raw column, which is what let you flag rows based on a computed value in the same query.',
      ],
      explanation: 'quantity * unit_price computes each line\'s total; the same expression is reused inside CASE to decide the value_flag label.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "For each product category, count how many products are 'Budget' (under $20), how many are 'Mid' ($20-$100), and how many are 'Premium' (over $100) — as three separate columns in one row per category. Return category, budget_count, mid_count, premium_count.",
      hint: 'Combine conditional aggregation (three SUM(CASE...) columns) with GROUP BY category — this is the pivot-table pattern applied per group.',
      tables: ['products'],
      referenceQuery: `SELECT category,\n  SUM(CASE WHEN unit_price < 20 THEN 1 ELSE 0 END) AS budget_count,\n  SUM(CASE WHEN unit_price >= 20 AND unit_price <= 100 THEN 1 ELSE 0 END) AS mid_count,\n  SUM(CASE WHEN unit_price > 100 THEN 1 ELSE 0 END) AS premium_count\nFROM products\nGROUP BY category;`,
      orderMatters: false,
      successTips: [
        "That's a genuine pivot table: one row per category, three condition-driven columns — exactly the report shape a merchandising team would ask for by name.",
      ],
      explanation: 'Three independent SUM(CASE...) expressions each count one price tier; GROUP BY category produces one row per category with all three counts side by side.',
    },
  ],
};
