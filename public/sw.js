// A instalação do PWA exige um handler de fetch.
// A navegação e os arquivos do aplicativo ficam com o navegador: no iPhone,
// segurá-los aqui deixa a tela branca até a rede responder e, quando o
// service worker atualiza, recarrega a página que acabou de abrir.
// Só version.json ignora o cache, para o aviso de atualização continuar válido.

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.mode === 'navigate') {
    return;
  }

  const destino = new URL(event.request.url);
  if (destino.origin !== self.location.origin || destino.pathname !== '/version.json') {
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: 'no-store' }).catch(() => fetch(event.request)),
  );
});
