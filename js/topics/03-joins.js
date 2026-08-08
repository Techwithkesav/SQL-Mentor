export default {
  id: 'joins',
  title: 'JOINs',
  level: 'Intermediate',
  summary: 'Combine data that lives in different tables — the skill that separates real analysts from spreadsheet users.',
  tables: ['orders', 'customers', 'employees', 'departments', 'order_items', 'products'],
  lesson: {
    intro: `Real databases deliberately split data across many tables instead of repeating everything in one giant
      spreadsheet. An order row doesn't store the customer's full name, country, and signup date directly — it just
      stores a <code>customer_id</code> number pointing at the customers table. This is called <strong>normalization</strong>,
      and it exists to avoid chaos: if a customer changes their name, you fix it in exactly one place instead of
      hunting down every order row that copied it. The tradeoff is that any interesting analyst question — "who bought
      what," "which department does this employee work in" — now requires stitching multiple tables back together.
      That stitching operation is called a <strong>JOIN</strong>, and it is the single most important intermediate SQL
      skill for a data analyst. You already felt the need for it in the last topic, when you could group order_items
      by product_id but had no way to show an actual product name — that's the exact gap JOINs close.`,
    sections: [
      {
        heading: '1. Primary keys, foreign keys, and why joins exist',
        body: `Look at <code>orders</code>: it has a <code>customer_id</code> column, but no customer name or country
          anywhere in the table. Those live in the <code>customers</code> table, matched by <code>customer_id</code>.
          This kind of column is called a <strong>foreign key</strong> — it "points at" the <strong>primary key</strong>
          of another table (customers.customer_id, which uniquely identifies one customer). A JOIN matches rows across
          two tables wherever these key columns are equal, essentially performing a giant, precise "lookup" for every
          row at once.`,
        example: {
          sql: `SELECT order_id, customer_id, order_date FROM orders LIMIT 3;`,
          explanation: `Notice orders only has the customer's ID number, not their name. To see the name, we need to join
            to the customers table — that's exactly what's next.`,
        },
      },
      {
        heading: '2. INNER JOIN — matching rows from both tables',
        body: `<code>INNER JOIN</code> combines rows from two tables wherever the join condition matches, and — this is
          the important part — <strong>silently drops any row that has no match on either side</strong>. Syntax:
          <code>FROM tableA INNER JOIN tableB ON tableA.key = tableB.key</code>. Plain <code>JOIN</code> (no word in
          front) means exactly the same thing as <code>INNER JOIN</code> — most people just write <code>JOIN</code>.
          <br><br>
          The word "silently" above is doing a lot of work: if you INNER JOIN orders to customers and one order has a
          typo'd or missing customer_id, that order simply vanishes from your results with zero warning. Your row count
          will look plausible and your query will run without error — you just won't notice the loss unless you go
          looking for it. Keep this in the back of your mind; it's exactly the failure mode LEFT JOIN exists to catch.`,
        example: {
          sql: `SELECT o.order_id, c.customer_name, o.order_date\nFROM orders o\nINNER JOIN customers c ON o.customer_id = c.customer_id\nLIMIT 5;`,
          explanation: `We alias orders as <code>o</code> and customers as <code>c</code> to keep column references short.
            The ON clause tells SQL exactly how to match rows: wherever o.customer_id equals c.customer_id. Now every
            order row is enriched with the real customer name.`,
        },
      },
      {
        heading: '3. LEFT JOIN — keep everything from the left table',
        body: `<code>LEFT JOIN</code> keeps <em>every</em> row from the left (first-named) table no matter what,
          even if there's no match in the right table — missing matches just come back as <code>NULL</code> instead of
          making the row disappear. This is the go-to tool for finding "what's missing" — customers who've never
          ordered, employees with no manager assigned, products that have never sold. An <code>INNER JOIN</code> could
          never answer any of these, because by definition it throws away exactly the rows you'd need to see.
          <br><br>
          The pattern to memorize: <code>LEFT JOIN ... WHERE right_table.key IS NULL</code>. Read it as "keep
          everything on the left, then show me only the ones that found nothing on the right" — a "find the gap" query.`,
        example: {
          sql: `SELECT c.customer_name, o.order_id\nFROM customers c\nLEFT JOIN orders o ON c.customer_id = o.customer_id\nWHERE o.order_id IS NULL;`,
          explanation: `Every customer is kept, matched orders attached where they exist. Rows where o.order_id is NULL
            are customers who have never placed a single order — a classic "find the gap" analyst question that
            INNER JOIN could never answer, because it would have silently dropped those customers.`,
        },
      },
      {
        heading: '4. Joining three or more tables',
        body: `Nothing stops you from chaining multiple JOINs — just keep adding <code>JOIN ... ON ...</code> clauses,
          one per table you need to bring in. Each join connects to whichever table already has the matching key
          available; you're building a chain of lookups, not doing anything fundamentally new.`,
        example: {
          sql: `SELECT o.order_id, p.product_name, oi.quantity\nFROM orders o\nJOIN order_items oi ON o.order_id = oi.order_id\nJOIN products p ON oi.product_id = p.product_id\nLIMIT 5;`,
          explanation: `orders connects to order_items via order_id, and order_items connects to products via product_id.
            Now we can see the actual product name and quantity for each order line — impossible from any single table alone,
            and exactly the "what's the product actually called" problem from the previous topic, solved.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: building the Quarterly Business Review dataset',
      narrative: `The Quarterly Business Review (QBR) is next week at <strong>NorthStar Retail Co.</strong>, and
        leadership wants one clean, readable table: for every completed order, who bought it, and what did they buy?
        Nobody in that room wants to see raw customer_id and product_id numbers — they want names they can read out loud.
        <br><br>
        This is also the direct payoff of the frustration from the aggregation scenario, where your top-sellers report
        could only show product IDs. Let's fix that properly this time by building the join up one table at a time.`,
      steps: [
        {
          label: 'Step 1 — start from orders alone and see the problem',
          sql: `SELECT order_id, customer_id, order_date, status\nFROM orders\nWHERE status = 'Completed'\nLIMIT 5;`,
          explanation: `This is technically correct but useless in a slide deck — nobody in the QBR knows who
            "customer_id 4" is. We need to bring in the actual customer name.`,
        },
        {
          label: 'Step 2 — JOIN to customers for a readable name',
          sql: `SELECT o.order_id, c.customer_name, c.country, o.order_date\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id\nWHERE o.status = 'Completed'\nLIMIT 5;`,
          explanation: `Now instead of a bare ID, every row shows a real customer name and country — the WHERE filter
            still applies to the orders side exactly like before, JOIN doesn't change how filtering works.`,
        },
        {
          label: 'Step 3 — bring in what was actually purchased',
          sql: `SELECT o.order_id, c.customer_name, o.order_date, p.product_name\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id\nJOIN order_items oi ON o.order_id = oi.order_id\nJOIN products p ON oi.product_id = p.product_id\nWHERE o.status = 'Completed'\nLIMIT 8;`,
          explanation: `Two more joins chain in order_items (which links an order to its line items) and products
            (which turns product_id into an actual name). This is a real 4-table join — exactly the kind of query that
            turns raw transactional data into something a VP can read at a glance in a QBR slide.`,
        },
      ],
      takeaway: `Compare this to Step 1: same underlying data, completely different usefulness. Every JOIN you added
        didn't change what the data <em>is</em> — it just made it <em>readable</em> by a human. That's the whole point
        of joins: the raw, normalized tables are efficient for the database to store, but a JOIN is what turns them
        back into something a business person can actually use.`,
    },
    tips: [
      "If your row count balloons unexpectedly after a JOIN, you probably joined on a column that isn't unique on one side — check for duplicate keys.",
      'INNER JOIN silently drops non-matching rows. If a row you expected disappeared, try switching to LEFT JOIN to see what didn\'t match (look for NULLs).',
      "Always alias your tables (o, c, p...) once you're joining more than one — it makes ON clauses and SELECT lists far easier to read.",
      'Build multi-table joins the way you saw in the scenario: start from one table, add one JOIN at a time, and check the results after each addition — don\'t try to write a 4-table join in one shot.',
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: 'List each order with its customer_name. Return order_id, customer_name, order_date.',
      hint: 'INNER JOIN orders to customers ON customer_id.',
      tables: ['orders', 'customers'],
      referenceQuery: `SELECT o.order_id, c.customer_name, o.order_date FROM orders o JOIN customers c ON o.customer_id = c.customer_id;`,
      orderMatters: false,
      successTips: [
        'Correct! This is the most basic and most common join shape: enrich a transactional table with a name from a lookup table.',
      ],
      explanation: 'Matching orders.customer_id to customers.customer_id pulls in the real customer_name for every order.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: "List each order_item with the product's name and category. Return order_item_id, product_name, category, quantity.",
      hint: 'JOIN order_items to products ON product_id.',
      tables: ['order_items', 'products'],
      referenceQuery: `SELECT oi.order_item_id, p.product_name, p.category, oi.quantity FROM order_items oi JOIN products p ON oi.product_id = p.product_id;`,
      orderMatters: false,
      successTips: [
        'Correct — you just turned a bare product_id into a full, readable product record.',
      ],
      explanation: 'order_items.product_id matches products.product_id, bringing in product_name and category for every line item.',
    },
    {
      id: 'q3',
      difficulty: 'easy',
      prompt: 'List every employee with their department_name (use the employees and departments tables). Return first_name, last_name, department_name.',
      hint: 'JOIN employees to departments ON department_id.',
      tables: ['employees', 'departments'],
      referenceQuery: `SELECT e.first_name, e.last_name, d.department_name FROM employees e JOIN departments d ON e.department_id = d.department_id;`,
      orderMatters: false,
      successTips: [
        "Exactly right — turning a raw department_id into a readable department_name is a join you'll do constantly.",
      ],
      explanation: 'employees.department_id matches departments.department_id, bringing in the human-readable department name.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Find every customer who has never placed an order. Return their customer_name.',
      hint: 'LEFT JOIN customers to orders, then filter for WHERE order_id IS NULL.',
      tables: ['customers', 'orders'],
      referenceQuery: `SELECT c.customer_name FROM customers c LEFT JOIN orders o ON c.customer_id = o.customer_id WHERE o.order_id IS NULL;`,
      orderMatters: false,
      successTips: [
        "That's the textbook 'find the gap' query — LEFT JOIN plus IS NULL on the right side's key. INNER JOIN could never have found these rows.",
      ],
      explanation: 'LEFT JOIN keeps all customers even without a matching order; WHERE o.order_id IS NULL isolates the ones with no match at all.',
      commonMistakes: [
        {
          test: (u, r) => r.ok && u.rows.length === 0 && r.rows.length > 0,
          message: 'You got zero rows back. If you used INNER JOIN, it silently drops customers with no matching order — switch to LEFT JOIN so unmatched customers are kept (with NULL orders), then filter on that NULL.',
        },
      ],
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: "List order_id, customer_name, and order_date for Completed orders placed by customers based in the USA.",
      hint: 'JOIN orders to customers, then filter on both country and status — a join and a WHERE work together fine.',
      tables: ['orders', 'customers'],
      referenceQuery: `SELECT o.order_id, c.customer_name, o.order_date FROM orders o JOIN customers c ON o.customer_id = c.customer_id WHERE c.country = 'USA' AND o.status = 'Completed';`,
      orderMatters: false,
      successTips: [
        'Correct — joining doesn\'t change how WHERE works. You can filter on columns from either table in the same condition.',
      ],
      explanation: "The JOIN brings customers.country onto each order row, then WHERE filters on both c.country = 'USA' and o.status = 'Completed' together.",
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: 'For every order, show the order_id, the customer_name, and the product_name of each item in it (join 3 tables: orders, customers, and order_items joined further to products).',
      hint: 'Chain FOUR tables: orders -> customers, and orders -> order_items -> products.',
      tables: ['orders', 'customers', 'order_items', 'products'],
      referenceQuery: `SELECT o.order_id, c.customer_name, p.product_name\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id\nJOIN order_items oi ON o.order_id = oi.order_id\nJOIN products p ON oi.product_id = p.product_id;`,
      orderMatters: false,
      successTips: [
        "That's a 4-table join — exactly the kind of query that turns raw transactional tables into one readable analyst report.",
      ],
      explanation: 'Each JOIN adds one more table by matching its foreign key: orders→customers on customer_id, orders→order_items on order_id, order_items→products on product_id.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: 'For each department, count how many employees work there. Return department_name and employee_count.',
      hint: 'JOIN employees to departments, then GROUP BY department_name — joining and aggregating combine exactly like you\'d expect.',
      tables: ['employees', 'departments'],
      referenceQuery: `SELECT d.department_name, COUNT(*) AS employee_count FROM employees e JOIN departments d ON e.department_id = d.department_id GROUP BY d.department_name;`,
      orderMatters: false,
      successTips: [
        'Correct — JOIN first assembles the rows, then GROUP BY buckets and counts them exactly like it did with a single table.',
      ],
      explanation: 'The JOIN attaches a readable department_name to every employee row; GROUP BY department_name then buckets and COUNT(*) tallies each bucket.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: 'For every product, show how many times it has appeared in an order (an order_items row) — including products that have NEVER been ordered, which should show 0, not disappear. Return product_name and times_ordered.',
      hint: 'INNER JOIN would drop never-ordered products entirely. You need LEFT JOIN, and COUNT(oi.order_item_id) instead of COUNT(*) — remember COUNT(*) counts the unmatched row too and would wrongly show 1.',
      tables: ['products', 'order_items'],
      referenceQuery: `SELECT p.product_name, COUNT(oi.order_item_id) AS times_ordered FROM products p LEFT JOIN order_items oi ON p.product_id = oi.product_id GROUP BY p.product_name;`,
      orderMatters: false,
      successTips: [
        "That's a genuinely advanced combo: LEFT JOIN keeps every product, and COUNT(column) instead of COUNT(*) correctly turns an unmatched row into 0 instead of 1. This exact pattern is everywhere in real inventory and catalog reporting.",
      ],
      explanation: 'LEFT JOIN keeps every product even with no matching order_items row (NULLs fill in). COUNT(oi.order_item_id) only counts non-NULL matches, so a never-ordered product correctly shows 0 — COUNT(*) would have counted the single NULL-filled row as 1.',
      commonMistakes: [
        {
          test: (u, r) => r.ok && u.rows.length < r.rows.length,
          message: "You're missing at least one product — likely because you used INNER JOIN (or plain JOIN), which drops products that have never been ordered instead of showing them with 0.",
        },
      ],
    },
  ],
};
