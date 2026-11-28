/* pulse.js: seguimiento de uso para sitios sin login (Caccer, Petit Atelier y los que vengan).
   Guarda que pantallas y botones se usan, sin nombres, telefonos, correos, montos ni mensajes,
   en la tabla public.events de Supabase (ver insights.sql). La oficina (Genesis) lo lee cada mañana.

   Dos destinos, se puede usar uno o los dos:
   - Google Analytics 4 (gratis, lo lee Windsor.ai): data-ga="G-XXXXXXX". Una sola propiedad para todos los sitios
     de cgmillan1.github.io; cada evento lleva app para separarlos.
   - Supabase (tabla public.events, ver insights.sql): data-url="https://xxxx.supabase.co" data-key="ANON_KEY".
   Uso: <script src="pulse.js" data-app="caccer" data-ga="G-XXXXXXX" data-url="" data-key=""></script>
   Sin ningun destino no hace nada, asi que se puede subir antes de tenerlos.
   Para pasar a un proyecto central en el futuro (Supabase Pro) solo se cambian data-url y data-key.

   Que registra solo: page_open, view (cuando cambia el #id de la pagina, por ejemplo el auto que se ve),
   instagram_click, whatsapp_click, call_click, email_click y cualquier boton con data-track="nombre".
   Desde el codigo: window.pulse('booking_started', { step: 'event' }) (solo valores cortos tipo id). */
(function () {
  var tag = document.currentScript, D = (tag && tag.dataset) || {};
  var C = { app: D.app || 'app', url: String(D.url || '').replace(/\/+$/, ''), key: D.key || '', ga: D.ga || '' };
  var SB = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(C.url) && !!C.key;
  var GA = /^G-[A-Z0-9]{4,20}$/.test(C.ga);
  if (!SB && !GA) { window.pulse = function () {}; return; }
  if (GA) {
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) { window.gtag = function () { window.dataLayer.push(arguments); }; var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga); document.head.appendChild(s); window.gtag('js', new Date()); }
    window.gtag('config', C.ga, { app: C.app });
  }

  var SESSION = Math.random().toString(36).slice(2, 12), queue = [];
  var SAFE = /^[a-z0-9_-]{1,40}$/i;
  function lang() { return /^en/i.test(document.documentElement.lang || '') ? 'en' : 'es'; }
  function page() { return ((location.pathname.split('/').filter(Boolean).pop()) || 'index').replace(/\.html$/, '').slice(0, 80); }

  function track(event, props) {
    var clean = { app: C.app };
    Object.keys(props || {}).forEach(function (k) { var v = props[k]; if (/^[a-z_]{1,20}$/i.test(k) && typeof v === 'string' && SAFE.test(v)) clean[k] = v; });
    var name = String(event).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 60);
    if (GA && name !== 'page_open') { try { window.gtag('event', name, Object.assign({ app: C.app, lang: lang() }, clean)); } catch (e) {} }
    if (!SB) return;
    queue.push({ event: name, screen: page(), lang: lang(), session: SESSION, props: clean });
    if (queue.length >= 20) flush();
  }
  function flush() {
    if (!SB || !queue.length) return;
    var body = JSON.stringify(queue.splice(0, queue.length));
    try {
      fetch(C.url + '/rest/v1/events', { method: 'POST', keepalive: true, body: body,
        headers: { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' } })
        .catch(function () {});
    } catch (e) {}
  }
  function hashId() { var h = location.hash.slice(1); return SAFE.test(h) ? h : ''; }

  window.pulse = track;
  track('page_open', document.referrer && document.referrer.indexOf(location.host) < 0 ? { from: 'external' } : null);
  if (hashId()) track('view', { id: hashId() });
  addEventListener('hashchange', function () { if (hashId()) track('view', { id: hashId() }); });
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-track], a[href]');
    if (!el) return;
    if (el.dataset && el.dataset.track) { track(el.dataset.track, el.dataset.trackId ? { id: el.dataset.trackId } : null); return; }
    var h = el.getAttribute('href') || '', id = hashId(), p = id ? { id: id } : null;
    if (/instagram\.com/i.test(h)) track('instagram_click', p);
    else if (/wa\.me|whatsapp/i.test(h)) track('whatsapp_click', p);
    else if (/^tel:/i.test(h)) track('call_click', p);
    else if (/^mailto:/i.test(h)) track('email_click', p);
  }, true);
  setInterval(flush, 10000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('pagehide', flush);
})();
