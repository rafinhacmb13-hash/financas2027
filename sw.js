// =====================================================================
//  SERVICE WORKER — deixa o site instalável e abrindo sem internet
//
//  - Arquivos do site: busca sempre a versão nova na internet e guarda
//    uma cópia; sem internet, usa a cópia guardada.
//  - Bibliotecas (Firebase, Chart.js, fonte): guardadas na primeira vez,
//    porque cada versão nunca muda.
//  - Os dados (Firestore) não passam por aqui: o próprio Firebase já
//    guarda uma cópia local e sincroniza quando a internet volta.
// =====================================================================

const VERSAO = "financas-v5";

const ARQUIVOS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./js/store.js",
  "./js/importar.js",
  "./js/firebase-config.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/logo.svg"
];

const BIBLIOTECAS = ["www.gstatic.com", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Arquivos do próprio site: internet primeiro, cópia se estiver sem rede
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copia = res.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((r) => r || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())))
    );
    return;
  }

  // Bibliotecas externas versionadas: cópia guardada primeiro
  const ehBiblioteca = BIBLIOTECAS.includes(url.hostname) &&
    (url.hostname !== "www.gstatic.com" || url.pathname.startsWith("/firebasejs/"));
  if (ehBiblioteca) {
    e.respondWith(
      caches.match(req).then((r) => r || fetch(req).then((res) => {
        if (res.ok || res.type === "opaque") { const copia = res.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
        return res;
      }))
    );
  }
  // Qualquer outra coisa (login, Firestore) segue direto para a internet
});
