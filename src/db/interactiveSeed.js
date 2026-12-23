'use strict';

/**
 * Rich Interactive Labs (Concept Flashcards + Step-by-Step Hands-On Challenges)
 * keyed by course shortname and 0-based topic index (0 = Topic 1, 1 = Topic 2, 2 = Topic 3).
 */
const INTERACTIVE_LABS = {
  CS101: [
    {
      name: 'Interactive Lab 1: Trace Python References & Complexity',
      intro: 'Flip concept flashcards and trace live Python memory-reference snippets.',
      cards: [
        { front: 'Mutable vs Immutable', back: 'Lists, dicts, and sets mutate in place; ints, strings, and tuples create new objects on change.' },
        { front: 'Dict Lookup Time', back: 'O(1) average time via hash table open addressing, compared to O(n) for list membership.' },
        { front: 'Shallow Copy', back: 'list(a) or a[:] duplicates the outer list so appending to the copy does not mutate a.' }
      ],
      steps: [
        {
          title: 'Step 1: Predict the Output',
          prompt: 'What does `print(x)` output after running this snippet?',
          code: 'x = [10, 20]\ny = x\ny.append(30)\nprint(x)',
          options: ['[10, 20]', '[10, 20, 30]', '[30]', 'TypeError'],
          correct_index: 1,
          hint: 'Does `y = x` copy the list or bind another label to the same list?',
          explanation: '`x` and `y` point to the exact same list object in memory, so `y.append(30)` updates `x` too.'
        },
        {
          title: 'Step 2: Optimize Slow Membership',
          prompt: 'You check `if target in seen:` inside a loop over 100,000 items. Which type should `seen` be?',
          code: 'for target in stream:\n    if target in seen:\n        matches += 1',
          options: ['list', 'tuple', 'set', 'str'],
          correct_index: 2,
          hint: 'Which collection uses hashing for O(1) average membership checks?',
          explanation: 'A `set` turns O(n^2) total runtime into O(n) average runtime.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: BFS vs DFS Traversal Simulator',
      intro: 'Master queue vs stack traversal order through interactive graph tracing.',
      cards: [
        { front: 'BFS Queue', back: 'Uses collections.deque (FIFO) to explore nodes layer-by-layer from the start vertex.' },
        { front: 'DFS Stack / Recursion', back: 'Dives down one branch as far as possible before backtracking—ideal for cycle checks.' },
        { front: 'Visited Set', back: 'Must mark nodes visited BEFORE pushing onto the queue to avoid duplicate work.' }
      ],
      steps: [
        {
          title: 'Step 1: Trace BFS Order',
          prompt: 'Starting BFS at node A with neighbors A->[B, C], B->[D], C->[E], what is the 3rd node visited?',
          code: 'graph = {"A": ["B", "C"], "B": ["D"], "C": ["E"], "D": [], "E": []}',
          options: ['B', 'C', 'D', 'E'],
          correct_index: 1,
          hint: 'BFS finishes all depth-1 neighbors of A before visiting depth-2 nodes like D.',
          explanation: 'BFS visits A (depth 0), then B and C (depth 1), then D and E (depth 2).'
        },
        {
          title: 'Step 2: Fix an Infinite Loop Bug',
          prompt: 'In cyclic graphs, why can BFS hang if you forget `visited`?',
          code: 'q = deque([start])\nwhile q:\n    node = q.popleft()\n    for nxt in graph[node]:\n        q.append(nxt)',
          options: ['Queue overflows immediately on 2 nodes', 'Cycle edges keep re-enqueueing previously seen nodes forever', 'popleft() returns None', 'Python forbids dicts in graphs'],
          correct_index: 1,
          hint: 'Trace A -> B -> A without tracking seen nodes.',
          explanation: 'Tracking `visited` ensures each vertex is enqueued at most once, keeping runtime O(V + E).'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Dynamic Programming Table Builder',
      intro: 'Practice identifying base cases and recurrence transitions before coding Assignment 1.',
      cards: [
        { front: 'Top-Down Memoization', back: 'Recursive solution + @lru_cache storing subproblem results on demand.' },
        { front: 'Bottom-Up Tabulation', back: 'Iterative table filled from smallest base cases up to dp[target], avoiding recursion limits.' },
        { front: 'State Transition', back: 'Equation expressing dp[i] strictly in terms of already-computed smaller states.' }
      ],
      steps: [
        {
          title: 'Step 1: Climbing Stairs Transition',
          prompt: 'You can climb 1 or 2 steps at a time. What is `dp[4]` given `dp[1]=1, dp[2]=2, dp[3]=3`?',
          code: 'dp[i] = dp[i - 1] + dp[i - 2]',
          options: ['4', '5', '6', '8'],
          correct_index: 1,
          hint: 'Sum the two previous states: dp[3] + dp[2].',
          explanation: 'dp[4] = dp[3] + dp[2] = 3 + 2 = 5 distinct ways.'
        },
        {
          title: 'Step 2: Space Optimization',
          prompt: 'When `dp[i]` depends only on `dp[i-1]` and `dp[i-2]`, what space complexity can you achieve?',
          code: 'prev2, prev1 = 1, 2\nfor _ in range(3, n + 1):\n    prev2, prev1 = prev1, prev1 + prev2',
          options: ['O(n^2)', 'O(n)', 'O(log n)', 'O(1)'],
          correct_index: 3,
          hint: 'How many scalar variables are kept in memory regardless of n?',
          explanation: 'Keeping only two rolling variables reduces auxiliary space from O(n) to O(1).'
        }
      ]
    }
  ],
  AI201: [
    {
      name: 'Interactive Lab 1: Gradient Descent & Loss Explorer',
      intro: 'Interactive flashcards and step-by-step SGD tuning scenarios.',
      cards: [
        { front: 'Learning Rate (eta)', back: 'Controls step size along the negative gradient; schedules decay it as training nears convergence.' },
        { front: 'AdamW Optimizer', back: 'Maintains per-parameter 1st & 2nd gradient moments plus decoupled L2 weight decay.' },
        { front: 'MSE vs Cross-Entropy', back: 'MSE fits continuous targets; Cross-Entropy measures KL divergence on class probabilities.' }
      ],
      steps: [
        {
          title: 'Step 1: Diagnose Training Curve',
          prompt: 'Your training loss spikes to NaN after 15 steps. What is your first fix?',
          code: 'optimizer = AdamW(model.parameters(), lr=0.5)',
          options: ['Lower learning rate (e.g. 3e-4) and enable gradient clipping', 'Remove validation split', 'Increase batch size to 1', 'Switch softmax to linear'],
          correct_index: 0,
          hint: 'lr=0.5 is huge for AdamW and can cause exploding updates.',
          explanation: 'Reducing learning rate and clipping gradient norms stabilizes parameter updates.'
        },
        {
          title: 'Step 2: One SGD Step Calculation',
          prompt: 'If `theta = 4.0`, `grad = 2.0`, and `lr = 0.1`, what is the updated `theta`?',
          code: 'theta_next = theta - lr * grad',
          options: ['4.2', '3.8', '2.0', '3.9'],
          correct_index: 1,
          hint: 'Subtract lr * grad = 0.1 * 2.0 from 4.0.',
          explanation: '4.0 - (0.1 * 2.0) = 3.8.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: Deep Network Diagnostics',
      intro: 'Pinpoint overfitting, vanishing gradients, and skip-connection behavior.',
      cards: [
        { front: 'Residual Block', back: 'y = F(x) + x ensures gradients have a direct identity path during backprop.' },
        { front: 'LayerNorm', back: 'Normalizes across feature dimensions per sample, stabilizing Transformer & MLP activations.' },
        { front: 'Bias-Variance Tradeoff', back: 'High bias = underfitting both splits; high variance = great train score, poor val score.' }
      ],
      steps: [
        {
          title: 'Step 1: Fix Underfitting',
          prompt: 'Train accuracy is 54% and validation accuracy is 53%. Which action helps most?',
          code: 'model = Linear(128, 10)  # very low capacity',
          options: ['Add heavy dropout (0.7)', 'Increase model capacity / add hidden nonlinear layers', 'Train for fewer epochs', 'Increase L2 penalty 100x'],
          correct_index: 1,
          hint: 'Both train and validation scores are poor—this is high bias (underfitting).',
          explanation: 'Adding depth/width and ReLU/GELU nonlinearities gives the model capacity to fit patterns.'
        },
        {
          title: 'Step 2: Shape Compatibility in Skip Connections',
          prompt: 'For `y = F(x) + x` to work directly without a projection matrix, what must hold?',
          code: 'y = block(x) + x',
          options: ['x and F(x) must have the same tensor shape', 'x must be 1-dimensional', 'Dropout must be 0.5', 'Batch size must be 1'],
          correct_index: 0,
          hint: 'Elementwise tensor addition requires matching dimensions.',
          explanation: 'If channels or dimensions change, a 1x1 linear projection aligns `x` to `F(x)`.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Regularization & Ablation Workbench',
      intro: 'Design clean ablation experiments before writing your evaluation report.',
      cards: [
        { front: 'Early Stopping', back: 'Halts training when validation loss fails to improve for N patience epochs.' },
        { front: 'Data Leakage', back: 'Fitting scalers or imputers BEFORE train/val split leaks validation statistics into training.' },
        { front: 'Ablation Study', back: 'Change one component at a time vs a fixed baseline to isolate its true impact.' }
      ],
      steps: [
        {
          title: 'Step 1: Spot the Data Leakage Bug',
          prompt: 'Which line introduces test-set leakage in this preprocessing pipeline?',
          code: 'X_scaled = StandardScaler().fit_transform(X_all)\nX_train, X_test = split(X_scaled)',
          options: ['Splitting after fitting StandardScaler on X_all', 'Using StandardScaler at all', 'Naming the output X_scaled', 'Using Python variables'],
          correct_index: 0,
          hint: 'Should the scaler compute mean/variance from test rows?',
          explanation: 'Always fit scalers strictly on `X_train`, then `.transform(X_test)`.'
        },
        {
          title: 'Step 2: Select Early Stopping Checkpoint',
          prompt: 'Epoch 12 has val_loss=0.28, Epoch 20 has train_loss=0.05 and val_loss=0.41. Which weights do you deploy?',
          code: 'best_epoch = argmin(val_loss_history)',
          options: ['Epoch 20 (lowest train loss)', 'Epoch 12 (lowest validation loss)', 'Epoch 1', 'Average of random weights'],
          correct_index: 1,
          hint: 'Rising val_loss after Epoch 12 signals overfitting.',
          explanation: 'Restoring the best validation checkpoint maximizes generalization.'
        }
      ]
    }
  ],
  LLM301: [
    {
      name: 'Interactive Lab 1: Attention & KV Cache Calculator',
      intro: 'Explore attention scaling and autoregressive KV cache mechanics.',
      cards: [
        { front: 'Q, K, V Projections', back: 'Queries match against Keys to produce attention weights over Value vectors.' },
        { front: 'Causal Mask', back: 'Sets future token scores to -infinity before softmax so token t cannot peek at t+1.' },
        { front: 'KV Cache', back: 'Stores prior K and V tensors per layer so decoding step t runs in O(t) vector-matrix ops.' }
      ],
      steps: [
        {
          title: 'Step 1: Causal Masking',
          prompt: 'Why is an upper-triangular -inf mask applied during decoder self-attention?',
          code: 'scores = scores.masked_fill(mask == 0, float("-inf"))',
          options: ['To speed up tokenization', 'So softmax assigns 0 weight to future tokens', 'To double embedding dimension', 'To drop punctuation'],
          correct_index: 1,
          hint: 'exp(-inf) equals 0 inside softmax.',
          explanation: 'Causal masking preserves autoregressive left-to-right generation.'
        },
        {
          title: 'Step 2: KV Cache Tradeoff',
          prompt: 'What system resource grows linearly with sequence length and batch size when KV caching is enabled?',
          code: 'kv_bytes = 2 * layers * heads * seq_len * head_dim * dtype_bytes',
          options: ['Disk inode count', 'GPU VRAM / memory usage', 'HTTP header length', 'CPU clock frequency'],
          correct_index: 1,
          hint: 'Cached K/V tensors live in accelerator memory during generation.',
          explanation: 'KV cache trades memory (VRAM) for dramatic decoding latency savings.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: RAG Pipeline & Tool Calling Lab',
      intro: 'Tune chunking, hybrid retrieval, and JSON tool schemas.',
      cards: [
        { front: 'Hybrid Retrieval', back: 'Fuses BM25 exact-term matching with dense semantic embeddings via Reciprocal Rank Fusion.' },
        { front: 'Reranker', back: 'Cross-encoder scoring top-K candidates jointly with the query for higher precision.' },
        { front: 'Idempotent Tool', back: 'Safe to retry on timeout without creating duplicate charges or records.' }
      ],
      steps: [
        {
          title: 'Step 1: Fix Exact-ID Retrieval Misses',
          prompt: 'Users search error code `ERR_SQLITE_BUSY` and dense embeddings miss it. What fixes this?',
          code: 'results = vector_store.search(query, top_k=5)',
          options: ['Switch to Hybrid Search (BM25 + Vector) + Reranking', 'Increase temperature to 1.5', 'Remove chunk overlap', 'Use a smaller context window'],
          correct_index: 0,
          hint: 'Exact codes and SKUs match best lexically.',
          explanation: 'BM25 catches exact error codes while embeddings capture paraphrased intent.'
        },
        {
          title: 'Step 2: Validate Tool Inputs',
          prompt: 'Before executing a database-writing tool call returned by an LLM, what should your runtime do?',
          code: 'tool_call = llm.next_tool_call()',
          options: ['Execute raw SQL generated by the LLM', 'Validate arguments against a strict JSON schema & enforce auth permissions', 'Skip error handling', 'Disable logging'],
          correct_index: 1,
          hint: 'Treat model outputs as untrusted inputs.',
          explanation: 'Schema validation plus server-side RBAC keeps tool execution safe.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Agent Evaluation Harness',
      intro: 'Design deterministic eval checks for citations and failure recovery.',
      cards: [
        { front: 'Faithfulness', back: 'Every factual claim in the answer is entailed by retrieved source chunks.' },
        { front: 'Tool-Call Accuracy', back: 'Percentage of turns invoking the right tool with valid schema parameters.' },
        { front: 'Graceful Fallback', back: 'Returning "I could not verify this in the docs" instead of guessing when recall fails.' }
      ],
      steps: [
        {
          title: 'Step 1: Detect Hallucinated Citations',
          prompt: 'Your assistant cites `[Doc #9]` even though only 5 chunks were retrieved. Which eval check catches this?',
          code: 'assert all(cid in retrieved_ids for cid in cited_ids)',
          options: ['Latency p95 check', 'Deterministic citation-ID grounding assertion', 'Token count check', 'CSS contrast check'],
          correct_index: 1,
          hint: 'Verify cited IDs are a subset of retrieved IDs.',
          explanation: 'Deterministic ID verification catches fabricated references immediately.'
        },
        {
          title: 'Step 2: Retry vs Abort on 400 Bad Request',
          prompt: 'A tool returns HTTP 400 (missing required field). What should the agent loop do?',
          code: 'if status == 400: ...',
          options: ['Feed the validation error back to the model to self-correct parameters (bounded retries)', 'Infinite-loop the exact same payload', 'Reboot the server', 'Return 200 OK to user'],
          correct_index: 0,
          hint: 'Validation errors can often be repaired if the model sees what field failed.',
          explanation: 'Returning structured error feedback with a max-retry cap lets the agent recover cleanly.'
        }
      ]
    }
  ],
  WEB102: [
    {
      name: 'Interactive Lab 1: REST Semantics & Transaction Tracing',
      intro: 'Practice HTTP status selection and ACID rollback behavior.',
      cards: [
        { front: 'Idempotent PUT/DELETE', back: 'Repeating the same PUT/DELETE yields the same resource state without side-effect duplication.' },
        { front: 'ACID Rollback', back: 'If step 2 of a transaction throws, step 1 is undone automatically so state stays consistent.' },
        { front: '401 vs 403', back: '401 = unauthenticated (who are you?); 403 = authenticated but lacks permission.' }
      ],
      steps: [
        {
          title: 'Step 1: Choose the Right Status Code',
          prompt: 'A logged-in student tries to access `/api/admin/overview`. What HTTP status should the server return?',
          code: 'if (!user.isManager) return sendError(res, ???, "Manager required");',
          options: ['400', '401', '403', '404'],
          correct_index: 2,
          hint: 'The user IS logged in, just not authorized for manager actions.',
          explanation: '403 Forbidden indicates valid identity without sufficient privileges.'
        },
        {
          title: 'Step 2: Atomic Grading Write',
          prompt: 'Grading updates `mdl_assign_grades` and `mdl_grade_grades`. What happens if the second query fails inside `withTransaction`?',
          code: 'withTransaction(db, () => { updateAssignGrade(); updateGradebook(); });',
          options: ['First write stays committed', 'ROLLBACK undoes the first write so both tables stay in sync', 'SQLite deletes the table', 'Node ignores the error'],
          correct_index: 1,
          explanation: 'Transactions guarantee all-or-nothing persistence.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: Session & Cookie Security Sandbox',
      intro: 'Audit authentication cookies, scrypt hashes, and CSRF protections.',
      cards: [
        { front: 'scrypt KDF', back: 'Memory-hard password hashing with a random 16-byte salt per user.' },
        { front: 'HttpOnly + SameSite=Lax', back: 'Blocks JS document.cookie access and limits cross-site cookie transmission.' },
        { front: 'timingSafeEqual', back: 'Compares fixed-length buffers in constant time to defeat timing attacks.' }
      ],
      steps: [
        {
          title: 'Step 1: Fix Insecure Cookie Header',
          prompt: 'Which flag must be added to prevent XSS scripts from reading a session cookie?',
          code: 'Set-Cookie: sid=abc123; Path=/; SameSite=Lax',
          options: ['HttpOnly', 'Public', 'Max-Age=999999', 'Domain=*'],
          correct_index: 0,
          hint: 'Only the server needs to read session IDs—browser JS does not.',
          explanation: '`HttpOnly` hides the cookie from `document.cookie`.'
        },
        {
          title: 'Step 2: Safe Password Verification',
          prompt: 'Why store `salt:derivedHash` rather than a plain SHA-256(password)?',
          code: 'const derived = crypto.scryptSync(password, salt, 64);',
          options: ['SHA-256 is too fast on GPUs and unsalted hashes fall to rainbow tables', 'scrypt shortens passwords to 4 chars', 'Salts encrypt URLs', 'SQLite rejects hex strings'],
          correct_index: 0,
          explanation: 'Slow, salted KDFs like scrypt resist brute-force and precomputed rainbow attacks.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Concurrency & Enrollment Guard Lab',
      intro: 'Simulate double-click race conditions and design database-level guards.',
      cards: [
        { front: 'TOCTOU Race', back: 'Time-of-Check to Time-of-Use bug when checking existence before inserting without locks/constraints.' },
        { front: 'UNIQUE Constraint', back: 'Enforces uniqueness atomically inside the storage engine.' },
        { front: 'ON CONFLICT DO UPDATE', back: 'SQLite upsert clause for idempotent state updates.' }
      ],
      steps: [
        {
          title: 'Step 1: Eliminate Double Enrolment Race',
          prompt: 'Two simultaneous POST `/enrol` requests pass a SELECT check before either inserts. What guarantees no duplicate row?',
          code: 'UNIQUE(enrolid, userid)',
          options: ['setTimeout(500)', 'UNIQUE(enrolid, userid) + INSERT OR IGNORE / transaction', 'Hiding the button in CSS', 'Using localStorage'],
          correct_index: 1,
          explanation: 'The database enforces the UNIQUE constraint atomically across concurrent requests.'
        },
        {
          title: 'Step 2: Safe Dynamic Update',
          prompt: 'How should user-supplied fields be passed into SQLite `db.prepare(...)`?',
          code: 'db.prepare("UPDATE mdl_user SET bio = ? WHERE id = ?").run(bio, id);',
          options: ['Template string interpolation `${bio}`', 'Positional `?` bound parameters', 'eval(bio)', 'Base64 concatenation'],
          correct_index: 1,
          explanation: 'Bound parameters prevent SQL injection completely.'
        }
      ]
    }
  ],
  CLD204: [
    {
      name: 'Interactive Lab 1: Dockerfile Optimization Workshop',
      intro: 'Reorder Dockerfile instructions for maximum layer cache reuse and security.',
      cards: [
        { front: 'Layer Caching', back: 'Docker reuses unchanged layers top-to-bottom until the first modified COPY or RUN.' },
        { front: 'Multi-Stage Build', back: 'Compiles artifacts in a builder stage and copies only runtime files into a slim final image.' },
        { front: 'Non-Root USER', back: 'Limits container blast radius if an application vulnerability is exploited.' }
      ],
      steps: [
        {
          title: 'Step 1: Optimize Cache Order',
          prompt: 'Which Dockerfile order avoids re-running `npm ci` when only `src/app.js` changes?',
          code: '1) COPY package*.json ./\n2) RUN npm ci --omit=dev\n3) COPY src ./src',
          options: ['COPY . . then RUN npm ci', 'COPY package*.json ./ -> RUN npm ci -> COPY src ./src', 'RUN npm ci before FROM', 'Put USER root at the end'],
          correct_index: 1,
          hint: 'Copy dependency manifests before volatile source files.',
          explanation: 'When only `src/` changes, Docker reuses the cached `npm ci` layer.'
        },
        {
          title: 'Step 2: Reduce Image Footprint',
          prompt: 'You build a Go/Rust binary in `golang:1.23` (800MB). How do you ship a ~20MB production image?',
          code: 'FROM golang:1.23 AS builder\n...\nFROM gcr.io/distroless/static',
          options: ['Use a multi-stage build copying only the compiled binary into distroless/alpine', 'Run apt-get clean in the same single stage', 'Zip the source folder inside the container', 'Add more ENV variables'],
          correct_index: 0,
          explanation: 'Multi-stage builds discard compilers and build tools from the final image.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: Kubernetes Probe & Scaling Lab',
      intro: 'Debug failing readiness vs liveness probes interactively.',
      cards: [
        { front: 'livenessProbe', back: 'Restarts the container if the process deadlocks or fails health checks.' },
        { front: 'readinessProbe', back: 'Controls whether the Pod receives Service traffic without killing the container.' },
        { front: 'HPA', back: 'HorizontalPodAutoscaler adjusts replica count from CPU, memory, or custom metrics.' }
      ],
      steps: [
        {
          title: 'Step 1: Avoid CrashLoopBackOff on Dependency Blip',
          prompt: 'Your database takes 3s to warm up, so `/ready` fails briefly at startup. Which probe should check `/ready`?',
          code: 'httpGet: { path: /ready, port: 3080 }',
          options: ['readinessProbe (removes from traffic until ready)', 'livenessProbe with 1s failureThreshold', 'Delete the Service', 'Set replicas: 0'],
          correct_index: 0,
          hint: 'Do you want Kubernetes to restart the pod or just pause traffic?',
          explanation: 'readinessProbe pauses traffic cleanly instead of restarting a healthy warming pod.'
        },
        {
          title: 'Step 2: Service Routing',
          prompt: 'Which Kubernetes resource provides a stable virtual IP and DNS name across ephemeral Pods?',
          code: 'apiVersion: v1\nkind: ???',
          options: ['ConfigMap', 'Service', 'CronJob', 'Secret'],
          correct_index: 1,
          explanation: 'A Kubernetes Service load-balances across Pods matching its label selector.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Zero-Downtime Rollout Simulator',
      intro: 'Trace Pod termination lifecycle and PodDisruptionBudget guarantees.',
      cards: [
        { front: 'PodDisruptionBudget', back: 'Ensures voluntary node drains keep at least `minAvailable` Pods running.' },
        { front: 'maxUnavailable: 0', back: 'Forces new Pods to pass readiness before old Pods are terminated.' },
        { front: 'Graceful Shutdown', back: 'Stop accepting new connections on SIGTERM and drain in-flight requests.' }
      ],
      steps: [
        {
          title: 'Step 1: Zero Dropped Requests',
          prompt: 'During a rolling update, how do you guarantee capacity never dips below 100% of desired replicas?',
          code: 'rollingUpdate:\n  maxUnavailable: ???\n  maxSurge: 1',
          options: ['maxUnavailable: 0', 'maxUnavailable: 100%', 'maxSurge: 0', 'replicas: 1'],
          correct_index: 0,
          explanation: 'With maxUnavailable: 0 and maxSurge: 1, a new ready Pod comes online before any old Pod stops.'
        },
        {
          title: 'Step 2: Handle SIGTERM in Node.js',
          prompt: 'When Kubernetes sends SIGTERM, what should `server.close(...)` do?',
          code: 'process.on("SIGTERM", () => server.close(() => process.exit(0)));',
          options: ['Kill active TCP sockets immediately', 'Stop new connections, finish in-flight requests, then exit 0', 'Ignore SIGTERM forever', 'Restart SQLite from scratch'],
          correct_index: 1,
          explanation: 'Closing gracefully avoids 502 Bad Gateway errors for requests already in flight.'
        }
      ]
    }
  ],
  DATA150: [
    {
      name: 'Interactive Lab 1: SQL Window Function Tracer',
      intro: 'Predict PARTITION BY outputs and compare aggregate vs window queries.',
      cards: [
        { front: 'ROW_NUMBER()', back: 'Assigns strictly unique sequential integers 1, 2, 3... even on tie values.' },
        { front: 'RANK() vs DENSE_RANK()', back: 'RANK skips numbers after ties (1,1,3); DENSE_RANK does not (1,1,2).' },
        { front: 'CTE (WITH)', back: 'Breaks complex multi-step analytical SQL into readable named subqueries.' }
      ],
      steps: [
        {
          title: 'Step 1: Predict Tie Ranks',
          prompt: 'Scores in a partition are [95, 95, 88]. What does `RANK()` return for 88?',
          code: 'RANK() OVER (ORDER BY score DESC)',
          options: ['2', '3', '1', 'NULL'],
          correct_index: 1,
          hint: 'Two rows share rank 1, so RANK skips rank 2.',
          explanation: 'RANK() returns 1, 1, 3; DENSE_RANK() would return 1, 1, 2.'
        },
        {
          title: 'Step 2: Filter on Window Results',
          prompt: 'Why does `WHERE ROW_NUMBER() OVER (...) = 1` fail in SQL, and how do you fix it?',
          code: 'WITH ranked AS (SELECT *, ROW_NUMBER() OVER (...) AS rn FROM t)\nSELECT * FROM ranked WHERE rn = 1;',
          options: ['Window functions run after WHERE; wrap the query in a CTE or subquery first', 'Use GROUP BY instead', 'Replace = with LIKE', 'SQLite forbids = 1'],
          correct_index: 0,
          hint: 'Remember SQL evaluation order: FROM -> WHERE -> GROUP BY -> WINDOW -> SELECT.',
          explanation: 'Wrapping the window expression in a CTE lets the outer WHERE filter on `rn`.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: Index & Query Plan Clinic',
      intro: 'Use leftmost-prefix rules to eliminate full table scans.',
      cards: [
        { front: 'Leftmost Prefix', back: 'Index (a, b, c) accelerates queries filtering on (a), (a,b), or (a,b,c)—not (b) alone.' },
        { front: 'Covering Index', back: 'Contains every column needed by SELECT + WHERE so SQLite skips reading the base table.' },
        { front: 'EXPLAIN QUERY PLAN', back: 'Shows SCAN (full table) vs SEARCH USING INDEX.' }
      ],
      steps: [
        {
          title: 'Step 1: Index Selection',
          prompt: 'Your query runs `WHERE courseid = ? AND userid = ?` millions of times. Which index helps most?',
          code: 'SELECT * FROM mdl_grade_grades WHERE itemid = ? AND userid = ?;',
          options: ['INDEX(userid) only', 'Composite INDEX(itemid, userid)', 'INDEX on feedback TEXT', 'No index needed'],
          correct_index: 1,
          hint: 'Match both equality columns in a single composite B-Tree index.',
          explanation: 'A composite index on (itemid, userid) locates exact rows in O(log n).'
        },
        {
          title: 'Step 2: Spot Non-Sargable Predicate',
          prompt: 'Why can `WHERE lower(username) = "admin"` skip a plain `INDEX(username)`?',
          code: 'CREATE INDEX idx_user ON mdl_user(username);',
          options: ['Applying a function wraps the column, preventing direct B-Tree lookup unless an expression index is used', 'Strings cannot be indexed', 'lower() returns an integer', 'admin is reserved'],
          correct_index: 0,
          hint: 'What does wrapping a column in a function do to index order?',
          explanation: 'Either create an expression index `ON mdl_user(lower(username))` or store normalized lowercase values.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Star Schema Design Challenge',
      intro: 'Model facts, dimensions, and cohort completion KPIs interactively.',
      cards: [
        { front: 'Fact Table', back: 'High-volume table of events/measurements plus foreign keys to dimensions.' },
        { front: 'Dimension Table', back: 'Descriptive attributes (course, student, calendar date) used for slicing and grouping.' },
        { front: 'Grain', back: 'Exact meaning of a single row in a fact table (e.g. one student enrolment in one course).' }
      ],
      steps: [
        {
          title: 'Step 1: Define Fact Grain',
          prompt: 'In `fact_quiz_attempts`, what should one row represent?',
          code: 'fact_quiz_attempts(attempt_id, user_key, quiz_key, date_key, score_pct)',
          options: ['One finished or started quiz attempt by one learner', 'An entire course category', 'All users concatenated', 'A database backup'],
          correct_index: 0,
          hint: 'Keep grain atomic so you can aggregate by user, quiz, or date.',
          explanation: 'Atomic event grain allows flexible rollups without double counting.'
        },
        {
          title: 'Step 2: Conformed Date Dimension',
          prompt: 'Why join both `fact_enrollments` and `fact_quiz_attempts` to `dim_date`?',
          code: 'JOIN dim_date d ON d.date_key = f.date_key',
          options: ['So cohort enrollment and quiz activity can be aligned cleanly across shared fiscal/academic weeks', 'To delete timestamps', 'To enforce passwords', 'To avoid primary keys'],
          correct_index: 0,
          explanation: 'Conformed dimensions let analysts combine metrics from multiple fact tables consistently.'
        }
      ]
    }
  ],
  FIN108: [
    {
      name: 'Interactive Lab 1: Portfolio Math & Sharpe Explorer',
      intro: 'Test diversification intuition and risk-adjusted return formulas.',
      cards: [
        { front: 'Sharpe Ratio', back: '(Portfolio Return - Risk-Free Rate) / Portfolio Volatility.' },
        { front: 'Log Return', back: 'ln(P_t / P_{t-1}) — additive across time periods.' },
        { front: 'Diversification', back: 'Combining uncorrelated or negatively correlated assets lowers total variance.' }
      ],
      steps: [
        {
          title: 'Step 1: Compute Sharpe Ratio',
          prompt: 'Return = 12%, Risk-Free Rate = 4%, Volatility = 16%. What is the Sharpe Ratio?',
          code: 'sharpe = (0.12 - 0.04) / 0.16',
          options: ['0.25', '0.50', '0.75', '1.20'],
          correct_index: 1,
          hint: '0.08 / 0.16 = ?',
          explanation: 'Excess return 8% divided by 16% volatility gives a Sharpe Ratio of 0.50.'
        },
        {
          title: 'Step 2: Multi-Period Compounding',
          prompt: 'Which return definition can be summed directly across consecutive trading days?',
          code: 'r_total = sum(daily_returns)',
          options: ['Log returns', 'Simple arithmetic returns', 'Dividend yield', 'Price-to-earnings ratio'],
          correct_index: 0,
          hint: 'ln(P2/P1) + ln(P1/P0) = ln(P2/P0).',
          explanation: 'Log returns are time-additive; simple returns are cross-sectionally additive across portfolio weights.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: Monte Carlo & Tail Risk Lab',
      intro: 'Compare Value at Risk (VaR) vs Conditional VaR (CVaR) interactively.',
      cards: [
        { front: 'VaR (95%)', back: 'Loss threshold exceeded only 5% of the time—does not describe how bad the worst 5% is.' },
        { front: 'CVaR / Expected Shortfall', back: 'Average loss given that losses exceed the VaR threshold (coherent tail risk measure).' },
        { front: 'GBM', back: 'Geometric Brownian Motion models log-normal price paths with drift mu and volatility sigma.' }
      ],
      steps: [
        {
          title: 'Step 1: Interpret 95% Daily VaR = $50k',
          prompt: 'What does a 1-day 95% VaR of $50,000 mean?',
          code: 'var_95 = -np.percentile(pnl_distribution, 5)',
          options: ['Maximum possible loss is $50,000', 'There is a 5% probability of losing at least $50,000 in a day', 'Guaranteed profit of $50,000', 'Portfolio holds $50,000 cash'],
          correct_index: 1,
          hint: 'VaR is a quantile threshold, not a hard worst-case cap.',
          explanation: 'Losses can exceed VaR in the 5% tail—which is why CVaR is also tracked.'
        },
        {
          title: 'Step 2: Reduce Monte Carlo Variance',
          prompt: 'How do you shrink standard error in a Monte Carlo price simulation by 2x?',
          code: 'se = std / sqrt(N)',
          options: ['Increase simulation paths N by 4x', 'Increase N by 2x', 'Halve N', 'Remove random seed'],
          correct_index: 0,
          hint: 'Standard error scales as 1 / sqrt(N).',
          explanation: 'Because of sqrt(N) convergence, 4x more paths cut standard error in half.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Backtest Sanity & Rebalancing Lab',
      intro: 'Spot look-ahead bias and transaction-cost traps before submitting.',
      cards: [
        { front: 'Look-Ahead Bias', back: 'Using future information (e.g. full-period mean or closing price before signal) in historical trades.' },
        { front: 'Survivorship Bias', back: 'Testing only stocks that survived to today inflates historical backtest returns.' },
        { front: 'Turnover', back: 'Fraction of portfolio traded per rebalance—drives slippage and fee drag.' }
      ],
      steps: [
        {
          title: 'Step 1: Catch Look-Ahead Bias',
          prompt: 'A strategy uses today’s `close[t]` to decide an order filled at `open[t]`. What is wrong?',
          code: 'signal[t] = close[t] > sma[t]\nfill_price[t] = open[t]',
          options: ['You cannot know today’s close when trading at today’s open', 'Moving averages cannot use closing prices', 'Python arrays start at 0', 'Open prices are always lower'],
          correct_index: 0,
          hint: 'Signals computed at close[t] can only execute at open[t+1] or close[t].',
          explanation: 'Shifting signals by 1 bar (`signal.shift(1)`) eliminates look-ahead bias.'
        },
        {
          title: 'Step 2: Rebalancing Tradeoff',
          prompt: 'Daily rebalancing vs quarterly rebalancing of a risk-parity book typically increases what?',
          code: 'turnover_cost = sum(abs(w_new - w_old)) * fee_bps',
          options: ['Transaction costs and turnover', 'Risk-free interest rate', 'Number of calendar days', 'Bond maturity'],
          correct_index: 0,
          explanation: 'More frequent rebalancing keeps weights tighter to target at the expense of higher turnover.'
        }
      ]
    }
  ],
  SEC210: [
    {
      name: 'Interactive Lab 1: SQLi & XSS Exploit-to-Fix Lab',
      intro: 'Spot vulnerable web code patterns and pick structural defenses.',
      cards: [
        { front: 'SQL Injection', back: 'Occurs when untrusted strings alter SQL syntax via concatenation.' },
        { front: 'XSS', back: 'Injecting executable JS into a page viewed by other users.' },
        { front: 'Defense in Depth', back: 'Layering input validation, parameterized queries, output encoding, and least privilege.' }
      ],
      steps: [
        {
          title: 'Step 1: Patch the SQL Injection',
          prompt: 'Which replacement completely neutralizes SQL injection in this login query?',
          code: '// VULNERABLE:\ndb.exec(`SELECT * FROM mdl_user WHERE username = "${input}"`);',
          options: ['db.prepare("SELECT * FROM mdl_user WHERE username = ?").get(input)', 'Remove quotes from input with replace()', 'Convert input to uppercase', 'Use HTTP POST instead of GET'],
          correct_index: 0,
          hint: 'Separate SQL code from parameter values at the database driver level.',
          explanation: 'Prepared statements bind `input` strictly as a literal data value.'
        },
        {
          title: 'Step 2: Prevent Stored XSS',
          prompt: 'A student puts `<img src=x onerror=alert(1)>` in their forum reply. How should the frontend render it?',
          code: 'el.innerHTML = post.message; // DANGEROUS',
          options: ['Use textContent or HTML-escape (`esc(post.message)`) before rendering', 'Strip only `<script>` tags', 'Store it in uppercase', 'Enable CORS *'],
          correct_index: 0,
          hint: 'Blocklist tag stripping misses `<img onerror=...>` and `<svg onload=...>`!',
          explanation: 'Escaping `<`, `>`, `&`, `"` or using `textContent` prevents arbitrary HTML/JS execution.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: RBAC & Crypto Pitfall Challenge',
      intro: 'Audit authorization boundaries and constant-time checks.',
      cards: [
        { front: 'IDOR', back: 'Insecure Direct Object Reference—changing `/api/grades/5` to `/6` without ownership checks.' },
        { front: 'Constant-Time Compare', back: 'Prevents attackers from guessing secret hashes byte-by-byte via response latency.' },
        { front: 'Least Privilege', back: 'Users and services receive only the minimum permissions needed for their role.' }
      ],
      steps: [
        {
          title: 'Step 1: Fix an IDOR Vulnerability',
          prompt: 'Any logged-in user can submit `GET /api/quiz-attempts/42` and read another student’s attempt. What check is missing?',
          code: 'const attempt = db.prepare("SELECT * FROM mdl_quiz_attempts WHERE id = ?").get(id);',
          options: ['Verify `attempt.userid === user.id` (or instructor course access)', 'Check that `id > 0`', 'Hash the attempt ID', 'Return 200 with empty array'],
          correct_index: 0,
          hint: 'Always enforce object-level ownership on the server.',
          explanation: 'Enforcing `attempt.userid === user.id` blocks horizontal privilege escalation.'
        },
        {
          title: 'Step 2: Password Hash Storage',
          prompt: 'Why must API responses redact `password_hash` even though it is hashed?',
          code: 'if ("password_hash" in row) row.password_hash = "***redacted***";',
          options: ['Exposing salts and hashes enables offline cracking attacks', 'JSON cannot serialize colons', 'Browsers reject 128-char strings', 'SQLite deletes hashed rows'],
          correct_index: 0,
          explanation: 'Never expose password verifiers in APIs or admin table previews.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: STRIDE Threat Modeling Sprint',
      intro: 'Classify threats across Spoofing, Tampering, and Elevation of Privilege.',
      cards: [
        { front: 'Spoofing', back: 'Impersonating another user or service (mitigated by strong auth & signed sessions).' },
        { front: 'Tampering', back: 'Unauthorized modification of data in transit or at rest (TLS + RBAC + integrity checks).' },
        { front: 'Repudiation', back: 'Denying an action occurred (mitigated by tamper-evident audit logs).' }
      ],
      steps: [
        {
          title: 'Step 1: Classify the Threat',
          prompt: 'An attacker modifies a hidden form field `role=manager` in a registration POST body. Which STRIDE category is this?',
          code: 'POST /api/auth/register { "username": "eve", "role": "manager" }',
          options: ['Elevation of Privilege / Tampering', 'Denial of Service', 'Information Disclosure', 'Hardware Failure'],
          correct_index: 0,
          hint: 'Client requests trying to grant themselves higher privileges.',
          explanation: 'Server registration handlers must ignore client-supplied role fields and default to Student.'
        },
        {
          title: 'Step 2: Mitigate Session Fixation',
          prompt: 'What should happen upon successful login to prevent session fixation?',
          code: 'const session = createSession(db, user.id);',
          options: ['Issue a brand-new cryptographically random session ID on login', 'Reuse the user’s username as the session ID', 'Store password in cookie', 'Skip expiration timestamps'],
          correct_index: 0,
          explanation: 'Generating a fresh 256-bit random session token prevents pre-auth token fixation.'
        }
      ]
    }
  ],
  UX110: [
    {
      name: 'Interactive Lab 1: Design Token Refactoring Lab',
      intro: 'Practice migrating hardcoded hex values into semantic CSS tokens.',
      cards: [
        { front: 'Primitive Token', back: 'Raw palette value like `--blue-600: #0f6cbf` with no usage context.' },
        { front: 'Semantic Token', back: 'Intent-driven alias like `--color-primary` or `--surface-elevated`.' },
        { front: '4px / 8px Grid', back: 'Consistent spacing scale creates rhythm and clean visual alignment.' }
      ],
      steps: [
        {
          title: 'Step 1: Choose the Semantic Token Name',
          prompt: 'You need a CSS variable for secondary helper text under headings. Which name scales best across themes?',
          code: '.subtitle { color: var(???); }',
          options: ['--grey-500', '--text-muted', '--color-64748b', '--dark-text'],
          correct_index: 1,
          hint: 'Name tokens by role/intent, not appearance.',
          explanation: '`--text-muted` remains accurate even in dark mode or high-contrast themes.'
        },
        {
          title: 'Step 2: Typographic Hierarchy',
          prompt: 'Which combination creates clear scannable hierarchy inside a course card?',
          code: 'Title: 1.05rem bold (--text) | Summary: 0.86rem (--text-muted)',
          options: ['Distinct weight/size + muted secondary color + generous padding', 'All text 12px uppercase', 'Same size and weight for title and metadata', 'Zero padding around borders'],
          correct_index: 0,
          explanation: 'Combining scale, weight, and tone contrast lets learners scan cards effortlessly.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: WCAG Contrast & Focus Ring Clinic',
      intro: 'Audit accessibility contrast ratios and keyboard focus states.',
      cards: [
        { front: 'WCAG AA Normal Text', back: 'Requires at least 4.5:1 contrast ratio between foreground text and background.' },
        { front: 'WCAG AA Large Text', back: 'Requires at least 3.0:1 (18pt+ regular or 14pt+ bold).' },
        { front: ':focus-visible', back: 'Shows crisp focus outlines for keyboard users without cluttering mouse clicks.' }
      ],
      steps: [
        {
          title: 'Step 1: Spot the Accessibility Anti-Pattern',
          prompt: 'What breaks keyboard accessibility in this CSS rule?',
          code: 'button:focus { outline: none; }',
          options: ['It hides where keyboard focus currently is for Tab-key users', 'It breaks flexbox', 'It increases font size', 'It disables hover states'],
          correct_index: 0,
          hint: 'How do non-mouse users see which button is active?',
          explanation: 'Never remove `:focus` outlines without providing a visible `:focus-visible` alternative.'
        },
        {
          title: 'Step 2: Accessible Color Contrast',
          prompt: 'Light grey `#cbd5e1` text on white `#ffffff` has ~1.5:1 contrast. Does it pass WCAG AA for body copy?',
          code: 'contrast(#cbd5e1, #ffffff) = 1.52 : 1',
          options: ['Yes, 1.5:1 passes AA', 'No, body text needs >= 4.5:1 (e.g. #475569 or #64748b)', 'Only if font is italic', 'Only on mobile screens'],
          correct_index: 1,
          explanation: 'Subtle text must still meet 4.5:1 so users in bright light or with low vision can read comfortably.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Accessible Modal Pattern Builder',
      intro: 'Test focus management and keyboard interactions for overlays.',
      cards: [
        { front: 'Escape to Close', back: 'Users expect pressing Esc to dismiss open modals and popovers.' },
        { front: 'Focus Return', back: 'Closing a modal should restore focus to the trigger button that opened it.' },
        { front: 'Backdrop Dismiss', back: 'Clicking outside `.modal-box` on `.modal-backdrop` provides quick dismissal.' }
      ],
      steps: [
        {
          title: 'Step 1: Prevent Accidental Close Inside Modal',
          prompt: 'Why check `if (e.target.id === "active-modal-backdrop") close()` instead of closing on any click?',
          code: 'backdrop.onclick = (e) => { if (e.target.id === "active-modal-backdrop") close(); };',
          options: ['So clicking inside form inputs inside the modal does not close it via event bubbling', 'To slow down animations', 'To disable buttons', 'To block Enter key'],
          correct_index: 0,
          hint: 'Clicks inside `.modal-box` bubble up to `.modal-backdrop`.',
          explanation: 'Checking `e.target` ensures only clicks directly on the dimmed backdrop close the dialog.'
        },
        {
          title: 'Step 2: Semantic Button Element',
          prompt: 'Why use `<button>` instead of `<div onclick="...">` for interactive actions?',
          code: '<button class="btn btn-primary">Enrol</button>',
          options: ['<button> gives Tab focus, Enter/Space activation, and screen-reader role automatically', '<div> cannot have CSS classes', '<button> ignores clicks', '<div> loads slower'],
          correct_index: 0,
          explanation: 'Native `<button>` provides built-in keyboard and assistive-tech support.'
        }
      ]
    }
  ],
  PM205: [
    {
      name: 'Interactive Lab 1: RICE Prioritization Calculator',
      intro: 'Score competing LMS features with Reach, Impact, Confidence, and Effort.',
      cards: [
        { front: 'RICE Formula', back: '(Reach × Impact × Confidence) / Effort.' },
        { front: 'Opportunity Solution Tree', back: 'Links desired outcome -> user opportunities -> candidate solutions -> experiments.' },
        { front: 'Jobs-to-be-Done', back: 'Frames what progress the user is trying to achieve rather than a specific UI widget.' }
      ],
      steps: [
        {
          title: 'Step 1: Compute RICE Score',
          prompt: 'Feature X: Reach=500 learners/qtr, Impact=2, Confidence=0.8, Effort=4 person-weeks. What is RICE?',
          code: 'RICE = (500 * 2 * 0.8) / 4',
          options: ['100', '200', '400', '800'],
          correct_index: 1,
          hint: '(500 * 2 * 0.8) = 800; divide by Effort=4.',
          explanation: '800 / 4 = 200.'
        },
        {
          title: 'Step 2: Avoid Leading Questions in Interviews',
          prompt: 'Which user interview question uncovers real behavior without biasing the learner?',
          code: 'Interviewing a student about quiz study habits...',
          options: ['"Would you love an AI flashcard feature?"', '"Walk me through the last time you prepared for a module quiz—what was hardest?"', '"Don’t you hate long PDFs?"', '"Would you pay $20 for dark mode?"'],
          correct_index: 1,
          hint: 'Ask about specific past behavior, not hypothetical future praise.',
          explanation: 'Past-behavior questions reveal real friction instead of polite speculation.'
        }
      ]
    },
    {
      name: 'Interactive Lab 2: North Star & Experimentation Lab',
      intro: 'Distinguish leading vs lagging metrics and design clean A/B rollouts.',
      cards: [
        { front: 'Leading Indicator', back: 'Early behavioral signal (e.g. Week-1 module completion) predictive of long-term retention.' },
        { front: 'Lagging Indicator', back: 'Outcome measured later (e.g. 90-day course graduation rate).' },
        { front: 'Guardrail Metric', back: 'Metric that must not regress (error rate, p95 latency, support tickets).' }
      ],
      steps: [
        {
          title: 'Step 1: Pick a Leading Indicator',
          prompt: 'You want an early signal that a new Interactive Lab boosts 8-week course graduation. Which is a leading indicator?',
          code: 'Goal: Increase 8-week course completion rate',
          options: ['Share of enrolled learners completing Topic 1 Lab within 72 hours', 'Annual revenue', 'Server disk size', 'Total lines of CSS'],
          correct_index: 0,
          hint: 'Choose a fast, actionable user behavior early in the funnel.',
          explanation: '72-hour Topic 1 activation correlates directly with downstream completion and reads out quickly.'
        },
        {
          title: 'Step 2: Interpret Mixed A/B Results',
          prompt: 'Variant B boosts quiz starts by +14% (p<0.01) BUT raises quiz abandonment by +22%. Should you ship broadly?',
          code: 'starts: +14%, completion_rate: -22%',
          options: ['Yes, starts went up!', 'No—investigate why learners abandon after starting (guardrail failed)', 'Delete the analytics database', 'Hide the quiz button'],
          correct_index: 1,
          hint: 'Clickbait/friction can inflate starts while hurting actual learning outcomes.',
          explanation: 'Guardrail metrics protect against optimizing shallow top-of-funnel clicks at the cost of completion.'
        }
      ]
    },
    {
      name: 'Interactive Lab 3: Mini-PRD Scope & Launch Lab',
      intro: 'Define crisp MVP boundaries and rollout checklists before drafting your PRD.',
      cards: [
        { front: 'MVP Scope', back: 'Smallest slice that delivers end-to-end learner value and tests the core hypothesis.' },
        { front: 'Non-Goals', back: 'Explicit exclusions protecting schedule and engineering focus.' },
        { front: 'Phased Rollout', back: '10% -> 50% -> 100% release with telemetry monitoring at each gate.' }
      ],
      steps: [
        {
          title: 'Step 1: Trim Scope for V1',
          prompt: 'You have 2 weeks to ship adaptive quiz feedback. Which item belongs in V1 Non-Goals?',
          code: 'V1 Goal: Instant per-question explanation after quiz submit',
          options: ['Show explanation text saved by instructor after attempt submit', 'Building a custom 3D VR avatar tutor for every question', 'Tracking attempt score in gradebook', 'Mobile-responsive review view'],
          correct_index: 1,
          hint: 'Keep V1 tightly tied to the core hypothesis.',
          explanation: 'Deferring speculative 3D avatars lets the team validate explanation helpfulness in 2 weeks.'
        },
        {
          title: 'Step 2: Launch Readiness',
          prompt: 'What confirms your PRD acceptance criteria are ready for engineering kickoff?',
          code: 'PRD Review Checklist',
          options: ['Clear user flow, edge cases, success + guardrail metrics, and explicit non-goals', 'Only a 1-sentence Slack message', 'Skipping empty/error states', 'Zero measurable metrics'],
          correct_index: 0,
          explanation: 'Well-defined edge cases and metrics prevent rework during implementation.'
        }
      ]
    }
  ]
};

module.exports = {
  INTERACTIVE_LABS
};
