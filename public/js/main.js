import { api, whenSignedOut } from './api.js';
import { html, setHtml } from './html.js';
import { toast } from './ui/feedback.js';

/** Pages load on demand. Each exports: async (context) => ({ title, view, mount? }) */
const ROUTES = [
  ['/', () => import('./pages/dashboard.js')],
  ['/skills', () => import('./pages/skills.js')],
  ['/skills/:topicId', () => import('./pages/skill.js')],
  ['/assessments', () => import('./pages/assessments.js')],
  ['/assessments/:id', () => import('./pages/assessment.js')],
  ['/roadmap', () => import('./pages/roadmap.js')],
  ['/practice', () => import('./pages/practice.js')],
  ['/applications', () => import('./pages/applications.js')],
  ['/analytics', () => import('./pages/analytics.js')],
  ['/settings', () => import('./pages/settings.js')],
].map(([pattern, load]) => ({ load, pattern, regex: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`) }));

const NAV = [
  ['/', 'Dashboard'], ['/skills', 'Skills'], ['/assessments', 'Assessments'], ['/roadmap', 'Roadmap'], ['/practice', 'Practice log'],
  ['/applications', 'Applications'], ['/analytics', 'Analytics'], ['/settings', 'Settings'],
];

const app = document.getElementById('app');
const state = { user: null, catalog: null };
let cleanup = null;
let visit = 0;

export function navigate(path, { replace = false } = {}) {
  if (path !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  return show({ focus: true });
}

async function show({ focus = false } = {}) {
  const current = ++visit; // a slow page must not overwrite a newer one
  cleanup?.();
  cleanup = null;
  if (!state.user) return showAuth();
  if (location.pathname === '/register' || location.pathname === '/login') history.replaceState(null, '', '/');
  renderShell();

  const page = document.getElementById('page');
  page.classList.add('loading');
  const route = ROUTES.map((entry) => ({ ...entry, found: entry.regex.exec(location.pathname) })).find((entry) => entry.found);
  try {
    if (!route) throw Object.assign(new Error('This page does not exist.'), { status: 404 });
    const module = await route.load();
    const result = await module.default({
      ...state, params: route.found.groups ?? {}, navigate, refresh: () => show(),
      setUser: (user) => { state.user = user; document.getElementById('sidebar')?.remove(); },
    });
    if (current !== visit) return;
    document.title = `${result.title} | Placement Preparation Tracker`;
    setHtml(page, result.view);
    page.classList.remove('loading');
    cleanup = result.mount?.(page) ?? null;
  } catch (error) {
    if (current !== visit || error.status === 401) return;
    if (!error.status && error.status !== 0) console.error(error);
    page.classList.remove('loading');
    setHtml(page, html`<div class="empty-state"><h1>This page could not be shown</h1><p>${error.status === undefined ? 'Something in the page failed. Reload it to try again.' : error.message}</p><a class="button" href="/">Go to the dashboard</a></div>`);
  }
  if (focus) { document.getElementById('main').focus({ preventScroll: true }); scrollTo(0, 0); }
}

async function showAuth() {
  const { default: auth } = await import('./pages/auth.js');
  const mode = location.pathname === '/register' ? 'register' : 'login';
  const result = auth({ ...state, mode, signedIn: (user) => { state.user = user; navigate('/', { replace: true }); } });
  document.title = `${result.title} | Placement Preparation Tracker`;
  setHtml(app, result.view);
  result.mount(app);
}

function renderShell() {
  if (!document.getElementById('sidebar')) {
    setHtml(app, html`<div class="shell">
      <header class="sidebar" id="sidebar">
        <a class="brand" href="/"><img src="/img/icon.svg" alt="">Placement Preparation Tracker</a>
        <button class="button quiet menu-toggle" aria-expanded="false" aria-controls="nav">Menu</button>
        <nav class="nav" id="nav" aria-label="Main">${NAV.map(([href, label]) => html`<a href="${href}">${label}</a>`)}</nav>
        <div class="sidebar-foot"><strong>${state.user.name}</strong><button class="link-button" id="sign-out">Sign out</button></div>
      </header>
      <main class="main" id="main" tabindex="-1">
        <div class="page">${state.user.isSample && html`<p class="notice"><span>You are looking at invented sample data. This account is removed after a day.</span><button class="link-button" id="leave-sample">Create your own account</button></p>`}</div>
        <div class="page" id="page"></div>
      </main></div>`);
    const sidebar = document.getElementById('sidebar');
    const toggle = sidebar.querySelector('.menu-toggle');
    toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(sidebar.classList.toggle('open'))));
    document.getElementById('sign-out').addEventListener('click', () => signOut('/login'));
    document.getElementById('leave-sample')?.addEventListener('click', () => signOut('/register'));
  }
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.remove('open');
  sidebar.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');
  for (const link of sidebar.querySelectorAll('.nav a')) {
    const path = link.getAttribute('href');
    const active = path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
}

async function signOut(next) {
  try {
    await api.post('/auth/logout');
    state.user = null;
    navigate(next);
  } catch (error) { toast(error.message, { bad: true }); }
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="/"]');
  if (!link || link.target || link.hasAttribute('download') || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(link.getAttribute('href'));
});
addEventListener('popstate', () => show({ focus: true }));
whenSignedOut(() => {
  if (!state.user) return;
  state.user = null;
  toast('You have been signed out. Sign in to continue.');
  show();
});

try {
  [state.catalog, { user: state.user }] = await Promise.all([api.get('/catalog'), api.get('/me')]);
  state.catalog.topicById = new Map(state.catalog.topics.map((topic) => [topic.id, topic]));
  await show();
} catch (error) {
  setHtml(app, html`<p class="boot">${error.message}</p>`);
}
