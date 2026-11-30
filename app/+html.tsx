import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  window.__matchtrainingDeferredInstall = event;
  window.dispatchEvent(new Event('matchtraining-install-available'));
});
window.addEventListener('appinstalled', function () {
  window.__matchtrainingDeferredInstall = null;
  window.__matchtrainingAppInstalled = true;
  window.dispatchEvent(new Event('matchtraining-app-installed'));
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    var host = location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return;
    var swUrl = '/sw.js';
    var jaTentou = false;
    try { jaTentou = sessionStorage.getItem('matchtraining_sw_recuperado') === '1'; } catch (e) {}

    function registrar() {
      return navigator.serviceWorker.register(swUrl).then(function (registration) {
        registration.update();
      }).catch(function () {});
    }

    if (jaTentou) {
      registrar();
      return;
    }

    var pronto = false;
    var timer = setTimeout(function () {
      if (pronto) return;
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (reg) { return reg.unregister(); }));
      }).then(function () {
        try { sessionStorage.setItem('matchtraining_sw_recuperado', '1'); } catch (e) {}
        return navigator.serviceWorker.register(swUrl);
      }).then(function () {
        location.reload();
      }).catch(function () {});
    }, 8000);

    navigator.serviceWorker.ready.then(function () {
      pronto = true;
      clearTimeout(timer);
    }).catch(function () {});

    registrar();
  });
}
`,
          }}
        />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta
          name="description"
          content="Gerencie inscrições, turmas, listas de espera e presença dos alunos do seu clube."
        />
        <meta property="og:title" content="MatchTraining | Gestão de escolinhas e treinamentos" />
        <meta property="og:description" content="Gerencie inscrições, turmas, listas de espera e presença dos alunos do seu clube." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.matchtraining.com.br/" />
        <meta property="og:image" content="https://www.matchtraining.com.br/icon-192.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700;800&display=swap"
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <meta name="theme-color" content="#1D4ED8" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="MatchTraining" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              [role="button"]:focus-visible,
              [role="link"]:focus-visible,
              a:focus-visible,
              button:focus-visible,
              input:focus-visible,
              select:focus-visible,
              textarea:focus-visible {
                outline: 2px solid #1D4ED8;
                outline-offset: 2px;
              }
              button:disabled,
              [aria-disabled="true"] {
                cursor: not-allowed;
              }
            `,
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
