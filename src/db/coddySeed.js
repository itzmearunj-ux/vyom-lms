'use strict';

const {
  createCourse,
  createSection,
  addPageActivity,
  addForumActivity,
  addAssignmentActivity,
  addQuizActivity,
  addInteractiveActivity,
  enrolUserInCourse
} = require('../lib/courseBuilder');

const DAY_MS = 86400000;

function getCoddyCourseSpecs(now) {
  return [
    {
      categoryKey: 'cs_ai',
      shortname: 'PY101',
      fullname: 'Coddy Track: Interactive Python & Coding Challenges',
      summary: 'Learn Python by writing and running real code step-by-step: loops, dictionaries, algorithms, and interview coding drills with automated tests.',
      level: 'Beginner',
      estimated_hours: 18,
      accent_color: '#16B8A6',
      teacherKey: 'dr.sarah',
      forumName: 'PY101 Python Challenge Arena',
      topics: [
        {
          name: 'Topic 1: Loops, Conditions & FizzBuzz Drills',
          summary: 'Write your first Python functions, iterate over ranges, and solve conditional logic puzzles.',
          lesson: {
            name: '1.1 Bite-Sized Python: Loops & Conditions',
            intro: 'Coddy-style concise syntax guide before solving your first Python coding challenge.',
            reading_minutes: 6,
            content: `# Bite-Sized Python: Variables, Loops & Conditionals

In VYOM's **Coddy Interactive Coding Track**, every concept ends with an executable challenge tested automatically.

## Core Patterns
\`\`\`python
def sum_positive(nums):
    total = 0
    for n in nums:
        if n > 0:
            total = total + n
    return total
\`\`\`

- \`for x in range(start, stop)\` iterates cleanly up to \`stop - 1\`.
- Use \`%\` (modulo) to check divisibility: \`n % 2 == 0\` is even.
- Click into **Interactive Coding Lab 1** next to write & run your solution!`
          },
          interactive: {
            name: 'Coding Lab 1: Live Python Loops & Conditionals',
            intro: 'Write real Python functions directly in the editor and click Run & Test Code to earn XP.',
            lab_type: 'code_playground',
            cards: [
              { front: 'for n in range(1, 5)', back: 'Loops over 1, 2, 3, 4 (the stop value 5 is excluded).' },
              { front: 'Modulo Operator (%)', back: 'Returns the division remainder: x % 2 == 0 tests whether x is even.' },
              { front: 'Accumulator Pattern', back: 'Initialize total = 0 outside the loop and add matching values inside.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'sum_evens',
                title: 'Challenge 1: Sum of Even Numbers (50 XP)',
                prompt: 'Complete `sum_evens(nums)` in Python to return the sum of all even numbers in the list `nums`.',
                starter_code: `def sum_evens(nums):\n    total = 0\n    # Loop through nums and add even numbers to total\n    return total\n`,
                solution_code: `def sum_evens(nums):\n    total = 0\n    for n in nums:\n        if n % 2 == 0:\n            total = total + n\n    return total`,
                hint: 'Use `for n in nums:` and check `if n % 2 == 0:`.',
                explanation: 'Checking `n % 2 == 0` accumulates only even integers cleanly in O(n) time.',
                tests: [
                  { label: 'sum_evens([1, 2, 3, 4, 6]) -> 12', args: [[1, 2, 3, 4, 6]], expected: 12 },
                  { label: 'sum_evens([5, 7, 9]) -> 0', args: [[5, 7, 9]], expected: 0 },
                  { label: 'sum_evens([10, -2, 3]) -> 8', args: [[10, -2, 3]], expected: 8 }
                ]
              },
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'fizz_label',
                title: 'Challenge 2: FizzBuzz Labeler (50 XP)',
                prompt: 'Return `"FizzBuzz"` if `n` is divisible by both 3 and 5, `"Fizz"` if divisible by 3, `"Buzz"` if by 5, otherwise `str(n)`.',
                starter_code: `def fizz_label(n):\n    # Write your conditional checks here\n    return str(n)\n`,
                solution_code: `def fizz_label(n):\n    if n % 15 == 0:\n        return "FizzBuzz"\n    elif n % 3 == 0:\n        return "Fizz"\n    elif n % 5 == 0:\n        return "Buzz"\n    return str(n)`,
                hint: 'Always check divisibility by both 3 and 5 (`n % 3 == 0 and n % 5 == 0`) BEFORE checking 3 or 5 alone.',
                explanation: 'Ordering the compound check first prevents 15 from matching `n % 3 == 0` prematurely.',
                tests: [
                  { label: 'fizz_label(15) -> "FizzBuzz"', args: [15], expected: 'FizzBuzz' },
                  { label: 'fizz_label(9) -> "Fizz"', args: [9], expected: 'Fizz' },
                  { label: 'fizz_label(10) -> "Buzz"', args: [10], expected: 'Buzz' },
                  { label: 'fizz_label(7) -> "7"', args: [7], expected: '7' }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: Python Control Flow & Loops',
            intro: 'Verify your understanding of Python ranges, conditionals, and iteration.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'What values does `range(2, 6)` generate in Python?',
                options: ['2, 3, 4, 5', '2, 3, 4, 5, 6', '1, 2, 3, 4, 5', '2, 4, 6'],
                correct_index: 0,
                explanation: 'range(start, stop) starts at `start` (inclusive) and ends before `stop` (exclusive).'
              },
              {
                questiontext: 'Which expression returns True only when integer `x` is divisible by 4?',
                options: ['x / 4 == 0', 'x % 4 == 0', 'x // 4 == 1', 'x != 4'],
                correct_index: 1,
                explanation: 'Modulo `%` computes the remainder; zero remainder means exact divisibility.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Lists, Strings & Hash Maps',
          summary: 'Transform collections and write string/vowel/frequency functions in Python.',
          lesson: {
            name: '2.1 Working with Python Lists & Strings',
            intro: 'Strings behave cleanly as sequences during loops and membership checks.',
            reading_minutes: 7,
            content: `# Lists & String Algorithms in Python

\`\`\`python
def count_targets(items, target):
    count = 0
    for item in items:
        if item == target:
            count = count + 1
    return count
\`\`\`

Use \`.lower()\` to normalize text before comparing characters.`
          },
          interactive: {
            name: 'Coding Lab 2: Live Python String & List Drills',
            intro: 'Solve two real Python coding challenges with live test execution.',
            lab_type: 'code_playground',
            cards: [
              { front: 'ch in "aeiou"', back: 'Checks character membership inside a string cleanly.' },
              { front: 'text.lower()', back: 'Normalizes uppercase letters so vowel/word matching is case-insensitive.' },
              { front: 'max_val tracking', back: 'Initialize best = nums[0] and update whenever item > best.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'count_vowels',
                title: 'Challenge 1: Count Vowels (50 XP)',
                prompt: 'Write `count_vowels(text)` to return the count of vowels (`a, e, i, o, u`, case-insensitive) in `text`.',
                starter_code: `def count_vowels(text):\n    count = 0\n    # Normalize case and count vowels\n    return count\n`,
                solution_code: `def count_vowels(text):\n    count = 0\n    for ch in text.lower():\n        if ch in "aeiou":\n            count = count + 1\n    return count`,
                hint: 'Convert `text.lower()` and loop over each character `ch`, checking against `"a"`, `"e"`, `"i"`, `"o"`, `"u"`.',
                explanation: 'Lowercasing first handles both `"A"` and `"a"` in a single pass.',
                tests: [
                  { label: 'count_vowels("Vyom Academy") -> 4', args: ['Vyom Academy'], expected: 4 },
                  { label: 'count_vowels("PYTHON") -> 1', args: ['PYTHON'], expected: 1 },
                  { label: 'count_vowels("rhythm") -> 0', args: ['rhythm'], expected: 0 }
                ]
              },
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'find_max_diff',
                title: 'Challenge 2: Max Profit / Range Spread (50 XP)',
                prompt: 'Write `find_max_diff(nums)` returning `max(nums) - min(nums)` for a non-empty list of numbers.',
                starter_code: `def find_max_diff(nums):\n    # Track or compute largest - smallest\n    return 0\n`,
                solution_code: `def find_max_diff(nums):\n    return max(nums) - min(nums)`,
                hint: 'Python provides built-in `max(nums)` and `min(nums)` helpers!',
                explanation: '`max(nums) - min(nums)` computes the value spread cleanly in O(n).',
                tests: [
                  { label: 'find_max_diff([3, 10, 6, 1]) -> 9', args: [[3, 10, 6, 1]], expected: 9 },
                  { label: 'find_max_diff([5, 5, 5]) -> 0', args: [[5, 5, 5]], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Python Strings & Lists',
            intro: 'Test list indexing, string casing, and built-in aggregation helpers.',
            timelimit: 600,
            duedate: now + 10 * DAY_MS,
            questions: [
              {
                questiontext: 'What is `len(["py", "js", "sql"])`?',
                options: ['2', '3', '7', 'Error'],
                correct_index: 1,
                explanation: '`len()` returns the count of elements in the list (3).'
              },
              {
                questiontext: 'Which method converts `"Hello"` into `"hello"` without mutating the original string?',
                options: ['text.toLower()', 'text.lower()', 'lower(text)', 'text.case()'],
                correct_index: 1,
                explanation: 'Python strings are immutable and expose `.lower()` returning a new lowercase string.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Algorithmic Problem Solving & Bug Hunt',
          summary: 'Solve classic interview puzzles and submit your final Python problem set.',
          lesson: {
            name: '3.1 Two-Pointer & Optimization Mindset',
            intro: 'Learn how simple state variables eliminate nested loops in interview problems.',
            reading_minutes: 8,
            content: `# Algorithmic Interview Drills

Look for monotonic invariants:
- Running prefix sum (\`total += x\`)
- Running minimum cost (\`best_buy = min(best_buy, price)\`)
- Reverse comparison or palindrome pointers.`
          },
          interactive: {
            name: 'Coding Lab 3: Python Interview Puzzles',
            intro: 'Pass the automated test suite for classic coding interview problems.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Running Minimum', back: 'Keep track of the lowest value seen before index i to maximize sell[i] - buy.' },
              { front: 'Early Return', back: 'Return immediately once a failure or base condition is met.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'max_profit',
                title: 'Challenge 1: Best Time to Buy & Sell Stock (60 XP)',
                prompt: 'Given daily stock `prices`, return the maximum profit achievable from one buy followed later by one sell (return `0` if no profit).',
                starter_code: `def max_profit(prices):\n    min_price = prices[0]\n    best = 0\n    # Update min_price and best profit\n    return best\n`,
                solution_code: `def max_profit(prices):\n    min_price = prices[0]\n    best = 0\n    for p in prices:\n        if p < min_price:\n            min_price = p\n        elif p - min_price > best:\n            best = p - min_price\n    return best`,
                hint: 'For each price `p`, update `min_price` if smaller, otherwise compare `p - min_price` with `best`.',
                explanation: 'Tracks the best historical buy price in a single O(n) pass with O(1) extra memory.',
                tests: [
                  { label: 'max_profit([7, 1, 5, 3, 6, 4]) -> 5', args: [[7, 1, 5, 3, 6, 4]], expected: 5 },
                  { label: 'max_profit([7, 6, 4, 3, 1]) -> 0', args: [[7, 6, 4, 3, 1]], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: Algorithm Complexity',
            intro: 'Assess your grasp of O(n) single-pass solutions.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the time complexity of the single-pass `max_profit(prices)` solution?',
                options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'],
                correct_index: 2,
                explanation: 'A single scan visits each element once with constant work per step: O(n).'
              }
            ]
          },
          assignment: {
            name: 'Python Capstone: Write a Frequency Counter Program',
            intro: 'Submit a Python function that counts word frequencies in a sentence and returns the top word.',
            instructions: 'Paste your clean Python code and edge-case notes for whitespace/casing.',
            duedate: now + 14 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'web_cloud',
      shortname: 'JS102',
      fullname: 'Coddy Track: JavaScript ES6, Arrays & Coding Drills',
      summary: 'Master modern JavaScript by solving live runnable array, object, string, and closure programming challenges right inside your browser.',
      level: 'Beginner',
      estimated_hours: 16,
      accent_color: '#4799E8',
      teacherKey: 'prof.marcus',
      forumName: 'JS102 JavaScript Challenge Lounge',
      topics: [
        {
          name: 'Topic 1: Array Methods (map, filter, reduce)',
          summary: 'Write declarative functional JavaScript pipelines tested against real datasets.',
          lesson: {
            name: '1.1 Functional Arrays in Modern JavaScript',
            intro: 'Replace verbose loops with readable `.filter()`, `.map()`, and `.reduce()` calls.',
            reading_minutes: 6,
            content: `# ES6 Functional Array Patterns

\`\`\`js
const total = prices
  .filter((p) => p > 0)
  .map((p) => p * 1.1)
  .reduce((acc, p) => acc + p, 0);
\`\`\`

Test your skills immediately in **Coding Lab 1**!`
          },
          interactive: {
            name: 'Coding Lab 1: Live ES6 Array Challenges',
            intro: 'Write JavaScript functions and verify all unit tests in the sandboxed JS runner.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Array.prototype.filter', back: 'Keeps elements where the predicate callback returns true.' },
              { front: 'Array.prototype.map', back: 'Transforms every element 1-to-1 into a new array of the same length.' },
              { front: 'Array.prototype.reduce', back: 'Folds an array into a single number, object, or value.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'filterActiveNames',
                title: 'Challenge 1: Filter & Pluck Active Learners (50 XP)',
                prompt: 'Given `users = [{ name, active }]`, return an array of `name` strings for users where `active === true`.',
                starter_code: `function filterActiveNames(users) {\n  // Return names of active users\n  return [];\n}\n`,
                solution_code: `function filterActiveNames(users) {\n  return users.filter((u) => u.active).map((u) => u.name);\n}`,
                hint: 'Chain `users.filter((u) => u.active)` with `.map((u) => u.name)`.',
                explanation: 'Chaining `.filter()` + `.map()` expresses selection and projection cleanly.',
                tests: [
                  {
                    label: 'Returns ["Priya", "Arun"]',
                    args: [[{ name: 'Priya', active: true }, { name: 'Ravi', active: false }, { name: 'Arun', active: true }]],
                    expected: ['Priya', 'Arun']
                  },
                  { label: 'Returns [] when none active', args: [[{ name: 'Sam', active: false }]], expected: [] }
                ]
              },
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'sumSquares',
                title: 'Challenge 2: Sum of Squares (50 XP)',
                prompt: 'Return the sum of squares of all numbers in `nums` (e.g. `[2, 3]` -> `4 + 9 = 13`).',
                starter_code: `function sumSquares(nums) {\n  // Use reduce or a loop\n  return 0;\n}\n`,
                solution_code: `function sumSquares(nums) {\n  return nums.reduce((acc, n) => acc + n * n, 0);\n}`,
                hint: 'Use `nums.reduce((acc, n) => acc + n * n, 0)`.',
                explanation: 'Passing `0` as the initial accumulator handles empty arrays cleanly too.',
                tests: [
                  { label: 'sumSquares([2, 3, 4]) -> 29', args: [[2, 3, 4]], expected: 29 },
                  { label: 'sumSquares([]) -> 0', args: [[]], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: JavaScript Arrays',
            intro: 'Verify map, filter, reduce, and immutability behavior.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'Which array method returns a boolean indicating whether at least one element matches?',
                options: ['filter()', 'some()', 'map()', 'forEach()'],
                correct_index: 1,
                explanation: '`some()` short-circuits and returns `true` on the first matching item.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Objects, Map/Set & String Algorithms',
          summary: 'Solve deduplication and frequency problems using ES6 Set and Map.',
          lesson: {
            name: '2.1 Hash Lookups in JavaScript (Set & Map)',
            intro: 'Solve O(n) character and grouping problems cleanly.',
            reading_minutes: 7,
            content: `# Fast Lookups with Map & Set

\`\`\`js
const seen = new Set(arr);
const unique = [...seen];
\`\`\``
          },
          interactive: {
            name: 'Coding Lab 2: JavaScript String & Object Challenges',
            intro: 'Run JavaScript character lookup and object grouping code.',
            lab_type: 'code_playground',
            cards: [
              { front: 'new Map()', back: 'Preserves insertion order and supports any key type in O(1) average time.' },
              { front: 'new Set(arr)', back: 'Automatically deduplicates array values.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'firstUniqueChar',
                title: 'Challenge 1: First Non-Repeating Character (60 XP)',
                prompt: 'Given lowercase string `s`, return the first character that appears only once, or `""` if none exists.',
                starter_code: `function firstUniqueChar(s) {\n  // Count frequencies, then scan s in order\n  return "";\n}\n`,
                solution_code: `function firstUniqueChar(s) {\n  const counts = {};\n  for (const ch of s) counts[ch] = (counts[ch] || 0) + 1;\n  for (const ch of s) if (counts[ch] === 1) return ch;\n  return "";\n}`,
                hint: 'Pass 1: count each char in an object `{}`. Pass 2: return the first `ch` with `counts[ch] === 1`.',
                explanation: 'Two O(n) linear passes avoid nested indexOf calls while keeping code crystal clear.',
                tests: [
                  { label: 'firstUniqueChar("leetcode") -> "l"', args: ['leetcode'], expected: 'l' },
                  { label: 'firstUniqueChar("aabbcc") -> ""', args: ['aabbcc'], expected: '' },
                  { label: 'firstUniqueChar("vyomv") -> "y"', args: ['vyomv'], expected: 'y' }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Objects, Set & Map',
            intro: 'Check your understanding of ES6 collections.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What is `[...new Set([1, 2, 2, 3, 1])]`?',
                options: ['[1, 2, 2, 3, 1]', '[1, 2, 3]', 'Set(3)', '3'],
                correct_index: 1,
                explanation: 'Spreading a Set converts unique entries back into an array `[1, 2, 3]`.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Chunking, State & Interview Drills',
          summary: 'Write production utility helpers and complete the JS coding capstone.',
          lesson: {
            name: '3.1 Utility Engineering in JavaScript',
            intro: 'Slice arrays cleanly for pagination and batched API uploads.',
            reading_minutes: 6,
            content: `# Batching & Utility Patterns

\`\`\`js
const page = items.slice(i, i + size);
\`\`\``
          },
          interactive: {
            name: 'Coding Lab 3: Array Chunking Challenge',
            intro: 'Implement array batching with edge-case tests.',
            lab_type: 'code_playground',
            cards: [
              { front: 'arr.slice(start, end)', back: 'Returns a shallow slice without modifying the original array.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'chunkArray',
                title: 'Challenge 1: Split Array Into Chunks (60 XP)',
                prompt: 'Write `chunkArray(arr, size)` returning nested arrays of length `size` (last chunk may be shorter).',
                starter_code: `function chunkArray(arr, size) {\n  const out = [];\n  // Step by size using slice\n  return out;\n}\n`,
                solution_code: `function chunkArray(arr, size) {\n  const out = [];\n  for (let i = 0; i < arr.length; i += size) {\n    out.push(arr.slice(i, i + size));\n  }\n  return out;\n}`,
                hint: 'Loop `for (let i = 0; i < arr.length; i += size)` and push `arr.slice(i, i + size)`.',
                explanation: '`slice(i, i + size)` automatically clamps the end to `arr.length`.',
                tests: [
                  { label: 'chunkArray([1,2,3,4,5], 2) -> [[1,2],[3,4],[5]]', args: [[1, 2, 3, 4, 5], 2], expected: [[1, 2], [3, 4], [5]] },
                  { label: 'chunkArray([1,2,3], 5) -> [[1,2,3]]', args: [[1, 2, 3], 5], expected: [[1, 2, 3]] }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: JavaScript Utility Patterns',
            intro: 'Verify slice vs splice and closure behavior.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'Does `Array.prototype.slice()` mutate the original array?',
                options: ['Yes, always', 'No, it returns a shallow copy of the range', 'Only on strings', 'Only when size > 1'],
                correct_index: 1,
                explanation: '`slice()` is non-mutating, whereas `splice()` mutates in place.'
              }
            ]
          },
          assignment: {
            name: 'JavaScript Capstone: Debounce & Retry Helper',
            intro: 'Write a clean `debounce(fn, waitMs)` or `retry(asyncFn, attempts)` utility with usage examples.',
            instructions: 'Submit your ES6 implementation and explain how timers or promises handle rapid calls.',
            duedate: now + 15 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'data',
      shortname: 'SQL105',
      fullname: 'Coddy Track: Interactive SQL Playground & Queries',
      summary: 'Practice real SQL queries in an inbuilt SQLite sandbox: SELECT, WHERE, JOINs, GROUP BY aggregations, and analytical insights.',
      level: 'Beginner',
      estimated_hours: 14,
      accent_color: '#8B7CF6',
      teacherKey: 'prof.marcus',
      forumName: 'SQL105 Query Optimization Forum',
      topics: [
        {
          name: 'Topic 1: SELECT, WHERE & ORDER BY Queries',
          summary: 'Write live SQL queries against an in-memory relational dataset.',
          lesson: {
            name: '1.1 Anatomy of a SELECT Query',
            intro: 'Filter, project, and sort rows directly against SQL tables.',
            reading_minutes: 6,
            content: `# SQL Fundamentals

Sample schema in **SQL Lab 1**:
- \`learners(id, name, track, score, country)\`

\`\`\`sql
SELECT name, score
FROM learners
WHERE score >= 90
ORDER BY score DESC;
\`\`\``
          },
          interactive: {
            name: 'SQL Lab 1: Live SELECT & Filtering Playground',
            intro: 'Execute real SQL queries in the inbuilt SQLite sandbox and inspect live result tables.',
            lab_type: 'code_playground',
            cards: [
              { front: 'WHERE Clause', back: 'Filters individual rows BEFORE grouping or sorting.' },
              { front: 'ORDER BY ... DESC', back: 'Sorts results from highest to lowest.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'sql',
                title: 'SQL Challenge 1: Top Scoring India Learners (50 XP)',
                prompt: 'Table `learners(id, name, track, score, country)`: Select `name` and `score` for learners in `"India"` with `score >= 85`, ordered by `score DESC`.',
                setup_sql: `
                  CREATE TABLE learners (id INTEGER, name TEXT, track TEXT, score INTEGER, country TEXT);
                  INSERT INTO learners VALUES (1, 'Priya', 'Python', 94, 'India');
                  INSERT INTO learners VALUES (2, 'Arun', 'Cloud', 88, 'India');
                  INSERT INTO learners VALUES (3, 'Alex', 'JS', 91, 'USA');
                  INSERT INTO learners VALUES (4, 'Ravi', 'SQL', 72, 'India');
                `,
                starter_code: `-- Select name, score for India learners with score >= 85\nSELECT name, score\nFROM learners\n`,
                solution_code: `SELECT name, score\nFROM learners\nWHERE country = 'India' AND score >= 85\nORDER BY score DESC;`,
                hint: 'Add `WHERE country = \'India\' AND score >= 85 ORDER BY score DESC;`.',
                explanation: 'Filters on both predicates cleanly before sorting highest score first.',
                expected_rows: [
                  { name: 'Priya', score: 94 },
                  { name: 'Arun', score: 88 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: SQL Filtering & Sorting',
            intro: 'Verify SQL execution clauses and comparison syntax.',
            timelimit: 600,
            duedate: now + 9 * DAY_MS,
            questions: [
              {
                questiontext: 'Which SQL clause filters rows before sorting or grouping?',
                options: ['ORDER BY', 'WHERE', 'LIMIT', 'SELECT'],
                correct_index: 1,
                explanation: 'WHERE evaluates row predicates right after FROM/JOIN.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: JOINs & GROUP BY Aggregations',
          summary: 'Aggregate revenue and counts across normalized tables using JOIN and GROUP BY.',
          lesson: {
            name: '2.1 Summarizing Data with GROUP BY',
            intro: 'Turn raw transaction rows into KPI summaries.',
            reading_minutes: 7,
            content: `# JOIN + GROUP BY Analytics

Tables in **SQL Lab 2**:
- \`courses(id, title, category)\`
- \`enrollments(id, course_id, fee)\``
          },
          interactive: {
            name: 'SQL Lab 2: Live JOIN & GROUP BY Challenge',
            intro: 'Run multi-table aggregation queries inside SQLite.',
            lab_type: 'code_playground',
            cards: [
              { front: 'INNER JOIN', back: 'Combines rows matching on foreign key `enrollments.course_id = courses.id`.' },
              { front: 'GROUP BY + SUM()', back: 'Collapses rows per category to compute totals or averages.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'sql',
                title: 'SQL Challenge 2: Revenue Per Course (60 XP)',
                prompt: 'Join `courses` (`id, title`) and `enrollments` (`id, course_id, fee`) to return `title` and `SUM(fee) AS total_revenue`, grouped by `courses.id` ordered by `total_revenue DESC`.',
                setup_sql: `
                  CREATE TABLE courses (id INTEGER, title TEXT);
                  CREATE TABLE enrollments (id INTEGER, course_id INTEGER, fee INTEGER);
                  INSERT INTO courses VALUES (1, 'Python Bootcamp'), (2, 'SQL Mastery');
                  INSERT INTO enrollments VALUES (1, 1, 100), (2, 1, 100), (3, 2, 150);
                `,
                starter_code: `SELECT c.title, SUM(e.fee) AS total_revenue\nFROM courses c\n-- Add JOIN, GROUP BY, ORDER BY\n`,
                solution_code: `SELECT c.title, SUM(e.fee) AS total_revenue\nFROM courses c\nJOIN enrollments e ON e.course_id = c.id\nGROUP BY c.id, c.title\nORDER BY total_revenue DESC;`,
                hint: 'Use `JOIN enrollments e ON e.course_id = c.id`, then `GROUP BY c.id, c.title` and `ORDER BY total_revenue DESC`.',
                explanation: 'Joining on `course_id` and grouping per course rolls up enrollment revenue cleanly.',
                expected_rows: [
                  { title: 'Python Bootcamp', total_revenue: 200 },
                  { title: 'SQL Mastery', total_revenue: 150 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: JOIN & Aggregation',
            intro: 'Verify GROUP BY and HAVING semantics.',
            timelimit: 600,
            duedate: now + 12 * DAY_MS,
            questions: [
              {
                questiontext: 'Which clause filters groups AFTER `GROUP BY` aggregation?',
                options: ['WHERE', 'HAVING', 'DISTINCT', 'ORDER BY'],
                correct_index: 1,
                explanation: 'HAVING filters grouped aggregate expressions like `COUNT(*) > 5`.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: HAVING, Subqueries & Analytical Insights',
          summary: 'Identify high-performing cohorts and submit an executive SQL report.',
          lesson: {
            name: '3.1 Filtering Aggregates with HAVING',
            intro: 'Combine GROUP BY, COUNT, and HAVING cleanly.',
            reading_minutes: 6,
            content: `# Post-Aggregation Filtering

Use \`HAVING COUNT(*) >= 2\` to surface popular tracks or high-frequency events.`
          },
          interactive: {
            name: 'SQL Lab 3: Cohort Threshold Query',
            intro: 'Find tracks with at least 2 active learners.',
            lab_type: 'code_playground',
            cards: [
              { front: 'COUNT(*)', back: 'Counts rows inside each grouped bucket.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'sql',
                title: 'SQL Challenge 3: Popular Tracks (60 XP)',
                prompt: 'From `learners(id, name, track)`, return `track` and `COUNT(*) AS cnt` for tracks with `COUNT(*) >= 2`, ordered by `cnt DESC`.',
                setup_sql: `
                  CREATE TABLE learners (id INTEGER, name TEXT, track TEXT);
                  INSERT INTO learners VALUES (1, 'A', 'Python'), (2, 'B', 'Python'), (3, 'C', 'Python'), (4, 'D', 'Rust');
                `,
                starter_code: `SELECT track, COUNT(*) AS cnt\nFROM learners\n-- Group and filter tracks with cnt >= 2\n`,
                solution_code: `SELECT track, COUNT(*) AS cnt\nFROM learners\nGROUP BY track\nHAVING COUNT(*) >= 2\nORDER BY cnt DESC;`,
                hint: 'Add `GROUP BY track HAVING COUNT(*) >= 2 ORDER BY cnt DESC;`.',
                explanation: '`HAVING COUNT(*) >= 2` excludes single-learner tracks cleanly.',
                expected_rows: [
                  { track: 'Python', cnt: 3 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: Subqueries & Reporting',
            intro: 'Confirm SQL evaluation order.',
            timelimit: 600,
            duedate: now + 16 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the logical SQL execution order of SELECT, FROM, WHERE, GROUP BY?',
                options: ['SELECT -> FROM -> WHERE -> GROUP BY', 'FROM -> WHERE -> GROUP BY -> SELECT', 'WHERE -> GROUP BY -> SELECT -> FROM', 'GROUP BY -> FROM -> WHERE -> SELECT'],
                correct_index: 1,
                explanation: 'SQL resolves sources (FROM), filters rows (WHERE), groups (GROUP BY), and then projects columns (SELECT).'
              }
            ]
          },
          assignment: {
            name: 'SQL Capstone: Design an LMS Enrollment Summary Query',
            intro: 'Write a SQL query joining courses, sections, and completions to compute completion percentage per course.',
            instructions: 'Submit your SQL query and explain how LEFT JOIN prevents missing courses with zero completions.',
            duedate: now + 16 * DAY_MS,
            grade: 100
          }
        }
      ]
    }
  ];
}

function seedCoddyTracks(db, { now = Date.now(), categories, users } = {}) {
  const specs = getCoddyCourseSpecs(now);
  const createdIds = [];

  for (const spec of specs) {
    const exists = db.prepare('SELECT id FROM mdl_course WHERE shortname = ?').get(spec.shortname);
    if (exists) continue;

    // Resolve category id & teacher id even when migrating an already-seeded DB
    let catId = categories && categories[spec.categoryKey];
    if (!catId) {
      const catMap = {
        cs_ai: 'CAT-CS',
        web_cloud: 'CAT-WEB',
        data: 'CAT-DATA'
      };
      const row = db.prepare('SELECT id FROM mdl_course_categories WHERE idnumber = ?').get(catMap[spec.categoryKey]);
      catId = row ? row.id : 1;
    }

    let teacherId = users && users[spec.teacherKey];
    if (!teacherId) {
      const uRow = db.prepare('SELECT id FROM mdl_user WHERE username = ?').get(spec.teacherKey)
        || db.prepare("SELECT id FROM mdl_user WHERE username = 'admin'").get();
      teacherId = uRow ? uRow.id : 1;
    }

    const courseId = createCourse(db, {
      category: catId,
      shortname: spec.shortname,
      fullname: spec.fullname,
      summary: spec.summary,
      course_type: 'self_paced',
      source_origin: 'native',
      level: spec.level,
      estimated_hours: spec.estimated_hours,
      accent_color: spec.accent_color,
      startdate: now - 3 * DAY_MS,
      enddate: now + 90 * DAY_MS,
      created_by: teacherId,
      teacherIds: [teacherId]
    });

    const sec0 = db.prepare('SELECT id FROM mdl_course_sections WHERE course = ? AND section = 0').get(courseId);
    addForumActivity(db, {
      course: courseId,
      sectionId: sec0.id,
      name: spec.forumName,
      intro: 'Share solutions, ask debugging hints, and compare code approaches.',
      sortorder: 1
    });

    spec.topics.forEach((topic, tIdx) => {
      const sectionId = createSection(db, {
        course: courseId,
        section: tIdx + 1,
        name: topic.name,
        summary: topic.summary
      });

      addPageActivity(db, {
        course: courseId,
        sectionId,
        name: topic.lesson.name,
        intro: topic.lesson.intro,
        content: topic.lesson.content,
        reading_minutes: topic.lesson.reading_minutes,
        sortorder: 1
      });

      addInteractiveActivity(db, {
        course: courseId,
        sectionId,
        name: topic.interactive.name,
        intro: topic.interactive.intro,
        lab_type: topic.interactive.lab_type,
        cards: topic.interactive.cards,
        steps: topic.interactive.steps,
        sortorder: 2
      });

      addQuizActivity(db, {
        course: courseId,
        sectionId,
        name: topic.quiz.name,
        intro: topic.quiz.intro,
        timelimit: topic.quiz.timelimit,
        duedate: topic.quiz.duedate,
        questions: topic.quiz.questions,
        sortorder: 3
      });

      if (topic.assignment) {
        addAssignmentActivity(db, {
          course: courseId,
          sectionId,
          name: topic.assignment.name,
          intro: topic.assignment.intro,
          instructions: topic.assignment.instructions,
          duedate: topic.assignment.duedate,
          grade: topic.assignment.grade,
          sortorder: 4
        });
      }
    });

    // Enrol Alex demo student in PY101 automatically so learners can launch immediately
    if (spec.shortname === 'PY101') {
      const alex = db.prepare("SELECT id FROM mdl_user WHERE username = 'alex.student'").get();
      if (alex) {
        enrolUserInCourse(db, { userid: alex.id, courseid: courseId });
      }
    }

    createdIds.push(courseId);
  }

  return createdIds;
}

module.exports = {
  seedCoddyTracks
};
