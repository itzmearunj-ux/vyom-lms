import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, toast } from '../components.js';

export async function renderAuthView(container, onAuthSuccess) {
  let demoAccounts = [];
  try {
    const data = await api('/api/auth/demo-accounts');
    demoAccounts = data.accounts || [];
  } catch {
    demoAccounts = [];
  }

  let mode = 'login';

  const draw = () => {
    container.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="auth-hero">
            <div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;">
                <img src="/assets/vyom-logo-dark.svg" alt="VYOM" class="bloom-gif-logo" style="height:48px;" />
              </div>
              <h1 style="margin:0 0 12px;font-size:1.75rem;line-height:1.2;">Universal Course Aggregator &amp; Live Teaching Hub</h1>
              <p style="margin:0;opacity:0.88;font-size:0.95rem;">
                Built for Consultants, Professors, Tutors &amp; Lifelong Learners across every discipline—with rendered video lectures, 1-to-1 &amp; 1-to-many live classes, and Claude + Instagram marketing.
              </p>
            </div>
            <div style="margin-top:28px;">
              <div style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.8;margin-bottom:10px;font-weight:700;">
                One-Click Demo Personas
              </div>
              ${demoAccounts.map((acc) => `
                <button class="demo-btn" data-demo="${esc(acc.username)}">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${esc(acc.label)}</strong>
                    <span class="chip" style="background:rgba(255,255,255,0.2);border:none;color:#fff;">${esc(acc.role)}</span>
                  </div>
                  <div style="font-size:0.8rem;opacity:0.85;margin-top:2px;">${esc(acc.hint)}</div>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="auth-form-pane">
            <div class="tabs" style="margin-bottom:20px;">
              <button class="tab-btn ${mode === 'login' ? 'active' : ''}" id="tab-login">Sign In</button>
              <button class="tab-btn ${mode === 'register' ? 'active' : ''}" id="tab-register">Create Account</button>
            </div>

            ${mode === 'login' ? `
              <form id="login-form">
                <div class="form-group">
                  <label class="form-label">Username or Email</label>
                  <input class="input" name="username" placeholder="e.g. alex.student" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Password</label>
                  <input class="input" type="password" name="password" placeholder="Enter password" required />
                </div>
                <button class="btn btn-primary" style="width:100%;margin-top:6px;" type="submit">Log in to VYOM</button>
              </form>
              <p style="margin-top:16px;font-size:0.83rem;color:var(--text-muted);">
                Demo passwords: Learner/Tutor <code>Learn@2026</code> · Professor/Consultant <code>Teach@2026</code> · Admin <code>Admin@2026</code>
              </p>
            ` : `
              <form id="register-form">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <div class="form-group">
                    <label class="form-label">First Name</label>
                    <input class="input" name="firstname" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Last Name</label>
                    <input class="input" name="lastname" required />
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label">Username</label>
                  <input class="input" name="username" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Email</label>
                  <input class="input" type="email" name="email" required />
                </div>
                <div class="form-group">
                  <label class="form-label">I am joining as a</label>
                  <select class="select" name="persona">
                    <option value="learner">Lifelong Learner / Student</option>
                    <option value="consultant">Consultant / Advisor</option>
                    <option value="professor">Professor / Academic</option>
                    <option value="tutor">Independent Tutor / Creator</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Field / Department</label>
                  <input class="input" name="department" value="Business, Tech &amp; Arts" />
                </div>
                <div class="form-group">
                  <label class="form-label">Password (min 6 chars)</label>
                  <input class="input" type="password" name="password" minlength="6" required />
                </div>
                <button class="btn btn-primary" style="width:100%;" type="submit">Create Learner Account</button>
              </form>
            `}
          </div>
        </div>
      </div>
    `;

    container.querySelector('#tab-login').onclick = () => { mode = 'login'; draw(); };
    container.querySelector('#tab-register').onclick = () => { mode = 'register'; draw(); };

    container.querySelectorAll('[data-demo]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          await api('/api/auth/demo-login', { method: 'POST', body: { username: btn.dataset.demo } });
          toast('Signed in successfully!', 'success');
          await onAuthSuccess();
          navigate('#/dashboard');
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    });

    const loginForm = container.querySelector('#login-form');
    if (loginForm) {
      loginForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(loginForm);
        try {
          await api('/api/auth/login', {
            method: 'POST',
            body: { username: fd.get('username'), password: fd.get('password') }
          });
          toast('Welcome back!', 'success');
          await onAuthSuccess();
          navigate('#/dashboard');
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    const regForm = container.querySelector('#register-form');
    if (regForm) {
      regForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(regForm);
        try {
          await api('/api/auth/register', {
            method: 'POST',
            body: Object.fromEntries(fd.entries())
          });
          toast('Account created! Welcome to VYOM.', 'success');
          await onAuthSuccess();
          navigate('#/catalog');
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  };

  draw();
}
