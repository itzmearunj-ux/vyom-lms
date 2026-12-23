import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, openModal, toast } from '../components.js';

function getCategoryAccent(categoryName, fallback) {
  const n = String(categoryName || '').toLowerCase();
  if (n.includes('business') || n.includes('consulting')) return '#F2B84B';
  if (n.includes('ai') || n.includes('technology') || n.includes('computer')) return '#16B8A6';
  if (n.includes('web') || n.includes('cloud')) return '#4799E8';
  if (n.includes('data') || n.includes('finance')) return '#8B7CF6';
  if (n.includes('health') || n.includes('nutrition')) return '#4DBB86';
  if (n.includes('art') || n.includes('cinema') || n.includes('video')) return '#F18478';
  if (n.includes('cyber') || n.includes('security')) return '#43B9D5';
  if (n.includes('design') || n.includes('product')) return '#635BDA';
  if (n.includes('law')) return '#24334F';
  return fallback || '#16B8A6';
}

const UNIVERSE_DOMAINS = [
  { key: 'ai', label: 'Technology, AI & Engineering', icon: '💻', bg: '#E6F2FE', border: '#C7E0FC', color: '#2563EB', match: ['ai', 'technology', 'computer', 'engineering'] },
  { key: 'business', label: 'Business, Consulting & Strategy', icon: '📈', bg: '#FDF1E6', border: '#FBE0C4', color: '#D97706', match: ['business', 'consulting', 'strategy'] },
  { key: 'data', label: 'Data Science & Finance', icon: '📊', bg: '#EFEAFE', border: '#DDD3FD', color: '#635BDA', match: ['data', 'finance', 'quant'] },
  { key: 'cloud', label: 'Web & Cloud Architecture', icon: '☁️', bg: '#E5F5FB', border: '#C4E9F6', color: '#0284C7', match: ['web', 'cloud', 'devops'] },
  { key: 'health', label: 'Health, Nutrition & Clinical Science', icon: '💚', bg: '#E7F8EE', border: '#C3ECD6', color: '#0D9488', match: ['health', 'nutrition', 'clinical'] },
  { key: 'arts', label: 'Arts, Cinema & Video Production', icon: '🎬', bg: '#FDECF2', border: '#FAD3E1', color: '#DB2777', match: ['art', 'cinema', 'video'] },
  { key: 'law', label: 'Law, IP & Research', icon: '⚖️', bg: '#ECECFE', border: '#D4D6FC', color: '#4F46E5', match: ['law', 'ip', 'research'] },
  { key: 'security', label: 'Cybersecurity & Systems', icon: '🛡️', bg: '#E5F7F7', border: '#C2EDED', color: '#0F766E', match: ['cyber', 'security'] },
  { key: 'design', label: 'Design & Product Leadership', icon: '✏️', bg: '#FEF4E2', border: '#FDE4BA', color: '#D97706', match: ['design', 'product'] }
];

const FEATURED_SHOWCASE = [
  {
    badge: 'AI & Technology',
    badgeBg: 'rgba(13, 148, 136, 0.92)',
    thumb: '/assets/thumb-ai.jpg',
    title: 'Generative AI Masterclass',
    summary: 'Build real-world GenAI applications with hands-on projects.',
    level: 'Beginner to Advanced',
    hours: '12 Hours',
    rating: '4.8',
    learners: '2,340 learners',
    courseMatch: ['CS101', 'AI202', 'AI', 'MACHINE LEARNING']
  },
  {
    badge: 'Cloud & DevOps',
    badgeBg: 'rgba(37, 99, 235, 0.92)',
    thumb: '/assets/thumb-cloud.jpg',
    title: 'Cloud Architecture on AWS',
    summary: 'Design, deploy and scale modern cloud solutions.',
    level: 'Intermediate',
    hours: '16 Hours',
    rating: '4.7',
    learners: '1,980 learners',
    courseMatch: ['CLD204', 'WEB202', 'CLOUD']
  },
  {
    badge: 'Business & Strategy',
    badgeBg: 'rgba(217, 119, 6, 0.92)',
    thumb: '/assets/thumb-business.jpg',
    title: 'Strategic Business Leadership',
    summary: 'Build leadership, strategy and decision-making skills for growth.',
    level: 'All Levels',
    hours: '10 Hours',
    rating: '4.9',
    learners: '1,420 learners',
    courseMatch: ['BIZ301', 'PRD', 'STRATEGY', 'CONSULTING']
  },
  {
    badge: 'Creative & Media',
    badgeBg: 'rgba(219, 39, 119, 0.92)',
    thumb: '/assets/thumb-video.jpg',
    title: 'Video Production & Editing',
    summary: 'Learn professional video creation, editing and post-production.',
    level: 'Beginner',
    hours: '8 Hours',
    rating: '4.6',
    learners: '1,105 learners',
    courseMatch: ['VID', 'FILM', 'ART', 'CINEMA']
  }
];

