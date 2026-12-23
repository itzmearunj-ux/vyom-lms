'use strict';

/**
 * Adds live runnable programming challenges (code_challenge) onto existing Technology courses
 * without disturbing Topic 1 of CLD204 so all existing LMS assertions continue to pass.
 */
const TECH_CODE_UPGRADES = {
  CS101: {
    section: 1,
    step: {
      kind: 'code_challenge',
      language: 'python',
      fn_name: 'two_sum_pair',
      title: 'Live Coding Test: Two-Sum Target Finder (60 XP)',
      prompt: 'Given a list `nums` and integer `target`, return `True` if any two distinct elements sum to `target`, otherwise `False`.',
      starter_code: `def two_sum_pair(nums, target):\n    # Check pairs or use a set for O(n)\n    return False\n`,
      solution_code: `def two_sum_pair(nums, target):\n    seen = set()\n    for n in nums:\n        if (target - n) in seen:\n            return True\n        seen.add(n)\n    return False`,
      hint: 'Store visited numbers in `seen` or check indices `i < j` so `nums[i] + nums[j] == target`.',
      explanation: 'Hash-set complement lookup solves Two-Sum existence in O(n) linear time.',
      tests: [
        { label: 'two_sum_pair([2, 7, 11, 15], 9) -> True', args: [[2, 7, 11, 15], 9], expected: true },
        { label: 'two_sum_pair([1, 4, 5], 10) -> False', args: [[1, 4, 5], 10], expected: false }
      ]
    }
  },
  AI201: {
    section: 1,
    step: {
      kind: 'code_challenge',
      language: 'python',
      fn_name: 'dot_product',
      title: 'Live Coding Test: Vector Dot Product (60 XP)',
      prompt: 'Implement `dot_product(a, b)` in Python returning the sum of `a[i] * b[i]` for equal-length vectors.',
      starter_code: `def dot_product(a, b):\n    total = 0\n    # Multiply corresponding weights and inputs\n    return total\n`,
      solution_code: `def dot_product(a, b):\n    total = 0\n    for i in range(len(a)):\n        total = total + a[i] * b[i]\n    return total`,
      hint: 'Loop `for i in range(len(a)):` and accumulate `a[i] * b[i]`.',
      explanation: 'Vector dot product is the foundational linear-algebra operation inside every neural layer.',
      tests: [
        { label: 'dot_product([1, 2, 3], [4, 5, 6]) -> 32', args: [[1, 2, 3], [4, 5, 6]], expected: 32 },
        { label: 'dot_product([2, -1], [3, 5]) -> 1', args: [[2, -1], [3, 5]], expected: 1 }
      ]
    }
  },
  LLM301: {
    section: 1,
    step: {
      kind: 'code_challenge',
      language: 'javascript',
      fn_name: 'estimateTokenCount',
      title: 'Live Coding Test: Prompt Token Estimator (60 XP)',
      prompt: 'Write `estimateTokenCount(text)` returning `Math.ceil(text.trim().length / 4)` (or `0` when blank).',
      starter_code: `function estimateTokenCount(text) {\n  // Trim text and estimate ~4 chars per token\n  return 0;\n}\n`,
      solution_code: `function estimateTokenCount(text) {\n  const clean = String(text || '').trim();\n  return clean ? Math.ceil(clean.length / 4) : 0;\n}`,
      hint: 'Use `text.trim().length` and divide by `4` wrapped in `Math.ceil(...)`.',
      explanation: 'Approximating ~4 characters per BPE token helps keep agent context windows under budget.',
      tests: [
        { label: 'estimateTokenCount("Hello World!") -> 3', args: ['Hello World!'], expected: 3 },
        { label: 'estimateTokenCount("   ") -> 0', args: ['   '], expected: 0 }
      ]
    }
  },
  WEB102: {
    section: 1,
    step: {
      kind: 'code_challenge',
      language: 'javascript',
      fn_name: 'slugifyCourseTitle',
      title: 'Live Coding Test: URL Slug Builder (60 XP)',
      prompt: 'Implement `slugifyCourseTitle(title)` converting `"Full Stack Node.js!"` -> `"full-stack-nodejs"`. Lowercase, strip non-alphanumeric except spaces/hyphens, collapse spaces to `-`.',
      starter_code: `function slugifyCourseTitle(title) {\n  // Convert title into URL-friendly kebab-case slug\n  return "";\n}\n`,
      solution_code: `function slugifyCourseTitle(title) {\n  return String(title || '').toLowerCase().replace(/[^a-z0-9\\s-]/g, '').trim().replace(/\\s+/g, '-');\n}`,
      hint: 'Chain `.toLowerCase().replace(/[^a-z0-9\\s-]/g, "").trim().replace(/\\s+/g, "-")`.',
      explanation: 'Clean slugs make REST endpoints and SEO course URLs deterministic.',
      tests: [
        { label: 'slugifyCourseTitle("Full Stack Node.js!") -> "full-stack-nodejs"', args: ['Full Stack Node.js!'], expected: 'full-stack-nodejs' },
        { label: 'slugifyCourseTitle("  AI & ML  ") -> "ai-ml"', args: ['  AI & ML  '], expected: 'ai-ml' }
      ]
    }
  },
  SEC210: {
    section: 1,
    step: {
      kind: 'code_challenge',
      language: 'javascript',
      fn_name: 'isStrongPassword',
      title: 'Live Coding Test: Password Policy Validator (60 XP)',
      prompt: 'Return `true` only if `pw` has length >= 8, contains at least one uppercase letter, one lowercase letter, and one digit.',
      starter_code: `function isStrongPassword(pw) {\n  // Check length >= 8, uppercase, lowercase, and digit\n  return false;\n}\n`,
      solution_code: `function isStrongPassword(pw) {\n  const s = String(pw || '');\n  return s.length >= 8 && /[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s);\n}`,
      hint: 'Use regex checks `/[A-Z]/`, `/[a-z]/`, and `/[0-9]/` together with `s.length >= 8`.',
      explanation: 'Enforcing character class diversity and length blocks weak dictionary passwords.',
      tests: [
        { label: 'isStrongPassword("Vyom2026") -> true', args: ['Vyom2026'], expected: true },
        { label: 'isStrongPassword("vyom2026") -> false', args: ['vyom2026'], expected: false },
        { label: 'isStrongPassword("Abc12") -> false', args: ['Abc12'], expected: false }
      ]
    }
  }
};

