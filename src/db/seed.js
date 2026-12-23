'use strict';

const config = require('../config');
const { withTransaction } = require('./connection');
const { hashPassword, ensureContext, assignRole } = require('../lib/auth');
const {
  createCourse,
  createSection,
  addPageActivity,
  addResourceActivity,
  addForumActivity,
  addAssignmentActivity,
  addQuizActivity,
  addInteractiveActivity,
  enrolUserInCourse,
  markCompletion
} = require('../lib/courseBuilder');
const { recordGrade } = require('../lib/gradebook');
const { INTERACTIVE_LABS } = require('./interactiveSeed');
const { seedExtraPlatformData } = require('./extraSeed');
const { seedCoddyTracks } = require('./coddySeed');
const { seedCbseJeeCourses } = require('./cbseJeeSeed');
const { upgradeTechCourseChallenges } = require('./techCodingUpgrade');
const { ensureCourseAnimations } = require('../lib/courseAnimations');

const DAY_MS = 1000 * 60 * 60 * 24;

function buildCourseCatalogData(now) {
  return [
    {
      categoryKey: 'cs_ai',
      shortname: 'CS101',
      fullname: 'Python Programming & Algorithms',
      summary: 'Master Python fundamentals, asymptotic complexity, recursion, trees, graphs, and dynamic programming through hands-on coding exercises.',
      level: 'Beginner',
      estimated_hours: 24,
      accent_color: '#0f6cbf',
      teacherKey: 'dr.sarah',
      forumName: 'CS101 Peer Help & Code Review',
      forumTopic: 'Welcome to CS101 — Introduce yourself & share your Python setup',
      forumMessage: 'Welcome everyone! Post any questions about asymptotic Big-O notation, recursion trees, or the Module 1 problem set here.',
      sections: [
        {
          name: 'Topic 1: Python Foundations & Memory Model',
          summary: 'Variables, mutability, lists vs tuples, dictionaries, and algorithmic complexity.',
          pages: [
            {
              name: '1.1 Python Objects, References & Mutability',
              reading_minutes: 12,
              intro: 'Understand how Python binds names to objects and why mutability matters for algorithms.',
              content: `### How Python Variables Really Work\n\nIn Python, variables are **labels (references)** attached to objects in memory—not fixed-size boxes.\n\n- **Immutable types**: \`int\`, \`float\`, \`str\`, \`tuple\`, \`frozenset\`\n- **Mutable types**: \`list\`, \`dict\`, \`set\`\n\n\`\`\`python\na = [1, 2, 3]\nb = a          # both point to the same list\nb.append(4)\nprint(a)       # [1, 2, 3, 4]\n\`\`\`\n\n#### Key Takeaway\nAlways copy mutable structures (\`list(a)\` or \`copy.deepcopy\`) before mutating them inside recursive search routines.`
            },
            {
              name: '1.2 Big-O Complexity & Hash Tables',
              reading_minutes: 15,
              intro: 'Analyze time and space complexity across common data structures.',
              content: `### Asymptotic Analysis Cheat Sheet\n\n| Operation | Python List | Python Dict / Set |\n|---|---|---|\n| Index / Key Lookup | O(1) | O(1) average |\n| Append / Insert End | O(1) amortized | O(1) average |\n| Membership (\`x in col\`) | O(n) | O(1) average |\n| Sort | O(n log n) Timsort | N/A |\n\nUsing a \`dict\` for frequency counting drops Two-Sum from **O(n^2)** to **O(n)**.`
            }
          ],
          resources: [
            {
              name: 'Python Algorithms Reference Sheet',
              resource_type: 'cheatsheet',
              intro: 'Quick lookup of built-in collections, heapq, and bisect.',
              content_body: 'collections.deque: O(1) popleft()\nheapq: min-heap with O(log n) heappush/heappop\nbisect: binary search in sorted lists in O(log n)\nfunctools.lru_cache: automatic memoization for DP'
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Python Memory & Complexity',
            intro: 'Test your understanding of object references, mutability, and Big-O basics.',
            timelimit: 600,
            duedate: now + 5 * DAY_MS,
            questions: [
              {
                questiontext: 'Which of the following Python types is mutable?',
                options: ['tuple', 'str', 'list', 'frozenset'],
                correct_index: 2,
                explanation: 'Lists can be modified in-place; tuples, strings, and frozensets are immutable.'
              },
              {
                questiontext: 'If `b = a` where `a` is a Python list and you call `b.append(4)`, what happens to `a`?',
                options: ['a remains unchanged', 'a also contains 4 because both reference the same list object', 'Python raises a TypeError', 'b becomes a tuple'],
                correct_index: 1,
                explanation: 'Assignment binds a new reference to the same underlying mutable list object.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Recursion, Trees & Graph Traversal',
          summary: 'Depth-First Search, Breadth-First Search, and divide-and-conquer patterns.',
          pages: [
            {
              name: '2.1 BFS vs DFS Traversal Patterns',
              reading_minutes: 14,
              intro: 'Choose between queue-driven BFS and stack/recursion-driven DFS.',
              content: `### Graph Traversal Essentials\n\n- **BFS (Breadth-First Search)** uses a FIFO \`collections.deque\` and guarantees the **shortest path** in unweighted graphs.\n- **DFS (Depth-First Search)** uses recursion or an explicit stack and excels at cycle detection, topological sort, and connected components.\n\n\`\`\`python\nfrom collections import deque\n\ndef bfs(graph, start):\n    visited = {start}\n    q = deque([start])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in graph[node]:\n            if nxt not in visited:\n                visited.add(nxt)\n                q.append(nxt)\n    return order\n\`\`\``
            }
          ],
          quiz: {
            name: 'Module 2 Quiz: Graphs & Data Structures',
            intro: 'Verify your understanding of Big-O, hash tables, and graph traversal.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the average time complexity of checking key membership (`k in my_dict`) in Python?',
                options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
                correct_index: 0,
                explanation: 'Python dictionaries use open-addressing hash tables, giving O(1) average lookup.'
              },
              {
                questiontext: 'Which traversal algorithm guarantees the shortest path (fewest edges) in an unweighted graph?',
                options: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Post-order Traversal', 'Bubble Sort'],
                correct_index: 1,
                explanation: 'BFS explores vertices level by level in non-decreasing distance from the source.'
              },
              {
                questiontext: 'Which Python standard library module provides O(1) `popleft()` operations?',
                options: ['array', 'collections.deque', 'queue.PriorityQueue', 'itertools'],
                correct_index: 1,
                explanation: 'collections.deque is implemented as a doubly-linked block list supporting O(1) pops on both ends.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Dynamic Programming & Capstone Assignment',
          summary: 'Memoization, tabulation, and solving optimization problems.',
          quiz: {
            name: 'Module 3 Quiz: Dynamic Programming',
            intro: 'Verify your understanding of overlapping subproblems and memoization.',
            timelimit: 600,
            duedate: now + 9 * DAY_MS,
            questions: [
              {
                questiontext: 'What two properties make a problem well-suited for Dynamic Programming?',
                options: ['Greedy choice & random restarts', 'Optimal substructure & overlapping subproblems', 'Constant space & unsorted input', 'Single recursion depth & hashing'],
                correct_index: 1,
                explanation: 'DP caches solutions to overlapping subproblems when optimal solutions compose from subproblems.'
              },
              {
                questiontext: 'Which Python decorator provides automatic top-down memoization?',
                options: ['@staticmethod', '@functools.lru_cache', '@dataclass', '@property'],
                correct_index: 1,
                explanation: 'functools.lru_cache caches return values by function arguments.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Shortest Path & Dynamic Programming Lab',
            intro: 'Implement an O(V + E) BFS shortest-path solver and a memoized Knapsack planner in Python.',
            instructions: 'Submit your Python code (or gist/notes) explaining the recurrence relation, base cases, and time/space complexity of your solution.',
            duedate: now + 10 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'cs_ai',
      shortname: 'AI201',
      fullname: 'Machine Learning & Neural Networks',
      summary: 'Build intuition and mathematical rigor for supervised learning, gradient descent, regularization, backpropagation, and PyTorch architectures.',
      level: 'Intermediate',
      estimated_hours: 32,
      accent_color: '#6f42c1',
      teacherKey: 'dr.sarah',
      forumName: 'AI201 Research & Model Tuning Forum',
      forumTopic: 'Tips for diagnosing high variance vs high bias',
      forumMessage: 'Share your validation curves! Remember: if training loss is low but validation loss rises, try L2 weight decay, dropout, or more training data.',
      sections: [
        {
          name: 'Topic 1: Linear Models & Gradient Descent',
          summary: 'Loss surfaces, MSE, cross-entropy, and learning rate schedules.',
          pages: [
            {
              name: '1.1 Gradient Descent & Learning Rate Dynamics',
              reading_minutes: 15,
              intro: 'Understand how parameter updates minimize empirical risk.',
              content: `### Optimization in Supervised Learning\n\nGiven parameters $\\theta$ and loss $L(\\theta)$, mini-batch SGD updates weights via:\n\n$$\\theta_{t+1} = \\theta_t - \\eta \\nabla_\\theta L(\\theta_t)$$\n\n- Too small $\\eta$: painfully slow convergence.\n- Too large $\\eta$: oscillation or divergence.\n- **AdamW** combines adaptive per-parameter scaling with decoupled weight decay.`
            }
          ],
          resources: [
            {
              name: 'Loss Functions & Activations Guide',
              resource_type: 'cheatsheet',
              intro: 'Reference mapping tasks to output activations and loss functions.',
              content_body: 'Regression -> Linear output + MSE / Huber\nBinary Classification -> Sigmoid + Binary Cross-Entropy\nMulti-class -> Softmax + Categorical Cross-Entropy'
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Gradient Descent & Losses',
            intro: 'Check your intuition on learning rates, AdamW, and loss functions.',
            timelimit: 600,
            duedate: now + 6 * DAY_MS,
            questions: [
              {
                questiontext: 'What typically happens when the gradient descent learning rate is set far too high?',
                options: ['Training converges faster to the global minimum', 'Loss oscillates or diverges', 'Weights freeze at zero', 'Validation accuracy reaches 100%'],
                correct_index: 1,
                explanation: 'Oversized steps overshoot the valley of the loss surface, causing oscillation or divergence.'
              },
              {
                questiontext: 'Which output activation and loss pair is standard for binary classification?',
                options: ['Linear + MSE', 'Sigmoid + Binary Cross-Entropy', 'ReLU + L1 Loss', 'Tanh + Cosine Loss'],
                correct_index: 1,
                explanation: 'Sigmoid maps logits to (0, 1) probabilities scored by Binary Cross-Entropy.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Neural Networks & Backpropagation',
          summary: 'Chain rule, vanishing gradients, LayerNorm/BatchNorm, and residual connections.',
          pages: [
            {
              name: '2.1 Why Residual Connections Changed Deep Learning',
              reading_minutes: 12,
              intro: 'How skip connections preserve gradient flow across dozens of layers.',
              content: `### Skip Connections ($y = F(x) + x$)\n\nIn very deep networks, repeated matrix multiplications can shrink gradients exponentially. Residual blocks give gradients an unimpeded identity highway back to early layers.`
            }
          ],
          quiz: {
            name: 'Module 2 Quiz: Optimization & Generalization',
            intro: 'Test your grasp of loss functions, regularization, and backpropagation.',
            timelimit: 600,
            duedate: now + 9 * DAY_MS,
            questions: [
              {
                questiontext: 'Which loss function is standard for multi-class single-label classification with logits?',
                options: ['Mean Squared Error', 'Cross-Entropy Loss', 'Hinge Regression Loss', 'Cosine Similarity'],
                correct_index: 1,
                explanation: 'Cross-Entropy compares the predicted softmax probability distribution against the true one-hot class.'
              },
              {
                questiontext: 'If your model achieves 99% training accuracy but 62% validation accuracy, what is the primary issue?',
                options: ['Underfitting (High Bias)', 'Overfitting (High Variance)', 'Learning rate too small', 'Vanishing input features'],
                correct_index: 1,
                explanation: 'A large gap between training and validation performance indicates overfitting.'
              },
              {
                questiontext: 'What problem do skip connections (`F(x) + x`) primarily mitigate?',
                options: ['Tokenization drift', 'Vanishing gradients in deep networks', 'Dataset label noise', 'Class imbalance'],
                correct_index: 1,
                explanation: 'Identity shortcuts allow gradients to flow directly through deep stacks.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Model Evaluation Project',
          summary: 'Train, regularize, and benchmark a classifier.',
          quiz: {
            name: 'Module 3 Quiz: Regularization & Evaluation',
            intro: 'Verify how dropout, early stopping, and validation metrics prevent overfitting.',
            timelimit: 600,
            duedate: now + 12 * DAY_MS,
            questions: [
              {
                questiontext: 'Which technique randomly zeroes neuron activations during training to reduce co-adaptation?',
                options: ['Batch Inference', 'Dropout', 'Label Smoothing', 'Gradient Clipping'],
                correct_index: 1,
                explanation: 'Dropout prevents units from co-adapting by masking random activations each training step.'
              },
              {
                questiontext: 'Why is F1 score often preferred over accuracy on imbalanced classification datasets?',
                options: ['It ignores false negatives', 'It balances precision and recall for the minority class', 'It requires no ground truth labels', 'It is always equal to 1.0'],
                correct_index: 1,
                explanation: 'Accuracy can be misleadingly high when one class dominates; F1 harmonizes precision and recall.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Regularization & Ablation Report',
            intro: 'Compare baseline MLP vs Dropout + Weight Decay + Early Stopping on tabular or image data.',
            instructions: 'Provide your experimental table (train loss, val loss, F1 score) and justify your final hyperparameter choice.',
            duedate: now + 14 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'cs_ai',
      shortname: 'LLM301',
      fullname: 'Generative AI & Agentic Systems',
      summary: 'Design production LLM applications: Transformer attention, Retrieval-Augmented Generation (RAG), structured tool calling, and multi-agent evals.',
      level: 'Advanced',
      estimated_hours: 28,
      accent_color: '#0b7a75',
      teacherKey: 'dr.sarah',
      forumName: 'LLM301 Architecture & Eval Discussions',
      forumTopic: 'Evaluating RAG faithfulness vs answer relevance',
      forumMessage: 'What chunk sizes and rerankers are giving you the highest recall@5 in your RAG pipelines?',
      sections: [
        {
          name: 'Topic 1: Transformers, Context & Prompt Engineering',
          summary: 'Self-attention mechanics, KV caching, and structured outputs.',
          pages: [
            {
              name: '1.1 Scaled Dot-Product Attention & KV Caching',
              reading_minutes: 14,
              intro: 'Understand how autoregressive generation achieves low latency.',
              content: `### Attention Mechanism\n\n$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$\n\nDuring decoding, **KV caching** stores past keys and values so each new token only computes queries against cached history rather than recomputing the entire prompt.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Attention & Decoding',
            intro: 'Assess your grasp of scaled dot-product attention and KV caching.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'Why do Transformers divide QK^T by sqrt(d_k) before applying softmax?',
                options: ['To halve memory bandwidth', 'To prevent large dot products from pushing softmax into tiny-gradient saturation', 'To remove positional embeddings', 'To quantize weights to INT8'],
                correct_index: 1,
                explanation: 'Scaling keeps dot-product variance near 1 so softmax gradients stay healthy.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: RAG & Tool-Using Agents',
          summary: 'Hybrid search, chunking, function calling, and guardrails.',
          pages: [
            {
              name: '2.1 Designing Reliable Agent Loops',
              reading_minutes: 16,
              intro: 'Separate planning, tool validation, and verification.',
              content: `### Production Agent Principles\n\n1. **Strict schemas** for tool inputs.\n2. **Idempotent** side effects & confirmation gates for destructive actions.\n3. **Deterministic evaluation harnesses** measuring task completion rate, tool accuracy, and latency.`
            }
          ],
          quiz: {
            name: 'Module 2 Quiz: Transformers, RAG & Agents',
            intro: 'Assess your architecture knowledge for production LLM systems.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the main benefit of KV caching during autoregressive LLM decoding?',
                options: ['Reduces training dataset size', 'Avoids recomputing keys and values for prior tokens', 'Eliminates tokenization', 'Increases model parameter count'],
                correct_index: 1,
                explanation: 'KV caching reuses prior attention keys/values, reducing per-token generation cost.'
              },
              {
                questiontext: 'Which retrieval strategy combines keyword matching (BM25) with dense vector similarity?',
                options: ['Zero-shot prompting', 'Hybrid Search', 'Greedy decoding', 'Quantization'],
                correct_index: 1,
                explanation: 'Hybrid search merges lexical precision (BM25) with semantic recall (embeddings).'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Agentic System Design',
          summary: 'Architect an end-to-end grounded assistant.',
          quiz: {
            name: 'Module 3 Quiz: Agent Guardrails & Evals',
            intro: 'Verify best practices for grounded citation and deterministic evals.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'What does "RAG faithfulness" measure in an LLM evaluation suite?',
                options: ['How fast tokens stream', 'Whether the generated claims are supported by the retrieved context', 'How many parameters the model has', 'Prompt length in characters'],
                correct_index: 1,
                explanation: 'Faithfulness measures groundedness—checking that answers do not hallucinate beyond retrieved evidence.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Grounded Tool-Calling Architecture Spec',
            intro: 'Design a multi-tool research assistant with citation verification and failure recovery.',
            instructions: 'Detail your retrieval chunking strategy, tool JSON schemas, and evaluation metrics.',
            duedate: now + 16 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'web_cloud',
      shortname: 'WEB102',
      fullname: 'Full-Stack Web Engineering with Node & SQL',
      summary: 'Build resilient HTTP APIs, relational schemas, session authentication, and responsive frontends without unnecessary bloat.',
      level: 'Beginner',
      estimated_hours: 26,
      accent_color: '#d9534f',
      teacherKey: 'dr.sarah',
      forumName: 'WEB102 API & Frontend Q&A',
      forumTopic: 'Cookies vs Bearer Tokens for Web Apps',
      forumMessage: 'Remember to always set HttpOnly and SameSite=Lax on session cookies to protect against XSS token theft.',
      sections: [
        {
          name: 'Topic 1: HTTP Semantics, REST & Relational Persistence',
          summary: 'Status codes, idempotency, SQLite/Postgres transactions, and indexing.',
          pages: [
            {
              name: '1.1 Designing Clean REST Resources & Transactions',
              reading_minutes: 12,
              intro: 'Map domain workflows to predictable endpoints and ACID transactions.',
              content: `### ACID Transactions in Web Backends\n\nWhenever a single user action updates multiple tables (for instance, grading a submission AND updating the centralized gradebook), wrap both writes in a single transaction so partial failures never leave inconsistent state.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: HTTP & ACID Transactions',
            intro: 'Verify your understanding of REST status codes and database atomicity.',
            timelimit: 600,
            duedate: now + 6 * DAY_MS,
            questions: [
              {
                questiontext: 'Which HTTP status code best represents a duplicate resource conflict (e.g. already registered email)?',
                options: ['200 OK', '401 Unauthorized', '409 Conflict', '503 Service Unavailable'],
                correct_index: 2,
                explanation: '409 Conflict indicates the request could not be completed due to a state conflict.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Authentication, Sessions & Security Headers',
          summary: 'scrypt password hashing, timing-safe comparisons, and CSRF mitigation.',
          quiz: {
            name: 'Module 2 Quiz: Web Architecture & Security',
            intro: 'Check your mastery of HTTP, SQL transactions, and auth best practices.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'Why should session cookies use the `HttpOnly` flag?',
                options: ['To compress cookie payloads', 'To prevent client-side JavaScript from reading the cookie via document.cookie', 'To allow cross-origin sharing', 'To bypass HTTPS'],
                correct_index: 1,
                explanation: 'HttpOnly blocks access via document.cookie, reducing XSS session hijacking risk.'
              },
              {
                questiontext: 'Which SQLite PRAGMA enables foreign key constraint enforcement?',
                options: ['PRAGMA journal_mode = WAL;', 'PRAGMA foreign_keys = ON;', 'PRAGMA synchronous = NORMAL;', 'PRAGMA cache_size = 1000;'],
                correct_index: 1,
                explanation: 'SQLite disables foreign key enforcement by default unless PRAGMA foreign_keys = ON is set per connection.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Full-Stack Milestone',
          summary: 'Build and document a transactional endpoint.',
          quiz: {
            name: 'Module 3 Quiz: Concurrency & API Reliability',
            intro: 'Test how unique constraints and transactions prevent race conditions.',
            timelimit: 600,
            duedate: now + 13 * DAY_MS,
            questions: [
              {
                questiontext: 'What prevents duplicate user enrolments even under concurrent requests?',
                options: ['Client-side button disabling only', 'A database UNIQUE constraint on (enrolid, userid) inside a transaction', 'Using GET instead of POST', 'Caching HTML templates'],
                correct_index: 1,
                explanation: 'Enforcing uniqueness in the database guarantees data integrity under race conditions.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Transactional Enrollment API Spec',
            intro: 'Design a course enrolment endpoint that handles capacity limits and duplicate-enrolment guards.',
            instructions: 'Submit your SQL schema, HTTP status codes, and concurrency strategy.',
            duedate: now + 15 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'web_cloud',
      shortname: 'CLD204',
      fullname: 'Cloud Architecture, Docker & Kubernetes',
      summary: 'Containerize applications, write production Dockerfiles, orchestrate deployments on Kubernetes, and implement observability with OpenTelemetry.',
      level: 'Intermediate',
      estimated_hours: 30,
      accent_color: '#198754',
      teacherKey: 'prof.marcus',
      forumName: 'CLD204 DevOps & Cluster Troubleshooting',
      forumTopic: 'Multi-stage Docker builds checklist',
      forumMessage: 'Share how much image size you shaved off using distroless or Alpine multi-stage builds!',
      sections: [
        {
          name: 'Topic 1: Containers & Multi-Stage Builds',
          summary: 'Namespaces, cgroups, layer caching, and minimal runtime images.',
          pages: [
            {
              name: '1.1 Anatomy of a Lean Production Dockerfile',
              reading_minutes: 11,
              intro: 'Optimize build cache hits and minimize attack surface.',
              content: `### Multi-Stage Dockerfiles\n\nCopy dependency manifests (\`package.json\`) before source code so \`npm ci\` layers remain cached across code edits. Run the final container as a non-root \`USER\`.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Container Fundamentals',
            intro: 'Check your knowledge of Linux isolation primitives and minimal images.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'Which Linux kernel feature limits CPU and memory usage for a container?',
                options: ['cgroups', 'DNS A-records', 'iptables NAT', 'symlinks'],
                correct_index: 0,
                explanation: 'Control groups (cgroups) meter and enforce resource quotas, while namespaces isolate visibility.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Kubernetes Scheduling & Health Probes',
          summary: 'Deployments, Services, liveness vs readiness probes, and HPA.',
          quiz: {
            name: 'Module 2 Quiz: Containers & Kubernetes',
            intro: 'Verify your understanding of pods, probes, and container best practices.',
            timelimit: 600,
            duedate: now + 12 * DAY_MS,
            questions: [
              {
                questiontext: 'What happens when a Kubernetes `readinessProbe` fails?',
                options: ['The Pod is immediately deleted', 'The Pod is removed from Service endpoints until it passes again', 'The Node is cordoned', 'The container image is re-pulled'],
                correct_index: 1,
                explanation: 'Readiness failures stop traffic routing to the Pod without restarting the container.'
              },
              {
                questiontext: 'Why place `COPY package*.json ./` before `COPY . .` in a Dockerfile?',
                options: ['To satisfy Kubernetes YAML syntax', 'To preserve the dependency installation layer cache when source files change', 'To enable root privileges', 'To expose port 80'],
                correct_index: 1,
                explanation: 'Docker invalidates subsequent layers whenever a COPY checksum changes.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Production Readiness Review',
          summary: 'Design zero-downtime rollouts.',
          quiz: {
            name: 'Module 3 Quiz: Zero-Downtime Rollouts',
            intro: 'Verify graceful shutdown and disruption budget concepts.',
            timelimit: 600,
            duedate: now + 16 * DAY_MS,
            questions: [
              {
                questiontext: 'Which signal does Kubernetes send first to initiate graceful container shutdown?',
                options: ['SIGKILL', 'SIGTERM', 'SIGHUP', 'SIGSTOP'],
                correct_index: 1,
                explanation: 'Kubernetes sends SIGTERM so the process can drain active requests before terminationGracePeriodSeconds expires.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Zero-Downtime Deployment Plan',
            intro: 'Write a Kubernetes Deployment strategy with PodDisruptionBudget and graceful shutdown.',
            instructions: 'Explain maxUnavailable, maxSurge, terminationGracePeriodSeconds, and SIGTERM handling.',
            duedate: now + 18 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'data',
      shortname: 'DATA150',
      fullname: 'SQL, Data Modeling & Analytics',
      summary: 'Master relational normalization, window functions, CTEs, query execution plans, and dimensional star schemas for analytics.',
      level: 'Beginner',
      estimated_hours: 20,
      accent_color: '#0d6efd',
      teacherKey: 'prof.marcus',
      forumName: 'DATA150 Query Optimization Clinic',
      forumTopic: 'When to use Window Functions vs GROUP BY',
      forumMessage: 'Post slow queries here and we will inspect EXPLAIN QUERY PLAN together!',
      sections: [
        {
          name: 'Topic 1: Joins, CTEs & Window Functions',
          summary: 'RANK(), ROW_NUMBER(), rolling averages, and readable CTE pipelines.',
          pages: [
            {
              name: '1.1 Mastering Window Functions (`OVER PARTITION BY`)',
              reading_minutes: 13,
              intro: 'Compute rankings and running totals without collapsing rows.',
              content: `### Window Functions in Practice\n\n\`\`\`sql\nSELECT\n  course_id,\n  student_id,\n  score,\n  RANK() OVER (PARTITION BY course_id ORDER BY score DESC) AS course_rank\nFROM exam_results;\n\`\`\`\n\nUnlike \`GROUP BY\`, window functions retain every individual row.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: CTEs & Ranking Functions',
            intro: 'Distinguish ROW_NUMBER, RANK, and DENSE_RANK behavior.',
            timelimit: 600,
            duedate: now + 6 * DAY_MS,
            questions: [
              {
                questiontext: 'How does `DENSE_RANK()` behave when two rows tie for 1st place?',
                options: ['The next distinct row gets rank 3', 'The next distinct row gets rank 2', 'It throws a SQL syntax error', 'It drops tied rows'],
                correct_index: 1,
                explanation: 'DENSE_RANK leaves no gaps in ranking numbers after ties.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Indexing & Star Schemas',
          summary: 'B-Tree composite index order and fact/dimension modeling.',
          quiz: {
            name: 'Module 2 Quiz: Analytical SQL',
            intro: 'Test your knowledge of window functions and indexing.',
            timelimit: 600,
            duedate: now + 10 * DAY_MS,
            questions: [
              {
                questiontext: 'Which SQL clause defines the subset of rows evaluated by a window function?',
                options: ['HAVING', 'PARTITION BY', 'DISTINCT', 'UNION'],
                correct_index: 1,
                explanation: 'PARTITION BY divides the result set into partitions for window calculations.'
              },
              {
                questiontext: 'In a composite B-Tree index `(a, b)`, which query predicate uses the index most effectively?',
                options: ['WHERE b = 5', 'WHERE a = 1 AND b = 5', 'WHERE b LIKE "%test"', 'WHERE a + 1 = 2'],
                correct_index: 1,
                explanation: 'B-Tree indexes follow the leftmost prefix rule.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Warehouse Modeling Assignment',
          summary: 'Design a star schema for an e-learning platform.',
          quiz: {
            name: 'Module 3 Quiz: Dimensional Modeling',
            intro: 'Check fact vs dimension table design principles.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'In a dimensional star schema, what do fact tables primarily store?',
                options: ['Static user profile biographies', 'Measurable business events and foreign keys to dimensions', 'CSS theme tokens', 'Database migration logs'],
                correct_index: 1,
                explanation: 'Fact tables record quantitative metrics (enrollments, scores, amounts) linked to descriptive dimensions.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: LMS Analytics Star Schema',
            intro: 'Model fact_enrollments and fact_quiz_attempts with conforming date and course dimensions.',
            instructions: 'Provide table definitions and 2 analytical SQL queries (cohort completion rate and weekly active learners).',
            duedate: now + 17 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'data',
      shortname: 'FIN108',
      fullname: 'Quantitative Finance & Python Modeling',
      summary: 'Explore time value of money, portfolio optimization, Sharpe ratio, Monte Carlo simulations, and risk metrics (VaR/CVaR).',
      level: 'Intermediate',
      estimated_hours: 22,
      accent_color: '#b45309',
      teacherKey: 'prof.marcus',
      forumName: 'FIN108 Quant Lab Discussions',
      forumTopic: 'Log returns vs simple returns in backtesting',
      forumMessage: 'Remember: log returns are time-additive, whereas simple returns are portfolio-weighted additive across assets.',
      sections: [
        {
          name: 'Topic 1: Returns, Volatility & Sharpe Ratio',
          summary: 'Risk-adjusted performance metrics and covariance matrices.',
          pages: [
            {
              name: '1.1 Portfolio Variance & Diversification',
              reading_minutes: 12,
              intro: 'Why correlation below 1.0 reduces portfolio volatility.',
              content: `### Portfolio Risk\n\nFor weights $w$ and covariance matrix $\\Sigma$, portfolio variance is $\\sigma_p^2 = w^T \\Sigma w$. Combining imperfectly correlated assets improves the Sharpe Ratio.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Returns & Diversification',
            intro: 'Verify how correlation and covariance impact portfolio volatility.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'When two risky assets have correlation < +1.0, what happens to portfolio volatility compared to the weighted average of individual volatilities?',
                options: ['It doubles', 'It decreases due to diversification', 'It stays strictly identical', 'It becomes negative'],
                correct_index: 1,
                explanation: 'Imperfect correlation reduces variance because cross-covariance terms partially offset.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Monte Carlo & Value at Risk',
          summary: 'Simulating Geometric Brownian Motion paths.',
          quiz: {
            name: 'Module 2 Quiz: Risk & Portfolio Theory',
            intro: 'Check your understanding of return metrics and portfolio variance.',
            timelimit: 600,
            duedate: now + 13 * DAY_MS,
            questions: [
              {
                questiontext: 'Which metric measures excess return per unit of total volatility?',
                options: ['Beta', 'Sharpe Ratio', 'Current Ratio', 'Alpha Decay'],
                correct_index: 1,
                explanation: 'Sharpe Ratio = (Return - Risk-Free Rate) / Standard Deviation.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Portfolio Backtest Report',
          summary: 'Evaluate a 60/40 vs risk-parity allocation.',
          quiz: {
            name: 'Module 3 Quiz: Backtesting & Drawdowns',
            intro: 'Check turnover, rebalancing, and drawdown metrics.',
            timelimit: 600,
            duedate: now + 17 * DAY_MS,
            questions: [
              {
                questiontext: 'What does "Maximum Drawdown" measure in a portfolio backtest?',
                options: ['Average daily return', 'Largest peak-to-trough decline over the period', 'Total number of trades', 'Risk-free Treasury yield'],
                correct_index: 1,
                explanation: 'Max drawdown quantifies the worst historical loss from a previous high watermark.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Risk-Parity Allocation Critique',
            intro: 'Compare annualized volatility, max drawdown, and Sharpe ratio across two allocation schemes.',
            instructions: 'Submit your findings and explain how rebalancing frequency impacts turnover.',
            duedate: now + 19 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'security',
      shortname: 'SEC210',
      fullname: 'Applied Cybersecurity & Web App Defense',
      summary: 'Analyze OWASP Top 10 vulnerabilities, secure session design, cryptography primitives, RBAC enforcement, and incident response.',
      level: 'Intermediate',
      estimated_hours: 25,
      accent_color: '#dc3545',
      teacherKey: 'prof.marcus',
      forumName: 'SEC210 AppSec & Threat Modeling',
      forumTopic: 'Defense-in-depth for authentication flows',
      forumMessage: 'Never roll your own crypto! Use vetted KDFs like scrypt or Argon2id with unique per-user salts.',
      sections: [
        {
          name: 'Topic 1: OWASP Top 10 & Injection Defense',
          summary: 'Parameterized SQL, output encoding, and SSRF protection.',
          pages: [
            {
              name: '1.1 Parameterized Queries & Least Privilege',
              reading_minutes: 10,
              intro: 'Eliminate SQL injection structurally.',
              content: `### Structural Defense Against SQLi\n\nNever concatenate untrusted input into SQL strings. Prepared statements separate SQL syntax from bound parameter values at the driver/engine level.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Injection & XSS Defense',
            intro: 'Check your knowledge of parameterized queries and context-aware escaping.',
            timelimit: 600,
            duedate: now + 6 * DAY_MS,
            questions: [
              {
                questiontext: 'Which practice mitigates Stored Cross-Site Scripting (XSS) when rendering user-supplied strings into HTML?',
                options: ['HTML-encoding untrusted text before DOM insertion', 'Using shorter passwords', 'Disabling TLS', 'Storing JSON in localStorage'],
                correct_index: 0,
                explanation: 'Escaping special characters (`<`, `>`, `&`, `"`) prevents browsers from interpreting data as executable markup.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Authentication, RBAC & Cryptography',
          summary: 'Password KDFs, constant-time comparisons, and context-scoped permissions.',
          quiz: {
            name: 'Module 2 Quiz: Application Security',
            intro: 'Test your knowledge of OWASP defenses and password storage.',
            timelimit: 600,
            duedate: now + 9 * DAY_MS,
            questions: [
              {
                questiontext: 'Why is `crypto.timingSafeEqual` preferred when comparing password hashes or HMAC signatures?',
                options: ['It compresses strings faster', 'It prevents timing side-channel leaks', 'It automatically hashes plaintext', 'It works without salts'],
                correct_index: 1,
                explanation: 'Constant-time comparison avoids leaking how many leading bytes matched.'
              },
              {
                questiontext: 'Which mechanism is the primary defense against SQL Injection?',
                options: ['HTML escaping', 'Parameterized prepared statements', 'Base64 encoding inputs', 'Disabling cookies'],
                correct_index: 1,
                explanation: 'Prepared statements ensure bound parameters are treated strictly as data, never executable SQL.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Threat Model Audit',
          summary: 'Conduct a STRIDE review of a web application.',
          quiz: {
            name: 'Module 3 Quiz: STRIDE Threat Modeling',
            intro: 'Match STRIDE threat categories to real-world mitigations.',
            timelimit: 600,
            duedate: now + 18 * DAY_MS,
            questions: [
              {
                questiontext: 'In the STRIDE mnemonic, what does the "E" stand for?',
                options: ['Encryption', 'Elevation of Privilege', 'Event Logging', 'Endpoint Discovery'],
                correct_index: 1,
                explanation: 'STRIDE = Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: STRIDE Threat Model & Remediation Plan',
            intro: 'Identify 5 high-priority threats in an online learning portal and specify concrete mitigations.',
            instructions: 'Cover Spoofing, Tampering, Information Disclosure, and Elevation of Privilege.',
            duedate: now + 20 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'design',
      shortname: 'UX110',
      fullname: 'Product Design & Design Systems',
      summary: 'Craft accessible, cohesive interfaces using design tokens, typographic hierarchy, component APIs, and WCAG 2.2 AA contrast standards.',
      level: 'Beginner',
      estimated_hours: 18,
      accent_color: '#e83e8c',
      teacherKey: 'elena.design',
      forumName: 'UX110 Design Critiques',
      forumTopic: 'Share your component token naming conventions',
      forumMessage: 'Semantic tokens like `--surface-elevated` and `--text-muted` scale far better than raw color names.',
      sections: [
        {
          name: 'Topic 1: Visual Hierarchy & Design Tokens',
          summary: 'Spacing scales, semantic color tokens, and typography.',
          pages: [
            {
              name: '1.1 From Primitive Palettes to Semantic Tokens',
              reading_minutes: 10,
              intro: 'Structure CSS custom properties for scalable UI theming.',
              content: `### Three-Tier Token Architecture\n\n1. **Primitive**: \`--blue-600: #0f6cbf\`\n2. **Semantic**: \`--color-primary: var(--blue-600)\`\n3. **Component**: \`--btn-bg: var(--color-primary)\``
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Design Token Architecture',
            intro: 'Verify primitive vs semantic vs component token layering.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'Why do design systems separate primitive colors from semantic tokens like `--text-muted`?',
                options: ['To make CSS files larger', 'So themes (e.g. light/dark) can swap meaning without editing every component', 'To avoid using CSS variables', 'To disable browser caching'],
                correct_index: 1,
                explanation: 'Semantic aliasing decouples intent from raw hex values, enabling effortless theming.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Accessibility & Component States',
          summary: 'Keyboard navigation, focus rings, and contrast ratios.',
          quiz: {
            name: 'Module 2 Quiz: Accessibility & Design Systems',
            intro: 'Validate your understanding of WCAG contrast and semantic tokens.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the minimum WCAG AA contrast ratio for normal body text?',
                options: ['2.0 : 1', '3.0 : 1', '4.5 : 1', '7.0 : 1'],
                correct_index: 2,
                explanation: 'WCAG 2.2 Level AA requires at least 4.5:1 for normal text (3:1 for large text).'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Component Spec Assignment',
          summary: 'Document an accessible modal & form pattern.',
          quiz: {
            name: 'Module 3 Quiz: Accessible Modals & Keyboard UX',
            intro: 'Check ARIA roles, focus trapping, and Escape key handling.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'Which ARIA attributes identify a modal dialog to screen readers?',
                options: ['role="dialog" and aria-modal="true"', 'role="banner" and aria-hidden="true"', 'role="table" and tabindex="-1"', 'aria-live="off"'],
                correct_index: 0,
                explanation: 'role="dialog" with aria-modal="true" communicates modal boundaries to assistive technologies.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Accessible Course Card & Modal Spec',
            intro: 'Specify spacing, focus states, aria attributes, and responsive breakpoints.',
            instructions: 'Include mobile and desktop layout behavior and keyboard interaction flow.',
            duedate: now + 16 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'design',
      shortname: 'PM205',
      fullname: 'Agile Product Management & Strategy',
      summary: 'Learn product discovery, user interviews, PRDs, North Star metrics, prioritization frameworks (RICE), and roadmap execution.',
      level: 'Intermediate',
      estimated_hours: 16,
      accent_color: '#fd7e14',
      teacherKey: 'elena.design',
      forumName: 'PM205 Product Strategy & Case Studies',
      forumTopic: 'Outcome-based roadmaps vs feature checklists',
      forumMessage: 'Always tie roadmap initiatives back to a measurable learner or customer behavior change.',
      sections: [
        {
          name: 'Topic 1: Discovery & Prioritization',
          summary: 'Problem framing, RICE scoring, and opportunity solution trees.',
          pages: [
            {
              name: '1.1 Writing Crisp PRDs That Engineers Love',
              reading_minutes: 9,
              intro: 'Focus on user problems, non-goals, edge cases, and success metrics.',
              content: `### Essential PRD Sections\n\n- **Problem Statement & Evidence**\n- **Target Persona & Jobs-to-be-Done**\n- **Non-Goals** (prevents scope creep)\n- **Success Metrics & Guardrail Metrics**`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: PRDs & Problem Framing',
            intro: 'Check how non-goals and Jobs-to-be-Done keep product specs focused.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'Why is an explicit "Non-Goals" section valuable inside a Product Requirements Document (PRD)?',
                options: ['It hides engineering estimates', 'It clarifies out-of-scope boundaries and prevents scope creep', 'It replaces user research', 'It eliminates QA testing'],
                correct_index: 1,
                explanation: 'Stating what a release will NOT do aligns stakeholders and protects delivery timelines.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Metrics & Experimentation',
          summary: 'Leading vs lagging indicators and A/B test guardrails.',
          quiz: {
            name: 'Module 2 Quiz: Product Discovery & Metrics',
            intro: 'Assess your fluency with prioritization and experimentation.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'In the RICE prioritization score, what does the "C" stand for?',
                options: ['Cost', 'Confidence', 'Complexity', 'Conversion'],
                correct_index: 1,
                explanation: 'RICE = (Reach * Impact * Confidence) / Effort.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Mini-PRD Capstone',
          summary: 'Draft a product spec for an AI study companion.',
          quiz: {
            name: 'Module 3 Quiz: Guardrail Metrics & Launches',
            intro: 'Verify how guardrail metrics protect core product health during rollouts.',
            timelimit: 600,
            duedate: now + 19 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the purpose of a guardrail metric in an A/B experiment?',
                options: ['To replace the primary success metric', 'To detect unintended regressions (such as latency spikes or churn) while optimizing a target metric', 'To stop users from signing up', 'To calculate server CPU clock speed'],
                correct_index: 1,
                explanation: 'Guardrails ensure gains in one metric do not silently degrade reliability or user trust.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Mini-PRD for Adaptive Quiz Feedback',
            intro: 'Write a 1-page PRD detailing user problem, MVP scope, and success metrics.',
            instructions: 'Include at least 2 guardrail metrics (e.g., latency, false-positive feedback rate).',
            duedate: now + 21 * DAY_MS,
            grade: 100
          }
        }
      ]
    }
  ];
}

function seedDatabase(db) {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM mdl_course').get();
  if (existing && existing.cnt > 0) {
    db.prepare("UPDATE mdl_config SET value = 'VYOM' WHERE name = 'sitename' AND value IN ('Knowtria', 'BLoom')").run();
    db.prepare("UPDATE mdl_config SET value = 'The Infinite Learning Universe' WHERE name = 'sitetagline'").run();
    db.prepare("UPDATE mdl_user SET institution = 'VYOM' WHERE institution IN ('Knowtria', 'BLoom')").run();
    seedCoddyTracks(db, { now: Date.now() });
    seedCbseJeeCourses(db, { now: Date.now() });
    upgradeTechCourseChallenges(db);
    ensureCourseAnimations(db);
    return { seeded: false };
  }

  return withTransaction(db, () => {
    const now = Date.now();

    // 1. Site Config
    const insertCfg = db.prepare('INSERT OR IGNORE INTO mdl_config (name, value) VALUES (?, ?)');
    insertCfg.run('sitename', 'VYOM');
    insertCfg.run('sitetagline', 'The Infinite Learning Universe');
    insertCfg.run('version', '2026.12.2');

    // 2. System Context (level 10)
    const sysCtx = ensureContext(db, config.CONTEXT_LEVELS.SYSTEM, 0);

    // 3. Roles
    const insertRole = db.prepare(
      'INSERT INTO mdl_role (shortname, name, description, sortorder) VALUES (?, ?, ?, ?)'
    );
    insertRole.run(config.ROLES.MANAGER, 'Site Manager', 'Full administrative control across site, categories, courses, and users.', 1);
    insertRole.run(config.ROLES.TEACHER, 'Instructor (Editing Teacher)', 'Can author course content, manage quizzes/assignments, and grade students.', 2);
    insertRole.run(config.ROLES.STUDENT, 'Student', 'Can enrol in courses, complete activities, submit assignments, and take quizzes.', 3);

    // 4. Activity Modules registry (Moodle mod_* types)
    const insertMod = db.prepare('INSERT INTO mdl_modules (name, display_name, icon) VALUES (?, ?, ?)');
    insertMod.run('page', 'Lesson Page', 'file-text');
    insertMod.run('resource', 'Study Resource', 'folder');
    insertMod.run('assign', 'Assignment', 'clipboard-check');
    insertMod.run('quiz', 'Quiz', 'help-circle');
    insertMod.run('forum', 'Forum', 'message-square');
    insertMod.run('interactive', 'Interactive Lab', 'zap');
    insertMod.run('video', 'Video Lecture', 'video');
    insertMod.run('liveclass', 'Live Class', 'radio');

    // 5. Users
    const createUser = (u) => {
      const res = db.prepare(`
        INSERT INTO mdl_user (username, email, password_hash, firstname, lastname, department, persona, headline, bio, avatar_color, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        u.username,
        u.email,
        hashPassword(u.password),
        u.firstname,
        u.lastname,
        u.department,
        u.persona || 'learner',
        u.headline || '',
        u.bio,
        u.avatar_color,
        now
      );
      return Number(res.lastInsertRowid);
    };

    const users = {
      admin: createUser({
        username: 'admin',
        email: 'admin@vyom.edu',
        password: 'Admin@2026',
        firstname: 'System',
        lastname: 'Administrator',
        department: 'Platform Operations',
        persona: 'manager',
        headline: 'Platform Governance & Aggregator Operations',
        bio: 'LMS Site Administrator managing roles, categories, and database health.',
        avatar_color: '#1e293b'
      }),
      'dr.sarah': createUser({
        username: 'dr.sarah',
        email: 'sarah.chen@vyom.edu',
        password: 'Teach@2026',
        firstname: 'Dr. Sarah',
        lastname: 'Chen',
        department: 'Computer Science, AI & Health',
        persona: 'professor',
        headline: 'Professor of Applied AI & Clinical Data Systems',
        bio: 'University professor authoring research lectures, interactive labs, and live seminars.',
        avatar_color: '#3730a3'
      }),
      'prof.marcus': createUser({
        username: 'prof.marcus',
        email: 'marcus.vance@vyom.edu',
        password: 'Teach@2026',
        firstname: 'Prof. Marcus',
        lastname: 'Vance',
        department: 'Law, Cloud & Finance',
        persona: 'professor',
        headline: 'Professor of Distributed Systems & Commercial Law',
        bio: 'Teaching Kubernetes, SQL analytics, AppSec, and IP strategy.',
        avatar_color: '#0f766e'
      }),
      'consultant.raj': createUser({
        username: 'consultant.raj',
        email: 'rajesh.mehta@vyom.edu',
        password: 'Teach@2026',
        firstname: 'Rajesh',
        lastname: 'Mehta',
        department: 'Strategy & Executive Consulting',
        persona: 'consultant',
        headline: 'Principal Strategy Consultant & 1-on-1 Advisor',
        bio: 'Helping executives and consultants structure client engagements and launch coaching programs.',
        avatar_color: '#1e3a8a'
      }),
      'elena.design': createUser({
        username: 'elena.design',
        email: 'elena.rostova@vyom.edu',
        password: 'Teach@2026',
        firstname: 'Elena',
        lastname: 'Rostova',
        department: 'Design, Film & Product',
        persona: 'tutor',
        headline: 'Creative Director, Video Producer & Design Systems Tutor',
        bio: 'Teaching digital cinema rendering, accessible UI systems, and agile discovery.',
        avatar_color: '#9f1239'
      }),
      'alex.student': createUser({
        username: 'alex.student',
        email: 'alex.rivera@vyom.edu',
        password: 'Learn@2026',
        firstname: 'Alex',
        lastname: 'Rivera',
        department: 'Multi-Disciplinary Track',
        persona: 'learner',
        headline: 'Lifelong Learner & Independent Tutor',
        bio: 'Exploring consulting, film rendering, AI engineering, and creating community courses.',
        avatar_color: '#4338ca'
      }),
      'maya.patel': createUser({
        username: 'maya.patel',
        email: 'maya.patel@vyom.edu',
        password: 'Learn@2026',
        firstname: 'Maya',
        lastname: 'Patel',
        department: 'Data Science & Strategy',
        persona: 'learner',
        headline: 'Graduate Researcher & Quant Analyst',
        bio: 'Graduate learner focusing on machine learning and quantitative systems.',
        avatar_color: '#0b7a75'
      })
    };

    assignRole(db, users.admin, config.ROLES.MANAGER, sysCtx.id);

    // 6. Universal All-Domain Course Categories
    const categories = {};
    const catDefs = [
      { key: 'biz', name: 'Business, Consulting & Strategy', idnumber: 'CAT-BIZ', desc: 'Management consulting, advisory, and leadership.', sort: 1, icon: 'briefcase' },
      { key: 'cs_ai', name: 'Technology, AI & Engineering', idnumber: 'CAT-CS', desc: 'Algorithms, Machine Learning, and Agentic AI Systems.', sort: 2, icon: 'cpu' },
      { key: 'web_cloud', name: 'Web & Cloud Architecture', idnumber: 'CAT-WEB', desc: 'Full-stack architectures, containers, and cloud orchestration.', sort: 3, icon: 'cloud' },
      { key: 'data', name: 'Data Science & Finance', idnumber: 'CAT-DATA', desc: 'Relational analytics, warehousing, and quantitative modeling.', sort: 4, icon: 'bar-chart' },
      { key: 'health', name: 'Health, Nutrition & Clinical Science', idnumber: 'CAT-HLTH', desc: 'Metabolic wellness, sleep science, and preventive coaching.', sort: 5, icon: 'heart' },
      { key: 'arts', name: 'Arts, Cinema & Video Production', idnumber: 'CAT-ART', desc: 'Cinematography, video rendering pipelines, and studio production.', sort: 6, icon: 'film' },
      { key: 'law', name: 'Law, IP & Academic Research', idnumber: 'CAT-LAW', desc: 'Contracts, trademarks, privacy, and compliance.', sort: 7, icon: 'scale' },
      { key: 'security', name: 'Cybersecurity & Systems', idnumber: 'CAT-SEC', desc: 'Application security, cryptography, and threat modeling.', sort: 8, icon: 'shield' },
      { key: 'design', name: 'Design & Product Leadership', idnumber: 'CAT-UX', desc: 'Design systems, accessibility, and agile product strategy.', sort: 9, icon: 'layers' }
    ];
    for (const c of catDefs) {
      const res = db.prepare(`
        INSERT INTO mdl_course_categories (name, idnumber, description, parent, sortorder, icon, visible)
        VALUES (?, ?, ?, 0, ?, ?, 1)
      `).run(c.name, c.idnumber, c.desc, c.sort, c.icon);
      const catId = Number(res.lastInsertRowid);
      categories[c.key] = catId;
      ensureContext(db, config.CONTEXT_LEVELS.CATEGORY, catId, sysCtx.path);
    }

    // 7. Create 10 Rich Online Courses
    const courseRecords = {};
    const catalogData = buildCourseCatalogData(now);

    for (const spec of catalogData) {
      const teacherId = users[spec.teacherKey];
      const courseId = createCourse(db, {
        category: categories[spec.categoryKey],
        shortname: spec.shortname,
        fullname: spec.fullname,
        summary: spec.summary,
        level: spec.level,
        estimated_hours: spec.estimated_hours,
        accent_color: spec.accent_color,
        startdate: now - 7 * DAY_MS,
        enddate: now + 80 * DAY_MS,
        created_by: teacherId,
        teacherIds: [teacherId]
      });

      // Add Announcements/Discussion Forum into Section 0
      const sec0 = db.prepare(
        'SELECT id FROM mdl_course_sections WHERE course = ? AND section = 0'
      ).get(courseId);
      const forum = addForumActivity(db, {
        course: courseId,
        sectionId: sec0.id,
        name: spec.forumName,
        intro: 'Discuss course concepts, ask questions, and collaborate with peers.',
        type: 'general',
        sortorder: 1
      });
      const discRes = db.prepare(`
        INSERT INTO mdl_forum_discussions (course, forum, name, userid, pinned, timemodified)
        VALUES (?, ?, ?, ?, 1, ?)
      `).run(courseId, forum.instanceId, spec.forumTopic, teacherId, now - 2 * DAY_MS);
      const discId = Number(discRes.lastInsertRowid);
      db.prepare(`
        INSERT INTO mdl_forum_posts (discussion, parent, userid, subject, message, created, modified)
        VALUES (?, 0, ?, ?, ?, ?, ?)
      `).run(discId, teacherId, spec.forumTopic, spec.forumMessage, now - 2 * DAY_MS, now - 2 * DAY_MS);

      const createdModules = { pages: [], resources: [], quizzes: [], assignments: [], interactives: [], forumCmId: forum.cmId };

      spec.sections.forEach((secSpec, sIdx) => {
        const sectionId = createSection(db, {
          course: courseId,
          section: sIdx + 1,
          name: secSpec.name,
          summary: secSpec.summary
        });

        let order = 1;
        for (const p of secSpec.pages || []) {
          const added = addPageActivity(db, {
            course: courseId,
            sectionId,
            name: p.name,
            intro: p.intro,
            content: p.content,
            reading_minutes: p.reading_minutes,
            sortorder: order++
          });
          createdModules.pages.push(added);
        }
        for (const r of secSpec.resources || []) {
          const added = addResourceActivity(db, {
            course: courseId,
            sectionId,
            name: r.name,
            intro: r.intro,
            resource_type: r.resource_type,
            content_body: r.content_body,
            sortorder: order++
          });
          createdModules.resources.push(added);
        }
        const labSpec = (INTERACTIVE_LABS[spec.shortname] || [])[sIdx];
        if (labSpec) {
          const added = addInteractiveActivity(db, {
            course: courseId,
            sectionId,
            name: labSpec.name,
            intro: labSpec.intro,
            lab_type: 'mixed',
            cards: labSpec.cards,
            steps: labSpec.steps,
            sortorder: order++
          });
          createdModules.interactives.push(added);
        }
        if (secSpec.quiz) {
          const added = addQuizActivity(db, {
            course: courseId,
            sectionId,
            name: secSpec.quiz.name,
            intro: secSpec.quiz.intro,
            timelimit: secSpec.quiz.timelimit,
            duedate: secSpec.quiz.duedate,
            questions: secSpec.quiz.questions,
            sortorder: order++
          });
          createdModules.quizzes.push(added);
        }
        if (secSpec.assignment) {
          const added = addAssignmentActivity(db, {
            course: courseId,
            sectionId,
            name: secSpec.assignment.name,
            intro: secSpec.assignment.intro,
            instructions: secSpec.assignment.instructions,
            duedate: secSpec.assignment.duedate,
            grade: secSpec.assignment.grade,
            sortorder: order++
          });
          createdModules.assignments.push(added);
        }
      });

      courseRecords[spec.shortname] = { courseId, ...createdModules, forumInstanceId: forum.instanceId };
    }

    // 8. Enrol students with realistic progress, submissions, and grades
    const alexCourses = ['CS101', 'AI201', 'WEB102', 'UX110'];
    for (const code of alexCourses) {
      enrolUserInCourse(db, { userid: users['alex.student'], courseid: courseRecords[code].courseId });
    }
    for (const code of ['CS101', 'AI201', 'DATA150']) {
      enrolUserInCourse(db, { userid: users['maya.patel'], courseid: courseRecords[code].courseId });
    }

    // Alex has completed first page & resource in CS101, and passed CS101 Quiz 1
    const cs101 = courseRecords.CS101;
    if (cs101.pages[0]) markCompletion(db, { cmId: cs101.pages[0].cmId, userid: users['alex.student'], state: 1 });
    if (cs101.resources[0]) markCompletion(db, { cmId: cs101.resources[0].cmId, userid: users['alex.student'], state: 1 });
    if (cs101.quizzes[0]) {
      const qId = cs101.quizzes[0].instanceId;
      const qs = db.prepare('SELECT id, correct_index, points FROM mdl_quiz_questions WHERE quizid = ?').all(qId);
      const totalPts = qs.reduce((acc, q) => acc + Number(q.points), 0);
      const attemptRes = db.prepare(`
        INSERT INTO mdl_quiz_attempts (quiz, userid, attempt, state, sumgrades, maxgrades, percentage, timestart, timefinish)
        VALUES (?, ?, 1, 'finished', ?, ?, 100, ?, ?)
      `).run(qId, users['alex.student'], totalPts, totalPts, now - DAY_MS, now - DAY_MS + 180000);
      const attemptId = Number(attemptRes.lastInsertRowid);
      for (const q of qs) {
        db.prepare('INSERT INTO mdl_quiz_answers (attemptid, questionid, selected_index, is_correct) VALUES (?, ?, ?, 1)')
          .run(attemptId, q.id, q.correct_index);
      }
      markCompletion(db, { cmId: cs101.quizzes[0].cmId, userid: users['alex.student'], state: 2 });
      recordGrade(db, {
        courseid: cs101.courseId,
        itemmodule: 'quiz',
        iteminstance: qId,
        userid: users['alex.student'],
        rawgrade: 100,
        feedback: 'Perfect score on Quiz 1!',
        graderId: users['dr.sarah']
      });
    }

    // Maya submitted CS101 Assignment 1 (awaiting grading by Dr. Sarah!) and Alex posted on CS101 forum
    if (cs101.assignments[0]) {
      const aId = cs101.assignments[0].instanceId;
      db.prepare(`
        INSERT INTO mdl_assign_submission (assignment, userid, status, onlinetext, attachment_url, timecreated, timemodified)
        VALUES (?, ?, 'submitted', ?, ?, ?, ?)
      `).run(
        aId,
        users['maya.patel'],
        'Implemented BFS shortest-path solver using collections.deque in O(V+E) and 0/1 Knapsack with O(N*W) DP table. Included edge-case tests for disconnected graphs.',
        'https://github.com/maya-patel/cs101-dp-bfs-lab',
        now - 3600 * 1000 * 6,
        now - 3600 * 1000 * 6
      );
    }

    // Alex submitted WEB102 assignment and Dr. Sarah already graded it (94/100)
    const web102 = courseRecords.WEB102;
    if (web102.assignments[0]) {
      const aId = web102.assignments[0].instanceId;
      db.prepare(`
        INSERT INTO mdl_assign_submission (assignment, userid, status, onlinetext, attachment_url, timecreated, timemodified)
        VALUES (?, ?, 'graded', ?, ?, ?, ?)
      `).run(
        aId,
        users['alex.student'],
        'Designed atomic SQLite transaction with UNIQUE(enrolid, userid) constraint and 409 Conflict handling.',
        '',
        now - 2 * DAY_MS,
        now - DAY_MS
      );
      db.prepare(`
        INSERT INTO mdl_assign_grades (assignment, userid, grader, grade, feedback, timemodified)
        VALUES (?, ?, ?, 94, ?, ?)
      `).run(
        aId,
        users['alex.student'],
        users['dr.sarah'],
        'Excellent transactional design and clean HTTP status semantics. Consider adding rate limiting notes.',
        now - DAY_MS
      );
      markCompletion(db, { cmId: web102.assignments[0].cmId, userid: users['alex.student'], state: 2 });
      recordGrade(db, {
        courseid: web102.courseId,
        itemmodule: 'assign',
        iteminstance: aId,
        userid: users['alex.student'],
        rawgrade: 94,
        feedback: 'Excellent transactional design and clean HTTP status semantics.',
        graderId: users['dr.sarah']
      });
    }

    // Seed Notifications for Alex & Dr. Sarah
    db.prepare(`
      INSERT INTO mdl_notifications (useridfrom, useridto, subject, message, contexturl, timecreated)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      users['dr.sarah'],
      users['alex.student'],
      'Assignment Graded in WEB102',
      'Dr. Sarah Chen graded your "Assignment 1: Transactional Enrollment API Spec" (94 / 100).',
      `#/course/${web102.courseId}`,
      now - DAY_MS
    );

    db.prepare(`
      INSERT INTO mdl_notifications (useridfrom, useridto, subject, message, contexturl, timecreated)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      users['maya.patel'],
      users['dr.sarah'],
      'New Submission in CS101',
      'Maya Patel submitted "Assignment 1: Shortest Path & Dynamic Programming Lab" for grading.',
      `#/course/${cs101.courseId}`,
      now - 3600 * 1000 * 6
    );

    seedExtraPlatformData(db, { categories, users, courseRecords, now });
    const coddyIds = seedCoddyTracks(db, { now, categories, users });
    const jeeIds = seedCbseJeeCourses(db, { now, users });
    upgradeTechCourseChallenges(db);
    ensureCourseAnimations(db);

    return { seeded: true, courses: catalogData.length + 4 + coddyIds.length + jeeIds.length };
  });
}

module.exports = {
  seedDatabase
};
