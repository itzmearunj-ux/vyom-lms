'use strict';

const config = require('../config');
const { ensureContext } = require('../lib/auth');
const {
  createCourse,
  createSection,
  addPageActivity,
  addForumActivity,
  addAssignmentActivity,
  addQuizActivity,
  addInteractiveActivity
} = require('../lib/courseBuilder');

const DAY_MS = 86400000;

function getCbseJeeSpecs(now) {
  return [
    {
      shortname: 'MATH910',
      fullname: 'CBSE Classes 9–10 Mathematics: Quadratics, Coordinate & Trigonometry',
      summary: 'NCERT & CBSE Classes 9–10 Maths with interactive quadratic discriminant labs, coordinate geometry solvers, formula flashcards, animations, and board quizzes.',
      level: 'Beginner',
      estimated_hours: 24,
      accent_color: '#635BDA',
      forumName: 'MATH910 CBSE Board Doubt Arena',
      topics: [
        {
          name: 'Topic 1: Polynomials & Quadratic Equations (D = b² - 4ac)',
          summary: 'Master roots, nature of roots via discriminant D, and factorization.',
          lesson: {
            name: '1.1 Quadratic Formula & Nature of Roots',
            intro: 'CBSE Class 10 Chapter 4 core derivation and root classification.',
            reading_minutes: 8,
            content: `# Quadratic Equations ($ax^2 + bx + c = 0$)

1. **Discriminant**: $D = b^2 - 4ac$
   - $D > 0$: Two distinct real roots
   - $D = 0$: Two equal real roots ($x = -b / 2a$)
   - $D < 0$: No real roots (complex conjugates)
2. **Vieta Relations**: $\\alpha + \\beta = -b/a$, $\\alpha\\beta = c/a$.`
          },
          interactive: {
            name: 'Interactive Lab 1: Quadratic Discriminant & Roots Classifier',
            intro: 'Flip CBSE formula cards and write a Python discriminant checker to verify real roots.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Discriminant D > 0', back: 'Guarantees two distinct real x-intercepts on the parabola.' },
              { front: 'D = 0 (Equal Roots)', back: 'Parabola touches the x-axis at exactly one vertex point (-b/2a, 0).' },
              { front: 'Product of Roots', back: 'For ax^2 + bx + c = 0, product alpha * beta = c / a.' }
            ],
            steps: [
              {
                title: 'Concept Check: Equal Roots Condition',
                prompt: 'For $2x^2 + kx + 8 = 0$ to have two equal real roots, what positive value must $k$ take?',
                code: 'D = k^2 - 4*(2)*(8) = 0',
                options: ['4', '8', '16', '32'],
                correct_index: 1,
                hint: 'Set k^2 = 64 and take the positive square root.',
                explanation: 'k^2 - 64 = 0 gives k = 8 (or -8).'
              },
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'discriminant',
                title: 'Interactive Solver: Compute Discriminant D (50 XP)',
                prompt: 'Implement `discriminant(a, b, c)` returning `b * b - 4 * a * c`.',
                starter_code: `def discriminant(a, b, c):\n    # Compute b^2 - 4ac\n    return 0\n`,
                solution_code: `def discriminant(a, b, c):\n    return b * b - 4 * a * c`,
                hint: 'Return `b * b - 4 * a * c`.',
                explanation: 'Evaluating `b^2 - 4ac` determines real vs non-real roots instantly.',
                tests: [
                  { label: 'x^2 - 5x + 6 = 0 -> D = 1', args: [1, -5, 6], expected: 1 },
                  { label: 'x^2 - 4x + 4 = 0 -> D = 0', args: [1, -4, 4], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: CBSE Polynomials & Quadratics',
            intro: 'Board-style MCQs on zeroes of polynomials and discriminants.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'If the sum of zeroes of $x^2 - 5x + 6$ is $\\alpha + \\beta$, what is $\\alpha + \\beta$?',
                options: ['-5', '5', '6', '-6'],
                correct_index: 1,
                explanation: 'Sum of roots = -b / a = -(-5) / 1 = 5.'
              },
              {
                questiontext: 'If $D < 0$ for $ax^2 + bx + c = 0$ ($a, b, c \\in \\mathbb{R}$), how many real roots exist?',
                options: ['2', '1', '0', 'Infinite'],
                correct_index: 2,
                explanation: 'Negative discriminant yields no real square root.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Coordinate Geometry, Lines & Triangles',
          summary: 'Distance formula, midpoint, section formula, and similarity criteria (AA, SAS, SSS).',
          lesson: {
            name: '2.1 Distance & Section Formula (Class 9–10)',
            intro: 'Connect algebraic coordinates cleanly with Euclidean geometry.',
            reading_minutes: 7,
            content: `# Coordinate Geometry Essentials

- **Distance Squared**: $(x_2 - x_1)^2 + (y_2 - y_1)^2$
- **Midpoint**: $((x_1 + x_2)/2,\\; (y_1 + y_2)/2)$
- **Area Ratio of Similar Triangles**: $(s_1 / s_2)^2$.`
          },
          interactive: {
            name: 'Interactive Lab 2: Coordinate Distance & Similarity Lab',
            intro: 'Practice Euclidean distance computations and triangle similarity.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Section Formula (m:n)', back: 'P = ((m*x2 + n*x1)/(m+n), (m*y2 + n*y1)/(m+n)).' },
              { front: 'BPT / Thales Theorem', back: 'A line parallel to one side of a triangle divides the other two sides in the same ratio.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'distance_sq',
                title: 'Interactive Solver: Distance Squared Between Two Points (50 XP)',
                prompt: 'Write `distance_sq(x1, y1, x2, y2)` returning `(x2 - x1)^2 + (y2 - y1)^2`.',
                starter_code: `def distance_sq(x1, y1, x2, y2):\n    # Compute squared Euclidean distance\n    return 0\n`,
                solution_code: `def distance_sq(x1, y1, x2, y2):\n    dx = x2 - x1\n    dy = y2 - y1\n    return dx * dx + dy * dy`,
                hint: 'Let `dx = x2 - x1` and `dy = y2 - y1`, then return `dx * dx + dy * dy`.',
                explanation: 'Avoiding `sqrt` keeps triangle side comparisons exact integers!',
                tests: [
                  { label: '(0,0) to (3,4) -> 25', args: [0, 0, 3, 4], expected: 25 },
                  { label: '(1,2) to (4,6) -> 25', args: [1, 2, 4, 6], expected: 25 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Coordinate Geometry & Triangles',
            intro: 'CBSE NCERT Class 9–10 checkpoint quiz.',
            timelimit: 600,
            duedate: now + 10 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the midpoint of the segment joining $(4, -2)$ and $(8, 6)$?',
                options: ['(6, 2)', '(12, 4)', '(2, 4)', '(6, 4)'],
                correct_index: 0,
                explanation: '((4+8)/2, (-2+6)/2) = (6, 2).'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Trigonometry Identities & Surface Areas',
          summary: 'Master sin/cos/tan standard angles and CBSE board problem solving.',
          lesson: {
            name: '3.1 Fundamental Trigonometric Identities',
            intro: 'Standard angle table ($0°, 30°, 45°, 60°, 90°$) and Pythagorean identities.',
            reading_minutes: 7,
            content: `# Trigonometry Core

- $\\sin^2\\theta + \\cos^2\\theta = 1$
- $1 + \\tan^2\\theta = \\sec^2\\theta$
- $\\sin 30° = 1/2$, $\\cos 60° = 1/2$, $\\tan 45° = 1$.`
          },
          interactive: {
            name: 'Interactive Lab 3: Trig Identities Explorer',
            intro: 'Review standard angles and solve identity challenges.',
            lab_type: 'mixed',
            cards: [
              { front: 'tan(45 deg)', back: 'Equals 1 (opposite equals adjacent).' },
              { front: 'sin^2 A + cos^2 A', back: 'Always equals 1 for all angles A.' }
            ],
            steps: [
              {
                title: 'Evaluate Exact Angle Expression',
                prompt: 'What is the value of $\\sin 30° + \\cos 60° - \\tan 45°$?',
                code: 'sin(30) = 0.5, cos(60) = 0.5, tan(45) = 1',
                options: ['1', '0', '0.5', '2'],
                correct_index: 1,
                hint: 'Substitute 1/2 + 1/2 - 1.',
                explanation: '0.5 + 0.5 - 1 = 0.'
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: CBSE Trigonometry & Mensuration',
            intro: 'Evaluate standard values and sphere/cone formulas.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the volume ratio of a cone to a cylinder having the same base radius and height?',
                options: ['1 : 2', '1 : 3', '2 : 3', '1 : 4'],
                correct_index: 1,
                explanation: 'V_cone = (1/3) pi r^2 h while V_cyl = pi r^2 h.'
              }
            ]
          },
          assignment: {
            name: 'CBSE Class 9–10 Maths Mixed Problem Sheet',
            intro: 'Solve 3 board-level proofs covering BPT, quadratic heights/distances, and cylinder-cone combination.',
            instructions: 'Write structured step-by-step proofs and final boxed units.',
            duedate: now + 14 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      shortname: 'MATH1112',
      fullname: 'CBSE & JEE Classes 11–12 Mathematics: Calculus, Matrices & Vectors',
      summary: 'NCERT & JEE Main/Advanced preparation across limits, derivatives, definite integration, matrices/determinants, and 3D vectors with interactive solvers.',
      level: 'Intermediate',
      estimated_hours: 32,
      accent_color: '#2563EB',
      forumName: 'MATH1112 JEE Calculus & Algebra Forum',
      topics: [
        {
          name: 'Topic 1: Limits, Derivatives & Maxima/Minima',
          summary: 'Compute derivatives, critical points, and tangent slopes with interactive checks.',
          lesson: {
            name: '1.1 Differentiation & JEE Optimization Rules',
            intro: 'Master chain rule, product rule, and second-derivative extrema tests.',
            reading_minutes: 9,
            content: `# Calculus Foundations (Classes 11–12 / JEE)

- $\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$
- Power Rule: $\\frac{d}{dx}(a x^n) = a \\cdot n \\cdot x^{n-1}$
- Local minimum occurs where $f'(c) = 0$ and $f''(c) > 0$.`
          },
          interactive: {
            name: 'Interactive Lab 1: Power Rule Derivative & Extrema Lab',
            intro: 'Verify JEE calculus identities and code a polynomial term derivative evaluator.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Chain Rule', back: 'd/dx f(g(x)) = f\'(g(x)) * g\'(x).' },
              { front: 'L\'Hopital Rule (0/0)', back: 'Differentiate numerator and denominator independently when form is 0/0 or inf/inf.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'poly_deriv_at',
                title: 'Calculus Program: Evaluate d/dx(a * x^n) at x (60 XP)',
                prompt: 'Implement `poly_deriv_at(a, n, x)` returning the exact derivative value `a * n * (x ** (n - 1))` (or `0` if `n == 0`).',
                starter_code: `def poly_deriv_at(a, n, x):\n    if n == 0:\n        return 0\n    # Compute a * n * x^(n-1) using a loop or **\n    return 0\n`,
                solution_code: `def poly_deriv_at(a, n, x):\n    if n == 0:\n        return 0\n    p = 1\n    for _ in range(n - 1):\n        p = p * x\n    return a * n * p`,
                hint: 'For `n > 0`, multiply `x` cleanly `n - 1` times and return `a * n * p`.',
                explanation: 'Derivative of $3x^2$ at $x=4$ is $6(4) = 24$.',
                tests: [
                  { label: 'd/dx(3x^2) at x=4 -> 24', args: [3, 2, 4], expected: 24 },
                  { label: 'd/dx(5) at x=7 -> 0', args: [5, 0, 7], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: JEE Limits & Differentiation',
            intro: 'Timed JEE/CBSE calculus checkpoint.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'What is $\\lim_{x \\to 0} \\frac{\\sin(5x)}{x}$?',
                options: ['1', '5', '1/5', '0'],
                correct_index: 1,
                explanation: 'Rewrite as 5 * sin(5x)/(5x) -> 5 * 1 = 5.'
              },
              {
                questiontext: 'At a local maximum of smooth $f(x)$, which holds?',
                options: ["f'(x) = 0 and f''(x) < 0", "f'(x) = 0 and f''(x) > 0", "f'(x) > 0 always", "f''(x) = 0 always"],
                correct_index: 0,
                explanation: 'Downward concavity (negative second derivative) at stationary point marks a local peak.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Matrices, Determinants & Linear Systems',
          summary: 'Compute determinants, inverses, and solve Cramer system checks.',
          lesson: {
            name: '2.1 Determinants & Invertibility (Class 12)',
            intro: 'When $\\det(A) \\neq 0$, a square matrix $A$ is invertible ($A^{-1} = \\text{adj}(A)/|A|$).',
            reading_minutes: 8,
            content: `# Matrices & Determinants

- $|\\begin{smallmatrix} a & b \\\\ c & d \\end{smallmatrix}| = ad - bc$
- $|AB| = |A||B|$ and $|kA| = k^n |A|$ for $n \\times n$ matrix $A$.`
          },
          interactive: {
            name: 'Interactive Lab 2: 2x2 Determinant Solver',
            intro: 'Build a live matrix determinant calculator and verify invertibility.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Singular Matrix', back: 'det(A) == 0; inverse does NOT exist.' },
              { front: '|kA| Property', back: 'Scaling an n x n matrix by k multiplies determinant by k^n.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'det2x2',
                title: 'Matrix Program: Compute 2x2 Determinant (50 XP)',
                prompt: 'Given `a, b, c, d` representing row-major matrix `[[a, b], [c, d]]`, return `a * d - b * c`.',
                starter_code: `function det2x2(a, b, c, d) {\n  // Return determinant ad - bc\n  return 0;\n}\n`,
                solution_code: `function det2x2(a, b, c, d) {\n  return a * d - b * c;\n}`,
                hint: 'Multiply main diagonal `a * d` minus off-diagonal `b * c`.',
                explanation: 'Determinant checks linear independence and area scaling factor.',
                tests: [
                  { label: 'det([[4, 3], [2, 5]]) -> 14', args: [4, 3, 2, 5], expected: 14 },
                  { label: 'det([[2, 4], [1, 2]]) -> 0', args: [2, 4, 1, 2], expected: 0 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Matrices & Determinants',
            intro: 'Board & JEE Main properties quiz.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'If $A$ is a $3 \\times 3$ matrix with $|A| = 4$, what is $|2A|$?',
                options: ['8', '16', '32', '64'],
                correct_index: 2,
                explanation: '|kA| = k^n |A| = 2^3 * 4 = 8 * 4 = 32.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Definite Integrals & 3D Vectors',
          summary: 'Evaluate King property integrals and 3D vector dot/cross checks.',
          lesson: {
            name: '3.1 3D Vector Dot Product & Orthogonal Vectors',
            intro: 'Two non-zero vectors are perpendicular iff $\\vec{u} \\cdot \\vec{v} = 0$.',
            reading_minutes: 8,
            content: `# Definite Integration & Vectors

- **King Property**: $\\int_a^b f(x)dx = \\int_a^b f(a+b-x)dx$
- **Vector Dot Product**: $u_1 v_1 + u_2 v_2 + u_3 v_3$.`
          },
          interactive: {
            name: 'Interactive Lab 3: 3D Vector Orthogonality Checker',
            intro: 'Flip vector cards and compute 3D dot products.',
            lab_type: 'mixed',
            cards: [
              { front: 'Orthogonal Vectors', back: 'Dot product u . v = 0 (cos 90 = 0).' },
              { front: 'Area of Parallelogram', back: '|u x v| equals parallelogram area.' }
            ],
            steps: [
              {
                title: 'Find Constant k for Perpendicular Vectors',
                prompt: 'If $\\vec{a} = 2\\hat{i} + k\\hat{j} - \\hat{k}$ is perpendicular to $\\vec{b} = 3\\hat{i} - 2\\hat{j} + 4\\hat{k}$, find $k$.',
                code: '2*3 + k*(-2) + (-1)*4 = 0',
                options: ['1', '2', '3', '-1'],
                correct_index: 0,
                hint: 'Solve 6 - 2k - 4 = 0 -> 2k = 2.',
                explanation: 'Setting dot product to zero gives 2 - 2k = 0, so k = 1.'
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: Integrals & Vectors',
            intro: 'Assess symmetric integral bounds and 3D dot products.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'What is $\\int_{-2}^{2} x^3 \\cos^2(x)\\,dx$?',
                options: ['8', '4', '0', '16'],
                correct_index: 2,
                explanation: 'x^3 cos^2(x) is an odd function integrated over symmetric bounds [-2, 2], giving 0.'
              }
            ]
          },
          assignment: {
            name: 'JEE Calculus & Vector Problem Set',
            intro: 'Submit step-by-step solutions for 2 area-under-curve definite integrals and 1 shortest-distance skew lines problem.',
            instructions: 'Show substitutions, limits, and final simplified rational/radical form.',
            duedate: now + 15 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      shortname: 'PHY1112',
      fullname: 'CBSE & JEE Classes 11–12 Physics: Mechanics, Electrostatics & Optics',
      summary: 'Master NCERT & JEE Physics concepts through interactive motion simulators, circuit calculations, orbital animations, and concept quizzes.',
      level: 'Intermediate',
      estimated_hours: 30,
      accent_color: '#0D9488',
      forumName: 'PHY1112 Physics Concept & Derivation Forum',
      topics: [
        {
          name: 'Topic 1: Kinematics, Projectile Motion & Newton Laws',
          summary: 'Analyze 2D parabolic trajectories, maximum range, and free-body friction.',
          lesson: {
            name: '1.1 Projectile Motion & Equations of Motion',
            intro: 'CBSE Class 11 & JEE Mechanics core kinematics derivations.',
            reading_minutes: 8,
            content: `# Kinematics & Projectiles

- Maximum Height: $H = \\frac{u^2 \\sin^2\\theta}{2g}$
- Time of Flight: $T = \\frac{2u\\sin\\theta}{g}$
- Range: $R = \\frac{u^2 \\sin(2\\theta)}{g}$ (max at $\\theta = 45°$, where $\\sin 90° = 1$).`
          },
          interactive: {
            name: 'Interactive Physics Lab 1: Max Projectile Range Calculator',
            intro: 'Review mechanics flashcards and code a physics energy/range solver.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Range Max Angle', back: '45 degrees maximizes range R = u^2 / g on level ground.' },
              { front: 'Kinetic Energy', back: 'K = (1/2) * m * v^2; scalar quantity in Joules.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'max_height',
                title: 'Physics Simulator: Max Projectile Height at 90° (g=10) (60 XP)',
                prompt: 'Implement `max_height(u)` returning `(u * u) // 20` (for vertical launch using $g = 10\\text{ m/s}^2$, integer height in meters).',
                starter_code: `def max_height(u):\n    # Compute H = u^2 / (2 * 10)\n    return 0\n`,
                solution_code: `def max_height(u):\n    return (u * u) // 20`,
                hint: 'For $g = 10$, $2g = 20$; use floor division `(u * u) // 20`.',
                explanation: 'At initial speed 20 m/s upward, peak height H = 400 / 20 = 20 meters.',
                tests: [
                  { label: 'u = 20 m/s -> H = 20 m', args: [20], expected: 20 },
                  { label: 'u = 40 m/s -> H = 80 m', args: [40], expected: 80 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: JEE Mechanics & Kinematics',
            intro: 'Verify projectile time, range ratios, and inertia.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'For which two complementary launch angles (with equal speed $u$) are horizontal ranges equal on level ground?',
                options: ['30 deg and 45 deg', '30 deg and 60 deg', '15 deg and 60 deg', '20 deg and 50 deg'],
                correct_index: 1,
                explanation: 'Range is equal for complementary angles theta and (90 - theta): 30 deg + 60 deg = 90 deg.'
              },
              {
                questiontext: 'At the topmost point of a projectile launched at angle $\\theta < 90°$, its velocity and acceleration vectors are:',
                options: ['Parallel', 'Antiparallel', 'Perpendicular (90 deg)', 'Zero both'],
                correct_index: 2,
                explanation: 'Horizontal velocity v_x is perpendicular to downward gravity g.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Electrostatics & Current Electricity (Class 12)',
          summary: 'Coulomb force, Gauss law, Kirchhoff rules, and resistor networks.',
          lesson: {
            name: '2.1 Equivalent Resistance & Capacitance',
            intro: 'Simplify parallel/series circuits quickly for CBSE & JEE problems.',
            reading_minutes: 8,
            content: `# Current Electricity & Electrostatics

- Series Resistors: $R_{eq} = R_1 + R_2$
- Parallel Resistors: $R_{eq} = \\frac{R_1 R_2}{R_1 + R_2}$.`
          },
          interactive: {
            name: 'Interactive Physics Lab 2: Parallel Circuit Solver',
            intro: 'Compute equivalent resistance for parallel branches in JavaScript.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Gauss Law', back: 'Closed electric flux Phi = Q_enclosed / epsilon_0.' },
              { front: 'Kirchhoff Junction Rule', back: 'Sum of currents entering equals sum leaving (charge conservation).' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'parallelResistance',
                title: 'Circuit Program: Parallel Equivalent Resistance (50 XP)',
                prompt: 'Return `(r1 * r2) / (r1 + r2)` rounded to 2 decimal places (`Number(val.toFixed(2))`).',
                starter_code: `function parallelResistance(r1, r2) {\n  // Compute (r1 * r2) / (r1 + r2)\n  return 0;\n}\n`,
                solution_code: `function parallelResistance(r1, r2) {\n  return Number(((r1 * r2) / (r1 + r2)).toFixed(2));\n}`,
                hint: 'Compute `(r1 * r2) / (r1 + r2)` cleanly.',
                explanation: 'Two parallel 6-ohm resistors yield 3 ohms.',
                tests: [
                  { label: 'parallelResistance(6, 6) -> 3', args: [6, 6], expected: 3 },
                  { label: 'parallelResistance(3, 6) -> 2', args: [3, 6], expected: 2 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Electrostatics & Circuits',
            intro: 'Class 12 CBSE & JEE Physics electricity assessment.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What physical conservation law underlies Kirchhoff’s Loop Rule ($\\sum \\Delta V = 0$)?',
                options: ['Conservation of Charge', 'Conservation of Energy', 'Conservation of Angular Momentum', 'Conservation of Mass'],
                correct_index: 1,
                explanation: 'Conservative electrostatic fields yield zero net work around any closed circuit loop.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Ray Optics, Wave Optics & Modern Physics',
          summary: 'Thin lens formula, Young double-slit fringe width, and photoelectric effect.',
          lesson: {
            name: '3.1 Lens Maker & Photoelectric Equations',
            intro: 'Essential Class 12 Term-2 optics and dual-nature formulas.',
            reading_minutes: 7,
            content: `# Optics & Modern Physics

- Lens Formula: $\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}$
- Einstein Photoelectric Equation: $K_{max} = h\\nu - \\phi_0$.`
          },
          interactive: {
            name: 'Interactive Physics Lab 3: Photoelectric Threshold Check',
            intro: 'Practice work-function and interference wave concepts.',
            lab_type: 'mixed',
            cards: [
              { front: 'Fringe Width (beta)', back: 'beta = (lambda * D) / d in Young Double Slit Experiment.' }
            ],
            steps: [
              {
                title: 'Photoelectric Stopping Potential Concept',
                prompt: 'Increasing light frequency above threshold $\\nu_0$ (at fixed intensity) directly increases:',
                code: 'K_max = e * V_s = h * nu - phi_0',
                options: ['Maximum kinetic energy of emitted photoelectrons', 'Work function phi_0 of the metal', 'Time delay before emission', 'Rest mass of electrons'],
                correct_index: 0,
                hint: 'Look at K_max = h*nu - phi_0: metal work function phi_0 stays constant.',
                explanation: 'Higher photon energy h*nu transfers greater maximum kinetic energy to ejected electrons.'
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: Optics & Dual Nature',
            intro: 'Verify focal length signs and interference concepts.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the focal length sign convention of a converging (convex) glass lens in air?',
                options: ['Negative (-)', 'Positive (+)', 'Zero', 'Imaginary'],
                correct_index: 1,
                explanation: 'Parallel rays focus on the +x image side, giving f > 0.'
              }
            ]
          },
          assignment: {
            name: 'Physics Lab Analysis: Projectile & Lens Verification',
            intro: 'Submit derivations/calculations for one oblique projectile trajectory and one double-convex lens image formation.',
            instructions: 'Include ray direction signs and SI units throughout.',
            duedate: now + 15 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      shortname: 'CHEM1112',
      fullname: 'CBSE & JEE Classes 11–12 Chemistry: Atomic, Equilibrium & Organic',
      summary: 'Interactive NCERT & JEE Chemistry across stoichiometry/molarity, quantum numbers, chemical equilibrium, thermodynamics, and organic mechanisms.',
      level: 'Intermediate',
      estimated_hours: 28,
      accent_color: '#4DBB86',
      forumName: 'CHEM1112 Physical & Organic Chemistry Hub',
      topics: [
        {
          name: 'Topic 1: Mole Concept, Atomic Orbitals & Molarity',
          summary: 'Master molar concentration, empirical formulas, and quantum numbers (n, l, m, s).',
          lesson: {
            name: '1.1 Quantum Numbers & Solution Molarity',
            intro: 'Classes 11 & 12 Physical Chemistry numerical building blocks.',
            reading_minutes: 7,
            content: `# Atomic Structure & Solutions

- Molarity $M = \\frac{\\text{moles of solute}}{\\text{Volume of solution (L)}}$
- Azimuthal quantum number $l \\in \\{0, 1, \\dots, n-1\\}$ defines subshell ($s=0, p=1, d=2, f=3$).`
          },
          interactive: {
            name: 'Interactive Chemistry Lab 1: Solution Molarity & Orbital Quiz',
            intro: 'Flip orbital flashcards and implement a molarity calculator.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Pauli Exclusion Principle', back: 'No two electrons in an atom can share all four quantum numbers (n, l, m, s).' },
              { front: 'Molarity Formula', back: 'M = n / V(liters); temperature-dependent because volume expands.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'javascript',
                fn_name: 'calcMolarity',
                title: 'Chemistry Calculator: Solution Molarity M (50 XP)',
                prompt: 'Given `moles` and `volumeMl` (in milliliters!), compute Molarity `moles / (volumeMl / 1000)` rounded to 2 decimals.',
                starter_code: `function calcMolarity(moles, volumeMl) {\n  // Convert mL to Liters and divide moles / L\n  return 0;\n}\n`,
                solution_code: `function calcMolarity(moles, volumeMl) {\n  return Number((moles / (volumeMl / 1000)).toFixed(2));\n}`,
                hint: 'First compute `liters = volumeMl / 1000`, then `moles / liters`.',
                explanation: '0.5 moles in 250 mL (= 0.25 L) yields 2.0 M solution.',
                tests: [
                  { label: '0.5 mol in 250 mL -> 2 M', args: [0.5, 250], expected: 2 },
                  { label: '1.5 mol in 500 mL -> 3 M', args: [1.5, 500], expected: 3 }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 1 Quiz: Quantum Numbers & Stoichiometry',
            intro: 'CBSE & JEE Class 11–12 atomic structure check.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'Which set of quantum numbers $(n, l, m)$ corresponds to a $3p$ orbital?',
                options: ['(3, 0, 0)', '(3, 1, 0)', '(3, 2, 1)', '(2, 1, 0)'],
                correct_index: 1,
                explanation: 'Principal n=3 and subshell p implies azimuthal l=1.'
              },
              {
                questiontext: 'Which concentration unit is independent of temperature changes?',
                options: ['Molarity (M)', 'Normality (N)', 'Molality (m)', 'Volume % (v/v)'],
                correct_index: 2,
                explanation: 'Molality uses solvent mass (kg), which does not vary with temperature.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Chemical Equilibrium & Thermodynamics',
          summary: 'Apply Le Chatelier Principle, pH relations, and Gibbs free energy.',
          lesson: {
            name: '2.1 Gibbs Free Energy & Spontaneity',
            intro: 'Determine reaction spontaneity via $\\Delta G = \\Delta H - T\\Delta S$.',
            reading_minutes: 7,
            content: `# Thermodynamics & Equilibrium

- $\\Delta G = \\Delta H - T\\Delta S$
- $\\Delta G < 0$ means spontaneous reaction in the forward direction.`
          },
          interactive: {
            name: 'Interactive Chemistry Lab 2: Gibbs Spontaneity Lab',
            intro: 'Code a Gibbs Free Energy evaluator to classify spontaneous reactions.',
            lab_type: 'code_playground',
            cards: [
              { front: 'Exothermic + Disorder', back: 'Delta H < 0 and Delta S > 0 is ALWAYS spontaneous at any temperature T.' },
              { front: 'Le Chatelier Shift', back: 'Raising pressure shifts gas equilibrium toward fewer gas moles.' }
            ],
            steps: [
              {
                kind: 'code_challenge',
                language: 'python',
                fn_name: 'is_spontaneous',
                title: 'Thermodynamics Program: Predict Reaction Spontaneity (50 XP)',
                prompt: 'Given `dh` ($\Delta H$ in J), `t` (Kelvin), and `ds` ($\Delta S$ in J/K), return `True` if `dh - t * ds < 0`, else `False`.',
                starter_code: `def is_spontaneous(dh, t, ds):\n    # Compute dg = dh - t * ds and check < 0\n    return False\n`,
                solution_code: `def is_spontaneous(dh, t, ds):\n    dg = dh - t * ds\n    return dg < 0`,
                hint: 'Evaluate `dg = dh - t * ds` and return `dg < 0`.',
                explanation: 'Negative Gibbs Free Energy confirms thermodynamic spontaneity at constant T and P.',
                tests: [
                  { label: 'dh=-5000, t=300, ds=10 -> True', args: [-5000, 300, 10], expected: true },
                  { label: 'dh=10000, t=298, ds=5 -> False', args: [10000, 298, 5], expected: false }
                ]
              }
            ]
          },
          quiz: {
            name: 'Module 2 Quiz: Equilibrium & Thermodynamics',
            intro: 'Test Gibbs criterion and pH buffer math.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the pH of a $0.001\\text{ M}$ aqueous HCl solution at 298 K?',
                options: ['1', '2', '3', '11'],
                correct_index: 2,
                explanation: '[H+] = 10^-3 M, so pH = -log10(10^-3) = 3.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Organic Mechanisms, Hybridization & IUPAC',
          summary: 'Distinguish SN1 vs SN2 kinetics, hybridization states, and aromaticity.',
          lesson: {
            name: '3.1 SN1 vs SN2 & Carbon Hybridization',
            intro: 'Core JEE & Class 12 Haloalkanes & Reaction Mechanisms.',
            reading_minutes: 8,
            content: `# Organic Mechanisms Overview

- **SN2**: Concerted 1-step backside attack -> inversion of configuration, favored by $1°$ substrates & polar aprotic solvents.
- **SN1**: 2-step via planar carbocation intermediate -> racemization, favored by $3°$ substrates ($3° > 2° > 1°$).`
          },
          interactive: {
            name: 'Interactive Chemistry Lab 3: SN1/SN2 & Hybridization Drill',
            intro: 'Compare nucleophilic substitution rates and carbon geometry.',
            lab_type: 'mixed',
            cards: [
              { front: 'sp3 Carbon', back: '4 sigma bonds, tetrahedral geometry (109.5 deg).' },
              { front: 'sp2 Carbon', back: '3 sigma + 1 pi bond, trigonal planar (120 deg).' }
            ],
            steps: [
              {
                title: 'Predict Fastest SN2 Substrate',
                prompt: 'Which alkyl bromide reacts fastest via an **SN2** mechanism?',
                code: 'Rate(SN2) decreases with steric hindrance around alpha-C',
                options: ['tert-Butyl bromide (3°)', 'Isopropyl bromide (2°)', 'Methyl bromide (CH3Br)', 'Neopentyl bromide'],
                correct_index: 2,
                hint: 'SN2 prefers minimal steric hindrance at the alpha carbon.',
                explanation: 'CH3Br has three tiny hydrogens around carbon, allowing unobstructed backside attack.'
              }
            ]
          },
          quiz: {
            name: 'Module 3 Quiz: Organic Chemistry Mechanisms',
            intro: 'Test carbocation stability, SN1/SN2, and hybridization.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the hybridization of each carbon atom in benzene ($C_6H_6$)?',
                options: ['sp', 'sp2', 'sp3', 'sp3d'],
                correct_index: 1,
                explanation: 'All 6 ring carbons form 3 sigma bonds and share a delocalized pi cloud (sp2, 120 deg planar).'
              }
            ]
          },
          assignment: {
            name: 'CBSE & JEE Organic & Equilibrium Problem Sheet',
            intro: 'Submit balanced chemical mechanisms for SN1 vs SN2 selectivity and a Le Chatelier equilibrium shift analysis.',
            instructions: 'Explain solvent polarity and carbocation intermediate stability clearly.',
            duedate: now + 15 * DAY_MS,
            grade: 100
          }
        }
      ]
    }
  ];
}

function seedCbseJeeCourses(db, { now = Date.now(), users } = {}) {
  let jeeCat = db.prepare("SELECT id FROM mdl_course_categories WHERE idnumber = 'CAT-JEE'").get();
  if (!jeeCat) {
    const maxSort = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_categories').get();
    const res = db.prepare(`
      INSERT INTO mdl_course_categories (name, idnumber, description, parent, sortorder, icon, visible)
      VALUES (?, 'CAT-JEE', ?, 0, ?, 'atom', 1)
    `).run(
      'CBSE & JEE Science & Maths (Class 9–12)',
      'NCERT & JEE Main/Advanced preparation across Classes 9 to 12 in Mathematics, Physics, and Chemistry.',
      Number(maxSort.m) + 1
    );
    const catId = Number(res.lastInsertRowid);
    const sysCtx = ensureContext(db, config.CONTEXT_LEVELS.SYSTEM, 0);
    ensureContext(db, config.CONTEXT_LEVELS.CATEGORY, catId, sysCtx.path);
    jeeCat = { id: catId };
  }

  let teacherId = users && users['dr.sarah'];
  if (!teacherId) {
    const u = db.prepare("SELECT id FROM mdl_user WHERE username = 'dr.sarah'").get()
      || db.prepare("SELECT id FROM mdl_user WHERE username = 'admin'").get();
    teacherId = u ? u.id : 1;
  }

  const specs = getCbseJeeSpecs(now);
  const createdIds = [];

  for (const spec of specs) {
    const exists = db.prepare('SELECT id FROM mdl_course WHERE shortname = ?').get(spec.shortname);
    if (exists) continue;

    const courseId = createCourse(db, {
      category: jeeCat.id,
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
      intro: 'Ask NCERT / CBSE / JEE doubts and compare problem solutions.',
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

    createdIds.push(courseId);
  }

  return createdIds;
}

module.exports = {
  seedCbseJeeCourses
};