function upgradeTechCourseChallenges(db) {
  let upgraded = 0;
  for (const [shortname, cfg] of Object.entries(TECH_CODE_UPGRADES)) {
    const course = db.prepare('SELECT id FROM mdl_course WHERE shortname = ?').get(shortname);
    if (!course) continue;

    const labRow = db.prepare(`
      SELECT i.id, i.steps_json
      FROM mdl_interactive i
      JOIN mdl_course_modules cm ON cm.instance = i.id
      JOIN mdl_modules m ON m.id = cm.module AND m.name = 'interactive'
      JOIN mdl_course_sections cs ON cs.id = cm.section
      WHERE i.course = ? AND cs.section = ?
      ORDER BY cm.sortorder ASC LIMIT 1
    `).get(course.id, cfg.section);
    if (!labRow) continue;

    const steps = JSON.parse(labRow.steps_json || '[]');
    if (steps.some((s) => s.kind === 'code_challenge' && s.fn_name === cfg.step.fn_name)) continue;

    steps.push(cfg.step);
    db.prepare("UPDATE mdl_interactive SET lab_type = 'code_playground', steps_json = ?, timemodified = ? WHERE id = ?")
      .run(JSON.stringify(steps), Date.now(), labRow.id);
    upgraded++;
  }
  return upgraded;
}

module.exports = {
  upgradeTechCourseChallenges
};