const LEARNER_TESTIMONIALS = [
  {
    quote: 'VYOM has a fantastic course selection and great learning experience. The hands-on approach really helped me upskill.',
    name: 'Priya R.',
    role: 'Data Analyst',
    bg: '#FCE7F3',
    accent: '#9D174D',
    initials: 'PR'
  },
  {
    quote: 'The courses are industry-relevant and well-structured. I could apply what I learned directly in my job.',
    name: 'Arun K.',
    role: 'Cloud Engineer',
    bg: '#DBEAFE',
    accent: '#1E40AF',
    initials: 'AK'
  },
  {
    quote: 'A single platform for learning technology, business and creative skills. Highly recommended!',
    name: 'Megha S.',
    role: 'Product Designer',
    bg: '#E0E7FF',
    accent: '#3730A3',
    initials: 'MS'
  }
];

function findMatchingCourse(courses, matchTerms) {
  for (const term of matchTerms) {
    const t = term.toLowerCase();
    const hit = courses.find((c) => `${c.shortname} ${c.fullname} ${c.category_name}`.toLowerCase().includes(t));
    if (hit) return hit;
  }
  return courses[0] || null;
}

export async function renderCatalogView(container) {
  let activeCategory = 0;
  let search = store.catalogSearch || '';
  let level = '';
  let categories = [];
  let allCourses = [];

  try {
    const [catRes, allCourseRes] = await Promise.all([
      api('/api/categories'),
      api('/api/courses')
    ]);
    categories = catRes.categories || [];
    allCourses = allCourseRes.courses || [];
    store.categories = categories;
  } catch (err) {
    toast(err.message, 'error');
  }

  const loadAndDraw = async () => {
    const qs = new URLSearchParams();
    if (activeCategory) qs.set('category', String(activeCategory));
    if (search) qs.set('search', search);
    if (level) qs.set('level', level);

    const { courses } = await api(`/api/courses?${qs.toString()}`);

    container.innerHTML = `
      <div class="catalog-home-backdrop">
      <div class="page-wrap">
        <section class="bloom-hero" id="bloom-hero-interactive">
          <img src="/assets/hero-universe-bg.jpg" alt="" class="bloom-hero-bg-img" id="bloom-hero-bg-img" />
          <div class="bloom-hero-scrim"></div>
          <div class="bloom-hero-spotlight" id="bloom-hero-spotlight"></div>
          <canvas class="bloom-hero-canvas" id="bloom-hero-canvas"></canvas>
          <div class="bloom-hero-inner">
            <div class="bloom-hero-content">
              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
                <span class="bloom-hero-pill" style="margin-bottom:0;border-color:rgba(22,184,166,0.5);color:#5EEAD4;">✦ VYOM · THE INFINITE LEARNING UNIVERSE</span>
              </div>
              <h1 class="bloom-hero-title">Learn Without Limits.<br/>Expand Your Knowledge<br/>Universe with <span style="color:#16B8A6;">VYOM.</span></h1>
              <p class="bloom-hero-sub bloom-hero-sub-bordered">A comprehensive learning ecosystem for professionals, learners and educators across technology, business, health, arts and beyond.</p>
              <div class="bloom-hero-actions bloom-hero-actions-row">
                <button class="btn btn-hero-light" id="hero-explore-btn">▶ Explore Courses →</button>
                ${store.user ? `
                  <button class="btn btn-hero-glass" id="new-course-btn">👤 Become an Educator / Create Course</button>
                ` : `
                  <button class="btn btn-hero-glass" id="hero-signin-btn">👤 Become an Educator</button>
                `}
              </div>
            </div>
          </div>
        </section>

        <div class="hero-floating-stats" aria-label="VYOM statistics">
          <div class="hero-floating-stat">
            <span class="hero-stat-icon" style="color:#16B8A6;">👥</span>
            <div><strong>10,000+</strong><span>Learners</span></div>
          </div>
          <div class="hero-floating-stat">
            <span class="hero-stat-icon" style="color:#2563EB;">▶️</span>
            <div><strong>1,500+</strong><span>Expert Courses</span></div>
          </div>
          <div class="hero-floating-stat">
            <span class="hero-stat-icon" style="color:#16B8A6;">🎓</span>
            <div><strong>500+</strong><span>Industry Tutors</span></div>
          </div>
          <div class="hero-floating-stat">
            <span class="hero-stat-icon" style="color:#0D9488;font-size:1.7rem;font-weight:800;">∞</span>
            <div><strong>${categories.length || 9} Categories</strong><span>Multiple Domains</span></div>
          </div>
        </div>

        <!-- Explore Our Knowledge Universe (9 Domain Cards) -->
        <section class="vyom-section" id="knowledge-universe">
          <div class="vyom-heading-row">
            <span class="vyom-heading-line"></span>
            <h2>Explore Our <span style="color:#635BDA;">Knowledge Universe</span></h2>
            <span class="vyom-heading-line"></span>
          </div>
          <p class="vyom-section-sub">Discover courses across diverse domains, curated for real-world growth</p>

          <div class="vyom-domain-grid">
            ${UNIVERSE_DOMAINS.map((dom) => {
              const matchedCat = categories.find((c) => dom.match.some((m) => c.name.toLowerCase().includes(m)));
              const catId = matchedCat ? matchedCat.id : 0;
              return `
                <button class="vyom-domain-card ${activeCategory === catId && catId !== 0 ? 'is-selected' : ''}" data-universe-cat="${catId}" style="background:${dom.bg};border-color:${dom.border};">
                  <div class="vyom-domain-icon" style="color:${dom.color};">${dom.icon}</div>
                  <div class="vyom-domain-label">${esc(dom.label)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Featured Courses Showcase -->
        <section class="vyom-section" id="featured-courses-section">
          <div class="vyom-featured-top">
            <div style="flex:1;"></div>
            <div class="vyom-heading-row" style="margin-bottom:4px;">
              <span class="vyom-heading-line"></span>
              <h2>Featured Courses</h2>
              <span class="vyom-heading-line"></span>
            </div>
            <div style="flex:1;display:flex;justify-content:flex-end;">
              <button class="btn btn-ghost btn-sm" id="view-all-courses-link" style="color:#111B35;font-weight:700;">View All Courses →</button>
            </div>
          </div>
          <p class="vyom-section-sub" style="margin-bottom:22px;">Popular and high-impact courses to accelerate your career</p>

          <div class="vyom-featured-grid">
            ${FEATURED_SHOWCASE.map((fc) => {
              const linked = findMatchingCourse(allCourses, fc.courseMatch);
              const cid = linked ? linked.id : '';
              return `
                <article class="vyom-featured-card" ${cid ? `data-open="${cid}"` : ''}>
                  <div class="vyom-featured-thumb-wrap">
                    <img src="${fc.thumb}" alt="${esc(fc.title)}" class="vyom-featured-thumb" />
                    <span class="vyom-featured-badge" style="background:${fc.badgeBg};">${esc(fc.badge)}</span>
                  </div>
                  <div class="vyom-featured-body">
                    <h3>${esc(fc.title)}</h3>
                    <p>${esc(fc.summary)}</p>
                    <div class="vyom-featured-meta">
                      <span>📶 ${esc(fc.level)}</span>
                      <span>⏱ ${esc(fc.hours)}</span>
                    </div>
                    <div class="vyom-featured-footer">
                      <span class="vyom-featured-rating">⭐ <strong>${esc(fc.rating)}</strong> (${esc(fc.learners)})</span>
                      <button class="vyom-circle-go" type="button" ${cid ? `data-open="${cid}"` : ''} aria-label="Open course">›</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Share Your Knowledge on VYOM Educator Banner -->
        <section class="vyom-educator-banner">
          <div class="vyom-educator-photo-col">
            <img src="/assets/educator-cta.jpg" alt="VYOM Educator with laptop" class="vyom-educator-img" />
          </div>
          <div class="vyom-educator-copy">
            <h2>Share Your Knowledge on <span style="color:#16B8A6;">VYOM</span></h2>
            <p>Inspire learners across the globe. Create courses, go live and build your educator brand with VYOM.</p>
          </div>
          <div class="vyom-educator-action">
            <button class="btn btn-hero-light" id="start-teaching-btn">Start Teaching →</button>
          </div>
        </section>

        <!-- What Our Learners Say Testimonials -->
        <section class="vyom-section" style="margin-bottom:36px;">
          <div class="vyom-heading-row" style="margin-bottom:22px;">
            <span class="vyom-heading-line"></span>
            <h2>What Our Learners Say</h2>
            <span class="vyom-heading-line"></span>
          </div>
          <div class="vyom-testimonials-grid">
            ${LEARNER_TESTIMONIALS.map((t) => `
              <article class="vyom-testimonial-card">
                <div class="vyom-testimonial-avatar" style="background:${t.bg};color:${t.accent};">${esc(t.initials)}</div>
                <div class="vyom-testimonial-content">
                  <p class="vyom-testimonial-quote"><span class="vyom-q-mark">❝</span> ${esc(t.quote)}”</p>
                  <div class="vyom-testimonial-author-row">
                    <div>
                      <strong>${esc(t.name)}</strong>
                      <span>${esc(t.role)}</span>
                    </div>
                    <div class="vyom-stars" aria-label="5 out of 5 stars">★★★★★</div>
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        </section>

        <div class="page-header" id="catalog-browse-anchor" style="margin-bottom:16px;">
          <div>
            <h2 class="page-title" style="font-size:1.35rem;">All Courses &amp; Interactive Programs (${courses.length})</h2>
            <p class="page-subtitle">Filter across all 9 domains for Consultants, Professors, Independent Tutors &amp; Learners.</p>
          </div>
          ${store.user ? `<button class="btn btn-primary btn-sm" onclick="location.hash='#/dashboard'">My Dashboard →</button>` : ''}
        </div>

        <div class="category-pills">
          <button class="cat-pill ${activeCategory === 0 && search !== 'Coddy Track' && search !== 'CBSE' ? 'active' : ''}" data-cat="0">All Categories</button>
          <button class="cat-pill ${search === 'Coddy Track' ? 'active' : ''}" id="coddy-filter-pill">💻 Coddy Coding Tracks (3)</button>
          <button class="cat-pill ${search === 'CBSE' ? 'active' : ''}" id="cbse-filter-pill">🎓 CBSE &amp; JEE Class 9–12 (4)</button>
          ${categories.map((c) => `
            <button class="cat-pill ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
              ${esc(c.name)} (${c.course_count})
            </button>
          `).join('')}
        </div>

        <div class="filter-bar">
          <div class="search-box">
            <input class="input" id="catalog-search" placeholder="Search courses by title, code (e.g. CS101), or topic..." value="${esc(search)}" />
          </div>
          <select class="select" id="catalog-level" style="width:180px;">
            <option value="">All Levels</option>
            <option value="Beginner" ${level === 'Beginner' ? 'selected' : ''}>Beginner</option>
            <option value="Intermediate" ${level === 'Intermediate' ? 'selected' : ''}>Intermediate</option>
            <option value="Advanced" ${level === 'Advanced' ? 'selected' : ''}>Advanced</option>
          </select>
        </div>

        ${courses.length === 0 ? `
          <div class="card card-body" style="text-align:center;padding:48px;">
            <h3>No matching courses found</h3>
            <p style="color:var(--text-muted);">Try clearing your search or selecting another category.</p>
          </div>
        ` : `
          <div class="course-grid">
            ${courses.map((c) => {
              const catColor = getCategoryAccent(c.category_name, c.accent_color);
              return `
              <article class="course-card" style="border-top:4px solid ${esc(catColor)};">
                <div class="course-banner" style="background:linear-gradient(135deg, #24334F, #111B35);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="course-code-pill" style="background:${esc(catColor)};color:#0B1324;">${esc(c.shortname)}</span>
                    <span style="width:10px;height:10px;border-radius:50%;background:${esc(catColor)};box-shadow:0 0 10px ${esc(catColor)};"></span>
                  </div>
                  <span style="font-size:0.78rem;color:#E2E8F0;font-weight:600;">${esc(c.category_name)}</span>
                </div>
                <div class="course-card-body">
                  <h3 class="course-card-title">${esc(c.fullname)}</h3>
                  <p class="course-card-summary">${esc(c.summary)}</p>
                  <div class="course-meta-row">
                    <span class="chip chip-primary">${esc((c.course_type || 'self_paced').replace('_', ' '))}</span>
                    <span class="chip">${esc(c.level)}</span>
                    <span class="chip">⏱ ${c.estimated_hours}h</span>
                    <span class="chip">📚 ${c.activity_count} activities</span>
                  </div>
                  ${c.teachers && c.teachers.length > 0 ? `
                    <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:10px;">
                      Instructor: <strong>${esc(c.teachers.map((t) => `${t.firstname} ${t.lastname}`).join(', '))}</strong>
                    </div>
                  ` : ''}
                  ${c.enrolled && c.progress ? `
                    <div class="progress-wrap">
                      <div class="progress-label">
                        <span>Progress</span>
                        <strong>${c.progress.percent}%</strong>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${c.progress.percent}%;"></div>
                      </div>
                    </div>
                  ` : ''}
                  <div class="course-card-footer">
                    <button class="btn btn-secondary btn-sm" data-open="${c.id}">View Syllabus</button>
                    ${c.enrolled || c.canEdit ? `
                      <button class="btn btn-primary btn-sm" data-open="${c.id}">
                        ${c.canEdit ? 'Manage Course' : 'Continue Learning'}
                      </button>
                    ` : `
                      <button class="btn btn-success btn-sm" data-enrol="${c.id}" data-reqkey="${c.requiresKey ? '1' : '0'}">
                        Enrol Me
                      </button>
                    `}
                  </div>
                </div>
              </article>
            `;
            }).join('')}
          </div>
        `}
      </div>

      <!-- Full Dark Navy VYOM Footer -->
      <footer class="vyom-footer">
        <div class="vyom-footer-inner">
          <div class="vyom-footer-brand">
            <img src="/assets/vyom-logo-dark.svg" alt="VYOM — The Infinite Learning Universe" style="height:44px;margin-bottom:14px;" />
            <p>A next-generation learning platform for skills, knowledge and professional growth across multiple domains.</p>
          </div>

          <div class="vyom-footer-col">
            <h4>Explore</h4>
            <a href="#/catalog" data-footer-scroll="#catalog-browse-anchor">All Courses</a>
            <a href="#/catalog" data-footer-scroll="#knowledge-universe">Categories</a>
            <a href="#/live">Live Classes</a>
            <a href="#/aggregator">Instructors &amp; Aggregator</a>
          </div>

          <div class="vyom-footer-col">
            <h4>Create</h4>
            <a href="#/login" id="footer-educator-link">Become an Educator</a>
            <a href="#/catalog" id="footer-create-link">Create a Course</a>
            <a href="#/live">Go Live</a>
            <a href="#/animation-studio">Studio</a>
          </div>

          <div class="vyom-footer-col">
            <h4>About</h4>
            <a href="#/catalog" data-footer-scroll="#bloom-hero-interactive">About VYOM</a>
            <a href="#" id="footer-contact-link">Contact Us</a>
            <a href="#" id="footer-support-link">Help &amp; Support</a>
            <a href="#" id="footer-privacy-link">Terms &amp; Privacy</a>
          </div>

          <div class="vyom-footer-col">
            <h4>Stay Connected</h4>
            <div class="vyom-social-row">
              <a href="#/marketing" title="LinkedIn / Brand">in</a>
              <a href="#/animation-studio" title="Video Studio">▶</a>
              <a href="#/marketing" title="Instagram Campaigns">◎</a>
              <a href="#/aggregator" title="Updates">𝕏</a>
              <a href="#/catalog" title="Community">f</a>
            </div>
            <div style="font-size:0.82rem;color:#CBD5E1;margin:12px 0 8px;">Get the latest courses and updates</div>
            <form class="vyom-newsletter-form" id="vyom-newsletter-form">
              <input type="email" id="vyom-newsletter-email" placeholder="Enter your email" required />
              <button type="submit" aria-label="Subscribe">›</button>
            </form>
          </div>
        </div>
      </footer>
      </div>
    `;

    const heroDash = container.querySelector('#hero-dash-btn');
    if (heroDash) heroDash.onclick = () => navigate('#/dashboard');
    const heroSignIn = container.querySelector('#hero-signin-btn');
    if (heroSignIn) heroSignIn.onclick = () => navigate('#/login');
    const heroExplore = container.querySelector('#hero-explore-btn');
    if (heroExplore) {
      heroExplore.onclick = () => {
        container.querySelector('#catalog-browse-anchor')?.scrollIntoView({ behavior: 'smooth' });
      };
    }
    const viewAllLink = container.querySelector('#view-all-courses-link');
    if (viewAllLink) {
      viewAllLink.onclick = () => {
        activeCategory = 0;
        search = '';
        store.catalogSearch = '';
        loadAndDraw().then(() => {
          container.querySelector('#catalog-browse-anchor')?.scrollIntoView({ behavior: 'smooth' });
        });
      };
    }

    container.querySelectorAll('[data-universe-cat]').forEach((btn) => {
      btn.onclick = () => {
        activeCategory = Number(btn.dataset.universeCat);
        loadAndDraw().then(() => {
          container.querySelector('#catalog-browse-anchor')?.scrollIntoView({ behavior: 'smooth' });
        });
      };
    });

    const startTeachingBtn = container.querySelector('#start-teaching-btn');
    const footerEducator = container.querySelector('#footer-educator-link');
    const footerCreate = container.querySelector('#footer-create-link');

    const handleTeachOrCreate = (e) => {
      if (e) e.preventDefault();
      if (store.user) {
        container.querySelector('#new-course-btn')?.click();
      } else {
        navigate('#/login');
      }
    };
    if (startTeachingBtn) startTeachingBtn.onclick = handleTeachOrCreate;
    if (footerEducator) footerEducator.onclick = handleTeachOrCreate;
    if (footerCreate) footerCreate.onclick = handleTeachOrCreate;

    container.querySelectorAll('[data-footer-scroll]').forEach((a) => {
      a.onclick = (e) => {
        e.preventDefault();
        container.querySelector(a.dataset.footerScroll)?.scrollIntoView({ behavior: 'smooth' });
      };
    });

    ['#footer-contact-link', '#footer-support-link'].forEach((sel) => {
      const el = container.querySelector(sel);
      if (el) {
        el.onclick = (e) => {
          e.preventDefault();
          document.getElementById('cb-toggle-btn')?.click();
        };
      }
    });
    const privEl = container.querySelector('#footer-privacy-link');
    if (privEl) {
      privEl.onclick = (e) => {
        e.preventDefault();
        toast('VYOM Terms & Privacy: Data is stored locally in your LMS SQLite database.', 'info');
      };
    }

    const newsForm = container.querySelector('#vyom-newsletter-form');
    if (newsForm) {
      newsForm.onsubmit = async (e) => {
        e.preventDefault();
        const emailInput = container.querySelector('#vyom-newsletter-email');
        const email = emailInput?.value.trim();
        if (!email) return;
        try {
          await api('/api/chatbot/inquiry', {
            method: 'POST',
            body: {
              client_name: 'VYOM Subscriber',
              client_email: email,
              requested_topic: 'Latest Courses & Newsletter Updates',
              preferred_format: 'Email Updates',
              details: 'Subscribed from VYOM homepage footer newsletter form.'
            }
          });
          toast(`Subscribed ${email} for the latest VYOM courses & updates!`, 'success');
          if (emailInput) emailInput.value = '';
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    initInteractiveHero(container);

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.onclick = () => {
        activeCategory = Number(btn.dataset.cat);
        if (search === 'Coddy Track' || search === 'CBSE') search = '';
        loadAndDraw();
      };
    });

    const coddyPill = container.querySelector('#coddy-filter-pill');
    if (coddyPill) {
      coddyPill.onclick = () => {
        activeCategory = 0;
        search = 'Coddy Track';
        store.catalogSearch = 'Coddy Track';
        loadAndDraw();
      };
    }
    const cbsePill = container.querySelector('#cbse-filter-pill');
    if (cbsePill) {
      cbsePill.onclick = () => {
        activeCategory = 0;
        search = 'CBSE';
        store.catalogSearch = 'CBSE';
        loadAndDraw();
      };
    }

    const searchInput = container.querySelector('#catalog-search');
    let timer;
    searchInput.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        search = searchInput.value;
        store.catalogSearch = search;
        loadAndDraw();
      }, 250);
    };

    container.querySelector('#catalog-level').onchange = (e) => {
      level = e.target.value;
      loadAndDraw();
    };

    container.querySelectorAll('[data-open]').forEach((btn) => {
      btn.onclick = () => navigate(`#/course/${btn.dataset.open}`);
    });

    container.querySelectorAll('[data-enrol]').forEach((btn) => {
      btn.onclick = async () => {
        if (!store.user) {
          toast('Please sign in first to enrol in a course.', 'info');
          navigate('#/login');
          return;
        }
        const courseId = Number(btn.dataset.enrol);
        try {
          await api(`/api/courses/${courseId}/enrol`, { method: 'POST', body: {} });
          toast('Enrolled in course!', 'success');
          navigate(`#/course/${courseId}`);
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    });

    const createBtn = container.querySelector('#new-course-btn');
    if (createBtn) {
      createBtn.onclick = () => {
        openModal('Create New Online Course', `
          <form id="create-course-form">
            <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Course Code</label>
                <input class="input" name="shortname" placeholder="e.g. AI305" required />
              </div>
              <div class="form-group">
                <label class="form-label">Course Full Name</label>
                <input class="input" name="fullname" placeholder="e.g. Distributed Systems Engineering" required />
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Category</label>
                <select class="select" name="category" required>
                  ${categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Course Format / Mode</label>
                <select class="select" name="course_type">
                  <option value="self_paced">Self-Paced Online Course</option>
                  <option value="cohort">Live Cohort / Workshop</option>
                  <option value="mentorship_1on1">1-on-1 Advisory / Tutoring</option>
                  <option value="aggregated_hub">Aggregated Knowledge Hub</option>
                </select>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Level</label>
                <select class="select" name="level">
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Est. Hours</label>
                <input class="input" type="number" name="estimated_hours" value="16" min="1" />
              </div>
              <div class="form-group">
                <label class="form-label">Banner Color</label>
                <input class="input" type="color" name="accent_color" value="#0f6cbf" style="height:40px;padding:4px;" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Course Summary</label>
              <textarea class="textarea" name="summary" placeholder="Describe learning outcomes..." required></textarea>
            </div>
            <button class="btn btn-primary" type="submit" style="width:100%;">Create Course</button>
          </form>
        `, (bodyEl, close) => {
          const form = bodyEl.querySelector('#create-course-form');
          form.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            try {
              const created = await api('/api/courses', {
                method: 'POST',
                body: Object.fromEntries(fd.entries())
              });
              close();
              toast(`Course ${created.shortname} created!`, 'success');
              navigate(`#/course/${created.id}`);
            } catch (err) {
              toast(err.message, 'error');
            }
          };
        });
      };
    }
  };

  await loadAndDraw();
}

let heroRafId = null;

function initInteractiveHero(container) {
  if (heroRafId) {
    cancelAnimationFrame(heroRafId);
    heroRafId = null;
  }

  const hero = container.querySelector('#bloom-hero-interactive');
  const bgImg = container.querySelector('#bloom-hero-bg-img');
  const spotlight = container.querySelector('#bloom-hero-spotlight');
  const canvas = container.querySelector('#bloom-hero-canvas');
  if (!hero || !canvas) return;

  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  const pointer = { x: -999, y: -999, active: false };
  const ripples = [];

  const resize = () => {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    canvas.width = width;
    canvas.height = height;
  };
  resize();

  const nodes = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 97) % 100) / 100 * width,
    y: ((i * 53) % 100) / 100 * height,
    vx: ((i % 5) - 2) * 0.22 || 0.18,
    vy: ((i % 3) - 1) * 0.2 || -0.15,
    r: 2 + (i % 3)
  }));

  hero.addEventListener('mousemove', (e) => {
    const rect = hero.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;

    const nx = (x / rect.width - 0.5) * -18;
    const ny = (y / rect.height - 0.5) * -14;
    if (bgImg) bgImg.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) scale(1.03)`;
    if (spotlight) {
      spotlight.style.setProperty('--mx', `${x}px`);
      spotlight.style.setProperty('--my', `${y}px`);
    }
  });

  hero.addEventListener('mouseleave', () => {
    pointer.active = false;
    if (bgImg) bgImg.style.transform = 'translate3d(0, 0, 0) scale(1)';
  });

  hero.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const rect = hero.getBoundingClientRect();
    ripples.push({ x: e.clientX - rect.left, y: e.clientY - rect.top, r: 8, alpha: 0.75 });
  });

  const tick = () => {
    if (!document.body.contains(canvas)) {
      heroRafId = null;
      return;
    }
    if (canvas.width !== hero.clientWidth || canvas.height !== hero.clientHeight) {
      resize();
    }

    ctx.clearRect(0, 0, width, height);

    for (const n of nodes) {
      if (pointer.active) {
        const dx = pointer.x - n.x;
        const dy = pointer.y - n.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 130) {
          n.x -= (dx / dist) * 0.75;
          n.y -= (dy / dist) * 0.75;
        }
      }
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    }

    // Constellation links
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 135) {
          ctx.strokeStyle = `rgba(22, 184, 166, ${(1 - d / 135) * 0.38})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      if (pointer.active) {
        const dp = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (dp < 160) {
          ctx.strokeStyle = `rgba(242, 184, 75, ${(1 - dp / 160) * 0.78})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Click bloom ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 3.2;
      rp.alpha *= 0.94;
      ctx.strokeStyle = `rgba(22, 184, 166, ${rp.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      if (rp.alpha < 0.03) ripples.splice(i, 1);
    }

    heroRafId = requestAnimationFrame(tick);
  };

  heroRafId = requestAnimationFrame(tick);
}
