export const store = {
  user: null,
  categories: [],
  notifications: [],
  catalogSearch: '',
  route: { name: 'catalog', params: {} },
  onChange: null
};

export function navigate(hash) {
  window.location.hash = hash.startsWith('#') ? hash : `#${hash}`;
}

export function parseHash() {
  const raw = (window.location.hash || '#/catalog').replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length === 0 || parts[0] === 'catalog') return { name: 'catalog', params: {} };
  if (parts[0] === 'dashboard') return { name: 'dashboard', params: {} };
  if (parts[0] === 'aggregator') return { name: 'aggregator', params: {} };
  if (parts[0] === 'video-studio') return { name: 'video-studio', params: {} };
  if (parts[0] === 'animation-studio') return { name: 'animation-studio', params: {} };
  if (parts[0] === 'editor') return { name: 'editor', params: {} };
  if (parts[0] === 'live') return { name: 'live', params: { sessionId: parts[1] ? Number(parts[1]) : null } };
  if (parts[0] === 'marketing') return { name: 'marketing', params: {} };
  if (parts[0] === 'calendar') return { name: 'calendar', params: {} };
  if (parts[0] === 'admin') return { name: 'admin', params: {} };
  if (parts[0] === 'login') return { name: 'login', params: {} };
  if (parts[0] === 'course' && parts[1]) {
    return { name: 'course', params: { courseId: Number(parts[1]), tab: parts[2] || 'course' } };
  }
  if (parts[0] === 'activity' && parts[1]) {
    return { name: 'activity', params: { cmId: Number(parts[1]) } };
  }
  return { name: 'catalog', params: {} };
}
