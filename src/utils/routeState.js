export function resolveSubjectFromRoute(code, subjects) {
  if (!code) return null;
  const normalized = String(code).trim().toUpperCase();
  if (!normalized) return null;
  const list = Array.isArray(subjects) ? subjects : [];
  return list.find((subject) => String(subject?.code || '').toUpperCase() === normalized) || null;
}

export function getRouteSubjectCode(event, fallbackCode) {
  const stateCode = event?.state?.code;
  if (stateCode) return String(stateCode);
  return fallbackCode || null;
}

export function isPasswordRecoveryUrl(hash = '', search = '') {
  const raw = `${hash || ''}${search || ''}`;
  return /(?:[#?&])type=recovery(?:&|$)/.test(raw);
}

// Hash parameters belong to the current view. Path-based entries use the
// document query only until the first hash is present.
export function currentRoute(location = window.location) {
  return location.hash.slice(1) ||
    (location.pathname.replace(/^\/+|\/+$/g, '') || 'home') + location.search;
}

export function routeParams(route = currentRoute()) {
  const offset = route.indexOf('?');
  return new URLSearchParams(offset < 0 ? '' : route.slice(offset + 1));
}

export function studyTab(route) {
  const alias = route.split('?')[0];
  if (alias === 'flashcards') return 'flashcards';
  if (alias === 'daily-challenge') return 'daily';
  const tab = routeParams(route).get('tab');
  return ['flashcards', 'revision', 'cheatsheets'].includes(tab) ? tab : 'daily';
}

// Leave unrelated parameters and parent navigation context intact. An outgoing
// route can remain mounted during its exit animation and must not rewrite the next URL.
export function replaceRouteFilters(path, keys, values, state = {}) {
  const route = currentRoute();
  if (route.split('?')[0] !== path) return;
  const params = routeParams(route);
  keys.forEach(key => params.delete(key));
  values.forEach((value, key) => params.set(key, value));
  const query = params.toString();
  window.history.replaceState({ ...window.history.state, path, ...state }, '', `#${path}${query ? '?' + query : ''}`);
}
