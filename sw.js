// Speichert den Test auf dem Gerät. Mit Netz wird die Kopie im Hintergrund erneuert.
const SPEICHER = 'reaktionstest-v1';
const DATEIEN = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // nur eigene alte Speicher löschen, andere Seiten derselben Adresse bleiben unberührt
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen.filter(n => n.startsWith('reaktionstest-') && n !== SPEICHER).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(SPEICHER).then(async c => {
    const kopie = await c.match(e.request, { ignoreSearch: true });
    const netz = fetch(e.request).then(async antwort => {
      // Seite wurde zurückgezogen: gespeicherte Kopie entfernen
      // nur die Startadresse zählt, ein Tippfehler in der Adresse löscht nichts
      const adresse = e.request.url.split('?')[0];
      const start = [self.registration.scope, self.registration.scope + 'index.html'];
      if (antwort.status === 404 && start.includes(adresse)) {
        await caches.delete(SPEICHER);
        await self.registration.unregister();
        (await self.clients.matchAll()).forEach(f => f.postMessage('zurueckgezogen'));
      }
      // ohne Zusätze wie ?x=1 speichern, damit Aktualisierungen ankommen
      if (antwort.ok) await c.put(e.request.url.split('?')[0], antwort.clone());
      return antwort;
    });
    if (!kopie) return netz;
    e.waitUntil(netz.catch(() => {}));
    return kopie;
  }));
});
