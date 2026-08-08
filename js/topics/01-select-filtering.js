export default {
  id: 'select-filtering',
  title: 'SELECT & Filtering Basics',
  level: 'Beginner',
  summary: 'Pick the columns and rows you actually need.',
  tables: ['employees', 'products', 'customers', 'orders'],
  lesson: {
    intro: `In the real job, nobody hands a data analyst a clean, pre-filtered spreadsheet. Stakeholders send messages like
      <em>"can you pull the customers who haven't ordered recently"</em> or <em>"which reps are underpaid compared to their peers?"</em>
      — vague, human questions. Your job is to translate that fuzzy request into a precise question a database can answer,
      and that translation almost always comes down to two words: <code>SELECT</code> (which columns do I need to see) and
      <code>WHERE</code> (which rows actually qualify). Get the filter slightly wrong — an off-by-one date, a forgotten
      status, a typo in a country name — and you hand your manager the wrong answer with total confidence. So while this
      lesson looks like "the basics," treat it as the foundation everything else in this course sits on top of.`,
    sections: [
      {
        heading: '1. SELECT and FROM — picking your columns',
        body: `Think of a table like a giant spreadsheet sitting on a server. <code>SELECT</code> says which spreadsheet
          columns you want to see, and <code>FROM</code> says which table to pull them from. <code>*</code> is shorthand
          for "every column" — handy while you're exploring a table for the first time, but a habit to break once you're
          writing real reports. Why? Three reasons: it pulls data you don't need (slower, especially on large tables),
          it hides your intent from anyone reading the query later, and it silently changes behavior if someone adds a
          column to the table next month. Naming your columns explicitly is the analyst equivalent of ordering exactly
          what you want off a menu instead of asking the kitchen to send out "everything."`,
        example: {
          sql: `SELECT first_name, last_name, job_title\nFROM employees;`,
          explanation: `We're asking for exactly 3 columns from the <code>employees</code> table. SQL reads it almost like English:
            "select these columns, from this table." No filtering yet, so every employee row comes back — that's the next section's job.`,
        },
      },
      {
        heading: '2. WHERE — filtering rows',
        body: `<code>SELECT</code> chooses columns; <code>WHERE</code> chooses rows. Conceptually, SQL evaluates your
          condition against <em>every single row</em> in the table, one at a time, and only keeps the rows where the
          condition comes out <code>true</code>. The comparison operators are exactly what you'd expect from math class:
          <code>=</code>, <code>&lt;&gt;</code> (not equal), <code>&gt;</code>, <code>&lt;</code>, <code>&gt;=</code>, <code>&lt;=</code>.
          <br><br>
          Here's a gotcha that catches even experienced analysts: SQL doesn't have just true/false, it has a third state —
          <strong>unknown</strong> — for anything compared against <code>NULL</code> (a missing value). <code>salary &lt;&gt; NULL</code>
          is never true, ever, no matter what salary is, because "is 90000 different from missing data?" isn't a
          yes/no question SQL is willing to answer with a guess. If a report is quietly dropping rows you expected to
          see, a hidden NULL in your filter column is the first thing to suspect.`,
        example: {
          sql: `SELECT first_name, last_name, salary\nFROM employees\nWHERE salary > 90000;`,
          explanation: `SQL checks the <code>salary</code> condition for every row and only keeps the ones where it's <code>true</code>.
            Order matters syntactically: <code>WHERE</code> always comes after <code>FROM</code> in how you type it,
            even though the database actually evaluates the filter before it worries about your SELECT list.`,
        },
      },
      {
        heading: '3. Combining conditions — AND, OR, NOT',
        body: `Real questions usually need more than one condition. <code>AND</code> requires both sides to be true,
          <code>OR</code> requires at least one side, and <code>NOT</code> flips a condition. The part that trips people
          up: <code>AND</code> binds tighter than <code>OR</code>, the same way multiplication binds tighter than
          addition in math. So <code>department_id = 1 AND salary &gt; 50000 OR department_id = 3</code> doesn't mean
          "department 1 or 3, all earning over 50k" — it actually means "(department 1 AND over 50k) OR (department 3,
          any salary at all)," which silently includes every single department-3 employee regardless of pay. This is a
          real bug that ships to real dashboards. The fix is always the same: when you mix <code>AND</code> and
          <code>OR</code>, wrap your intent in parentheses explicitly — <code>(department_id = 1 OR department_id = 3) AND salary &gt; 50000</code>
          — so the query says what you actually meant, not what operator precedence happens to produce.`,
        example: {
          sql: `SELECT first_name, last_name, department_id, salary\nFROM employees\nWHERE department_id = 3 AND salary > 100000;`,
          explanation: `Only rows where <em>both</em> conditions are true survive: department 3 (Engineering) <em>and</em> a salary above 100k.`,
        },
      },
      {
        heading: '4. BETWEEN, IN, LIKE, IS NULL — the filters analysts use daily',
        body: `Four filters do most of the heavy lifting in real analyst work:<br>
          <code>BETWEEN a AND b</code> — inside a range (inclusive of both ends)<br>
          <code>IN (v1, v2, ...)</code> — matches any value in a list (cleaner than a pile of ORs)<br>
          <code>LIKE '%text%'</code> — pattern match on text (<code>%</code> = any characters, <code>_</code> = exactly one character)<br>
          <code>IS NULL</code> / <code>IS NOT NULL</code> — checks for missing data (never write <code>= NULL</code>, it silently
          matches nothing — see the gotcha above)
          <br><br>
          A subtlety worth knowing: <code>LIKE</code> pattern matching is about the shape of the text, not an exact
          match, so <code>LIKE '%bank%'</code> would match "Riverbank Traders" and "Bankwell Co." equally — great for
          "find anything containing this word," risky if you actually needed an exact name and got extra rows back
          without noticing.`,
        example: {
          sql: `SELECT customer_name, country\nFROM customers\nWHERE country IN ('USA', 'Canada')\n  AND customer_name LIKE '%Trad%';`,
          explanation: `<code>IN</code> replaces <code>country = 'USA' OR country = 'Canada'</code>. <code>LIKE '%Trad%'</code>
            matches any name containing "Trad" anywhere in the string — here it catches "Maple Leaf Traders."`,
        },
      },
      {
        heading: '5. ORDER BY and LIMIT — sorting and capping results',
        body: `<code>ORDER BY column</code> sorts your results (<code>ASC</code> ascending is the default, <code>DESC</code>
          for descending), and you can sort by more than one column — <code>ORDER BY department_id, salary DESC</code>
          groups by department first, then sorts salary highest-to-lowest within each department. <code>LIMIT n</code>
          caps how many rows come back, essential for "top 5" style business questions.
          <br><br>
          One rule to internalize now: <strong>never trust <code>LIMIT</code> without <code>ORDER BY</code></strong>.
          Without a sort, "the first 5 rows" is whatever order the database happens to store them in internally — it
          can silently change between runs. If a stakeholder asked for the "top 5," an unordered <code>LIMIT 5</code>
          isn't top anything; it's arbitrary, and you won't be able to explain why those specific 5 rows showed up.`,
        example: {
          sql: `SELECT product_name, unit_price\nFROM products\nORDER BY unit_price DESC\nLIMIT 3;`,
          explanation: `Sorts every product from most to least expensive, then keeps only the top 3 rows. This exact pattern
            — <code>ORDER BY ... DESC LIMIT n</code> — is how you answer almost any "top N" business question.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the performance-review pull',
      narrative: `You're the data analyst at <strong>NorthStar Retail Co.</strong> Your manager messages you on a Monday
        morning: <em>"Hey — I'm doing performance reviews this week. Can you pull the Sales Reps who might be underpaid
        so I know who to flag for a raise conversation? Ideally people we hired a while ago who are still on entry-level pay."</em>
        <br><br>
        That's not a SQL query — it's a business question with fuzzy edges. Real analyst work is turning it into one,
        <em>one decision at a time</em>. Here's how you'd actually build this up at your desk, step by step, rather than
        trying to write the perfect query on the first try.`,
      steps: [
        {
          label: 'Step 1 — explore the table first',
          sql: `SELECT * FROM employees;`,
          explanation: `Before filtering anything, look at what you're working with. <code>SELECT *</code> is fine here —
            this is throwaway exploration, not a report. You can see there's a <code>job_title</code> column ('Sales Rep',
            'Sales Manager', etc.), a <code>salary</code> column, and a <code>hire_date</code>. That's everything you need.`,
        },
        {
          label: 'Step 2 — narrow to the columns your manager actually needs',
          sql: `SELECT first_name, last_name, job_title, hire_date, salary\nFROM employees;`,
          explanation: `Now that you know the shape of the data, drop the columns nobody asked for (department_id, manager_id)
            and keep only what belongs in the final answer.`,
        },
        {
          label: 'Step 3 — apply the first filter: only Sales Reps',
          sql: `SELECT first_name, last_name, job_title, hire_date, salary\nFROM employees\nWHERE job_title = 'Sales Rep';`,
          explanation: `"Sales Reps" is a concrete, filterable condition — <code>job_title = 'Sales Rep'</code>. Notice this
            already excludes 'Sales Manager', which is correct: your manager is asking about individual contributors, not managers.`,
        },
        {
          label: 'Step 4 — add "underpaid": define it with a number',
          sql: `SELECT first_name, last_name, job_title, hire_date, salary\nFROM employees\nWHERE job_title = 'Sales Rep'\n  AND salary < 65000;`,
          explanation: `"Underpaid" isn't a column in the database — you have to turn it into a threshold. Here we're treating
            anything under $65,000 as entry-level pay for this role. This is a real judgment call analysts make constantly;
            when the definition is ambiguous, pick a reasonable number and say so when you hand off the report.`,
        },
        {
          label: 'Step 5 — sort so the longest-tenured people surface first',
          sql: `SELECT first_name, last_name, job_title, hire_date, salary\nFROM employees\nWHERE job_title = 'Sales Rep'\n  AND salary < 65000\nORDER BY hire_date ASC;`,
          explanation: `"People we hired a while ago" means oldest hire_date first, so <code>ORDER BY hire_date ASC</code>
            (the default direction, written out for clarity) puts the longest-tenured underpaid reps at the very top —
            exactly who your manager should look at first.`,
        },
      ],
      takeaway: `Notice what happened: you never tried to write one perfect query from scratch. You explored, narrowed,
        filtered one condition at a time, and sorted last — checking the results after every step. That's the actual
        day-to-day workflow of a data analyst, and it's a far more reliable habit than trying to hold the whole query
        in your head before typing a single line.`,
    },
    tips: [
      'Clause order is fixed: SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY → LIMIT. You can\'t reorder them, even though SQL *evaluates* FROM/WHERE before SELECT.',
      'Text and dates need quotes (\'USA\', \'2023-01-01\'); numbers don\'t.',
      '`SELECT *` is fine for exploring a table, but in real analyst work name your columns explicitly — it\'s faster and self-documenting.',
      'If rows you expected are mysteriously missing, check for NULLs in your filter column before you assume your logic is wrong — `<> value` and `= value` both silently skip NULLs.',
      'Build queries the way you saw in the scenario above: explore with SELECT *, narrow your columns, add one WHERE condition at a time, sort last. Debugging one small step is much easier than debugging one giant query.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'Get the first name, last name, and hire date of every employee in department 3 (Engineering).',
      hint: 'You only need one condition in WHERE: department_id = 3.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, hire_date FROM employees WHERE department_id = 3;`,
      orderMatters: false,
      successTips: [
        'Nice! Next level up: try filtering on two conditions at once with AND, like department AND hire year.',
        'Well done. Remember `WHERE department_id = 3` is doing all the work here — SELECT just decides which columns to show.',
      ],
      explanation: 'The engineering department has department_id = 3, so `WHERE department_id = 3` keeps only those rows.',
      commonMistakes: [
        {
          test: (u) => u.columns.some((c) => c.toLowerCase() === 'department_id'),
          message: 'You included department_id in your SELECT list, but the question only asked for first_name, last_name, and hire_date.',
        },
      ],
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Find every product priced strictly between $20 and $60 (inclusive). Return product_name and unit_price.',
      hint: 'BETWEEN 20 AND 60 is inclusive of both ends.',
      tables: ['products'],
      referenceQuery: `SELECT product_name, unit_price FROM products WHERE unit_price BETWEEN 20 AND 60;`,
      orderMatters: false,
      successTips: [
        'Exactly right. BETWEEN is inclusive on both ends — remember that, it trips people up in interviews.',
        'Correct! You could also write this as `unit_price >= 20 AND unit_price <= 60` — same result, BETWEEN is just cleaner.',
      ],
      explanation: '`unit_price BETWEEN 20 AND 60` keeps rows where the price is >= 20 AND <= 60.',
    },
    {
      id: 'q3',
      difficulty: 'easy',
      prompt: "List the customer_name and country for customers based in 'USA', 'Canada', or 'Brazil'.",
      hint: 'Use IN (...) instead of chaining three OR conditions.',
      tables: ['customers'],
      referenceQuery: `SELECT customer_name, country FROM customers WHERE country IN ('USA', 'Canada', 'Brazil');`,
      orderMatters: false,
      successTips: [
        'Great use of IN — much cleaner than three OR conditions strung together.',
        "Correct! IN is basically shorthand for country = 'USA' OR country = 'Canada' OR country = 'Brazil'.",
      ],
      explanation: "IN (...) matches the column against any value in the list, avoiding a long chain of OR conditions.",
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: "Find all orders with status 'Pending' or 'Cancelled', showing order_id, order_date, and status, most recent first.",
      hint: 'You need WHERE ... IN (or OR), plus ORDER BY order_date DESC.',
      tables: ['orders'],
      referenceQuery: `SELECT order_id, order_date, status FROM orders WHERE status IN ('Pending', 'Cancelled') ORDER BY order_date DESC;`,
      orderMatters: true,
      successTips: [
        "Correct, and correctly ordered! DESC is the key word for 'most recent first' when sorting dates.",
      ],
      explanation: 'Filter first with WHERE status IN (...), then ORDER BY order_date DESC puts the newest dates on top.',
      commonMistakes: [
        {
          test: (u, r) => rowsSameSetDifferentOrder(u, r),
          message: 'Your filtering is correct, but the question asked for most-recent-first — add ORDER BY order_date DESC.',
        },
      ],
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: "Find the 3 highest-paid employees. Return first_name, last_name, and salary, highest salary first.",
      hint: 'ORDER BY salary DESC, then LIMIT 3.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, salary FROM employees ORDER BY salary DESC LIMIT 3;`,
      orderMatters: true,
      successTips: [
        "That's the classic 'Top N' pattern — ORDER BY ... DESC LIMIT n. You'll use it constantly as an analyst.",
      ],
      explanation: 'ORDER BY salary DESC puts the highest salaries first; LIMIT 3 keeps only the top three rows.',
    },
    {
      id: 'q6',
      difficulty: 'medium',
      prompt: "Find employees who are EITHER in department 1 earning over $60,000, OR in department 3 earning over $100,000. Return first_name, last_name, department_id, salary.",
      hint: 'Mixing AND and OR needs parentheses around each department+salary pair, or you\'ll get the wrong rows — see lesson section 3.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, department_id, salary FROM employees WHERE (department_id = 1 AND salary > 60000) OR (department_id = 3 AND salary > 100000);`,
      orderMatters: false,
      successTips: [
        "Correct — and notice you needed parentheses. Without them, AND's higher precedence would have quietly changed which rows qualify.",
      ],
      explanation: 'Each department+salary pair must be evaluated together, so each gets its own parentheses: (dept 1 AND >60k) OR (dept 3 AND >100k).',
      commonMistakes: [
        {
          test: (u, r) => r.ok && u.rows.length > r.rows.length,
          message: "You got more rows than expected — this is the classic AND/OR precedence trap. Without parentheses, `department_id = 1 AND salary > 60000 OR department_id = 3 AND salary > 100000` doesn't group the way it reads; wrap each department+salary pair in its own parentheses.",
        },
      ],
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: 'Find every employee who has no manager assigned (the top of the org chart). Return first_name, last_name, job_title.',
      hint: 'Missing data needs IS NULL, never = NULL — comparing to NULL with = always fails silently.',
      tables: ['employees'],
      referenceQuery: `SELECT first_name, last_name, job_title FROM employees WHERE manager_id IS NULL;`,
      orderMatters: false,
      successTips: [
        'Exactly — IS NULL is the only correct way to test for missing data. `= NULL` compiles fine but matches nothing, ever.',
      ],
      explanation: 'manager_id IS NULL finds rows with no manager. Writing `manager_id = NULL` would silently return zero rows instead, since NULL can never equal anything, including itself.',
      commonMistakes: [
        {
          test: (u, r) => r.ok && u.rows.length === 0 && r.rows.length > 0,
          message: "You got zero rows back — a strong sign you wrote `manager_id = NULL`. Comparisons with `=` against NULL never evaluate to true; you need `manager_id IS NULL` instead.",
        },
      ],
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "Find customers NOT based in the USA whose customer_name does not contain 'Trad' (use NOT LIKE), sorted alphabetically by customer_name.",
      hint: 'Combine <> (or NOT) for the country, NOT LIKE for the name pattern, and ORDER BY customer_name.',
      tables: ['customers'],
      referenceQuery: `SELECT customer_name, country FROM customers WHERE country <> 'USA' AND customer_name NOT LIKE '%Trad%' ORDER BY customer_name;`,
      orderMatters: true,
      successTips: [
        'Correct — NOT LIKE is just LIKE with the match inverted, and it composes with other conditions exactly like any other filter.',
      ],
      explanation: "country <> 'USA' excludes US customers, NOT LIKE '%Trad%' excludes any name containing 'Trad', and ORDER BY customer_name sorts what's left alphabetically.",
    },
  ],
};

// Helper used by a commonMistake check above — same-set-different-order detector.
function rowsSameSetDifferentOrder(userResult, refResult) {
  if (!refResult.ok) return false;
  if (userResult.rows.length !== refResult.rows.length) return false;
  const norm = (rows) => rows.map((r) => JSON.stringify(r)).sort();
  const a = norm(userResult.rows);
  const b = norm(refResult.rows);
  const sameSet = a.every((v, i) => v === b[i]);
  const sameOrder = userResult.rows.every((r, i) => JSON.stringify(r) === JSON.stringify(refResult.rows[i]));
  return sameSet && !sameOrder;
}
