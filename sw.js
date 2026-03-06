// ══════════════════════════════════════════════════════════════
//  СЕРВИС-ВОРКЕР — «Кожный Детектив» PWA
//
//  Что делает этот файл:
//  Сервис-воркер — это фоновый скрипт, который браузер запускает
//  отдельно от страницы. Его главная задача здесь — кэшировать
//  все файлы игры при первом открытии, чтобы потом она работала
//  без интернета (режим офлайн).
//
//  Стратегия: Cache First — сначала ищем в кэше, если нет — 
//  загружаем из сети и сохраняем в кэш.
// ══════════════════════════════════════════════════════════════

const CACHE_NAME = 'skin-detective-v1.0';

// Все файлы, которые нужно сохранить для офлайн-работы
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-72.png',
  '/icon-96.png',
  '/icon-128.png',
  '/icon-144.png',
  '/icon-152.png',
  '/icon-192.png',
  '/icon-384.png',
  '/icon-512.png',
  // Google Fonts — они тоже кэшируются при первом запросе
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap'
];

// ── УСТАНОВКА: при первой загрузке PWA ──────────────────────
// Браузер запускает этот обработчик один раз, когда регистрирует
// сервис-воркер. Мы открываем кэш и сохраняем все нужные файлы.
self.addEventListener('install', event => {
  console.log('[SW] Установка — кэшируем файлы игры...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => {
        console.log('[SW] Все файлы закэшированы ✓');
        // skipWaiting() позволяет новой версии SW сразу вступить
        // в действие, не ждя закрытия всех вкладок
        self.skipWaiting();
      })
      .catch(err => console.warn('[SW] Ошибка кэширования:', err))
  );
});

// ── АКТИВАЦИЯ: когда SW берёт управление ───────────────────
// Здесь удаляем старые версии кэша, чтобы не занимать место
self.addEventListener('activate', event => {
  console.log('[SW] Активация — чистим старый кэш...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME) // удаляем только СТАРЫЕ кэши
          .map(key => {
            console.log('[SW] Удаляем устаревший кэш:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim()) // берём управление всеми открытыми вкладками
  );
});

// ── ПЕРЕХВАТ ЗАПРОСОВ: Cache First стратегия ───────────────
// Каждый раз когда страница запрашивает любой ресурс (картинку,
// шрифт, скрипт) — этот обработчик перехватывает запрос.
// Мы сначала смотрим в кэш, и только если там нет — идём в сеть.
self.addEventListener('fetch', event => {
  // Пропускаем chrome-extension и non-http запросы
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request)
      .then(cached => {
        if (cached) {
          // Нашли в кэше — отдаём мгновенно без интернета
          return cached;
        }

        // Не нашли — загружаем из сети и сохраняем в кэш
        return fetch(event.request)
          .then(response => {
            // Сохраняем только успешные ответы (статус 200)
            if (response && response.status === 200) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME)
                .then(cache => cache.put(event.request, responseClone));
            }
            return response;
          })
          .catch(() => {
            // Совсем нет интернета и нет кэша — показываем
            // офлайн-страницу (в нашем случае это не критично,
            // т.к. основной файл всегда в кэше)
            console.warn('[SW] Офлайн, ресурс недоступен:', event.request.url);
          });
      })
  );
});
