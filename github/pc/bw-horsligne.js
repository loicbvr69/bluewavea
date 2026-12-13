/* BlueWavea — fonctionnement hors connexion.
   L'application est servie par GitHub Pages : sans ce fichier, aucun réseau = page
   impossible à ouvrir. Ici, tout le nécessaire est mis en cache au premier lancement,
   puis servi depuis l'appareil. Les données restent enregistrées en local et
   remontent au cloud dès le retour du réseau.
   (27/10/2026) Il affiche aussi les notifications envoyées par le service d'alertes
   (cloudflare/bluewavea-alertes.js) et, touchées, ouvre l'application sur ses alertes. */
var CACHE = 'bluewavea-v4';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', './index.html', './manifest.json']).catch(function () {});
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (noms) {
    return Promise.all(noms.map(function (n) { return n === CACHE ? null : caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var url = new URL(r.url);
  /* Le cloud et les services d'envoi passent toujours par le réseau :
     jamais de réponse en cache pour eux. */
  if (/supabase|brevo|googleapis|gstatic|workers\.dev/.test(url.hostname)) return;

  /* Page : réseau d'abord (pour avoir la dernière version), cache en secours. */
  /* (12/11/2026) « build 105 en ligne » mais l'aperçu montrait encore le 104 : le navigateur gardait la page
     jusqu'à 10 minutes (cache de GitHub Pages). La page et les fichiers du site sont désormais toujours
     revérifiés auprès du serveur (cache: 'no-cache') : une version publiée s'affiche au chargement suivant. */
  var frais = url.origin === self.location.origin;
  /* (13/12/2026) réseau faible (sous-sol, 4G saturée) : l'ouverture attendait le réseau sans limite → écran noir
     de longues secondes. Si le réseau ne répond pas en 3 secondes, la copie enregistrée s'ouvre tout de suite ;
     la version du réseau, quand elle arrive, est rangée pour le lancement suivant. Sans copie, on attend le réseau. */
  if (r.mode === 'navigate') {
    var reseau = fetch(r, { cache: 'no-cache' }).then(function (rep) {
      if (rep && rep.ok) {
        var copie = rep.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copie); });
      }
      return rep;
    });
    var secours = function () {
      return caches.match('./index.html').then(function (m) { return m || caches.match('./'); });
    };
    e.respondWith(new Promise(function (ok, ko) {
      var fini = false;
      var minuteur = setTimeout(function () {
        secours().then(function (m) { if (m && !fini) { fini = true; ok(m); } });
      }, 3000);
      reseau.then(function (rep) {
        if (!fini) { fini = true; clearTimeout(minuteur); ok(rep); }
      }).catch(function () {
        clearTimeout(minuteur);
        secours().then(function (m) { if (!fini) { fini = true; if (m) ok(m); else ko(new Error('hors connexion')); } });
      });
    }));
    e.waitUntil(reseau.catch(function () {}));
    return;
  }

  /* Ressources : RÉSEAU d'abord, cache en secours. Le cache ne doit jamais figer une
     version périmée de l'application ; il ne sert que hors connexion. */
  e.respondWith(
    (frais ? fetch(r, { cache: 'no-cache' }) : fetch(r)).then(function (rep) {
      /* les bibliothèques chargées depuis un CDN (réponses « opaques ») sont aussi gardées :
         sans elles, l'application ne démarre pas hors connexion */
      if (rep && (rep.status === 200 || rep.type === 'opaque')) {
        var copie = rep.clone();
        caches.open(CACHE).then(function (c) { c.put(r, copie); });
      }
      return rep;
    }).catch(function () { return caches.match(r); })
  );
});

/* Notification reçue : affichée telle quelle (titre, texte), avec l'icône BlueWavea */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { titre: 'BlueWavea', corps: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'BlueWavea', {
    body: d.corps || '', icon: 'bwicon-192.png', badge: 'bwicon-192.png',
    tag: d.tag || undefined, data: { url: d.url || '#alertes' },
  }));
});

/* Notification touchée : l'application s'ouvre (ou revient au premier plan) sur ses alertes */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var cible = (e.notification.data && e.notification.data.url) || '#alertes';
  var type = cible.replace('#', '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (var i = 0; i < l.length; i++) {
      if (l[i].url.indexOf(self.registration.scope) === 0 && 'focus' in l[i]) {
        l[i].postMessage({ bwAlerte: type });
        return l[i].focus();
      }
    }
    return self.clients.openWindow(self.registration.scope + cible);
  }));
});
