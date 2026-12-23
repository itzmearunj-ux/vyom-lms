'use strict';

const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

module.exports = {
  PORT: Number(process.env.PORT) || 3080,
  HOST: process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1'),
  DB_PATH: process.env.LMS_DB_PATH || path.join(ROOT_DIR, 'data', 'lms.db'),
  MEDIA_DIR: process.env.LMS_MEDIA_DIR || path.join(ROOT_DIR, 'data', 'media'),
  PUBLIC_DIR: path.join(ROOT_DIR, 'src', 'public'),
  SESSION_COOKIE_NAME: 'vyom_lms_session',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  SESSION_TTL_MS: 1000 * 60 * 60 * 24 * 7, // 7 days
  CONTEXT_LEVELS: {
    SYSTEM: 10,
    CATEGORY: 40,
    COURSE: 50,
    MODULE: 70
  },
  ROLES: {
    MANAGER: 'manager',
    TEACHER: 'editingteacher',
    STUDENT: 'student'
  },
  GRADE_SCALE: [
    { min: 93, letter: 'A' },
    { min: 90, letter: 'A-' },
    { min: 87, letter: 'B+' },
    { min: 83, letter: 'B' },
    { min: 80, letter: 'B-' },
    { min: 77, letter: 'C+' },
    { min: 73, letter: 'C' },
    { min: 70, letter: 'C-' },
    { min: 65, letter: 'D' },
    { min: 0, letter: 'F' }
  ]
};
