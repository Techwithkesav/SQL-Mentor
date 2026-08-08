export default {
  id: 'string-date-functions',
  title: 'String & Date Functions',
  level: 'Intermediate',
  summary: 'Clean up messy text and pull real insight out of dates — two things raw tables never hand you for free.',
  tables: ['employees', 'customers', 'products', 'orders'],
  lesson: {
    intro: `Raw database columns are rarely presentation-ready. A first_name and last_name sitting in separate columns
      isn't a "full name" yet. A date like <code>2023-04-02</code> isn't automatically "April" or "Q2" or "47 days ago"
      — those are all things you have to compute. String and date functions are the tools that turn stored data into
      the shape a report, a dashboard, or a mail-merge tool actually needs. You'll reach for these constantly: cleaning
      inconsistent text, building readable labels, and — especially — slicing dates into years, months, and day-counts
      for trend analysis. Nearly every "how did we do this quarter" question starts with a date function.`,
    sections: [
      {
        heading: '1. Gluing text together — the || operator',
        body: `SQLite (and most databases) use <code>||</code> to concatenate — glue — strings together. It's how you
          turn <code>first_name</code> and <code>last_name</code> into one readable <code>full_name</code>, or build a
          formatted label combining several columns and literal text. Anything in single quotes inside a
          concatenation is a literal you're inserting — like the space between two names.`,
        example: {
          sql: `SELECT first_name || ' ' || last_name AS full_name\nFROM employees\nLIMIT 5;`,
          explanation: `Three pieces are glued together: the first_name column, a literal single space <code>' '</code>,
            and the last_name column. The result is one new column, full_name, that didn't exist in the table before —
            you computed it on the fly.`,
        },
      },
      {
        heading: '2. Changing case and cleaning whitespace',
        body: `<code>UPPER(text)</code> and <code>LOWER(text)</code> convert case — useful for display formatting, and
          essential for case-insensitive comparisons (comparing <code>LOWER(column) = LOWER('usa')</code> catches
          'USA', 'usa', and 'Usa' all at once). <code>TRIM(text)</code> strips leading/trailing whitespace — a
          surprisingly common real-world need, since messy exports and manual data entry love to leave stray spaces
          that make <code>WHERE country = 'USA'</code> silently fail to match <code>'USA '</code> with a trailing space.
          <code>LENGTH(text)</code> counts characters, handy for spotting suspiciously short or long entries during a
          data-quality pass.`,
        example: {
          sql: `SELECT product_name, UPPER(product_name) AS product_name_upper\nFROM products\nLIMIT 5;`,
          explanation: `UPPER() doesn't change the stored data — it computes a new, uppercase version of the column just
            for this query's output. The original product_name in the table is untouched.`,
        },
      },
      {
        heading: '3. SUBSTR — pulling out part of a string',
        body: `<code>SUBSTR(text, start, length)</code> extracts a slice of a string, counting from position 1 (not 0).
          <code>SUBSTR(order_date, 1, 4)</code> grabs the first 4 characters of a <code>'2023-04-02'</code> string — the
          year — as plain text. This works, but it's fragile: it silently breaks if the date format ever changes. The
          date functions in the next section do the same job properly, using SQLite's actual understanding of dates
          rather than just counting characters.`,
        example: {
          sql: `SELECT customer_name, SUBSTR(customer_name, 1, 3) AS name_prefix\nFROM customers\nLIMIT 5;`,
          explanation: `SUBSTR(customer_name, 1, 3) takes the first 3 characters of each name — a simple building block,
            often combined with other string functions for more complex text cleanup.`,
        },
      },
      {
        heading: '4. strftime — pulling year, month, and day out of a date',
        body: `<code>strftime(format, date_column)</code> is SQLite's date-formatting function — think of it as
          "extract this piece of the date." <code>strftime('%Y', order_date)</code> pulls the 4-digit year;
          <code>strftime('%m', order_date)</code> pulls the 2-digit month. This is the real, reliable way to answer
          "how many orders per month" or "which year had the most signups" — questions that come up constantly in
          trend reporting, and that <code>GROUP BY</code> combines with perfectly.`,
        example: {
          sql: `SELECT order_id, order_date, strftime('%Y', order_date) AS order_year\nFROM orders\nLIMIT 5;`,
          explanation: `strftime('%Y', order_date) returns just the year portion as text, ready to GROUP BY for a
            year-over-year comparison.`,
        },
      },
      {
        heading: '5. Date arithmetic — how many days between two dates?',
        body: `<code>julianday(date)</code> converts a date into a single number (the Julian day count), which means
          subtracting two of them — <code>julianday(date1) - julianday(date2)</code> — gives you the number of days
          between them. This is how you compute "days since signup," "days to fulfill an order," or any tenure/age
          calculation. Wrap it in <code>CAST(... AS INTEGER)</code> to drop the decimal and get a clean whole number of
          days.`,
        example: {
          sql: `SELECT customer_name, signup_date,\n  CAST(julianday('2023-06-01') - julianday(signup_date) AS INTEGER) AS days_since_signup\nFROM customers\nLIMIT 5;`,
          explanation: `julianday() converts both dates to numbers, the subtraction gives a day count, and CAST(...AS INTEGER)
            trims it to a clean whole number — no time-of-day component to worry about since these are date-only values.`,
        },
      },
    ],
    scenario: {
      title: 'Real-world scenario: the mail-merge and the growth question',
      narrative: `Marketing at <strong>NorthStar Retail Co.</strong> is planning a re-engagement email campaign and
        pings you: <em>"Two things — first, can you export a single 'display line' per customer for our mail-merge
        tool, name plus country in one field? Second, and honestly more interesting: which year brought in the most
        new customers? I want to know if we're actually growing or just staying flat."</em>`,
      steps: [
        {
          label: 'Step 1 — build the mail-merge display line',
          sql: `SELECT customer_name || ' (' || country || ')' AS mail_merge_label\nFROM customers\nLIMIT 6;`,
          explanation: `String concatenation turns two separate columns into the exact single-field format the mail-merge
            tool needs — no manual copy-paste required, and it regenerates instantly if the customer list changes.`,
        },
        {
          label: 'Step 2 — extract the signup year for every customer',
          sql: `SELECT customer_id, customer_name, strftime('%Y', signup_date) AS signup_year\nFROM customers\nLIMIT 6;`,
          explanation: `Before you can answer "which year," you need a year column to work with — strftime('%Y', ...)
            creates exactly that from the existing signup_date.`,
        },
        {
          label: 'Step 3 — count new customers per year',
          sql: `SELECT strftime('%Y', signup_date) AS signup_year, COUNT(*) AS new_customers\nFROM customers\nGROUP BY signup_year\nORDER BY signup_year;`,
          explanation: `This is Step 2's computed year column, now fed straight into GROUP BY — exactly the same pattern
            from the Aggregations topic, just with a computed column instead of a raw one. That's the payoff of learning
            date functions: they slot into everything else you already know how to do.`,
        },
      ],
      takeaway: `Notice Step 3 didn't need any new SQL concept beyond GROUP BY — the only new idea was computing a
        usable year column first. That's the general pattern for string and date functions: they rarely stand alone,
        they make the columns you already have usable by the tools (GROUP BY, WHERE, ORDER BY) you already know.`,
    },
    tips: [
      "Case-insensitive matching: compare LOWER(column) = LOWER('value') instead of assuming the data's casing is consistent — real data almost never is.",
      "SUBSTR on a date string is fragile (it breaks if the format changes); strftime() is the correct, format-aware way to pull out year/month/day.",
      'julianday() subtraction gives you a day count as a float; CAST(... AS INTEGER) around it gives you a clean whole number for reporting.',
      "TRIM() is cheap insurance — running it on text columns before comparing or grouping catches stray whitespace that would otherwise silently split what should be one group into two.",
    ],
  },
  questions: [
    {
      id: 'q1',
      difficulty: 'easy',
      prompt: "Combine first_name and last_name into a single full_name column (separated by one space) for every employee. Return full_name.",
      hint: "Use || to glue first_name, a literal ' ', and last_name together.",
      tables: ['employees'],
      referenceQuery: `SELECT first_name || ' ' || last_name AS full_name FROM employees;`,
      orderMatters: false,
      successTips: [
        'Correct — || is the building block behind almost every readable label you\'ll ever construct in SQL.',
      ],
      explanation: "first_name || ' ' || last_name concatenates the two columns with a literal space in between.",
    },
    {
      id: 'q2',
      difficulty: 'easy',
      prompt: 'Return every product_name in uppercase, as product_name_upper.',
      hint: 'Wrap the column in UPPER(...).',
      tables: ['products'],
      referenceQuery: `SELECT UPPER(product_name) AS product_name_upper FROM products;`,
      orderMatters: false,
      successTips: [
        'Correct! UPPER() computes a new value for display — it never modifies the actual stored data.',
      ],
      explanation: 'UPPER(product_name) converts each product name to all-uppercase for the output column.',
    },
    {
      id: 'q3',
      difficulty: 'easy',
      prompt: "Find customers whose name contains 'trad' in any capitalization (so it also matches 'Trad', 'TRAD', etc). Return customer_name and country.",
      hint: "LOWER(customer_name) LIKE '%trad%' catches every capitalization at once.",
      tables: ['customers'],
      referenceQuery: `SELECT customer_name, country FROM customers WHERE LOWER(customer_name) LIKE '%trad%';`,
      orderMatters: false,
      successTips: [
        "Exactly — LOWER() on both sides of a comparison (or just the column, against a lowercase literal) is the standard way to make text matching case-insensitive.",
      ],
      explanation: "LOWER(customer_name) normalizes every name to lowercase before the LIKE '%trad%' pattern is checked, so capitalization can't cause a miss.",
    },
    {
      id: 'q4',
      difficulty: 'medium',
      prompt: 'For every order, extract the year it was placed. Return order_id and order_year.',
      hint: "strftime('%Y', order_date) pulls the 4-digit year out of the date.",
      tables: ['orders'],
      referenceQuery: `SELECT order_id, strftime('%Y', order_date) AS order_year FROM orders;`,
      orderMatters: false,
      successTips: [
        "Correct — strftime('%Y', ...) is the reliable way to pull a year out of a date column, ready for grouping or filtering.",
      ],
      explanation: "strftime('%Y', order_date) formats just the year portion of each date as text.",
    },
    {
      id: 'q5',
      difficulty: 'medium',
      prompt: 'Find customers whose customer_name is longer than 20 characters. Return customer_name and its length as name_length.',
      hint: 'LENGTH(customer_name) computes the character count; filter on it in WHERE.',
      tables: ['customers'],
      referenceQuery: `SELECT customer_name, LENGTH(customer_name) AS name_length FROM customers WHERE LENGTH(customer_name) > 20;`,
      orderMatters: false,
      successTips: [
        'Correct — LENGTH() is a small function that does a lot of quiet work in data-quality checks, flagging entries that look too short or suspiciously long.',
      ],
      explanation: 'LENGTH(customer_name) counts characters in each name; the WHERE clause keeps only names over 20 characters long.',
    },
    {
      id: 'q6',
      difficulty: 'medium',
      prompt: 'Count how many orders were placed in each calendar month (across all years). Return order_month and order_count, sorted by order_month.',
      hint: "strftime('%m', order_date) gives you a month number to GROUP BY, exactly like any other category.",
      tables: ['orders'],
      referenceQuery: `SELECT strftime('%m', order_date) AS order_month, COUNT(*) AS order_count FROM orders GROUP BY order_month ORDER BY order_month;`,
      orderMatters: true,
      successTips: [
        "Exactly — once you've computed a category column with a date function, GROUP BY treats it no differently than a normal text column like status.",
      ],
      explanation: "strftime('%m', order_date) extracts the month; GROUP BY buckets orders by month and COUNT(*) tallies each bucket, sorted chronologically by ORDER BY.",
    },
    {
      id: 'q7',
      difficulty: 'hard',
      prompt: "For customers who signed up in 2021, compute the number of days between their signup_date and '2023-06-01' as days_since_signup. Return customer_name, signup_date, days_since_signup.",
      hint: "Filter with strftime('%Y', signup_date) = '2021', and compute the day count with julianday('2023-06-01') - julianday(signup_date), cast to INTEGER.",
      tables: ['customers'],
      referenceQuery: `SELECT customer_name, signup_date, CAST(julianday('2023-06-01') - julianday(signup_date) AS INTEGER) AS days_since_signup FROM customers WHERE strftime('%Y', signup_date) = '2021';`,
      orderMatters: false,
      successTips: [
        "That's real date arithmetic — julianday() subtraction plus a year filter. This exact pattern computes tenure, age, or time-to-event for any two dates.",
      ],
      explanation: "The WHERE clause isolates 2021 signups using strftime('%Y', ...); julianday('2023-06-01') - julianday(signup_date) gives the day gap, and CAST(...AS INTEGER) cleans it to a whole number.",
    },
    {
      id: 'q8',
      difficulty: 'hard',
      prompt: "Build a formatted label for every Completed order reading exactly 'Order #<order_id> placed on <order_date>'. Return order_id and order_label, sorted by order_date.",
      hint: "Concatenate the literal text pieces with order_id and order_date using ||. Remember order_id is a number — SQLite will implicitly convert it to text when you concatenate.",
      tables: ['orders'],
      referenceQuery: `SELECT order_id, 'Order #' || order_id || ' placed on ' || order_date AS order_label FROM orders WHERE status = 'Completed' ORDER BY order_date;`,
      orderMatters: true,
      successTips: [
        "Correct — that's exactly how human-readable report labels get built: literal text and column values woven together with ||.",
      ],
      explanation: "'Order #' || order_id || ' placed on ' || order_date stitches literal strings and column values into one readable label per row.",
    },
  ],
};
