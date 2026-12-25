const CACHE_NAME = 'expensewise-shell-v13';
const APP_SHELL = '/ExpenseWise%20Main.html';
const SHELL_FILES = [
  APP_SHELL,
  '/welcome.html',
  '/manifest.webmanifest',
  '/styles.css',
  '/fx.css',
  '/fx.js', '/trend.css', '/trend.js',
  '/expense_manager.css',
  '/modern.css?v=8',
  '/firebase-config.js',
  '/js/database-service.js',
  '/js/app-service.js',
  '/js/daily-expense-service.js',
  '/js/daily-expense-ui.js',
  '/js/pwa-install.js',
  '/expense_manager.js',
  '/images/logo.png',
  '/images/pwa-icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('expensewise-shell-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok && response.type === 'basic') {
          const cachedResponse = response.clone();
          return caches.open(CACHE_NAME)
            .then(cache => cache.put(request, cachedResponse))
            .then(() => response);
        }
        return response;
      })
      .catch(async error => {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) return cachedResponse;

        if (request.mode === 'navigate') {
          const appShell = await caches.match(new URL(APP_SHELL, self.location.origin).href);
          if (appShell) return appShell;
        }
        throw error;
      })
  );
});
