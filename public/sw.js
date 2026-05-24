const CACHE_NAME = 'midnight-cache-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Helper database functions inside the Service Worker context to persist offline transactions
function saveTransactionOfflineSW(tx) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('finances-offline-db', 1);
    
    request.onerror = () => {
      reject(request.error);
    };
    
    request.onsuccess = () => {
      const db = request.result;
      try {
        const transaction = db.transaction(['offlineTransactions'], 'readwrite');
        const store = transaction.objectStore('offlineTransactions');
        const addRequest = store.add(tx);
        
        addRequest.onsuccess = () => {
          resolve(addRequest.result);
        };
        
        addRequest.onerror = () => {
          reject(addRequest.error);
        };
      } catch (err) {
        reject(err);
      }
    };
    
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains('offlineTransactions')) {
        db.createObjectStore('offlineTransactions', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}

function getOfflineTransactionsSW() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('finances-offline-db', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('offlineTransactions')) {
        return resolve([]);
      }
      const transaction = db.transaction(['offlineTransactions'], 'readonly');
      const store = transaction.objectStore('offlineTransactions');
      const getAllRequest = store.getAll();
      getAllRequest.onsuccess = () => resolve(getAllRequest.result || []);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
  });
}

function clearOfflineTransactionsSW() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('finances-offline-db', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['offlineTransactions'], 'readwrite');
      const store = transaction.objectStore('offlineTransactions');
      const clearRequest = store.clear();
      clearRequest.onsuccess = () => resolve();
      clearRequest.onerror = () => reject(clearRequest.error);
    };
  });
}

async function syncOfflineTransactionsSW() {
  console.log('Service Worker background sync triggering...');
  try {
    const txs = await getOfflineTransactionsSW();
    if (txs.length === 0) return;
    
    for (const tx of txs) {
      const { id, ...payload } = tx;
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error('Failed to sync offline transaction');
      }
    }
    
    await clearOfflineTransactionsSW();
    console.log('Service Worker: Background sync completed successfully.');
  } catch (error) {
    console.error('Service Worker: Background sync failed:', error);
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-transactions') {
    event.waitUntil(syncOfflineTransactionsSW());
  }
});

// Helper to clean redirect flags from response for WebKit compliance
function cleanRedirectResponse(response) {
  if (!response || !response.redirected) {
    return response;
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Handle page navigation requests with a Network-First strategy and custom client-side redirect fallback.
  // This bypasses WebKit's "Response served by service worker has redirections" error.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          // Force redirect mode to 'follow' so the service worker can follow the redirect
          // and find out the final URL.
          const requestClone = new Request(event.request, { redirect: 'follow' });
          const response = await fetch(requestClone);
          
          if (response.redirected && response.url) {
            return new Response(
              `<html><body><script>window.location.replace(${JSON.stringify(response.url)});</script></body></html>`,
              {
                status: 200,
                headers: { 'Content-Type': 'text/html' }
              }
            );
          }
          
          return cleanRedirectResponse(response);
        } catch (error) {
          console.warn('Navigation fetch failed, serving offline page:', error);
          const cached = await caches.match('/');
          if (cached) {
            return cleanRedirectResponse(cached);
          }
          throw error;
        }
      })()
    );
    return;
  }

  // Intercept transaction capture API to handle offline caching
  if (url.pathname === '/api/transactions' && event.request.method === 'POST') {
    event.respondWith(
      fetch(event.request.clone()).then(cleanRedirectResponse).catch(async (error) => {
        console.warn('Network request failed for POST transaction. Saving to IndexedDB...', error);
        try {
          const cloneReq = event.request.clone();
          const payload = await cloneReq.json();
          
          await saveTransactionOfflineSW(payload);
          
          return new Response(
            JSON.stringify({
              success: true,
              offline: true,
              message: 'Saved offline, syncing later.'
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        } catch (dbError) {
          console.error('Service Worker database fallback failed:', dbError);
          throw error;
        }
      })
    );
    return;
  }

  // Bypass cache for general API calls to ensure fresh transactional data.
  // Fall back to cache only if connection fails.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).then(cleanRedirectResponse).catch(() => {
        return caches.match(event.request).then(cleanRedirectResponse);
      })
    );
    return;
  }

  // Cache-first strategy for assets and pages
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cleanRedirectResponse(cachedResponse);
      }
      return fetch(event.request).then((networkResponse) => {
        // Cache successful GET requests for static assets
        if (event.request.method === 'GET' && networkResponse.status === 200) {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cacheCopy);
          });
        }
        return cleanRedirectResponse(networkResponse);
      });
    }).catch(() => {
      // Offline fallback for page navigations
      return caches.match('/').then(cleanRedirectResponse);
    })
  );
});

