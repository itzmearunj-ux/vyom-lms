# BLoom (Moodle-Architecture LMS with Inbuilt SQLite DB)

A full-stack Learning Management System modeled directly on **Moodle's architecture** (`mdl_*` relational schema, polymorphic `course_modules`, context-scoped RBAC, enrolment plugins, centralized Gradebook, activity modules, and Course Index UI), powered by **Node.js 26+ built-in `node:sqlite`** (`data/lms.db`) with zero external runtime dependencies.

## Architecture Highlights
- **Inbuilt Relational SQLite DB (`src/db/schema.js`)**:
  - Core & RBAC: `mdl_user`, `mdl_sessions`, `mdl_role`, `mdl_context` (`SYSTEM=10`, `CATEGORY=40`, `COURSE=50`, `MODULE=70`), `mdl_role_assignments`
  - Catalog & Enrolment: `mdl_course_categories`, `mdl_course`, `mdl_enrol` (`manual`, `self`), `mdl_user_enrolments`, `mdl_course_sections`
  - Polymorphic Activity Registry: `mdl_modules`, `mdl_course_modules`, `mdl_course_modules_completion`
  - Activity Plugins: `mdl_page`, `mdl_resource`, `mdl_forum` (+ discussions/posts), `mdl_assign` (+ submissions/grades), `mdl_quiz` (+ questions/attempts/answers)
  - Gradebook & Calendar: `mdl_grade_items`, `mdl_grade_grades`, `mdl_event`, `mdl_notifications`
- **10 Pre-Seeded Online Courses (`src/db/seed.js`)** across 5 categories:
  - `CS101` Python Programming & Algorithms
  - `AI201` Machine Learning & Neural Networks
  - `LLM301` Generative AI & Agentic Systems
  - `WEB102` Full-Stack Web Engineering with Node & SQL
  - `CLD204` Cloud Architecture, Docker & Kubernetes
  - `DATA150` SQL, Data Modeling & Analytics
  - `FIN108` Quantitative Finance & Python Modeling
  - `SEC210` Applied Cybersecurity & Web App Defense
  - `UX110` Product Design & Design Systems
  - `PM205` Agile Product Management & Strategy

## Demo Accounts
- **Student**: `alex.student` / `Learn@2026`
- **Instructor**: `dr.sarah` / `Teach@2026`
- **Site Manager (Admin)**: `admin` / `Admin@2026`

## Running Locally
```bash
npm start
```
Then open `http://127.0.0.1:3080`.

## Running Tests
```bash
npm test
```
