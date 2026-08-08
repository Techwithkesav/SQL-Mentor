export default {
  id: 'self-joins',
  title: 'Self-Joins & Hierarchical Data',
  level: 'Advanced',
  summary: "Join a table to itself — the technique for anything referencing another row in its own table.",
  tables: ['employees', 'products'],
  lesson: {
    intro: `Every join so far has connected two different tables. But look closely at <code>employees</code>: it has a
      <code>manager_id</code> column that points at <em>another row in the same table</em> — a manager is just another
      employee. You can't discover a manager's name with a normal join, because there's no separate "managers" table
      to join to. The technique for this is a <strong>self-join</strong>: join a table to itself, using two different
      aliases so SQL (and you) can tell the two "roles" apart. It's the same JOIN syntax you already know, applied to
      a table referencing itself — and it's the standard tool any time rows in a table relate to other rows in that
      same table, not just org charts.`,
    sections: [
      {
        heading: '1. The core idea: one table, two aliases, two roles',
        body: `A self-join looks almost identical to a normal join — <code>FROM employees e1 JOIN employees e2 ON ...</code>
          — except both sides of the <code>FROM</code>/<code>JOIN</code> are the <em>same table</em>, distinguished
          only by their aliases. SQL treats <code>e1</code> and <code>e2</code> as two independent copies of the table
          for the purposes of this query, even though they're reading the same underlying data. The aliases are what
          let you say "this row's manager_id" versus "that row's employee_id" without ambiguity.`,
        example: {
          sql: `SELECT e.first_name AS employee_name, m.first_name AS manager_name\nFROM employees e\nJOIN employees m ON e.manager_id = m.employee_id\nLIMIT 6;`,
          explanation: `e plays the role of "the employee," m plays the role of "their manager" — same table, two roles.
            The join condition e.manager_id = m.employee_id says "match each employee row to the row whose
            employee_id equals their manager_id."`,
        },
      },
      {
        heading: '2. Why this often needs a LEFT JOIN',
        body: `Notice the example above uses a plain (inner) <code>JOIN</code> — which means any employee with a
          <code>NULL</code> manager_id (nobody above them) gets silently dropped, exactly like the JOIN topic warned
          you about. If you want every employee to appear, including the ones at the top with no manager, you need
          <code>LEFT JOIN</code> here, same as always — self-joins don't change any of the INNER vs LEFT rules you
          already learned.`,
        example: {
          sql: `SELECT e.first_name AS employee_name, m.first_name AS manager_name\nFROM employees e\nLEFT JOIN employees m ON e.manager_id = m.employee_id\nLIMIT 6;`,
          explanation: `Now every employee shows up, even the ones with no manager — their manager_name simply comes back
            NULL instead of the row disappearing entirely.`,
        },
      },
      {
        heading: '3. Finding pairs within a table — and avoiding mirror duplicates',
        body: `Self-joins aren't only for hierarchies — they're also how you find <em>relationships between peers</em>
          in the same table, like "employees in the same department" or "products in the same category." The
          catch: joining a table to itself on a shared column naturally produces both (A, B) and (B, A), plus every
          row matched to itself. The standard fix is adding <code>e1.id &lt; e2.id</code> to the join condition —
          it keeps exactly one direction of each pair and excludes a row pairing with itself.`,
        example: {
          sql: `SELECT e1.first_name AS person1, e2.first_name AS person2, e1.department_id\nFROM employees e1\nJOIN employees e2 ON e1.department_id = e2.department_id AND e1.employee_id < e2.employee_id;`,
          explanation: `Without the e1.employee_id &lt; e2.employee_id condition, Brian-Carla and Carla-Brian would both
            appear as separate rows, and Brian-Brian would appear too. The inequality keeps only one clean pair per
            relationship.`,
        },
      },
      {
        heading: '4. Self-joins with aggregation — counting relationships',
        body: `Once two roles are established with aliases, everything you already know — <code>GROUP BY</code>,
          <code>COUNT()</code>, <code>AVG()</code> — works exactly the same as it would on any other join. This is how
          you count "how many direct reports does each manager have," treating one alias as "the group" and the other
          as "the members."`,
        example: {
          sql: `SELECT m.first_name AS manager_name, COUNT(*) AS direct_reports\nFROM employees m\nJOIN employees e ON e.manager_id = m.employee_id\nGROUP BY m.employee_id, m.first_name;`,
          explanation: `m plays "the manager," e plays "the direct report." GROUP BY m.employee_id buckets by manager,
            and COUNT(*) tallies how many employee rows matched each one — a real headcount-per-manager report.`,
        },
      },
      {
        heading: '5. Chaining self-joins for multi-level relationships',
        body: `Need to go two levels up — an employee's manager's manager? Just add a second self-join, with a third
          alias. This works cleanly for a <em>fixed</em> number of levels you know in advance. If you needed an
          arbitrary, unknown-depth chain instead (the full path to the very top, whatever that takes), that's exactly
          the job for <code>WITH RECURSIVE</code> from the CTEs topic — self-joins and recursive CTEs solve the same
          family of problem at two different scales.`,
        example: {
          sql: `SELECT e.first_name AS employee_name, m.first_name AS manager_name, gm.first_name AS grandmanager_name\nFROM employees e\nJOIN employees m ON e.manager_id = m.employee_id\nJOIN employees gm ON m.manager_id = gm.employee_id;`,
          explanation: `Three aliases, three roles: e is the employee, m is their manager, gm is their manager's manager.
            Only employees with a full two-level chain survive, since this uses inner JOINs throughout.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the org chart pull and the pay-equity check',
      narrative: `HR at <strong>NorthStar Retail Co.</strong> has two asks this week: <em>"First, a simple org chart
        export — every employee next to their manager's name. Second, something trickier: flag any case where someone
        hired earlier is being paid LESS than someone hired later into the same department — that's exactly the kind
        of quiet pay-equity gap we want to catch before it becomes a bigger problem."</em> Both are self-joins; the
        second is just a sharper join condition.`,
      steps: [
        {
          label: 'Step 1 — the org chart export',
          sql: `SELECT e.first_name || ' ' || e.last_name AS employee, m.first_name || ' ' || m.last_name AS manager\nFROM employees e\nLEFT JOIN employees m ON e.manager_id = m.employee_id;`,
          explanation: `LEFT JOIN keeps every employee, including the handful at the top of the org chart with no
            manager at all — their manager column simply comes back NULL instead of vanishing from the export.`,
        },
        {
          label: 'Step 2 — how many direct reports does each manager have?',
          sql: `SELECT m.first_name || ' ' || m.last_name AS manager, COUNT(*) AS direct_reports\nFROM employees m\nJOIN employees e ON e.manager_id = m.employee_id\nGROUP BY m.employee_id;`,
          explanation: `A useful side output for HR's planning — self-join plus GROUP BY, exactly like Section 4 of the
            lesson above.`,
        },
        {
          label: 'Step 3 — the pay-equity flag',
          sql: `SELECT e1.first_name || ' ' || e1.last_name AS senior_hire, e1.hire_date, e1.salary AS senior_salary,\n  e2.first_name || ' ' || e2.last_name AS junior_hire, e2.hire_date AS junior_hire_date, e2.salary AS junior_salary\nFROM employees e1\nJOIN employees e2\n  ON e1.department_id = e2.department_id\n  AND e1.hire_date < e2.hire_date\n  AND e1.salary < e2.salary;`,
          explanation: `Three conditions on the same self-join: same department, e1 hired first, but e1 earns LESS than
            the person hired after them. Any row that survives all three is a genuine, specific pay-equity flag — not a
            guess, a precisely defined anomaly straight out of the data.`,
        },
      ],
      takeaway: `Every step used the exact same self-join shape — employees joined to employees — just with a different
        ON condition doing the real work. That's the pattern to remember: a self-join's power lives almost entirely in
        how specific and deliberate you make the join condition, not in any new syntax beyond what you already know.`,
    },
    tips: [
      "A self-join is the normal JOIN syntax with the same table on both sides — the aliases are what give each side a distinct role.",
      'Default to LEFT JOIN for hierarchy lookups (employee → manager) unless you deliberately want to drop rows with no match, like top-of-chart employees with no manager.',
      "When joining a table to itself to find peer relationships, add alias1.id < alias2.id to the ON clause to avoid mirror-image duplicates and self-pairs.",
      "For a FIXED number of hierarchy levels (manager, grandmanager), chain more self-joins with more aliases. For an UNKNOWN or arbitrary depth, use WITH RECURSIVE from the CTEs topic instead.",
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: "For every employee, show their name alongside their manager's name (use NULL for employees with no manager). Return employee_first_name, employee_last_name, manager_first_name, manager_last_name.",
      hint: 'Self-join employees to itself on e.manager_id = m.employee_id — use LEFT JOIN so employees with no manager still appear.',
      tables: ['employees'],
      referenceQuery: `SELECT e.first_name AS employee_first_name, e.last_name AS employee_last_name, m.first_name AS manager_first_name, m.last_name AS manager_last_name FROM employees e LEFT JOIN employees m ON e.manager_id = m.employee_id;`,
      orderMatters: false,
      successTips: [
        'Correct — that\'s the classic self-join shape: two aliases of the same table, one playing "employee," one playing "manager."',
      ],
      explanation: 'e.manager_id = m.employee_id matches each employee row to the row representing their manager; LEFT JOIN keeps employees whose manager_id is NULL, with manager columns coming back NULL for them.',
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Find every pair of employees who work in the same department (no employee paired with themselves, and no mirror-image duplicate pairs). Return both employees\' first names and the shared department_id.',
      hint: 'Join employees to itself on matching department_id, and add e1.employee_id < e2.employee_id to avoid duplicates and self-pairs.',
      tables: ['employees'],
      referenceQuery: `SELECT e1.first_name AS emp1, e2.first_name AS emp2, e1.department_id FROM employees e1 JOIN employees e2 ON e1.department_id = e2.department_id AND e1.employee_id < e2.employee_id;`,
      orderMatters: false,
      successTips: [
        "Correct — and the row count is exactly half of what you'd get without the < condition (rounded for any self-pairs), which is a good sanity check that the dedup trick worked.",
      ],
      explanation: 'e1.department_id = e2.department_id finds same-department pairs; e1.employee_id < e2.employee_id keeps only one direction of each pair and excludes an employee from pairing with themselves.',
    },
    {
      id: 'q3',
      difficulty: 'medium',
      prompt: "Find every employee who earns MORE than their own manager. Return the employee's name and salary, and the manager's name and salary.",
      hint: 'Self-join on e.manager_id = m.employee_id, then filter WHERE e.salary > m.salary.',
      tables: ['employees'],
      referenceQuery: `SELECT e.first_name AS employee_first_name, e.last_name AS employee_last_name, e.salary AS employee_salary, m.first_name AS manager_first_name, m.last_name AS manager_last_name, m.salary AS manager_salary FROM employees e JOIN employees m ON e.manager_id = m.employee_id WHERE e.salary > m.salary;`,
      orderMatters: false,
      successTips: [
        'Correct — a highly-compensated individual contributor out-earning their manager is a real, common pattern in tech orgs, and this exact query is how you\'d surface it.',
      ],
      explanation: 'The self-join pairs each employee with their manager; WHERE e.salary > m.salary keeps only the pairs where the employee out-earns the person managing them.',
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'Find pairs of products in the SAME category priced within $10 of each other (and no duplicate/mirrored pairs). Return both product names, the shared category, and both prices.',
      hint: 'Self-join products to itself on matching category and p1.product_id < p2.product_id, then filter with ABS(p1.unit_price - p2.unit_price) <= 10.',
      tables: ['products'],
      referenceQuery: `SELECT p1.product_name AS product1, p2.product_name AS product2, p1.category, p1.unit_price AS price1, p2.unit_price AS price2 FROM products p1 JOIN products p2 ON p1.category = p2.category AND p1.product_id < p2.product_id WHERE ABS(p1.unit_price - p2.unit_price) <= 10;`,
      orderMatters: false,
      successTips: [
        'Correct — ABS() handles the fact that either product could be the cheaper one; this exact pattern is how merchandising teams find natural "similar price point" bundling candidates.',
      ],
      explanation: 'The self-join restricts pairs to the same category (and dedupes with the < condition); ABS(p1.unit_price - p2.unit_price) <= 10 then keeps only pairs priced close together, regardless of which one is higher.',
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Count how many direct reports each manager has. Return manager_first_name, manager_last_name, direct_report_count.',
      hint: 'Self-join employees to itself on e.manager_id = m.employee_id, then GROUP BY the manager.',
      tables: ['employees'],
      referenceQuery: `SELECT m.first_name AS manager_first_name, m.last_name AS manager_last_name, COUNT(*) AS direct_report_count FROM employees m JOIN employees e ON e.manager_id = m.employee_id GROUP BY m.employee_id, m.first_name, m.last_name;`,
      orderMatters: false,
      successTips: [
        "Correct — self-join plus GROUP BY works exactly like any other join-then-aggregate query, just with both roles coming from the same table.",
      ],
      explanation: 'The join matches every employee row to their manager row; GROUP BY the manager buckets employees by who manages them, and COUNT(*) tallies each bucket\'s size.',
    },
    {
      id: 'q6',
      difficulty: 'hard',
      prompt: 'Find managers who have MORE than 1 direct report AND whose direct reports average over $55,000 in salary. Return manager_first_name, manager_last_name, avg_report_salary.',
      hint: 'This is the direct-report count query from before, with two conditions added to HAVING.',
      tables: ['employees'],
      referenceQuery: `SELECT m.first_name AS manager_first_name, m.last_name AS manager_last_name, AVG(e.salary) AS avg_report_salary FROM employees m JOIN employees e ON e.manager_id = m.employee_id GROUP BY m.employee_id, m.first_name, m.last_name HAVING COUNT(*) > 1 AND AVG(e.salary) > 55000;`,
      orderMatters: false,
      successTips: [
        'Correct — combining a self-join with GROUP BY and a two-condition HAVING is genuinely advanced SQL, and it answers a real, nuanced HR question in one query.',
      ],
      explanation: 'The self-join and GROUP BY set up per-manager buckets of direct reports; HAVING COUNT(*) > 1 AND AVG(e.salary) > 55000 then filters those buckets on two separate aggregate conditions at once.',
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: "For employees who have a two-level management chain (a manager who themselves has a manager), show the employee, their manager, and their manager's manager. Return employee_first_name, manager_first_name, grandmanager_first_name.",
      hint: 'Chain two self-joins with three aliases: e (employee), m (their manager), gm (their manager\'s manager).',
      tables: ['employees'],
      referenceQuery: `SELECT e.first_name AS employee_first_name, m.first_name AS manager_first_name, gm.first_name AS grandmanager_first_name FROM employees e JOIN employees m ON e.manager_id = m.employee_id JOIN employees gm ON m.manager_id = gm.employee_id;`,
      orderMatters: false,
      successTips: [
        "Exactly — chaining self-joins with a third alias is the correct approach for a fixed, known number of hierarchy levels. Beyond a level or two, you'd reach for WITH RECURSIVE instead.",
      ],
      explanation: 'The first join finds each employee\'s manager (m); the second join finds that manager\'s own manager (gm). Using inner JOINs throughout means only employees with a full two-level chain make it into the result.',
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: 'Find pairs of employees in the same department where one was hired BEFORE the other but earns LESS than the one hired after them — a potential pay-equity flag. Return both employees\' names, hire dates, and salaries.',
      hint: 'Self-join on matching department_id, with e1.hire_date < e2.hire_date AND e1.salary < e2.salary as the anomaly condition.',
      tables: ['employees'],
      referenceQuery: `SELECT e1.first_name AS senior_first_name, e1.last_name AS senior_last_name, e1.hire_date AS senior_hire_date, e1.salary AS senior_salary, e2.first_name AS junior_first_name, e2.last_name AS junior_last_name, e2.hire_date AS junior_hire_date, e2.salary AS junior_salary FROM employees e1 JOIN employees e2 ON e1.department_id = e2.department_id AND e1.hire_date < e2.hire_date AND e1.salary < e2.salary;`,
      orderMatters: false,
      successTips: [
        "That's a genuinely useful anomaly-detection query, built entirely from a self-join with a deliberately specific ON condition — exactly the kind of thing a real compensation audit would run.",
      ],
      explanation: 'The three-part ON condition does all the work: same department restricts the comparison to peers, e1.hire_date < e2.hire_date establishes who was hired first, and e1.salary < e2.salary flags exactly the anomaly HR asked about — earlier hire, lower pay.',
    },
  ],
};
