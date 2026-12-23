'use strict';

/**
 * Moodle-aligned relational SQLite schema.
 * Mirrors Moodle's core tables:
 *   - Core: config, users, sessions
 *   - RBAC: roles, contexts, role_assignments
 *   - Courses: course_categories, courses, enrol_methods, user_enrolments, course_sections
 *   - Polymorphic Activities: modules, course_modules, course_modules_completion
 *   - Activity Plugins: mod_page, mod_resource, mod_forum (+ discussions/posts),
 *                       mod_assign (+ submissions), mod_quiz (+ questions/attempts/answers)
 *   - Gradebook & Calendar: grade_items, grade_grades, events, notifications
 */
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS mdl_config (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_user (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  firstname TEXT NOT NULL,
  lastname TEXT NOT NULL,
  department TEXT DEFAULT 'General Studies',
  institution TEXT DEFAULT 'VYOM',
  persona TEXT NOT NULL DEFAULT 'learner', -- consultant | professor | tutor | learner
  headline TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  avatar_color TEXT DEFAULT '#0f6cbf',
  suspended INTEGER NOT NULL DEFAULT 0,
  last_login INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_sessions (
  id TEXT PRIMARY KEY,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_role (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shortname TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  sortorder INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mdl_context (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contextlevel INTEGER NOT NULL, -- 10=SYSTEM, 40=CATEGORY, 50=COURSE, 70=MODULE
  instanceid INTEGER NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  UNIQUE(contextlevel, instanceid)
);

CREATE TABLE IF NOT EXISTS mdl_role_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roleid INTEGER NOT NULL REFERENCES mdl_role(id) ON DELETE CASCADE,
  contextid INTEGER NOT NULL REFERENCES mdl_context(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  timemodified INTEGER NOT NULL,
  UNIQUE(roleid, contextid, userid)
);

CREATE TABLE IF NOT EXISTS mdl_course_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  idnumber TEXT UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  parent INTEGER NOT NULL DEFAULT 0,
  sortorder INTEGER NOT NULL DEFAULT 0,
  icon TEXT NOT NULL DEFAULT 'book',
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mdl_course (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category INTEGER NOT NULL REFERENCES mdl_course_categories(id) ON DELETE RESTRICT,
  shortname TEXT NOT NULL UNIQUE,
  fullname TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'topics', -- topics | weeks
  course_type TEXT NOT NULL DEFAULT 'self_paced', -- self_paced | cohort | mentorship_1on1 | aggregated_hub
  source_origin TEXT NOT NULL DEFAULT 'native',
  level TEXT NOT NULL DEFAULT 'Beginner',
  estimated_hours INTEGER NOT NULL DEFAULT 12,
  accent_color TEXT NOT NULL DEFAULT '#0f6cbf',
  startdate INTEGER NOT NULL,
  enddate INTEGER,
  visible INTEGER NOT NULL DEFAULT 1,
  enablecompletion INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_enrol (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrol TEXT NOT NULL, -- 'manual' | 'self'
  courseid INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  status INTEGER NOT NULL DEFAULT 0, -- 0=enabled, 1=disabled
  password TEXT DEFAULT '', -- optional enrolment key for self-enrol
  roleid INTEGER NOT NULL REFERENCES mdl_role(id),
  UNIQUE(enrol, courseid)
);

CREATE TABLE IF NOT EXISTS mdl_user_enrolments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrolid INTEGER NOT NULL REFERENCES mdl_enrol(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  status INTEGER NOT NULL DEFAULT 0, -- 0=active, 1=suspended
  timestart INTEGER NOT NULL,
  timecreated INTEGER NOT NULL,
  UNIQUE(enrolid, userid)
);

CREATE TABLE IF NOT EXISTS mdl_course_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  section INTEGER NOT NULL, -- 0=General, 1..N=Topics
  name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1,
  UNIQUE(course, section)
);

CREATE TABLE IF NOT EXISTS mdl_modules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE, -- page | resource | assign | quiz | forum | url
  display_name TEXT NOT NULL,
  icon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_course_modules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  module INTEGER NOT NULL REFERENCES mdl_modules(id) ON DELETE RESTRICT,
  instance INTEGER NOT NULL, -- FK to mod_<name>.id
  section INTEGER NOT NULL REFERENCES mdl_course_sections(id) ON DELETE CASCADE,
  sortorder INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  completion INTEGER NOT NULL DEFAULT 1, -- 0=none, 1=manual, 2=auto
  added INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_course_modules_completion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coursemoduleid INTEGER NOT NULL REFERENCES mdl_course_modules(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  completionstate INTEGER NOT NULL DEFAULT 1, -- 0=incomplete, 1=complete, 2=complete_pass
  timemodified INTEGER NOT NULL,
  UNIQUE(coursemoduleid, userid)
);

-- mod_page: Rich lecture / lesson pages
CREATE TABLE IF NOT EXISTS mdl_page (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  reading_minutes INTEGER NOT NULL DEFAULT 10,
  timemodified INTEGER NOT NULL
);

-- mod_resource: Downloadable / viewable study materials & external links
CREATE TABLE IF NOT EXISTS mdl_resource (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  resource_type TEXT NOT NULL DEFAULT 'document', -- document | cheatsheet | link | dataset
  external_url TEXT DEFAULT '',
  content_body TEXT DEFAULT '',
  timemodified INTEGER NOT NULL
);

-- mod_assign: Assignments & Teacher Grading
CREATE TABLE IF NOT EXISTS mdl_assign (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  duedate INTEGER NOT NULL,
  grade INTEGER NOT NULL DEFAULT 100,
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_assign_submission (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment INTEGER NOT NULL REFERENCES mdl_assign(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'submitted', -- draft | submitted | graded
  onlinetext TEXT NOT NULL DEFAULT '',
  attachment_url TEXT DEFAULT '',
  timecreated INTEGER NOT NULL,
  timemodified INTEGER NOT NULL,
  UNIQUE(assignment, userid)
);

CREATE TABLE IF NOT EXISTS mdl_assign_grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment INTEGER NOT NULL REFERENCES mdl_assign(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  grader INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  grade REAL NOT NULL,
  feedback TEXT NOT NULL DEFAULT '',
  timemodified INTEGER NOT NULL,
  UNIQUE(assignment, userid)
);

-- mod_quiz: Assessments & Question Bank
CREATE TABLE IF NOT EXISTS mdl_quiz (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  timelimit INTEGER NOT NULL DEFAULT 900, -- seconds
  attempts_allowed INTEGER NOT NULL DEFAULT 3,
  grade REAL NOT NULL DEFAULT 100,
  pass_grade REAL NOT NULL DEFAULT 60,
  duedate INTEGER,
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_quiz_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quizid INTEGER NOT NULL REFERENCES mdl_quiz(id) ON DELETE CASCADE,
  qtype TEXT NOT NULL DEFAULT 'multichoice', -- multichoice | truefalse
  questiontext TEXT NOT NULL,
  options_json TEXT NOT NULL, -- JSON array of option strings
  correct_index INTEGER NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  points REAL NOT NULL DEFAULT 1,
  sortorder INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mdl_quiz_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz INTEGER NOT NULL REFERENCES mdl_quiz(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'inprogress', -- inprogress | finished
  sumgrades REAL NOT NULL DEFAULT 0,
  maxgrades REAL NOT NULL DEFAULT 0,
  percentage REAL NOT NULL DEFAULT 0,
  timestart INTEGER NOT NULL,
  timefinish INTEGER,
  UNIQUE(quiz, userid, attempt)
);

CREATE TABLE IF NOT EXISTS mdl_quiz_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attemptid INTEGER NOT NULL REFERENCES mdl_quiz_attempts(id) ON DELETE CASCADE,
  questionid INTEGER NOT NULL REFERENCES mdl_quiz_questions(id) ON DELETE CASCADE,
  selected_index INTEGER,
  is_correct INTEGER NOT NULL DEFAULT 0,
  UNIQUE(attemptid, questionid)
);

-- mod_forum: Discussions & Announcements
CREATE TABLE IF NOT EXISTS mdl_forum (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'general', -- news | general | qanda
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_forum_discussions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  forum INTEGER NOT NULL REFERENCES mdl_forum(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  pinned INTEGER NOT NULL DEFAULT 0,
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_forum_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discussion INTEGER NOT NULL REFERENCES mdl_forum_discussions(id) ON DELETE CASCADE,
  parent INTEGER NOT NULL DEFAULT 0,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created INTEGER NOT NULL,
  modified INTEGER NOT NULL
);

-- mod_interactive: Interactive Concept Flashcards & Step-by-Step Practice Labs
CREATE TABLE IF NOT EXISTS mdl_interactive (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  lab_type TEXT NOT NULL DEFAULT 'mixed', -- flashcards | challenge | mixed
  cards_json TEXT NOT NULL DEFAULT '[]',
  steps_json TEXT NOT NULL DEFAULT '[]',
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_interactive_state (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  interactiveid INTEGER NOT NULL REFERENCES mdl_interactive(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  flipped_cards_json TEXT NOT NULL DEFAULT '[]',
  solved_steps_json TEXT NOT NULL DEFAULT '[]',
  timemodified INTEGER NOT NULL,
  UNIQUE(interactiveid, userid)
);

-- mod_video: Rendered & Streamed Video Lectures
CREATE TABLE IF NOT EXISTS mdl_video (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  video_source TEXT NOT NULL DEFAULT 'rendered', -- rendered | external | uploaded
  slides_json TEXT NOT NULL DEFAULT '[]',
  transcript TEXT NOT NULL DEFAULT '',
  duration_seconds INTEGER NOT NULL DEFAULT 180,
  timemodified INTEGER NOT NULL
);

-- mod_liveclass: 1-to-1 Coaching & 1-to-Many Live Sessions
CREATE TABLE IF NOT EXISTS mdl_live_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course INTEGER REFERENCES mdl_course(id) ON DELETE CASCADE,
  host_userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  session_mode TEXT NOT NULL DEFAULT '1tomany', -- 1on1 | 1tomany
  scheduled_at INTEGER NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  max_participants INTEGER NOT NULL DEFAULT 50,
  room_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled | live | ended
  whiteboard_json TEXT NOT NULL DEFAULT '[]',
  timemodified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_live_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sessionid INTEGER NOT NULL REFERENCES mdl_live_sessions(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  slot_label TEXT NOT NULL DEFAULT 'Primary Session',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at INTEGER NOT NULL,
  UNIQUE(sessionid, userid)
);

CREATE TABLE IF NOT EXISTS mdl_live_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sessionid INTEGER NOT NULL REFERENCES mdl_live_sessions(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  msg_type TEXT NOT NULL DEFAULT 'chat', -- chat | question | hand | system
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Universal Knowledge & Course Aggregator Engine
CREATE TABLE IF NOT EXISTS mdl_aggregator_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  courseid INTEGER REFERENCES mdl_course(id) ON DELETE SET NULL,
  owner_userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'article', -- rss | youtube | video | article | podcast | document | json
  source_url TEXT NOT NULL,
  domain_tag TEXT NOT NULL DEFAULT 'General',
  status TEXT NOT NULL DEFAULT 'active',
  last_synced INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_aggregated_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sourceid INTEGER REFERENCES mdl_aggregator_sources(id) ON DELETE CASCADE,
  courseid INTEGER REFERENCES mdl_course(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  domain_tag TEXT NOT NULL DEFAULT 'General',
  media_type TEXT NOT NULL DEFAULT 'article', -- video | article | audio | pdf | course
  content_url TEXT NOT NULL DEFAULT '',
  raw_content TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'External Contributor',
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  published_at INTEGER NOT NULL
);

-- Claude AI Marketing & Instagram Feed Publishing
CREATE TABLE IF NOT EXISTS mdl_marketing_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userid INTEGER NOT NULL UNIQUE REFERENCES mdl_user(id) ON DELETE CASCADE,
  anthropic_api_key TEXT NOT NULL DEFAULT '',
  claude_model TEXT NOT NULL DEFAULT 'claude-sonnet-4-20250514',
  ig_user_id TEXT NOT NULL DEFAULT '',
  ig_access_token TEXT NOT NULL DEFAULT '',
  ig_handle TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_marketing_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  courseid INTEGER REFERENCES mdl_course(id) ON DELETE SET NULL,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_audience TEXT NOT NULL DEFAULT 'Lifelong Learners & Professionals',
  tone TEXT NOT NULL DEFAULT 'Executive & Inspiring',
  hook TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT NOT NULL DEFAULT '',
  cta TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  claude_model_used TEXT NOT NULL DEFAULT '',
  generated_via TEXT NOT NULL DEFAULT 'local_template', -- claude_api | local_template
  ig_status TEXT NOT NULL DEFAULT 'draft', -- draft | published | failed
  ig_media_id TEXT NOT NULL DEFAULT '',
  ig_error TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  published_at INTEGER
);

-- Gradebook (Centralized Grade Items & Student Grades)
CREATE TABLE IF NOT EXISTS mdl_grade_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  courseid INTEGER NOT NULL REFERENCES mdl_course(id) ON DELETE CASCADE,
  itemtype TEXT NOT NULL, -- 'mod' | 'course'
  itemmodule TEXT, -- 'assign' | 'quiz' | NULL
  iteminstance INTEGER, -- mod_assign.id or mod_quiz.id
  itemname TEXT NOT NULL,
  grademax REAL NOT NULL DEFAULT 100,
  gradepass REAL NOT NULL DEFAULT 60,
  weight REAL NOT NULL DEFAULT 1,
  sortorder INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mdl_grade_grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  itemid INTEGER NOT NULL REFERENCES mdl_grade_items(id) ON DELETE CASCADE,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  rawgrade REAL,
  finalgrade REAL,
  feedback TEXT NOT NULL DEFAULT '',
  usermodified INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  timemodified INTEGER NOT NULL,
  UNIQUE(itemid, userid)
);

-- Calendar Events & Notifications
CREATE TABLE IF NOT EXISTS mdl_event (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  courseid INTEGER REFERENCES mdl_course(id) ON DELETE CASCADE,
  userid INTEGER REFERENCES mdl_user(id) ON DELETE CASCADE,
  eventtype TEXT NOT NULL DEFAULT 'course', -- site | course | due
  modulename TEXT,
  instance INTEGER,
  timestart INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  useridfrom INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  useridto INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  contexturl TEXT DEFAULT '',
  timeread INTEGER,
  timecreated INTEGER NOT NULL
);

-- AI Chatbot Conversations, Client Inquiries & Admin Email Outbox
CREATE TABLE IF NOT EXISTS mdl_chatbot_sessions (
  id TEXT PRIMARY KEY,
  userid INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'discovery', -- discovery | gather_topic | gather_format | gather_contact | submitted
  draft_json TEXT NOT NULL DEFAULT '{}',
  messages_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_client_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userid INTEGER REFERENCES mdl_user(id) ON DELETE SET NULL,
  session_id TEXT DEFAULT '',
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  requested_topic TEXT NOT NULL,
  preferred_format TEXT NOT NULL DEFAULT 'Flexible',
  timeline_level TEXT NOT NULL DEFAULT 'Not specified',
  details TEXT NOT NULL DEFAULT '',
  email_status TEXT NOT NULL DEFAULT 'queued_in_outbox', -- sent_smtp | queued_in_outbox | smtp_failed
  email_error TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_email_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  admin_email TEXT NOT NULL DEFAULT 'admin@vyom.edu',
  smtp_host TEXT NOT NULL DEFAULT '',
  smtp_port INTEGER NOT NULL DEFAULT 587,
  smtp_secure INTEGER NOT NULL DEFAULT 0, -- 1 = implicit TLS (465), 0 = STARTTLS/plain (587)
  smtp_user TEXT NOT NULL DEFAULT '',
  smtp_pass TEXT NOT NULL DEFAULT '',
  from_email TEXT NOT NULL DEFAULT 'noreply@vyom.edu',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mdl_outbox_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id INTEGER REFERENCES mdl_client_inquiries(id) ON DELETE SET NULL,
  to_email TEXT NOT NULL,
  from_email TEXT NOT NULL,
  reply_to TEXT DEFAULT '',
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'queued', -- sent_smtp | queued | failed
  error_message TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

-- Script-to-Animation Video Studio
CREATE TABLE IF NOT EXISTS mdl_animations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  courseid INTEGER REFERENCES mdl_course(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  script_text TEXT NOT NULL,
  storyboard_json TEXT NOT NULL DEFAULT '[]',
  theme TEXT NOT NULL DEFAULT 'executive_midnight',
  video_url TEXT NOT NULL DEFAULT '',
  duration_seconds INTEGER NOT NULL DEFAULT 16,
  created_at INTEGER NOT NULL
);

-- Persistent Active Session Drafts (maintains learner state until activity completes)
CREATE TABLE IF NOT EXISTS mdl_activity_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userid INTEGER NOT NULL REFERENCES mdl_user(id) ON DELETE CASCADE,
  cmid INTEGER NOT NULL REFERENCES mdl_course_modules(id) ON DELETE CASCADE,
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  UNIQUE(userid, cmid)
);

-- Indexes for fast LMS queries
CREATE INDEX IF NOT EXISTS idx_context_lvl_inst ON mdl_context(contextlevel, instanceid);
CREATE INDEX IF NOT EXISTS idx_ra_user ON mdl_role_assignments(userid);
CREATE INDEX IF NOT EXISTS idx_ra_ctx ON mdl_role_assignments(contextid);
CREATE INDEX IF NOT EXISTS idx_course_cat ON mdl_course(category);
CREATE INDEX IF NOT EXISTS idx_cm_course ON mdl_course_modules(course);
CREATE INDEX IF NOT EXISTS idx_cm_section ON mdl_course_modules(section);
CREATE INDEX IF NOT EXISTS idx_ue_user ON mdl_user_enrolments(userid);
CREATE INDEX IF NOT EXISTS idx_grade_item_course ON mdl_grade_items(courseid);
CREATE INDEX IF NOT EXISTS idx_event_time ON mdl_event(timestart);
CREATE INDEX IF NOT EXISTS idx_notif_user ON mdl_notifications(useridto, timeread);
`;

function initSchema(db) {
  db.exec(SCHEMA_SQL);
}

module.exports = {
  SCHEMA_SQL,
  initSchema
};
