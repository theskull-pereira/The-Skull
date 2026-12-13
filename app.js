/* The Skull · v1.1 · pantallas (Inicio y Ronda). Habla con el motor de Google por internet (doPost de v11_api.gs). */
(function () {
  'use strict';
  var CFG = window.SKULL_CONFIG || {};
  var ABST = '(abstención)';
  var TOKEN = '', S = null, TAB = 'inicio', CUR = null, SEL = '', EDIT = false;
  var GAL = [];   // fotos del álbum que se están mostrando (galería)

  /* ---------- utilidades ---------- */
  function $(id) { return document.getElementById(id); }
  function cap1(x) { x = String(x || ''); return x.charAt(0).toUpperCase() + x.slice(1); }   // 17-nov: etiquetas sueltas con inicial mayúscula
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { e.hidden = true; }, 2600); }
  function errMsg(e) { return (e && e.message ? e.message : String(e)).replace(/^(Exception|Error): /, ''); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
    return p[b.length];
  }
  /** 2E: la ganadora se resalta aunque la escritura cambie un poco («Pan» / «Pain»). */
  function igual(a, b) { a = norm(a); b = norm(b); return !!a && !!b && (a === b || (a.length > 4 && lev(a, b) <= 2)); }
  function hue(s) { var h = 0; String(s).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 360; }); return h; }

  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function fecha(ymd) { var p = String(ymd || '').split('-').map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function hoy() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function diasHasta(ymd) { var d = fecha(ymd); return d ? Math.round((d - hoy()) / 864e5) : null; }
  function fCorta(ymd) { var d = fecha(ymd); return d ? DIAS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) : ''; }
  function fLarga(ymd) { var d = fecha(ymd); return d ? DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] : ''; }

  function cover(r, lg) {
    var h = hue(r.banda || r.homenaje || '?');
    var st = '--c1:hsl(' + h + ',24%,27%);--c2:hsl(' + h + ',18%,9%)';
    var src = r.portada || (r.mbid ? 'https://coverartarchive.org/release-group/' + r.mbid + '/front-250' : '');
    var img = src ? '<img alt="" loading="lazy" src="' + esc(src) + '" onerror="this.parentNode.classList.remove(\'pic\');this.remove()">' : '';
    return '<div class="cover' + (lg ? ' lg' : '') + (src ? ' pic' : '') + '" style="' + st + '"><small>#</small><b>' + esc(r.numero || '—') + '</b>' + img +
      '<span class="nb">#' + esc(r.numero || '') + '</span></div>';
  }
  function quien(r) {
    if (r.tipo === 'cumpleaños') return '🎂 Propuesta de cumpleaños de ' + r.proponente;   // 22-nov (Chiquito): texto completo
    if (r.tipo === 'póstuma') return '✝️ Propuesta póstuma en homenaje a ' + (r.homenaje || '…');
    return r.proponente ? 'Propuesta de ' + r.proponente : '';
  }
  function origen(r) { return [r.pais, r.anio].filter(Boolean).join(' · '); }
  function waLink(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }
  function copiar(text, ta) {
    var ok = function () { toast('Copiado'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, plan);
    else plan();
    function plan() { if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Selecciona el texto y cópialo'); } } }
  }
  function cajaMensaje(text, titulo) {
    if (S && S.me && S.me.sinWhatsapp) return '';   // 9G: sin botones de WhatsApp para quien no está en el grupo
    var id = 'm' + Math.random().toString(36).slice(2, 8);
    setTimeout(function () {
      var b = $(id + 'c'), w = $(id + 'w'), ta = $(id);
      if (b) b.onclick = function () { copiar(ta.value, ta); };
      if (w) w.onclick = function () { w.href = waLink(ta.value); };   // lo que hay escrito ahora, no el texto original
    }, 0);
    return '<div class="sec"><span class="k">' + esc(titulo || 'Mensaje para WhatsApp') + '</span>' +
      '<textarea id="' + id + '" style="min-height:120px">' + esc(text) + '</textarea>' +
      '<span class="muted" style="font-size:12.5px">Puedes cambiar el texto o añadir algo tuyo antes de enviarlo.</span>' +
      '<div class="row"><button class="btn ghost" id="' + id + 'c">Copiar</button>' +
      '<a class="btn" id="' + id + 'w" target="_blank" rel="noopener" href="' + waLink(text) + '">Abrir WhatsApp</a></div></div>';
  }

  /* ---------- conexión con el motor ---------- */
  var LECTURAS = ['api_state', 'api_round', 'api_historial', 'api_playlist', 'api_delCuaderno', 'api_portadas', 'api_stats11', 'api_me', 'api_buscarBanda',
    'api_buscarDisco', 'api_discografia', 'api_edicion', 'api_miembros', 'api_ajustes', 'api_mensajes', 'api_mensaje11', 'api_log', 'api_inbox', 'api_roundEditInfo', 'api_identificarDisco'];
  var VERSION_APP = '1.2';   // 28-nov (Carlos): la versión del lanzamiento
  var LENTAS = { api_discografia: 1, api_buscarBanda: 1, api_buscarDisco: 1, api_edicion: 1, api_portadas: 1, api_propose: 1, api_postumaStart: 1, api_stats11: 1, api_identificarDisco: 1 };   // 28-nov: búsquedas en internet, pueden tardar más
  function api(fn) {
    var args = [TOKEN].concat(Array.prototype.slice.call(arguments, 1));
    if (typeof window.SKULL_DEMO === 'function') return Promise.resolve().then(function () { return window.SKULL_DEMO(fn, args); });
    if (!CFG.MOTOR) return Promise.reject(new Error('La app todavía no está conectada.'));
    var lectura = LECTURAS.indexOf(fn) >= 0;
    function pedir() {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null, corta = ctl ? setTimeout(function () { ctl.abort(); }, LENTAS[fn] ? 60000 : 30000) : 0;   // 28-nov: antes 90 s; si la conexión se queda colgada, se avisa en vez de esperar minutos
      return fetch(CFG.MOTOR, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args }), signal: ctl ? ctl.signal : undefined })
        .then(function (res) { clearTimeout(corta); return res; }, function (e) { clearTimeout(corta); throw e; })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .catch(function (e) { var x = new Error(lectura ? 'Sin conexión en este momento. Revisa el internet del teléfono e inténtalo de nuevo.' : 'La app no respondió (puede ser la conexión). Mira si quedó hecho antes de repetirlo.'); x.red = true; throw x; });
    }
    // Fallos de conexión (no errores de la app): las pantallas que solo leen se reintentan solas una vez.
    // Las acciones (votar, proponer, cerrar…) nunca se repiten solas, para que nada se mande dos veces.
    // También se reintenta una lectura cuando el motor contesta con un fallo pasajero (Discogs ocupado, Google saturado).
    var PASAJERO = /Discogs no responde|lock|bloqueo|Service .*(failed|timed out|invoked too many|unavailable)|try again|Exceeded maximum|Address unavailable/i;
    function espera() { return new Promise(function (ok) { setTimeout(ok, 1500); }); }
    // Si tarda, se avisa: la app sigue trabajando (no es que no haya conexión)
    var lento = setTimeout(function () { toast('Esto está tardando más de lo normal… un momento'); }, 7000);
    var lento2 = setTimeout(function () { toast('Sigue trabajando… no cierres la app'); }, 16000);
    var p = pedir();
    if (lectura) p = p.catch(function () { return espera().then(pedir); })
      .then(function (o) { return (!o.ok && PASAJERO.test(String(o.error || ''))) ? espera().then(pedir) : o; });
    var fin = function () { clearTimeout(lento); clearTimeout(lento2); };
    return p.then(function (o) { fin(); if (!o.ok) throw new Error(o.error || 'Algo salió mal'); return o.data; }, function (e) { fin(); throw e; });
  }
  /* Memoria en el teléfono (14-nov-2026, velocidad): lo último que se vio se guarda aquí, para pintarlo al instante
   * al abrir la app mientras llega lo nuevo. Va atado al enlace personal: si cambia, no se usa. Caduca a los 7 días. */
  function memoPon(k, v) { try { localStorage.setItem('skull_m_' + k, JSON.stringify({ t: TOKEN, at: Date.now(), v: v })); } catch (e) {} }
  function memoLee(k) {
    try { var o = JSON.parse(localStorage.getItem('skull_m_' + k) || 'null'); if (o && o.t === TOKEN && Date.now() - o.at < 6048e5) return o.v; } catch (e) {}
    return null;
  }
  function memoBorra() { try { Object.keys(localStorage).forEach(function (k) { if (/^skull_m_/.test(k)) localStorage.removeItem(k); }); } catch (e) {} }
  function leerToken() {
    var t = new URLSearchParams(location.search).get('t') || '';
    try { if (t) localStorage.setItem('skull_t', t); else t = localStorage.getItem('skull_t') || ''; } catch (e) {}
    // El ?t= se queda en la dirección a propósito: así «Añadir a pantalla de inicio» (iPhone y Android) guarda el enlace personal completo.
    // (El icono de la pantalla de inicio tiene su propio almacén, separado de Safari: sin el ?t= abriría sin enlace.)
    return t;
  }

  /* Iconos: Tabler Icons (licencia MIT, © Paweł Kuna). Trazos sencillos que toman el color del texto. */
  var ICO = {"books":["M5 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14","M9 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14","M5 8h4","M9 16h4","M13.803 4.56l2.184 -.53c.562 -.135 1.133 .19 1.282 .732l3.695 13.418a1.02 1.02 0 0 1 -.634 1.219l-.133 .041l-2.184 .53c-.562 .135 -1.133 -.19 -1.282 -.732l-3.695 -13.418a1.02 1.02 0 0 1 .634 -1.219l.133 -.041","M14 9l4 -1","M16 16l3.923 -.98"],"cake":["M3 20h18v-8a3 3 0 0 0 -3 -3h-12a3 3 0 0 0 -3 3v8","M3 14.803c.312 .135 .654 .204 1 .197a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1c.35 .007 .692 -.062 1 -.197","M12 4l1.465 1.638a2 2 0 1 1 -3.015 .099l1.55 -1.737"],"chart_bar":["M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6","M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10","M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14","M4 20h14"],"crown":["M12 6l4 6l5 -4l-2 10h-14l-2 -10l5 4l4 -6"],"flame":["M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235"],"skull":["M12 4c4.418 0 8 3.358 8 7.5c0 1.901 -.755 3.637 -2 4.96l0 2.54a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-2.54c-1.245 -1.322 -2 -3.058 -2 -4.96c0 -4.142 3.582 -7.5 8 -7.5","M10 17v3","M14 17v3","M8 11a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M14 11a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"],"trophy":["M8 21l8 0","M12 17l0 4","M7 4l10 0","M17 4v8a5 5 0 0 1 -10 0v-8","M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0","M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"],"user":["M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0","M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"],"vinyl":["M16 3.937a9 9 0 1 0 5 8.063","M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M19 4a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M20 4l-3.5 10l-2.5 2"]};
  function ico(n, cls) { var p = ICO[n] || []; return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p.map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>'; }
  /* ---------- arranque y pestañas ---------- */
  function tabs() {
    var t = [['inicio', 'Inicio'], ['historial', 'Historial'], ['numeros', 'Números'], ['yo', 'Yo']];
    if (S.me.esAdmin) t.push(['panel', 'Panel']);   // 6F: barra de 5 para los admins
    var n = $('tabs'); n.style.setProperty('--n', t.length);
    n.innerHTML = t.map(function (x) { return '<button data-tab="' + x[0] + '"' + (x[0] === TAB ? ' class="on"' : '') + '>' + ico({ inicio: 'skull', historial: 'vinyl', numeros: 'chart_bar', yo: 'user', panel: 'crown' }[x[0]]) + '<i></i>' + x[1] + '</button>'; }).join('');
    n.hidden = false;
    n.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () { if (b.getAttribute('data-tab') !== TAB) PREV_TABS.push(TAB); TAB = b.getAttribute('data-tab'); n.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); render(); };
    });
  }
  // 22-nov (backlog 26): la zona horaria del teléfono se guarda una vez, para que cada uno vea las horas en la suya
  var ZONA_ENVIADA = false;
  function zonaTel() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function mandarZona(st) {
    if (ZONA_ENVIADA || !st || !st.me || st.me.zona) return;
    var z = zonaTel(); if (!/^[A-Za-z]+\/[A-Za-z_\/+-]+$/.test(z)) return;
    ZONA_ENVIADA = true; api('api_zona', z).catch(function () {});
  }
  /** «sáb 28 nov · 7:04 p. m.» en la hora del teléfono de quien mira */
  function horaLocal(ts) {
    var d = ts ? new Date(ts) : null; if (!d || isNaN(d)) return '';
    try { return d.toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  /** 28-nov: al llegar novedades, Inicio se vuelve a pintar sin saltar arriba y sin cerrar lo que estaba abierto (Los Skulls, Créditos…). */
  function repintarEnSitio() {
    var y = window.scrollY || 0, abiertos = [];
    document.querySelectorAll('#view details').forEach(function (d, i) { if (d.open) abiertos.push(i); });
    render();
    var ds = document.querySelectorAll('#view details'); abiertos.forEach(function (i) { if (ds[i]) ds[i].open = true; });
    window.scrollTo(0, y);
  }
  function cargar(silencioso) {
    if (!TOKEN) { $('view').innerHTML = sinEnlace(); return Promise.resolve(); }
    var deMemoria = false;
    if (!S) { var m = memoLee('estado'); if (m && m.me) { S = m; deMemoria = true; tabs(); render(); } }   // al instante, con lo último guardado
    ULT_REFRESCO = Date.now(); CARGANDO++;   // 17-nov: la carga cuenta como refresco, y mientras va no se pide otra (antes se pedían 2 a 4 a la vez al abrir)
    var fin = function () { CARGANDO = Math.max(0, CARGANDO - 1); };
    return api('api_state').then(function (st) {
      var igual = deMemoria && JSON.stringify(st) === JSON.stringify(S);
      S = st; memoPon('estado', st);
      mandarZona(st);
      if (igual) return;
      if (deMemoria) { tabs(); if (TAB === 'inicio' && $('sheet').hidden) repintarEnSitio(); return; }
      if (!silencioso || !$('tabs').innerHTML) tabs(); if (!silencioso) render(); else if (TAB === 'inicio') repintarEnSitio();
    }).catch(function (e) {
      if (silencioso) return;
      if (deMemoria && e && e.red) { toast('Sin conexión: Ves lo último que se guardó'); return; }
      if (deMemoria) { S = null; memoBorra(); $('tabs').hidden = true; }
      if (e && e.red) {   // fallo de conexión: no es problema del enlace
        $('view').innerHTML = '<div class="hero"></div><div class="err">' + esc(errMsg(e)) + '</div><button class="btn" id="reint">Reintentar</button>';
        $('reint').onclick = function () { $('view').innerHTML = '<div class="hero"></div><div class="spin"></div>'; cargar(); };
        return;
      }
      $('view').innerHTML = '<div style="height:20px"></div><div class="err">' + esc(errMsg(e)) + '</div>' + sinEnlace();
    }).then(fin, function (e) { fin(); throw e; });
  }
  /* Puesta al día sola (14-nov): el teléfono guarda la app unos 10 minutos (o más, en el icono de la pantalla de inicio).
   * La app mira si hay una versión más nueva publicada y, si la hay, se recarga sola con ella. */
  var VER = (function () { var s = document.querySelector('script[src*="app.js"]'); return Number(((s && s.getAttribute('src')) || '').replace(/^.*[?&]v=(\d+).*$/, '$1')) || 0; })();
  function mirarVersion() {
    if (!VER || typeof window.SKULL_DEMO === 'function' || typeof fetch !== 'function') return;
    fetch('index.html?nc=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
      var n = Number((/app\.js\?v=(\d+)/.exec(html) || [])[1]) || 0;
      if (n <= VER) return;
      var ya = ''; try { ya = sessionStorage.getItem('skull_upd') || ''; } catch (e) {}
      if (ya === String(n)) return;                                   // ya se intentó con esta versión: no se insiste
      var a = document.activeElement, escribiendo = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
      if (escribiendo || !$('sheet').hidden) return;                  // no se interrumpe a quien está votando, proponiendo o escribiendo
      try { sessionStorage.setItem('skull_upd', String(n)); } catch (e) {}
      toast('Actualizando la app…');
      setTimeout(function () { location.replace(location.pathname + '?' + (TOKEN ? 't=' + encodeURIComponent(TOKEN) + '&' : '') + 'v=' + n); }, 600);
    }).catch(function () {});
  }
  setTimeout(mirarVersion, 4000);
  setInterval(function () { if (!document.hidden) mirarVersion(); }, 300000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(mirarVersion, 1500); });
  /* Que lo que hace otro (cerrar, cancelar, votar) se vea sin tener que cerrar la app (14-nov):
   * se vuelve a pedir el estado al volver a la app y cada 2 minutos mientras está a la vista. */
  var ULT_REFRESCO = 0, CARGANDO = 0;   // CARGANDO: peticiones de estado en vuelo
  function refrescar() {
    if (!TOKEN || !S || document.hidden || CARGANDO || Date.now() - ULT_REFRESCO < 20000) return;
    ULT_REFRESCO = Date.now();
    cargar(true);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refrescar(); });
  window.addEventListener('focus', refrescar);
  window.addEventListener('pageshow', refrescar);
  setInterval(refrescar, 120000);
  function sinEnlace() {
    setTimeout(enlazarPegado, 0);
    return '<div class="hero"></div><div class="note"><b>Esta app se abre con tu enlace personal.</b><br>Búscalo en el mensaje privado que te mandó Chiquito por WhatsApp y ábrelo desde ahí. Si lo perdiste, pídele uno nuevo.' +
      '<div style="margin-top:12px"><b>¿Ya tienes el enlace?</b> Cópialo del mensaje y pégalo aquí:</div>' +
      '<div class="row" style="flex-wrap:nowrap;margin-top:6px"><input type="text" id="pegaEnlace" placeholder="https://…?t=…" style="flex:1" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<button class="btn small" id="usaEnlace">Entrar</button></div><div class="muted" id="pegaMsg" style="margin-top:6px;font-size:13px"></div></div>';
  }
  /* Enlace pegado a mano (cuando la app se abre sin ?t=, por ejemplo desde el icono de la pantalla de inicio). */
  function enlazarPegado() {
    var b = $('usaEnlace'), i = $('pegaEnlace'); if (!b || !i) return;
    function usar() {
      var txt = (i.value || '').trim(), m = txt.match(/[?&#]t=([A-Za-z0-9_-]+)/) || (/^[A-Za-z0-9_-]{8,}$/.test(txt) ? [0, txt] : null);
      if (!m) { $('pegaMsg').textContent = 'Eso no parece un enlace de The Skull. Pega el enlace completo del mensaje de Chiquito.'; return; }
      try { localStorage.setItem('skull_t', m[1]); } catch (e) {}
      location.replace(location.pathname + '?t=' + m[1]);
    }
    b.onclick = usar; i.onkeydown = function (e) { if (e.key === 'Enter') usar(); };
  }
  function render() {
    if (!S) return;
    document.body.setAttribute('data-tab', TAB);   // 21-nov: cada pantalla con su imagen (nuevo aspecto)
    var v = $('view');
    if (TAB === 'inicio') { v.innerHTML = vistaInicio(); enlazarInicio(); }
    else if (TAB === 'historial') { v.onclick = null; cargarHist(); }
    else if (TAB === 'numeros') vistaNumeros();
    else if (TAB === 'yo') vistaYo();
    else if (TAB === 'panel' && S.me.esAdmin) vistaPanel();
    else v.innerHTML = '<div class="hero"></div><div class="soon"><h2>' + esc({ historial: 'Historial', numeros: 'Números', yo: 'Yo', panel: 'Panel' }[TAB]) + '</h2><p>Esta pantalla llega en la próxima entrega.</p></div>';
    window.scrollTo(0, 0);
  }

  /* ---------- Inicio ---------- */
  function estadoChip(r) {
    if (r.estado === 'whatsapp' && !(r.canciones >= 2)) return '<span class="chip grey">WhatsApp</span>';
    if (r.estado === 'desempate') return '<span class="chip gold">Empate</span>';
    if (r.miVoto === ABST) return '<span class="chip grey">Te abstuviste</span>';
    if (r.miVoto) return '<span class="chip done">Votaste</span>';
    return '<span class="chip go">Votar</span>';
  }
  function limite(r) {   // 14-nov (Carlos): ya no hay fecha límite; no se muestra ninguna fecha de cierre
    if (r.estado === 'whatsapp') return '<span class="lim">' + (r.canciones >= 2 ? 'Se vota en el chat y aquí' : 'Se está votando en el chat') + '</span>';
    return '';
  }
  function tarjeta(r) {
    if (r.estado === 'eligiendo_disco') {   // 13-dic (backlog 84): póstuma con varios álbumes: primero se vota el álbum
      return '<button class="card' + (!r.miVoto ? ' mine' : '') + '" data-r="' + esc(r.id) + '">' + cover(r) + '<div class="ci">' +
        '<span class="t1">Póstuma · Homenaje a ' + esc(r.homenaje) + '</span><span class="m">Primero se elige el álbum</span>' +
        '<span class="m">' + r.votaron + ' ya eligieron álbum</span></div>' + (r.miVoto ? '<span class="chip done">Votaste</span>' : '<span class="chip go">Elegir álbum</span>') + '</button>';
    }
    var pct = r.total ? Math.round(r.votaron * 100 / r.total) : 0;
    var h = '<button class="card' + (!r.miVoto && r.estado === 'abierta' ? ' mine' : '') + '" data-r="' + esc(r.id) + '">' + cover(r) + '<div class="ci">' +
      '<span class="t1">' + esc(r.banda) + ' · ' + esc(r.disco) + '</span>' +
      '<span class="m">' + esc([origen(r), quien(r)].filter(Boolean).join(' · ')) + '</span>' +   // 22-nov (Chiquito): primero país y año, después de quién es
      '<div class="meter' + (pct >= 70 ? ' ok' : '') + '"><i style="width:' + pct + '%"></i></div>' +
      '<span class="m">' + r.votaron + ' de ' + r.total + ' votaron</span>' + limite(r);
    var nf = r.faltan ? r.faltan.length : (r.total - r.votaron);
    if (nf > 0 && r.estado !== 'desempate') h += '<span class="faltan">Faltan ' + nf + (S.me.esAdmin && r.faltan && r.faltan.length ? ': <b>' + esc(r.faltan.join(', ')) + '</b>' : '') + '</span>';
    if (S.me.esAdmin && (r.todosVotaron || r.listaParaCerrar)) h += '<span class="lim" style="color:var(--gold)">' + (r.todosVotaron ? 'Todos votaron · ¿cerrar?' : 'Lista para cerrar') + '</span>';
    return h + '</div>' + estadoChip(r) + '</button>';
  }
  function vistaInicio() {
    var h = '<div class="hero"><span class="who">' + esc(S.me.nombre) + '</span></div>';
    var pendientes = S.abiertas.filter(function (r) { return (r.estado === 'abierta' || r.estado === 'eligiendo_disco' || (r.estado === 'whatsapp' && r.canciones >= 2)) && !r.miVoto; }).length;   // las mismas que muestran «Votar»
    h += '<div class="hello">Hola, ' + esc(S.me.nombre) + '<span>' +
      (pendientes ? (pendientes === 1 ? 'Tienes una propuesta por votar.' : 'Tienes ' + pendientes + ' propuestas por votar.') : (S.abiertas.length ? 'Estás al día con tus votos. 🤘' : 'No hay nada votándose ahora mismo.')) + '</span></div>';
    S.desempates.forEach(function (r) {
      h += '<div class="warn"><span><b>Empate en la #' + esc(r.numero) + ' ' + esc(r.banda) + '.</b> ' + esc(r.desempate) + '</span>' +
        '<button class="btn small" data-r="' + esc(r.id) + '">Elegir la ganadora</button></div>';
    });
    // Tarjeta de turno (14-nov): quien tiene que proponer lo ve enseguida, y los demás saben a quién le toca
    var sig = S.siguiente || '', llenas = S.huecos && S.huecos.normalSlot === false;
    if (S.puedo.normal) {
      h += '<div class="turno mio"><span class="t1">💀 ¡Te toca proponer, ' + esc(S.me.nombre) + '!</span>' +
        '<span class="t2">Elige una banda y un álbum para que el grupo lo vote.</span><button class="btn" data-prop="normal">Proponer un álbum</button></div>';
    } else if (sig) {
      h += '<div class="turno"><span class="t1">Ahora le toca proponer a ' + esc(sig) + '</span>' +
        '<span class="t2">' + (llenas ? 'Ya hay el máximo de propuestas abiertas, así que ' + esc(sig) + ' podrá proponer cuando se cierre una.' : 'Cuando lo haga, aparecerá aquí para que votes.') + '</span>' +
        (S.me.esAdmin && S.puedo.porOtro ? (llenas ? '<span class="t2 adm">Como admin puedes proponer igual, sin esperar.</span>' : '') +
          '<button class="btn ghost adm-b" data-elegir="1">' + ICO_ADMIN + 'Proponer como admin</button><span class="t2 mini">Turno de ' + esc(sig) + ' · cumpleaños · póstuma · extra</span>' : '') + '</div>';   // 13-dic (backlog 81): una sola entrada para todas las propuestas del admin
    }
    if (S.puedo.cumple) h += '<div class="turno cumple"><span class="t1">🎂 Tienes una propuesta de cumpleaños</span><span class="t2">Va aparte del turno normal: Elige tu álbum cuando quieras.</span>' +
      '<button class="btn goldb" data-prop="cumpleaños">Hacer mi propuesta de cumpleaños</button></div>';
    if (S.puedo.extra) h += '<button class="btn ghost" data-prop="extra">Pedir un turno extra</button>';

    var abiertas = S.abiertas.filter(function (r) { return r.estado !== 'desempate'; });
    abiertas.sort(function (a, b) { return (parseInt(a.numero, 10) || 1e9) - (parseInt(b.numero, 10) || 1e9); });   // 13-dic: sin número (no debería pasar) va al final, nunca arriba   // 5-dic (Chiquito): el mismo orden que el Panel, la más antigua arriba
    if (abiertas.length) {
      h += '<span class="k sec-t">' + ico('flame') + 'Votando ahora' + cnt(abiertas.length) + '</span>';
      abiertas.forEach(function (r) { h += tarjeta(r); });
    } else if (S.ultima) {   // 1C
      var u = S.ultima;
      h += '<span class="k sec-t">Lo último que se cerró</span><button class="last" data-r="' + esc(u.id) + '">' + (u.portada ? '<img class="lastimg" alt="" src="' + esc(u.portada) + '" onerror="this.remove()">' : '') +
        '<span class="m muted" style="font-size:13px"><span class="num">#' + esc(u.numero) + '</span> · ' + esc(u.banda) + ' – ' + esc(u.disco) + '</span>' +
        '<span class="win">' + esc(u.ganadora) + '</span><span class="muted" style="font-size:13px">' + esc([quien(u), origen(u)].filter(Boolean).join(' · ')) + '</span></button>';
    }
    // 1D: sin «Abiertas: N normales…» (eso va al Panel)
    if (S.colaCumples.length) h += '<div class="note"><dl class="facts"><dt>' + ico('cake') + 'Cola de cumpleaños</dt><dd>' + esc(S.colaCumples.join(', ')) + '</dd></dl>' +
      (S.me.esAdmin && S.puedo.porOtro ? '<p class="why">Como admin puedes hacerla en su nombre: <button class="linkb" data-elegir="cumple">Proponer como admin › Cumpleaños</button></p>' : '') +   // 25-nov (Chiquito); 13-dic: desde el elegidor
      '</div>';
    if (abiertas.length && S.ultima) {
      var w = S.ultima;
      h += '<button class="note" data-r="' + esc(w.id) + '" style="text-align:left;cursor:pointer;border-style:solid">' + ico('trophy') + 'Lo último que se cerró: <span class="num">#' + esc(w.numero) + '</span> ' + esc(w.banda) +
        ' → <b style="color:var(--gold)">' + esc(w.ganadora) + '</b></button>';
    }
    if (S.playlists && (S.playlists.spotify || S.playlists.youtube)) h += '<div class="plb"><div class="plb-t">🎧 ¡Escucha la playlist!</div><div class="plb-s">Todas las ganadoras de The Skull, en una sola lista</div><div class="row">' +
      (S.playlists.spotify ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(S.playlists.spotify) + '"><span class="ic">♫</span>Spotify</a>' : '') +
      (S.playlists.youtube ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(S.playlists.youtube) + '"><span class="ic">▶</span>YouTube</a>' : '') + '</div></div>';
    h += '<div class="cuentos-t"><img src="img/cuentos_titulo.jpg" alt="Cuentos del Cuaderno" onerror="this.outerHTML=\'<span>Cuentos del Cuaderno</span>\'"></div><div id="dc"><div class="cuaderno"><span class="muted">Abriendo el cuaderno…</span></div></div>';   // 1E
    var conFotos = S.abiertas.some(function (r) { return r.portada; }) || (S.ultima && S.ultima.portada);
    if (conFotos) h += '<a class="dgs" style="align-self:center" target="_blank" rel="noopener" href="https://www.discogs.com">Portadas: Data provided by Discogs.</a>';   // condición de Discogs
    h += losSkulls() + creditos() + '<p class="foot">' + esc(S.grupo || 'The Skull') + ' · v' + VERSION_APP + (VER && S.me && S.me.esAdmin ? ' · ' + VER : '') + '</p>';   // 28-nov (Carlos): v1.2 para todos; el número de publicación solo lo ven los admins   // 22-nov (Carlos): «Créditos» al final de Inicio, con lo de Milena dentro
    return h;
  }
  function enlazarInicio() {
    var v = $('view');
    v.onclick = function (e) {
      var t = e.target.closest('[data-r]'); if (t) { abrirRonda(t.getAttribute('data-r')); return; }
      var hq = e.target.closest('[data-hq]');   // 25-nov: «En memoria» → búsqueda en el Historial (sus propuestas y su homenaje)
      if (hq) {
        H.playlist = false; H.filtro = ''; H.valor = ''; H.q = hq.getAttribute('data-hq'); TAB = 'historial';
        $('tabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === 'historial'); });
        render(); window.scrollTo(0, 0); return;
      }
      var hm = e.target.closest('[data-hm]');   // 25-nov: «Los Skulls» → su Historial con su ficha arriba
      if (hm) {
        H.playlist = false; H.q = ''; H.filtro = 'miembro'; H.valor = hm.getAttribute('data-hm'); TAB = 'historial';
        $('tabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === 'historial'); });
        render(); window.scrollTo(0, 0); return;
      }
      var el = e.target.closest('[data-elegir]'); if (el) { abrirElegirPropuesta(el.getAttribute('data-elegir')); return; }
      var p = e.target.closest('[data-prop]'); if (p) abrirProponer(p.getAttribute('data-prop'), p.getAttribute('data-por') || '');
    };
    delCuaderno();
  }
  /** 21-nov (Chiquito): Metal Archives directo al disco (búsqueda por banda y título); sin disco, la banda. */
  function maEnlace(r) {
    if (!r.disco) return 'https://www.metal-archives.com/search?searchString=' + encodeURIComponent(r.banda) + '&type=band_name';
    return 'https://www.metal-archives.com/search/advanced/searching/albums?bandName=' + encodeURIComponent(r.banda) + '&releaseTitle=' + encodeURIComponent(r.disco);
  }
  /** 21-nov: YouTube dentro de la app (en el iPhone, el enlace abría YouTube y no había forma de volver). '' si no se puede incrustar. */
  function ytEmbed(u) {
    var x; try { x = new URL(u); } catch (e) { return ''; }
    var h = x.hostname.replace(/^(www|m|music)\./, '');
    if (h !== 'youtube.com' && h !== 'youtu.be') return '';
    var list = x.searchParams.get('list') || '', v = x.searchParams.get('v') || (h === 'youtu.be' ? x.pathname.slice(1) : '');
    if (/^\/shorts\//.test(x.pathname)) v = x.pathname.split('/')[2] || '';
    var p = 'playsinline=1&rel=0&modestbranding=1';
    if (v) return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v) + '?' + p + (list ? '&list=' + encodeURIComponent(list) : '');
    if (list) return 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(list) + '&' + p;
    return '';
  }
  function abrirYoutube(url, emb) {
    var o = document.getElementById('ytov');
    if (!o) { o = document.createElement('div'); o.id = 'ytov'; o.className = 'ytov'; document.body.appendChild(o); }
    o.innerHTML = '<div class="ytbar"><button type="button" class="back" id="ytx">‹ Volver a The Skull</button><a class="ytout" target="_blank" rel="noopener" href="' + esc(url) + '">Abrir en YouTube ›</a></div>' +
      '<div class="ytfr"><iframe src="' + esc(emb) + '" title="YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
      '<p class="muted ytnota">Si el video no se puede ver aquí, toca «Abrir en YouTube».</p>';
    o.hidden = false; document.documentElement.style.overflow = 'hidden';
    document.getElementById('ytx').onclick = function () { o.hidden = true; o.innerHTML = ''; document.documentElement.style.overflow = ''; };
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.classList.contains('ytout')) return;
    var emb = ytEmbed(a.getAttribute('href')); if (!emb) return;
    e.preventDefault(); e.stopPropagation(); abrirYoutube(a.getAttribute('href'), emb);
  }, true);
  /** 21-nov (Carlos): parches de chaleco metalero para los títulos y las categorías de Números. */
  var PARCHES = { 'el que llega cuando ya se fueron todos': 'tardios', 'el apagaluces': 'apagaluces', 'la tortuga': 'tortuga', 'el oraculo': 'oraculo', 'ojo de ganador': 'oraculo',
    'el lobo solitario': 'lobo', 'lobo solitario': 'lobo', 'el fiel': 'fiel', 'participacion': 'fiel', 'el profeta': 'profeta', 'el que une': 'une',
    'el arqueologo': 'arqueologo', 'el moderno': 'moderno', 'el explorador': 'explorador', 'el vidente': 'vidente',
    'racha': 'racha', 'almas gemelas': 'almas', 'polos opuestos': 'opuestos',
    'las calaveras': 'calavera', 'la reina del ruido': 'reina', 'la bruja': 'bruja', 'la rebelde': 'rebelde', 'la madrugadora': 'madrugadora' };   // 2-dic (Carlos): «Las Calaveras»   // 28-nov (Carlos): Racha y Afinidad también con parche
  function parche(titulo, cls) {
    var k = String(titulo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(), f = PARCHES[k];
    return f ? '<img class="parche ' + (cls || '') + '" src="img/parches/parche_' + f + '.webp" alt="" loading="lazy">' : '';
  }
  /** 22-nov (Carlos): «El chaleco» de cada uno en Yo: el parche de su título, el de «El Vidente» y uno por cada
   *  categoría de Números en la que está entre los 3 primeros. */
  var PARCHES_RANK = [['rankings', 'participacion', 'fiel', 'Participación'], ['rankings', 'ojo', 'oraculo', 'Ojo de ganador'], ['rankings', 'lobo', 'lobo', 'Lobo solitario'], ['rankings', 'racha', 'racha', 'Racha'],
    ['rankings', 'tardios', 'tardios', 'El que llega tarde'], ['rankings', 'apaga', 'apagaluces', 'El apagaluces'], ['rankings', 'tortuga', 'tortuga', 'La tortuga'],
    ['proponentes', 'profeta', 'profeta', 'El profeta'], ['proponentes', 'une', 'une', 'El que une'], ['proponentes', 'explorador', 'explorador', 'El explorador'],
    ['proponentes', 'arqueologo', 'arqueologo', 'El arqueólogo'], ['proponentes', 'moderno', 'moderno', 'El moderno']];
  function parchesDe(nombre, p, st) {
    var out = [], ya = {}, k = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var pon = function (f, et) { if (f && !ya[f]) { ya[f] = 1; out.push({ f: f, t: et }); } };
    if (p && p.especial) pon(PARCHES[k(p.especial.titulo)], p.especial.titulo);
    if (p && p.titulo) pon(PARCHES[k(p.titulo.titulo)], p.titulo.titulo);
    var calv = st && st.calaveras ? (st.calaveras.miembros || []).filter(function (x) { return k(x.nombre) === k(nombre); })[0] : null;   // 2-dic: «Las Calaveras»
    if (calv) { pon('calavera', 'Las Calaveras'); if (calv.titulo) pon(PARCHES[k(calv.titulo.titulo)], calv.titulo.titulo); }
    if (st) PARCHES_RANK.forEach(function (x) {
      var l = ((st[x[0]] || {})[x[1]] || []).slice(0, 3);
      l.forEach(function (y, i) { if (k(y.nombre) === k(nombre)) pon(x[2], x[3] + ' · ' + (i + 1) + 'º'); });
    });
    return out;
  }
  function chaleco(nombre, lista) {
    var giro = [-7, 5, -3, 8, -6, 3, -8, 6, -4, 7, -5, 4];
    return '<div class="hero chaleco"><span class="who">' + esc(nombre) + '</span><div class="ch-in"><div class="ch-t">El chaleco de <b>' + esc(nombre) + '</b></div>' +
      (lista.length ? '<div class="ch-p">' + lista.map(function (x, i) { return '<span class="chp"><img class="parche" src="img/parches/parche_' + x.f + '.webp" alt="" style="transform:rotate(' + giro[i % giro.length] + 'deg)"><small>' + esc(x.t) + '</small></span>'; }).join('') + '</div>' +
        '<div class="ch-n">' + lista.length + (lista.length === 1 ? ' parche' : ' parches') + ' · se ganan en Números</div>'
        : '<div class="ch-n">Todavía sin parches: Se ganan quedando entre los 3 primeros de una categoría de Números.</div>') + '</div></div>';
  }
  function romano(n) {
    n = parseInt(n, 10); if (!(n > 0 && n < 4000)) return String(n || '');
    var v = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1], s = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'], o = '';
    for (var i = 0; i < v.length; i++) while (n >= v[i]) { o += s[i]; n -= v[i]; }
    return o;
  }
  /* «Cuentos del Cuaderno» (14-nov): una propuesta antigua al azar. Tocar la tarjeta abre el disco; el botón rojo saca otra. */
  function delCuaderno() {
    var b0 = $('dcOtra'); if (b0) { b0.disabled = true; b0.textContent = '🩸 Desenterrando…'; }
    api('api_delCuaderno').then(function (r) {
      var box = $('dc'); if (!box || !r) return;
      box.innerHTML = '<div class="cuaderno" data-r="' + esc(r.id) + '">' +
        (r.portada ? '<img class="cimg" alt="" src="' + esc(r.portada) + '" onerror="this.remove()">' : '') +
        '<div class="k">#' + esc(r.numero) + (r.rotacion ? ' · Ronda ' + esc(romano(r.rotacion)) : '') + '</div>' +
        '<div class="hand">' + esc(r.banda) + ' – ' + esc(r.disco) + (r.anio ? ' <span class="muted" style="font-family:var(--f-body);font-size:14px">(' + esc(r.anio) + ')</span>' : '') + '</div>' +
        '<div class="w">⇒ ' + esc(r.ganadora) + '</div><div class="muted" style="font-size:13px">' + esc(quien(r)) + '</div>' +
        '<div class="cabrir">Abrir este álbum ›</div></div>' +
        '<button class="btn again" id="dcOtra">🩸 Desenterrar otra</button>';
      $('dcOtra').onclick = function (e) { e.stopPropagation(); delCuaderno(); };
    }).catch(function () { var box = $('dc'); if (box) box.innerHTML = ''; });
  }

  /* ---------- Ronda: votar y resultado ---------- */
  /* 28-nov (Carlos): la barra de abajo a veces quedaba flotando en el iPhone (después del teclado o al cambiar el alto de la página).
   * Se la obliga a volver a su sitio cuando cambia el tamaño visible, al cerrar el teclado y al volver a la app. */
  function barraEnSitio() {
    var n = $('tabs'); if (!n || n.hidden) return;
    n.style.bottom = '1px'; void n.offsetHeight; n.style.bottom = '';
  }
  var BARRA_T = 0;
  function barraLuego(ms) { clearTimeout(BARRA_T); BARRA_T = setTimeout(barraEnSitio, ms || 120); }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', function () { barraLuego(); }); window.visualViewport.addEventListener('scroll', function () { barraLuego(250); }); }
  document.addEventListener('focusout', function () { barraLuego(350); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) barraLuego(200); });
  window.addEventListener('pageshow', function () { barraLuego(200); });
  window.addEventListener('orientationchange', function () { barraLuego(400); });

  /* 28-nov (Carlos): deslizar desde el borde izquierdo hacia la derecha = volver (como «atrás» en el iPhone).
   * Solo en la app puesta en la pantalla de inicio: en Safari ese gesto ya es «atrás» del navegador. */
  var PREV_TABS = [];
  function enPantallaInicio() { try { return !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)); } catch (e) { return false; } }
  function atras() {
    var lb = document.querySelector('.lightbox'); if (lb) { var x = lb.querySelector('.x'); if (x) x.click(); else lb.remove(); return; }
    var yt = document.getElementById('ytov'); if (yt && !yt.hidden) { var yx = document.getElementById('ytx'); if (yx) yx.click(); return; }
    if (!$('sheet').hidden) { var b = $('back'); if (b) b.click(); else cerrarHoja(); return; }
    var t = PREV_TABS.pop(); if (!t || t === TAB) return;
    TAB = t; var n = $('tabs'); if (n) n.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === TAB); }); render();
  }
  var SW = null;
  document.addEventListener('touchstart', function (e) {
    SW = null; if (!enPantallaInicio() || !e.touches || e.touches.length !== 1) return;
    var t = e.touches[0]; if (t.clientX <= 28) SW = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!SW || !e.touches || !e.touches.length) return;
    var t = e.touches[0], dx = t.clientX - SW.x, dy = Math.abs(t.clientY - SW.y);
    if (dy > 60) { SW = null; return; }
    if (dx > 70) { SW = null; atras(); }
  }, { passive: true });
  document.addEventListener('touchend', function () { SW = null; }, { passive: true });

  function abrirHoja(html) { $('sheetIn').onclick = null; $('sheetIn').innerHTML = html; $('sheet').hidden = false; $('sheet').scrollTop = 0; document.body.style.overflow = 'hidden'; }
  function cerrarHoja() { $('sheet').hidden = true; document.body.style.overflow = ''; }
  function topHoja(r) { return '<div class="top"><button class="back" id="back">‹ Volver</button><span class="k" style="margin-left:auto">' + (r && r.rotacion ? 'Ronda ' + esc(romano(r.rotacion)) : '') + '</span></div>'; }
  var RMEM = {};   // rondas ya vistas en esta visita
  var RONDA_SEQ = 0;   // 28-nov: si llega la respuesta de una propuesta vieja (o ya se cerró la hoja), no se abre sola
  function abrirRonda(id) {
    var seqR = ++RONDA_SEQ;
    var prev = RMEM[id] || null;
    if (prev) { CUR = prev; EDIT = false; SEL = prev.miVoto && prev.miVoto !== ABST ? prev.miVoto : ''; dibujarRonda(); }
    else { abrirHoja(topHoja() + '<div class="spin"></div>'); $('back').onclick = cerrarHoja; }
    var sel0 = SEL;
    api('api_round', id).then(function (r) {
      RMEM[id] = r;
      if (seqR !== RONDA_SEQ || $('sheet').hidden) return;
      if (prev) {   // ya está en pantalla: solo se repinta si cambió algo y la persona no ha empezado a votar o escribir
        if ($('sheet').hidden || !CUR || CUR.id !== id || JSON.stringify(r) === JSON.stringify(prev)) return;
        if (EDIT || SEL !== sel0 || (($('com') || {}).value || '') !== (prev.miComentario || '')) return;
      }
      CUR = r; EDIT = false; SEL = r.miVoto && r.miVoto !== ABST ? r.miVoto : ''; dibujarRonda();
    }).catch(function (e) { if (prev || seqR !== RONDA_SEQ || $('sheet').hidden) return; abrirHoja(topHoja() + '<div class="err">' + esc(errMsg(e)) + '</div>'); $('back').onclick = cerrarHoja; });
  }
  /* 13-dic (backlog 84): votación del álbum de una póstuma con varios candidatos. Los miembros eligen; los votos de cada
   * álbum solo los ven los admins hasta que se cierra (regla de Chiquito). Al cerrar, gana el más votado y se vota la canción. */
  function dibujarVotoDisco() {
    var r = CUR, cand = r.candidatos || [], adm = !!r.esAdmin;
    var h = topHoja(r) + '<div class="rhead">' + cover(r, true) + '<div class="ci"><span class="b">✝️ Propuesta póstuma</span>' +
      '<span class="t">Homenaje a ' + esc(r.homenaje) + '</span><span class="tag postuma">Decisión colectiva</span></div></div>' +
      '<div class="note"><b>Primero elegimos el álbum.</b> Vota el que quieres escuchar. Cuando Chiquito cierre esta votación, gana el álbum con más votos y se vota la canción como siempre.</div>' +
      '<span class="k sec-t">Álbumes candidatos' + cnt(cand.length) + '</span><div class="list pd-list">' +
      cand.map(function (k) {
        var mio = String(r.miVoto) === String(k.opcion);
        return '<div class="pd' + (mio ? ' on' : '') + '"><div class="pd-a"><b>' + esc(k.disco) + '</b><span>' + esc([k.banda, k.anio].filter(Boolean).join(' · ')) + '</span>' +
          (adm ? '<span class="pd-v">' + k.votos + (k.votos === 1 ? ' voto' : ' votos') + (k.quienes && k.quienes.length ? ': ' + esc(k.quienes.join(', ')) : '') + '</span>' : '') + '</div>' +
          (mio ? '<span class="chip done">Tu voto</span>' : '<button class="btn small' + (r.miVoto ? ' ghost' : '') + '" data-vd="' + esc(k.opcion) + '">' + (r.miVoto ? 'Cambiar a este' : 'Votar este álbum') + '</button>') + '</div>';
      }).join('') + '</div>';
    if (adm) h += '<div class="acts" style="margin-top:14px"><button class="btn" id="pdCerrar">Cerrar la votación del álbum</button><div id="pdEmp"></div>' +
      '<button type="button" class="btn ghost adm-ed" id="admEd">✏️ Editar o cancelar esta propuesta (admins)</button></div>';
    abrirHoja(h); $('back').onclick = cerrarHoja;
    var listo = function (x) { RMEM = {}; hojaMensajes('Álbum elegido', [['Para el grupo', x && x.mensaje]]); };
    $('sheetIn').querySelectorAll('[data-vd]').forEach(function (b) { b.onclick = function () {
      ocupado(b, 'Votando…');
      api('api_voteDisc', r.id, b.getAttribute('data-vd')).then(function (nr) { CUR = nr; RMEM[r.id] = nr; dibujarVotoDisco(); toast('Voto guardado'); cargar(true); })
        .catch(function (e) { toast(errMsg(e)); libre(b); });
    }; });
    if (adm) {
      $('admEd').onclick = function () { editarRonda(r.id); };
      $('pdCerrar').onclick = function () { var b = this; confirmar(b, function () {
        ocupado(b, 'Cerrando…');
        api('api_postumaChoose', r.id).then(listo).catch(function (e) {
          libre(b);
          if (!/empate/i.test(errMsg(e))) { toast(errMsg(e)); return; }
          // Empate: Chiquito elige entre los empatados
          var max = Math.max.apply(null, cand.map(function (k) { return k.votos; }));
          $('pdEmp').innerHTML = '<div class="warn"><span><b>Empate.</b> Elige tú el álbum:</span></div>' + cand.filter(function (k) { return k.votos === max; }).map(function (k) {
            return '<button class="btn ghost" data-pe="' + esc(k.opcion) + '">' + esc(k.banda + ' – ' + k.disco) + '</button>'; }).join('');
          $('pdEmp').querySelectorAll('[data-pe]').forEach(function (bb) { bb.onclick = function () { ocupado(bb, 'Abriendo…'); api('api_postumaChoose', r.id, bb.getAttribute('data-pe')).then(listo).catch(function (er) { toast(errMsg(er)); libre(bb); }); }; });
        });
      }); };
    }
  }

  /** Conteo: de la lista de canciones; si la ronda vino del chat (sin lista), de los votos. */
  function conteo(r) {
    var arr;
    if (r.canciones && r.canciones.some(function (s) { return s.votos > 0; })) arr = r.canciones.map(function (s) { return { titulo: s.titulo, votos: s.votos || 0 }; });
    else { var c = {}; (r.votos || []).forEach(function (v) { if (v.cancion && v.cancion !== ABST) c[v.cancion] = (c[v.cancion] || 0) + 1; }); arr = Object.keys(c).map(function (k) { return { titulo: k, votos: c[k] }; }); }
    return arr.filter(function (s) { return s.votos > 0; }).sort(function (a, b) { return b.votos - a.votos || String(a.titulo).localeCompare(String(b.titulo), 'es', { sensitivity: 'base' }); });   // 21-nov: empates en orden alfabético (Chiquito)
  }
  function barras(r, arr) {
    if (!arr.length) return '';
    var max = arr[0].votos;
    return '<div class="sec">' + arr.map(function (s) {
      var win = r.ganadora && igual(s.titulo, r.ganadora);
      return '<div class="res' + (win ? ' win' : '') + '"><div class="top">' + (win ? '<b>' + esc(s.titulo) + '</b>' : '<span>' + esc(s.titulo) + '</span>') +
        '<span style="font-family:var(--f-mono)">' + s.votos + '</span></div><div class="bar2"><i style="width:' + Math.round(s.votos * 100 / max) + '%"></i></div></div>';
    }).join('') + '</div>';
  }
  /** 2A: todos los miembros en el orden del grupo; «Falta» mientras está abierta, «Abstención» al cerrar. 2D: «×2» en el voto del proponente. */
  function quienVoto(r) {
    var lista = r.lista || [];
    if (!lista.length) return '';
    var abierta = r.estado === 'abierta' || r.estado === 'whatsapp';
    var votaron = lista.filter(function (x) { return x.estado === 'voto'; }).length, cuentan = lista.filter(function (x) { return x.estado !== 'sinvoto'; }).length;   // Pablo y Pecoso salen, pero no cuentan en «x de y»
    var h = '<details class="note"' + (abierta ? ' open' : '') + '><summary><b>Quién votó</b> · ' + votaron + ' de ' + cuentan + '</summary><div class="list who-l" style="margin-top:6px">';
    lista.forEach(function (x) {
      var sg;
      if (r.esAdmin) {   // 14-nov: los admins pueden poner, cambiar o quitar el voto de cualquiera, también en propuestas cerradas
        var etq = x.estado === 'voto' ? esc(x.cancion) + ' ✎' : (x.estado === 'sinvoto' ? 'Sin voto · Añadir su voto ›' : x.estado === 'abstencion' ? 'Abstención · Cambiar ›' : (abierta ? 'Falta · Añadir su voto ›' : 'Abstención · Cambiar ›'));
        sg = '<button type="button" class="sg falta-b' + (x.estado === 'voto' ? ' v' + (r.ganadora && igual(x.cancion, r.ganadora) ? ' w' : '') : ' f') + '" data-falta="' + esc(x.miembro) + '" data-tiene="' + (x.estado === 'voto' || x.estado === 'abstencion' ? '1' : '') + '" data-voto="' + esc(x.estado === 'voto' ? x.cancion : '') + '" data-com="' + esc(x.comentario || '') + '">' + etq + '</button>';
      }
      else if (x.estado === 'voto') sg = '<span class="sg' + (r.ganadora && igual(x.cancion, r.ganadora) ? ' w' : '') + '">' + esc(x.cancion) + '</span>';
      else if (x.estado === 'sinvoto') sg = '<span class="sg a">Sin voto</span>';
      else if (x.estado === 'abstencion') sg = '<span class="sg a">Abstención</span>';
      else sg = abierta ? '<span class="sg f">Falta</span>' : '<span class="sg a">Abstención</span>';
      h += '<div class="li"><span class="nm">' + esc(x.miembro) +
        (x.tardio ? ' <span class="chip grey">tardío</span>' : '') + '</span>' + sg + (x.ts && x.estado !== 'sinvoto' ? '<span class="hr">' + esc(horaLocal(x.ts)) + '</span>' : '') + (x.comentario ? '<span class="cm">«' + esc(x.comentario) + '»</span>' : '') + '</div>';
    });
    return h + '</div></details>';
  }
  document.addEventListener('click', function (e) {
    var ed = e.target.closest && e.target.closest('#admEd');
    if (ed && CUR && CUR.esAdmin) editarRonda(CUR.id);
  });
  /* Admins: tocar «Falta» abre debajo la lista de canciones para registrar el voto que esa persona dio en el chat. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-falta]');
    if (b && CUR && CUR.esAdmin) {
      var fila = b.closest('.li'), nombre = b.getAttribute('data-falta'), ya = fila.nextElementSibling;
      if (ya && ya.classList.contains('falta-f')) { ya.remove(); return; }
      document.querySelectorAll('.falta-f').forEach(function (x) { x.remove(); });
      var actual = b.getAttribute('data-voto') || '', tiene = !!b.getAttribute('data-tiene');
      var ops = (CUR.canciones || []).map(function (s) { return '<option' + (s.titulo === actual ? ' selected' : '') + '>' + esc(s.titulo) + '</option>'; }).join('');
      fila.insertAdjacentHTML('afterend', '<div class="falta-f"><label>Voto de <b>' + esc(nombre) + '</b>' + (tiene ? '' : ' (dado en el chat)') + '</label>' +
        '<select id="faltaSel"><option value="">Elige la canción…</option>' + ops + '<option value="' + esc(ABST) + '">Se abstiene</option>' + (tiene ? '<option value="__quitar">Quitar su voto (dejarlo sin votar)</option>' : '') + '</select>' +
        '<label>Comentario (opcional: Pégalo del chat)<textarea id="faltaCom" rows="3" placeholder="Lo que escribió al votar">' + esc(b.getAttribute('data-com') || '') + '</textarea></label>' +   // 22-nov (Chiquito)
        '<div class="row"><button type="button" class="btn small" data-faltaok="' + esc(nombre) + '">Guardar voto</button><button type="button" class="btn small ghost" data-faltano="1">Cancelar</button></div></div>');
      return;
    }
    if (e.target.closest && e.target.closest('[data-faltano]')) { document.querySelectorAll('.falta-f').forEach(function (x) { x.remove(); }); return; }
    var ok = e.target.closest && e.target.closest('[data-faltaok]');
    if (ok && CUR) {
      var can = ($('faltaSel') || {}).value || '', quienV = ok.getAttribute('data-faltaok'), rid = CUR.id;
      if (!can) { toast('Elige la canción'); return; }
      ok.disabled = true; ok.textContent = 'Guardando…';
      var com = (($('faltaCom') || {}).value || '').trim();
      api('api_voteFix', rid, quienV, can === '__quitar' ? '' : can, { comentario: com }).then(function (x) {
        toast(can === '__quitar' ? 'Voto de ' + quienV + ' quitado' : 'Voto de ' + quienV + ' guardado'); if (x && x.aviso) toast(x.aviso);
        return api('api_round', rid).then(function (r) { RMEM[rid] = r; if (CUR && CUR.id === rid) { CUR = r; dibujarRonda(); } cargar(true); });
      }).catch(function (err) { toast(errMsg(err)); ok.disabled = false; ok.textContent = 'Guardar voto'; });
    }
  });
  /** Orden del disco: A1, A2, B1… o 1, 2, 3…; las canciones sin posición (votadas que no están en la edición) van al final. */
  function ordenDisco(cs) {
    var clave = function (p) {
      var m = /^([A-Z]*)(?:-?)(\d*)(?:[.-](\d+))?/.exec(String(p || '').toUpperCase().replace(/^CD/, ''));
      if (!p || !m) return [2, '', 0, 0];
      return [0, m[1], Number(m[2]) || 0, Number(m[3]) || 0];
    };
    return cs.map(function (c, i) { return { c: c, k: clave(c.pos), i: i }; }).sort(function (a, b) {
      for (var j = 0; j < 4; j++) { if (a.k[j] < b.k[j]) return -1; if (a.k[j] > b.k[j]) return 1; }
      return a.i - b.i;
    }).map(function (x) { return x.c; });
  }
  function dibujarRonda(extra) {
    if (CUR && CUR.estado === 'eligiendo_disco') { dibujarVotoDisco(); return; }
    var r = CUR, h = topHoja(r);
    if (r.canciones && r.canciones.length) r.canciones = ordenDisco(r.canciones);
    var abierta = r.estado === 'abierta' || (r.estado === 'whatsapp' && !!r.votaEnApp);   // las abiertas en WhatsApp también se votan aquí
    // 2C: número en la cabecera
    var imgs = r.imagenes || [];
    if (imgs.length) {
      h += galHtml(imgs, r.numero, 'Portada de ' + r.disco);
      h += '<a class="dgs" target="_blank" rel="noopener" href="' + esc(r.discogs_url || 'https://www.discogs.com') + '">Data provided by Discogs.</a>';
    }
    h += '<div class="rhead">' + (imgs.length ? '' : cover(r, true)) + '<div class="ci"><span class="b">' + esc(r.banda) + '</span><span class="t">' + esc(r.disco || ('Homenaje a ' + r.homenaje)) + '</span>' +
      '<span class="m">' + esc(origen(r)) + '</span>' +
      (r.estilos ? '<span class="estilos">' + String(r.estilos).split(/\s*,\s*/).slice(0, 3).map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') + '</span>' : '') +
      (r.tipo === 'cumpleaños' ? '<span class="tag cumple">' + esc(quien(r)) + '</span>' : r.tipo === 'póstuma' ? '<span class="tag postuma">' + esc(quien(r)) + '</span>' : '<span class="m">' + esc(quien(r)) + '</span>') +
      '</div></div>';
    var q = encodeURIComponent(r.banda + ' ' + r.disco);
    // Enlaces (14-nov): YouTube Music va directo a la lista del disco o no sale; Spotify, directo o la búsqueda solo de álbumes
    h += '<div class="row">' + (r.spotify ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(r.spotify) + '">Spotify ›</a>' : '<a class="btn ghost" target="_blank" rel="noopener" href="https://open.spotify.com/search/' + q + '">Spotify ›</a>') +
      '<a class="btn ghost" target="_blank" rel="noopener" href="' + (r.youtube ? esc(r.youtube) : 'https://music.youtube.com/search?q=' + q) + '">YouTube Music ›</a>' +   // siempre está: directo al disco si hay enlace, y si no, la búsqueda (como antes)
      '<a class="btn ghost" target="_blank" rel="noopener" href="' + maEnlace(r) + '">Metal Archives ›</a></div>';
    if (r.esAdmin) h += '<button type="button" class="btn ghost adm-ed" id="admEd">✏️ Editar o cancelar esta propuesta (admins)</button>';
    if (r.presentacion) h += '<details class="note"><summary><b>Presentación de ' + esc(r.proponente) + '</b></summary><div class="pres" style="margin-top:8px">' + esc(r.presentacion) + '</div></details>';
    if (r.edicion) h += '<div class="note">Edición: ' + esc(r.edicion) + '</div>';

    var arr = conteo(r), totalVotos = (r.lista || []).filter(function (x) { return x.estado === 'voto'; }).length;
    if (abierta || r.estado === 'whatsapp') {
      var lim = (r.estado === 'whatsapp' ? (r.votaEnApp ? 'Se vota en el chat y aquí' : 'Se está votando en WhatsApp') : '');
      // 28-nov: con «Votos a la vista: No», los miembros no reciben la lista: la cuenta sale de la tarjeta de Inicio (antes decía «0 de 0»)
      var tarj = (r.lista || []).length ? null : ((S && S.abiertas) || []).filter(function (x) { return x.id === r.id; })[0];
      var cuenta = (r.lista || []).length ? totalVotos + ' de ' + r.lista.length : (tarj && tarj.total ? tarj.votaron + ' de ' + tarj.total + ' votaron' : '');
      h += '<div class="status"><span class="muted">' + esc(lim) + '</span><span class="num" style="color:var(--bone)">' + cuenta + '</span></div>';
    }
    if (extra) h += extra;
    // 2-dic (backlog 72, Chiquito 40: a): «Compartir mi voto» siempre a mano mientras la votación esté abierta
    else if (r.compartir && !EDIT && !(S && S.me && S.me.sinWhatsapp)) h += '<button type="button" class="btn ghost" id="cmpv">📲 Compartir mi voto en el grupo</button><div id="cmpvb"></div>';

    var puede = r.puedoVotar && (abierta ? (!r.miVoto || r.cambiarVoto) : !r.miVoto);
    var tieneLista = r.canciones && r.canciones.length;
    var mostrarLista = puede && tieneLista && (!r.miVoto || EDIT);
    if (puede && tieneLista && r.miVoto && !EDIT) {
      h += '<div class="note" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span>' +
        (r.miVoto === ABST ? 'Te abstuviste en esta.' : 'Tu voto: <b>' + esc(r.miVoto) + '</b>') + '</span>' +
        '<button class="btn small ghost" id="cv">' + (r.miVoto === ABST ? 'Votar' : 'Cambiar') + '</button></div>';
    }
    if (mostrarLista) {
      var ver = S.votosVisibles || r.miVoto;
      var titulo = abierta ? (r.miVoto && r.miVoto !== ABST ? 'Tu voto · puedes cambiarlo' : 'Elige tu canción') : 'Voto tardío';
      h += '<span class="k sec-t">' + titulo + '</span><div class="list" id="tl">';
      r.canciones.forEach(function (s, i) {
        h += '<div class="track' + (s.titulo === SEL ? ' sel' : '') + '" data-i="' + i + '"><span class="n">' + esc(s.pos || i + 1) + '</span><span>' + esc(s.titulo) + '</span>' +
          '<span class="c">' + (ver && s.votos ? s.votos : '') + '</span><span class="r"></span></div>';
      });
      h += '</div><label class="f">Comentario (opcional)<textarea id="com" placeholder="Lo que te pareció el álbum">' + esc(r.miComentario || '') + '</textarea></label>' +
        '<button class="btn" id="vb" ' + (SEL && SEL !== r.miVoto ? '' : 'disabled') + '>' + (SEL ? (SEL === r.miVoto ? 'Ya votaste por ' : 'Votar por ') + esc(SEL) : 'Elige una canción') + '</button>' +
        (r.miVoto === ABST ? '' : '<button class="btn ghost" id="ab">Me abstengo</button>');   // 2B
    } else if (r.estado === 'whatsapp') {
      h += '<div class="note">Esta propuesta se está votando en el chat. Chiquito registra el resultado en la app al cerrarla.</div>';
    }
    if (r.miVoto && !(puede && tieneLista)) h += '<div class="note">' + (r.miVoto === ABST ? 'Te abstuviste en esta.' : 'Tu voto: <b>' + esc(r.miVoto) + '</b>') + '</div>';

    if (r.estado === 'cerrada' && r.ganadora) {
      var top = arr.filter(function (s) { return igual(s.titulo, r.ganadora); })[0];
      h += '<div class="winner"><span class="k" style="color:var(--gold)">Ganó</span><span class="s">' + esc(r.ganadora) + '</span>' +
        (top ? '<span class="muted" style="font-size:14px">con ' + top.votos + ' de ' + totalVotos + ' votos</span>' : '') + '</div>';
      if (r.desempate) h += '<div class="note"><b>Cómo se decidió:</b> ' + esc(r.desempate) + '</div>';
      h += barras(r, arr);
    } else if (r.estado === 'desempate') {
      h += '<div class="winner"><span class="k" style="color:var(--gold)">Empate</span><span class="muted" style="font-size:14px">' + esc(r.desempate) + '</span></div>';
      if ((r.soyProponente || r.esAdmin) && r.empatadas && r.empatadas.length) {
        h += '<span class="k sec-t">' + (r.soyProponente ? 'Te toca elegir la ganadora' : 'Elegir la ganadora (lo decide ' + esc(r.proponente) + ')') + '</span><div class="list">' +
          r.empatadas.map(function (t) { return '<button class="btn ghost" data-emp="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
      }
      h += barras(r, arr);
    } else if (arr.length && !mostrarLista && (S.votosVisibles || r.miVoto)) {
      h += '<span class="k sec-t">Votos hasta ahora</span>' + barras(r, arr);
    }
    h += quienVoto(r);
    if (r.fuente && !/^App/.test(r.fuente)) h += '<p class="muted" style="font-size:12.5px;margin:0">Fuente: ' + esc(r.fuente) + '</p>';
    abrirHoja(h);
    $('back').onclick = cerrarHoja;

    var tl = $('tl');
    if (tl) tl.onclick = function (e) {
      var t = e.target.closest('.track'); if (!t) return;
      SEL = CUR.canciones[Number(t.getAttribute('data-i'))].titulo;
      tl.querySelectorAll('.track').forEach(function (x) { x.classList.toggle('sel', x === t); });
      var b = $('vb'); b.disabled = SEL === CUR.miVoto; b.textContent = (SEL === CUR.miVoto ? 'Ya votaste por ' : 'Votar por ') + SEL;
    };
    var vb = $('vb'); if (vb) vb.onclick = function () { votar(SEL, vb); };
    galWire();
    var ab = $('ab'); if (ab) ab.onclick = function () { votar(ABST, ab); };
    var cv = $('cv'); if (cv) cv.onclick = function () { EDIT = true; dibujarRonda(); };
    var cmpv = $('cmpv'); if (cmpv) cmpv.onclick = function () { cmpv.hidden = true; $('cmpvb').innerHTML = cajaMensaje(r.compartir, 'Comparte tu voto en el grupo'); };
    $('sheetIn').querySelectorAll('[data-emp]').forEach(function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-emp');
        confirmar(b, function () {
          ocupado(b, 'Guardando…');
          api('api_chooseWinner', CUR.id, t).then(function (x) {
            abrirHoja('<div class="top"><button class="back" id="back">‹ Volver</button><span class="k" style="margin-left:auto">Ganó ' + esc(t) + '</span></div>' +
              cajaMensaje(x.mensaje, 'Resultados para el grupo') + (x.resumen ? cajaMensaje(x.resumen, 'Resumen de la ronda') : ''));
            $('back').onclick = cerrarHoja; cargar(true);
          }).catch(function (e) { toast(errMsg(e)); libre(b); });
        });
      };
    });
  }
  /**
   * Galería de fotos del álbum (pantalla de la propuesta y Proponer). Cada foto es un botón (en el iPhone un toque
   * sobre una imagen suelta no siempre llega); una foto que no carga se intenta una vez más y, si falla, se quita.
   */
  function galHtml(imgs, numero, alt) {
    GAL = imgs || [];
    if (!GAL.length) return '';
    var h = '<div class="big"><button type="button" class="gt" data-g="0" aria-label="Ver las fotos"><img alt="' + esc(alt || '') + '" src="' + esc(GAL[0].uri) + '"></button>' +
      (numero ? '<span class="nb">#' + esc(numero) + '</span>' : '') + (GAL.length > 1 ? '<span class="nf">' + GAL.length + ' fotos</span>' : '') + '</div>';
    if (GAL.length > 1) h += '<div class="gal">' + GAL.map(function (x, i) {
      return '<button type="button" class="gt" data-g="' + i + '" aria-label="Foto ' + (i + 1) + '"><img alt="" src="' + esc(x.uri150 || x.uri) + '"></button>'; }).join('') + '</div>';
    return h;
  }
  function galWire() {
    $('sheetIn').querySelectorAll('.gt[data-g]').forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); verFoto(Number(b.getAttribute('data-g'))); };
      var im = b.querySelector('img');
      if (im) im.onerror = function () {
        if (!im.getAttribute('data-re')) { im.setAttribute('data-re', '1'); var u = im.src; setTimeout(function () { im.src = u; }, 900); return; }
        if (b.parentNode && b.parentNode.classList.contains('gal')) b.remove();
      };
    });
  }
  /** La foto a pantalla completa: tocar la foto o › pasa a la siguiente, ‹ vuelve, deslizar también; la ✕ cierra. */
  function verFoto(i) {
    var imgs = GAL || []; if (!imgs.length) return;
    var viejo = document.querySelector('.lightbox'); if (viejo) viejo.remove();
    var d = document.createElement('div'); d.className = 'lightbox';
    var varias = imgs.length > 1;
    d.innerHTML = '<button type="button" class="x" aria-label="Cerrar">✕</button>' +
      (varias ? '<button type="button" class="nav prev" aria-label="Anterior">‹</button><button type="button" class="nav next" aria-label="Siguiente">›</button>' : '') +
      '<img alt=""><span class="k cnt"></span>';
    var im = d.querySelector('img'), cnt = d.querySelector('.cnt'), reintento = false;
    function pinta() { reintento = false; cnt.textContent = (i + 1) + ' de ' + imgs.length; im.style.opacity = '.35'; im.src = imgs[i].uri || imgs[i].uri150; }
    function mueve(n) { if (!varias) return; i = (i + n + imgs.length) % imgs.length; pinta(); }
    im.onload = function () { im.style.opacity = '1'; };
    im.onerror = function () {
      if (!reintento) { reintento = true; var u = imgs[i].uri150 || imgs[i].uri; setTimeout(function () { im.src = u; }, 700); return; }
      cnt.textContent = (i + 1) + ' de ' + imgs.length + ' · esta foto no cargó';
    };
    d.onclick = function (e) {
      if (e.target.closest('.x') || e.target === d) { d.remove(); return; }
      if (e.target.closest('.prev')) { mueve(-1); return; }
      if (e.target.closest('.next') || e.target === im) { varias ? mueve(1) : d.remove(); }
    };
    var x0 = null;
    d.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 45) { mueve(dx < 0 ? 1 : -1); e.preventDefault(); }
    });
    pinta(); document.body.appendChild(d);
  }
  function votar(cancion, boton) {
    var txt = boton.textContent; boton.disabled = true; boton.textContent = 'Guardando…';
    var rid = CUR.id;
    function hecho(r) {
      CUR = r; RMEM[rid] = r; EDIT = false; SEL = cancion === ABST ? '' : cancion;
      toast(cancion === ABST ? 'Listo: Te abstuviste' : 'Voto guardado');
      dibujarRonda(cancion === ABST || !r.compartir ? '' : cajaMensaje(r.compartir, 'Comparte tu voto en el grupo'));
      cargar(true);
    }
    api('api_vote', rid, cancion, ($('com') || {}).value || '').then(hecho).catch(function (e) {
      if (!(e && e.red)) { toast(errMsg(e)); boton.disabled = false; boton.textContent = txt; return; }
      // Se cortó la conexión justo al guardar: en vez de adivinar, se pregunta si el voto llegó
      boton.textContent = 'Comprobando…';
      api('api_round', rid).then(function (r) {
        if (r.miVoto === cancion) { hecho(r); return; }
        toast('El voto NO se guardó (se cortó la conexión). Tócalo otra vez.'); boton.disabled = false; boton.textContent = txt;
      }).catch(function () { toast('Sin conexión. No sabemos si el voto llegó: Abre la app de nuevo en un momento y mira.'); boton.disabled = false; boton.textContent = txt; });
    });
  }

  /* ---------- Proponer (3A–3E): banda → discografía → edición → proponer ---------- */
  var P = null;
  function reglasDiscos() {   // 3A: lo que vale y lo que no, sacado del texto de Reglas (editable en Ajustes)
    var txt = String(S.reglas || ''), out = [];
    ['Álbumes válidos|Discos válidos', 'Edición', 'Repetidos'].forEach(function (t) {   // 22-nov: acepta el nombre viejo («Discos válidos») hasta que se guarden las reglas nuevas
      var m = new RegExp('\\*(?:' + t + '):\\*\\s*([^\\n]+)').exec(txt); if (m) out.push('<b>' + t.split('|')[0] + ':</b> ' + esc(m[1].split(/\s*En la app:/)[0]));
    });
    return out.length ? '<details class="note"><summary><b>Qué álbumes valen</b></summary><div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">' + out.join('<br>') + '</div></details>' : '';
  }
  function topProp(titulo, atras, paso) {
    var pasos = ['Banda', 'Álbum', 'Revisar y enviar'];
    var barra = paso ? '<div class="pasos">' + pasos.map(function (p, i) { return '<span class="' + (i + 1 < paso ? 'ya' : (i + 1 === paso ? 'on' : '')) + '"><i>' + (i + 1 < paso ? '✓' : i + 1) + '</i>' + p + '</span>'; }).join('') + '</div>' : '';
    return '<div class="top"><button class="back" id="back">‹ ' + (atras ? 'Atrás' : 'Cancelar') + '</button><span class="k" style="margin-left:auto">' + esc(titulo) + '</span></div>' + barra;
  }
  /** Qué pasa al tocar «Proponer» (para que nadie proponga a ciegas). */
  function quePasa() {
    return '<div class="note pasara"><b>Al tocar «Proponer» pasa esto:</b><ol><li>La propuesta queda <b>abierta</b> y todos pueden votarla en la app.</li>' +
      '<li>Te mostramos el <b>mensaje listo</b> para copiarlo en el grupo de WhatsApp (puedes añadirle texto).</li>' +
      (P.tipo === 'normal' && !P.por ? '<li>Tu turno queda usado y pasa al siguiente.</li>' : '') +
      '</ol><span class="muted">Si te equivocas, Chiquito puede corregirla o cancelarla.</span></div>';
  }
  function tituloTipo() { if (P.por) return (P.tipo === 'cumpleaños' ? '🎂 ' : '') + 'En nombre de ' + P.por; return P.tipo === 'cumpleaños' ? '🎂 Propuesta de cumpleaños' : (P.tipo === 'extra' ? 'Turno extra' : 'Tu propuesta'); }
  function abrirProponer(tipo, por) { P = { tipo: tipo, modo: 'banda', q: '', por: por || '' }; pasoBuscar(); }

  /* 13-dic-2026 (backlog 81, Chiquito no encontraba la póstuma): una sola puerta para todas las propuestas que hace el admin.
   * Los cuatro tipos que tiene el grupo, cada uno con su explicación, y cada botón lleva al flujo de siempre. */
  var ICO_ADMIN = '<span class="ico-adm">👑</span>';
  function abrirElegirPropuesta(foco) {
    var a = S.admin || {}, hu = S.huecos || {}, sig = S.siguiente || '';
    var abiertas = (hu.normalOpen || 0) + (hu.specialOpen || 0), llenas = hu.normalSlot === false;
    var cola = S.colaCumples || [];
    var estado = llenas ? '<div class="warn"><span>Ya hay <b>' + abiertas + ' propuestas abiertas</b> (el máximo): los miembros esperan a que cierres una. <b>Tú, como admin, puedes proponer igual.</b></span></div>'
      : '<p class="muted" style="margin:0 0 4px">Hay ' + abiertas + ' propuesta' + (abiertas === 1 ? '' : 's') + ' abierta' + (abiertas === 1 ? '' : 's') + ' de 3.</p>';
    var fila = function (id, ico, titulo, sub, cls) { return '<button class="pick opr' + (cls ? ' ' + cls : '') + '" data-o="' + id + '"><span class="opc-i">' + ico + '</span><span class="a"><b>' + titulo + '</b><span>' + sub + '</span></span><span class="chev">›</span></button>'; };
    var h = '<div class="top"><button class="back" id="back">‹ Cancelar</button><span class="k" style="margin-left:auto">Proponer como admin</span></div><h2>¿Qué propuesta es?</h2>' + estado + '<div class="list oprs">' +
      fila('turno', '🎸', 'Turno normal', 'Le toca a <b class="gold">' + esc(sig || '—') + '</b> · la rotación sigue como siempre', 'first') +
      fila('cumple', '🎂', 'Cumpleaños', cola.length ? 'En la cola: ' + esc(cola.join(', ')) : 'La cola está vacía' + ((a.proximosCumples || []).length ? ' · próximo: ' + esc(a.proximosCumples[0].miembro) + ' (' + (a.proximosCumples[0].dias === 0 ? 'hoy' : 'en ' + a.proximosCumples[0].dias + ' días') + ')' : '')) +
      fila('postuma', '✝️', 'Póstuma', 'Homenaje a un músico que ya no está · cuenta como una de las 3 abiertas') +
      fila('extra', '💀', 'Extra', 'Una Calavera, Pecoso o alguien sin turno · no mueve la rotación') + '</div>' +
      '<p class="muted" style="font-size:13px">Cumpleaños, póstumas y extras van aparte del turno: la rotación no se mueve.</p>';
    abrirHoja(h); $('back').onclick = cerrarHoja;
    $('sheetIn').querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () {
      var o = b.getAttribute('data-o');
      if (o === 'postuma') { abrirPostuma(); return; }
      if (o === 'turno') elegirMiembro('normal', 'Turno normal', [{ t: 'Le toca a', n: sig ? [sig] : [], destacado: true }, { t: 'O en nombre de otro miembro de la rotación', n: (a.rotacion || []).filter(function (n) { return n !== sig; }) }]);
      if (o === 'cumple') elegirMiembro('cumpleaños', 'Cumpleaños', [{ t: 'En la cola', n: cola, destacado: true, oro: true }, { t: cola.length ? 'O cualquier otro miembro' : 'Cualquier miembro', n: S.miembros.filter(function (n) { return cola.indexOf(n) < 0; }) }]);
      if (o === 'extra') {
        var rot = a.rotacion || [], pausa = a.enPausa || [];
        var calaveras = (S.skulls || []).filter(function (m) { return m.calavera && m.grupo === 'activo'; }).map(function (m) { return m.nombre; });
        var libres = S.miembros.filter(function (n) { return rot.indexOf(n) < 0 && calaveras.indexOf(n) < 0 && pausa.indexOf(n) < 0; });
        elegirMiembro('normal', 'Extra', [{ t: 'Las Calaveras', n: calaveras }, { t: 'Sin turno', n: libres }]);
      }
    }; });
  }
  /** Segundo paso del elegidor: en nombre de quién. Grupos de nombres; el primero puede ir destacado (botón grande). */
  function elegirMiembro(tipo, titulo, grupos) {
    var h = '<div class="top"><button class="back" id="back">‹ Atrás</button><span class="k" style="margin-left:auto">' + esc(titulo) + '</span></div><h2>¿En nombre de quién?</h2>';
    grupos.forEach(function (g) {
      if (!g.n.length) return;
      h += '<span class="k sec-t">' + esc(g.t) + '</span>';
      if (g.destacado) h += '<div class="acts" style="margin:8px 0 4px">' + g.n.map(function (n) { return '<button class="btn' + (g.oro ? ' goldb' : '') + '" data-n="' + esc(n) + '">' + (tipo === 'cumpleaños' ? '🎂 Proponer la de ' : 'Proponer en nombre de ') + esc(n) + '</button>'; }).join('') + '</div>';
      else h += '<div class="chips" style="margin-top:8px">' + g.n.map(function (n) { return '<button class="fchip" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
    });
    if (tipo === 'cumpleaños') h += '<p class="muted" style="font-size:13px">Si eliges a alguien que no está en la cola, se añade a la cola de cumpleaños antes de proponer.</p>';
    abrirHoja(h); $('back').onclick = function () { abrirElegirPropuesta(); };
    $('sheetIn').querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () {
      var n = b.getAttribute('data-n');
      if (tipo !== 'cumpleaños' || (S.colaCumples || []).indexOf(n) >= 0) { abrirProponer(tipo, n); return; }
      // 13-dic: antes el motor lo rechazaba al final («no tiene una propuesta de cumpleaños pendiente»); ahora se pone en la cola primero (y si ya hizo la de este año, se dice ya)
      b.disabled = true;
      api('api_cumpleAdd', n).then(function () { return cargar(true); }).then(function () { abrirProponer('cumpleaños', n); })
        .catch(function (e) { b.disabled = false; toast(errMsg(e)); });
    }; });
  }

  /** 13-dic: «¿Cómo hago…?» — dónde está cada cosa del admin, en una lista corta. */
  var COMO_HAGO_ = [
    ['Cerrar una votación', 'Panel › Votaciones abiertas › «Cerrar la votación». La app te da el mensaje de resultados para el grupo.'],
    ['Añadir el voto de alguien que votó solo en el chat', 'Abre la propuesta › «Quién votó» › toca su nombre («Falta · Añadir su voto») › elige la canción.'],
    ['Proponer en nombre de quien le toca', 'Inicio o Panel › «Proponer como admin» › Turno normal.'],
    ['Hacer la propuesta de cumpleaños de alguien', '«Proponer como admin» › Cumpleaños (primero los de la cola).'],
    ['Abrir una propuesta póstuma', '«Proponer como admin» › Póstuma (en Inicio o en el Panel). Cuenta como una de las 3 abiertas; como admin la puedes abrir igual. Con varios álbumes, el grupo vota primero el álbum.'],
    ['Proponer por una Calavera o por Pecoso', '«Proponer como admin» › Extra. No mueve el turno.'],
    ['Cerrar la votación del álbum de una póstuma', 'Abre la póstuma (en Inicio o en Panel › Votaciones abiertas) › «Cerrar la votación del álbum». Si hay empate, eliges tú.'],
    ['Corregir canciones, banda, álbum, ganadora o votos', 'Abre la propuesta › «Editar o cancelar esta propuesta»; o Acciones › «Corregir una propuesta» con el número.'],
    ['Cancelar una propuesta', 'En ese mismo editor, abajo: «Cancelar esta propuesta».'],
    ['Preparar un recordatorio para el grupo', 'Panel › Votaciones abiertas › «Preparar recordatorio».'],
    ['Saltar el turno o cambiar quién sigue', 'Panel › Turnos.'],
    ['Dar de alta, poner en pausa o cambiar el nombre de alguien', 'Panel › Miembros.'],
    ['Enviar a alguien su enlace personal', 'Panel › Miembros › «Enviar su enlace».'],
    ['Marcar a una miembro como Calavera', 'Panel › Miembros › Editar › «💀 Las Calaveras».'],
    ['Cambiar las Reglas o los mensajes de WhatsApp', 'Panel › Mensajes y reglas.'],
    ['Resolver una duda del cuaderno', 'Panel › Por revisar.'],
    ['Un cambio no se ve en el teléfono', 'Cierra la app del todo y vuelve a abrirla.']
  ];
  function abrirComoHago() {
    abrirHoja('<div class="top"><button class="back" id="back">‹ Volver al Panel</button><span class="k" style="margin-left:auto">Guía del admin</span></div><h2>¿Cómo hago…?</h2>' +
      '<div class="list who-l">' + COMO_HAGO_.map(function (p) { return '<div class="li"><span class="nm">' + esc(p[0]) + '</span><span class="cm">' + p[1] + '</span></div>'; }).join('') + '</div>');
    $('back').onclick = cerrarHoja;
  }
  function pasoBuscar(res) {
    var h = topProp(tituloTipo(), false, 1) + '<h2>¿Qué banda?</h2>' + reglasDiscos() +
      '<form id="fb" class="row" style="flex-wrap:nowrap"><input type="text" id="qb" placeholder="' + (P.modo === 'banda' ? 'Nombre de la banda' : 'Nombre del álbum') + '" value="' + esc(P.q) + '" autocomplete="off" style="flex:1">' +
      '<button class="btn small" type="submit">Buscar</button></form>' +
      '<button class="linkb" id="modo">' + (P.modo === 'banda' ? 'Buscar por nombre de álbum' : 'Buscar por banda') + '</button>';
    if (res) {
      var lista = P.modo === 'banda' ? res.bandas : res.discos;
      if (!lista.length) h += '<div class="note">' + esc(res.nota || 'No encontré nada con ese nombre. Prueba a escribirlo de otra forma.') + '</div>';
      h += '<div class="list">' + lista.map(function (x, i) {
        var img = x.imagen ? '<img class="th" alt="" loading="lazy" src="' + esc(x.imagen) + '">' : '<span class="th"></span>';
        if (P.modo === 'banda') return '<button class="pick" data-i="' + i + '">' + img + '<span class="a"><b>' + esc(x.nombre) + '</b>' +
          (x.pista ? '<span>' + esc(x.pista) + '</span>' : (x.nombreDiscogs && x.nombreDiscogs !== x.nombre ? '<span>' + esc(x.nombreDiscogs) + '</span>' : '')) +
          (x.ma ? '<span class="muted">Metal Archives: ' + esc([x.ma.pais, x.ma.genero].filter(Boolean).join(' · ')) + '</span>' : '') +
          (x.propuestos ? '<span class="gold">' + x.propuestos + (x.propuestos === 1 ? ' álbum ya propuesto' : ' álbumes ya propuestos') + '</span>' : '') + '</span></button>';
        return '<button class="pick" data-i="' + i + '"' + (x.ya ? ' disabled' : '') + '>' + img + '<span class="a"><b>' + esc(x.titulo) + '</b><span>' + esc(x.banda) + (x.anio ? ' · ' + esc(x.anio) : '') + '</span>' +
          (x.ya ? '<span class="no">' + esc(x.ya.texto) + '</span>' : x.tributo ? '<span class="gold">¿Tributo?</span>' : '') + '</span></button>';
      }).join('') + '</div>';
      if (res.fuente === 'Discogs') h += '<span class="dgs">Data provided by Discogs.</span>';
    }
    h += '<button class="linkb" id="manual">No lo encuentro: Escribirlo a mano</button>';
    abrirHoja(h);
    $('back').onclick = cerrarHoja;
    $('modo').onclick = function () { P.modo = P.modo === 'banda' ? 'disco' : 'banda'; pasoBuscar(); };
    $('manual').onclick = pasoManual;
    $('fb').onsubmit = function (e) {
      e.preventDefault(); P.q = $('qb').value.trim(); if (P.q.length < 2) return;
      var b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Buscando…';
      api(P.modo === 'banda' ? 'api_buscarBanda' : 'api_buscarDisco', P.q).then(function (r) { P.res = r; pasoBuscar(r); })
        .catch(function (er) { toast(errMsg(er)); b.disabled = false; b.textContent = 'Buscar'; });
    };
    $('sheetIn').querySelectorAll('.pick').forEach(function (b) {
      b.onclick = function () {
        var x = (P.modo === 'banda' ? res.bandas : res.discos)[Number(b.getAttribute('data-i'))];
        if (P.modo === 'banda') cargarDiscografia(x.id);
        else { P.artista = { nombre: x.banda, codigo: '' }; cargarEdicion(x); }
      };
    });
    if (!res) setTimeout(function () { var q = $('qb'); if (q) q.focus(); }, 50);
  }
  function cargarDiscografia(id) {
    abrirHoja(topProp(tituloTipo(), true, 2) + '<div class="spin"></div><p class="muted" style="text-align:center">Buscando los álbumes de la banda…</p>'); $('back').onclick = function () { pasoBuscar(P.res); };
    P.bandaId = id; P.enDiscos = false; P.mbProm = null;
    // Rápido: primero la lista de Discogs; el tipo de cada disco y el país (MusicBrainz, más lento) llegan por detrás
    api('api_discografia', id, { rapido: true }).then(function (d) {
      if (!P || P.bandaId !== id) return;
      P.disco = d; P.artista = d.artista; pasoDiscos();
      if (d.mbPendiente) {
        P.mbProm = api('api_discografia', id).then(function (d2) {
          if (!P || P.bandaId !== id) return;
          P.disco = d2; P.artista = d2.artista;
          if (P.enDiscos) pasoDiscos();
        }).catch(function () { if (P && P.bandaId === id && P.disco) { P.disco.mbPendiente = false; if (P.enDiscos) pasoDiscos(); } });
      }
    }).catch(function (e) { toast(errMsg(e)); pasoBuscar(P.res); });
  }
  function pasoDiscos() {
    var d = P.disco, a = d.artista;
    P.enDiscos = true;
    var h = topProp(tituloTipo(), true, 2) + (d.mbPendiente ? '<div class="note" id="mbp">⏳ Comprobando cuáles son de estudio, en vivo o recopilatorios… ya puedes ir mirando la lista.</div>' : '') + '<div class="rhead">' + (a.imagen ? '<img class="th lg" alt="" src="' + esc(a.imagen) + '">' : '') +
      '<div class="ci"><span class="t">' + esc(a.nombre) + '</span><span class="m">' + esc(a.pais || 'País sin confirmar') + '</span>' +
      '<span class="m"><a target="_blank" rel="noopener" href="' + esc(a.metalArchives) + '">Metal Archives</a>' + (a.discogs ? ' · <a target="_blank" rel="noopener" href="' + esc(a.discogs) + '">Discogs</a>' : '') + '</span></div></div>';
    if (d.tambien && d.tambien.length) {   // otras bandas y nombres del mismo artista
      h += '<div class="note"><b>También con:</b><div class="row" style="margin-top:8px">' + d.tambien.map(function (t) {
        return '<button class="fchip sm" data-art="' + esc(t.id) + '">' + esc(t.nombre) + (t.propuestos ? ' · ' + t.propuestos : '') + '</button>'; }).join('') + '</div></div>';
    }
    var colabs = d.discos.filter(function (x) { return x.valido && !x.ya && x.colab; });
    var validos = d.discos.filter(function (x) { return x.valido && !x.ya && !x.colab; }), yaP = d.discos.filter(function (x) { return x.ya; }),
      otros = [];
    var TIPOS = { estudio: '', sin_confirmar: 'por confirmar', recopilatorio: 'recopilatorio', en_vivo: 'en vivo', 'en vivo': 'en vivo', ep: 'EP', sencillo: 'sencillo' };
    var tipoTxt = function (t) { return TIPOS[t] !== undefined ? TIPOS[t] : String(t || '').replace(/_/g, ' '); };
    var fila = function (x, i) {
      var nota = x.ya ? '<span class="no">' + esc(x.ya.texto) + '</span>' : (!x.valido ? '<span class="muted">No vale: ' + esc(tipoTxt(x.tipo)) + '</span>' : (x.tributo ? '<span class="gold">¿Tributo? Lo revisa Chiquito</span>' : (x.confirmar ? '<span class="gold">Revisa que sea de estudio</span>' : '')));
      return '<button class="pick" data-id="' + esc(x.id) + '"' + (x.ya || !x.valido ? ' disabled' : '') + '>' + (x.imagen ? '<img class="th" alt="" loading="lazy" src="' + esc(x.imagen) + '">' : '<span class="th"></span>') +
        '<span class="a"><b>' + esc(x.titulo) + '</b><span>' + esc([x.colab ? x.banda : '', x.anio, tipoTxt(x.tipo)].filter(Boolean).join(' · ')) + '</span>' + nota + '</span></button>';
    };
    h += '<span class="k sec-t">Para proponer' + cnt(validos.length) + '</span>' + (validos.length ? '<div class="list">' + validos.map(fila).join('') + '</div>' : '<div class="note">De esta banda ya no quedan álbumes de estudio sin proponer.</div>');
    if (colabs.length) h += '<details class="note"><summary>Colaboraciones · ' + colabs.length + '</summary><div class="list" style="margin-top:6px">' + colabs.map(fila).join('') + '</div></details>';
    // Lo ya propuesto con sus otras bandas y nombres (en Discogs van aparte): que se vea aquí también
    var rel = [];
    (d.tambien || []).forEach(function (t) { (t.rondas || []).forEach(function (r) { rel.push({ r: r, con: t.nombre }); }); });
    var filaRel = function (x) {
      return '<div class="pick" style="cursor:default"><span class="th"></span><span class="a"><b>' + esc(x.r.disco) + '</b><span>con ' + esc(x.con) + '</span>' +
        '<span class="no">Ya propuesto' + (x.r.numero ? ' en la #' + esc(x.r.numero) : '') + (x.r.ganadora ? ' · ganó «' + esc(x.r.ganadora) + '»' : (x.r.estado !== 'cerrada' ? ' · se está votando' : '')) + '</span></span></div>';
    };
    // 3D unido a «Ya propuestos»: una sola lista, con portada cuando el disco está en Discogs, y las propuestas del grupo que no encontramos allí
    var vistos = {};
    yaP.forEach(function (x) { if (x.ya && x.ya.id) vistos[x.ya.id] = 1; });
    (d.tambien || []).forEach(function (tt) { (tt.rondas || []).forEach(function (r) { vistos[r.id] = 1; }); });
    var sueltas = ((d.historial && d.historial.rondas) || []).filter(function (r) { return !vistos[r.id]; });
    var filaSuelta = function (r) {
      return '<div class="pick" style="cursor:default"><span class="th"></span><span class="a"><b>' + esc(r.disco) + '</b><span>' + esc(r.anio || '') + '</span>' +
        '<span class="no">Ya propuesto' + (r.numero ? ' en la #' + esc(r.numero) : '') + (r.ganadora ? ' · ganó «' + esc(r.ganadora) + '»' : (r.estado !== 'cerrada' ? ' · se está votando' : '')) + '</span></span></div>';
    };
    var nYa = yaP.length + rel.length + sueltas.length;
    if (nYa) h += '<details class="note" open><summary>Ya propuestos · ' + nYa + '</summary><div class="list" style="margin-top:6px">' + yaP.map(fila).join('') + rel.map(filaRel).join('') + sueltas.map(filaSuelta).join('') + '</div></details>';
    if (d.fuente === 'Discogs') h += '<a class="dgs" target="_blank" rel="noopener" href="' + esc(a.discogs || 'https://www.discogs.com') + '">Data provided by Discogs.</a>';
    h += '<button class="linkb" id="manual">No está el álbum: Escribirlo a mano</button>';
    abrirHoja(h);
    $('back').onclick = function () { pasoBuscar(P.res); };
    $('manual').onclick = function () { pasoManual({ banda: a.nombre }); };
    $('sheetIn').querySelectorAll('[data-art]').forEach(function (b) { b.onclick = function () { cargarDiscografia(b.getAttribute('data-art')); }; });
    $('sheetIn').querySelectorAll('.pick[data-id]').forEach(function (b) {
      b.onclick = function () { cargarEdicion(d.discos.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]); };
    });
  }
  function cargarEdicion(x, edicionId) {
    P.album = x;
    abrirHoja(topProp(tituloTipo(), true) + '<div class="spin"></div><p class="muted" style="text-align:center">Buscando la primera edición original…</p>');
    $('back').onclick = function () { P.disco ? pasoDiscos() : pasoBuscar(P.res); };
    api('api_edicion', x.id, (P.artista && P.artista.codigo) || '', edicionId ? { edicion: edicionId } : {}).then(function (e) { P.ed = e; pasoEdicion(); })
      .catch(function (er) { toast(errMsg(er)); P.disco ? pasoDiscos() : pasoBuscar(P.res); });
  }
  function pasoEdicion() {
    var e = P.ed, x = P.album;
    if (!e.encontrada) { pasoManual({ banda: e.banda || (P.artista && P.artista.nombre), disco: e.disco || x.titulo, anio: e.anio || x.anio, nota: e.nota }); return; }
    var img = e.portada || x.imagen || '';
    P.enDiscos = false;
    var h = topProp(tituloTipo(), true, 3);
    var fotosEd = (e.fotos && e.fotos.length) ? e.fotos : (img ? [{ uri: img, uri150: img }] : []);
    h += galHtml(fotosEd, '', 'Portada de ' + (e.disco || ''));
    h += '<div class="ci"><span class="b">' + esc(e.banda) + '</span><span class="t" style="font-family:var(--f-head);font-weight:800;font-size:28px;text-transform:uppercase;line-height:1.05">' + esc(e.disco) + '</span>' +
      '<span class="m">' + esc([P.artista && P.artista.pais, e.anio].filter(Boolean).join(' · ')) + '</span></div>';
    h += '<div class="note"><b>Edición:</b> ' + esc(e.descripcion || '') + (e.alternativas && e.alternativas.length ? '<br><button class="linkb" id="alts" style="margin-top:6px">¿No es esta edición? Ver otras (' + e.alternativas.length + ')</button>' : '') + '</div>';
    (e.avisos || []).forEach(function (a) { h += '<div class="warn"><span>' + esc(a) + '</span></div>'; });
    h += '<div id="altl" hidden class="list"></div>';
    h += '<span class="k sec-t">Canciones' + cnt(e.canciones.length) + '</span><div class="list">' + e.canciones.map(function (c, i) {
      return '<div class="track" style="cursor:default"><span class="n">' + esc(c.pos || i + 1) + '</span><span>' + esc(c.titulo) + '</span><span class="c">' + esc(c.duracion || '') + '</span></div>';
    }).join('') + '</div>';
    if (e.fuente === 'Discogs') h += '<a class="dgs" target="_blank" rel="noopener" href="' + esc((e.enlaces && e.enlaces.discogs) || 'https://www.discogs.com') + '">Data provided by Discogs.</a>';
    h += '<label class="f">Presentación (opcional)<textarea id="pres" placeholder="Cuéntales al grupo por qué este álbum">' + esc(P.pres || '') + '</textarea></label>' +
      '<label class="f">Enlace del álbum en Spotify (opcional)<input type="text" id="lnkS" placeholder="Pega aquí el enlace de Spotify" value="' + esc(P.lnkS || '') + '" autocapitalize="off" autocomplete="off"></label>' +
      '<label class="f">Enlace del álbum en YouTube Music (opcional)<input type="text" id="lnkY" placeholder="Pega aquí el enlace de YouTube Music" value="' + esc(P.lnkY || '') + '" autocapitalize="off" autocomplete="off"></label>' +
      '<span class="muted" style="font-size:12.5px">Si los dejas vacíos, los botones de la propuesta abren la búsqueda del álbum (YouTube Music lo busca solo cuando puede).</span>' +
      quePasa() + '<button class="btn" id="go">Proponer «' + esc(e.disco) + '»</button>';
    abrirHoja(h);
    galWire();
    $('back').onclick = function () { P.disco ? pasoDiscos() : pasoBuscar(P.res); };
    var alts = $('alts');
    if (alts) alts.onclick = function () {
      var l = $('altl'); l.hidden = !l.hidden;
      l.innerHTML = e.alternativas.map(function (a) { return '<button class="pick" data-e="' + a.id + '"><span class="a"><b>' + esc([a.pais, a.fecha].filter(Boolean).join(' · ')) + '</b><span>' + esc([a.formato, a.sello].filter(Boolean).join(' · ')) + '</span></span></button>'; }).join('');
      l.querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { guardarTextos(); cargarEdicion(P.album, Number(b.getAttribute('data-e'))); }; });
    };
    $('go').onclick = function () {
      var bgo = this;
      guardarTextos(); if (!leerEnlaces()) return;   // enlaces mal pegados: se avisa antes del «¿Seguro?»
      if (!bgo.getAttribute('data-ok')) { bgo.setAttribute('data-txt0', bgo.textContent); confirmar(bgo, function () {}); return; }   // primer toque: «¿Seguro? Toca otra vez»
      bgo.removeAttribute('data-ok'); bgo.classList.remove('alerta');
      guardarTextos();
      var le = leerEnlaces(); if (!le) return;
      enviar({ banda: e.banda, disco: e.disco, anio: e.anio, pais: P.artista && P.artista.pais, pais_banda: P.artista && P.artista.pais,
        canciones: e.canciones, discogs_master: e.discogs_master || '', discogs_release: e.discogs_release || '', mbid_grupo: x.mbid || '',
        edicion: e.descripcion || '', sello: e.sello || '', avisos: (e.avisos || []).concat(x.tributo ? ['¿Tributo? (lo marcó Discogs)'] : []),
        spotify: le.spotify, youtube: le.youtube }, $('go'));
    };
  }
  function guardarTextos() { if ($('pres')) P.pres = $('pres').value; if ($('lnkS')) P.lnkS = $('lnkS').value.trim(); if ($('lnkY')) P.lnkY = $('lnkY').value.trim(); }
  /** Enlaces pegados (17-nov): cada uno debe ser de su sitio; si no, se avisa y no se envía. Devuelve {spotify, youtube} o null. */
  function leerEnlaces() {
    var s = P.lnkS || '', y = P.lnkY || '';
    var host = function (u) { var m = /^https?:\/\/([^\/?#]+)/i.exec(u); return m ? m[1].toLowerCase() : ''; };
    if (s && !/(^|\.)(spotify\.com|spotify\.link)$/.test(host(s))) { toast('Ese enlace no parece de Spotify. Revisa que empiece por https://open.spotify.com/'); return null; }
    if (y && !/(^|\.)(youtube\.com|youtu\.be)$/.test(host(y))) { toast('Ese enlace no parece de YouTube Music. Revisa que empiece por https://music.youtube.com/'); return null; }
    return { spotify: s, youtube: y };
  }
  function pasoManual(pre) {   // 3E: último recurso; Chiquito lo revisa
    pre = pre || {};
    P.enDiscos = false;
    var h = topProp(tituloTipo(), true, 3) + '<h2>Escribirlo a mano</h2><div class="note">Úsalo solo si la búsqueda no lo encuentra. Chiquito lo revisa antes de cerrarlo.' + (pre.nota ? '<br>' + esc(pre.nota) : '') + '</div>' +
      '<label class="f">Banda<input type="text" id="mb" value="' + esc(pre.banda || '') + '"></label>' +
      '<label class="f">Álbum<input type="text" id="md" value="' + esc(pre.disco || '') + '"></label>' +
      '<div class="row"><label class="f" style="flex:1">Año<input type="text" id="ma" inputmode="numeric" value="' + esc(pre.anio || '') + '"></label><label class="f" style="flex:2">País de la banda<input type="text" id="mp" value="' + esc(pre.pais || (P.artista && P.artista.pais) || '') + '"></label></div>' +
      '<button type="button" class="btn ghost" id="mbus">🔎 Buscar las canciones</button><div id="mbusr" class="list"></div>' +   // 2-dic (backlog 70)
      '<span class="muted" style="font-size:12.5px">Escribe arriba la banda y el álbum y toca «Buscar las canciones»: si el álbum está, la app pone las canciones sola.</span>' +
      '<label class="f">Canciones (una por línea, en orden)<textarea id="mc" style="min-height:180px">' + esc(pre.canciones || '') + '</textarea></label>' +
      '<label class="f">Presentación (opcional)<textarea id="pres">' + esc(P.pres || '') + '</textarea></label>' +
      '<label class="f">Enlace del álbum en Spotify (opcional)<input type="text" id="lnkS" placeholder="Pega aquí el enlace de Spotify" value="' + esc(P.lnkS || '') + '" autocapitalize="off" autocomplete="off"></label>' +
      '<label class="f">Enlace del álbum en YouTube Music (opcional)<input type="text" id="lnkY" placeholder="Pega aquí el enlace de YouTube Music" value="' + esc(P.lnkY || '') + '" autocapitalize="off" autocomplete="off"></label>' +
      '<span class="muted" style="font-size:12.5px">Si los dejas vacíos, los botones de la propuesta abren la búsqueda del álbum (YouTube Music lo busca solo cuando puede).</span>' +
      quePasa() + '<button class="btn" id="go">Proponer</button>';
    abrirHoja(h);
    $('back').onclick = function () { P.disco ? pasoDiscos() : pasoBuscar(P.res); };
    $('mbus').onclick = function () {   // 2-dic (backlog 70): busca banda + álbum y, si está, sigue por el camino normal (con canciones)
      var b = $('mbus'), q = ($('mb').value.trim() + ' ' + $('md').value.trim()).trim();
      if (q.length < 3) { toast('Escribe primero la banda y el álbum'); return; }
      b.disabled = true; b.textContent = 'Buscando…';
      api('api_buscarDisco', q).then(function (r) {
        b.disabled = false; b.textContent = '🔎 Buscar las canciones';
        var ds = (r && r.discos || []).slice(0, 5);
        if (!ds.length) { $('mbusr').innerHTML = '<div class="note">No lo encontré: Escribe las canciones a mano, una por línea.</div>'; return; }
        $('mbusr').innerHTML = '<span class="k">¿Es uno de estos? Tócalo</span>' + ds.map(function (x, i) {
          return '<button type="button" class="pick" data-i="' + i + '">' + (x.imagen ? '<img class="th" alt="" loading="lazy" src="' + esc(x.imagen) + '">' : '<span class="th"></span>') +
            '<span class="a"><b>' + esc(x.titulo) + '</b><span>' + esc([x.banda, x.anio].filter(Boolean).join(' · ')) + '</span></span></button>';
        }).join('');
        $('mbusr').querySelectorAll('.pick').forEach(function (p) {
          p.onclick = function () { guardarTextos(); var x = ds[Number(p.getAttribute('data-i'))]; P.artista = { nombre: x.banda, codigo: '' }; cargarEdicion(x); };
        });
      }).catch(function (e) { b.disabled = false; b.textContent = '🔎 Buscar las canciones'; toast(errMsg(e)); });
    };
    $('go').onclick = function () {
      guardarTextos();
      var le = leerEnlaces(); if (!le) return;
      if ($('mc').value.split('\n').filter(function (t) { return t.trim(); }).length < 2) { toast('Faltan las canciones: Escríbelas en el cuadro «Canciones», una por línea'); $('mc').focus(); return; }
      var d = { manual: true, spotify: le.spotify, youtube: le.youtube, banda: $('mb').value.trim(), disco: $('md').value.trim(), anio: $('ma').value.trim(), pais: $('mp').value.trim(),
        canciones: $('mc').value.split('\n').map(function (t) { return { titulo: t.trim() }; }).filter(function (c) { return c.titulo; }) };
      d.textoCanciones = $('mc').value;
      // 13-dic (backlog 82): antes de guardar, la app mira si ESE álbum está en Discogs; si está, enseña sus datos y sus canciones para elegir
      var b = $('go'); b.disabled = true; b.textContent = 'Comprobando en Discogs…';
      api('api_identificarDisco', d.banda, d.disco, d.anio).then(function (e) {
        b.disabled = false; b.textContent = 'Proponer';
        if (e && e.encontrado) pasoConfirmarDiscogs(e, d); else enviar(d, b);
      }).catch(function () { b.disabled = false; b.textContent = 'Proponer'; enviar(d, b); });   // Discogs no contesta: se guarda como siempre
    };
  }
  /** 13-dic (backlog 82): el álbum escrito a mano SÍ está en Discogs: portada, datos y canciones de Discogs, y dos caminos. */
  function pasoConfirmarDiscogs(e, d) {
    var fotos = (e.fotos && e.fotos.length) ? e.fotos : (e.portada ? [{ uri: e.portada, uri150: e.portada }] : []);
    var h = topProp(tituloTipo(), true, 3) + '<h2>Está en Discogs</h2><div class="note">Encontré el álbum que escribiste. <b>Si es este, usa sus datos:</b> queda con portada, fotos y las canciones tal como están en el álbum.</div>' +
      galHtml(fotos, '', 'Portada de ' + (e.disco || '')) +
      '<div class="ci"><span class="b">' + esc(e.banda) + '</span><span class="t" style="font-family:var(--f-head);font-weight:800;font-size:28px;text-transform:uppercase;line-height:1.05">' + esc(e.disco) + '</span>' +
      '<span class="m">' + esc([d.pais, e.anio].filter(Boolean).join(' · ')) + '</span></div>' +
      (e.descripcion ? '<div class="note"><b>Edición:</b> ' + esc(e.descripcion) + '</div>' : '') +
      (e.avisos || []).filter(function (a) { return !(d.pais && /^No se sabe el país de la banda/.test(a)); }).map(function (a) { return '<div class="warn"><span>' + esc(a) + '</span></div>'; }).join('') +   // 13-dic: si escribió el país, ese aviso sobra
      '<span class="k sec-t">Canciones según Discogs' + cnt((e.canciones || []).length) + '</span><div class="list">' + (e.canciones || []).map(function (c, i) { return '<div class="track" style="cursor:default"><span class="n">' + esc(c.pos || i + 1) + '</span><span>' + esc(c.titulo) + '</span></div>'; }).join('') + '</div>' +
      '<div class="acts" style="margin-top:14px"><button class="btn" id="usar">Usar estos datos y proponer</button><button class="btn ghost" id="mio">No es este: Seguir con lo que escribí</button></div>';
    abrirHoja(h);
    var volver = function () { pasoManual({ banda: d.banda, disco: d.disco, anio: d.anio, pais: d.pais, canciones: d.textoCanciones }); };
    $('back').onclick = volver;
    $('mio').onclick = function () { enviar(d, this); };
    $('usar').onclick = function () {
      enviar({ banda: e.banda, disco: e.disco, anio: e.anio || d.anio, pais: d.pais || '', pais_banda: d.pais || '', canciones: e.canciones,   // el país es el de la banda (escrito), no el de la edición
        discogs_master: e.discogs_master || '', discogs_release: e.discogs_release || '', edicion: e.descripcion || '', sello: e.sello || '', avisos: (e.avisos || []).filter(function (a) { return !(d.pais && /^No se sabe el país de la banda/.test(a)); }),
        spotify: d.spotify, youtube: d.youtube }, this);
    };
  }
  function enviar(d, boton) {
    delete d.textoCanciones;
    d.tipo = P.tipo === 'cumpleaños' ? 'cumpleaños' : 'normal';
    d.presentacion = P.pres || '';
    if (P.por) d.por = P.por;
    var txt = boton.getAttribute('data-txt0') || boton.textContent; boton.disabled = true; boton.textContent = 'Guardando…';
    var antes = (P.mbProm && !d.manual && !d.pais_banda) ? P.mbProm.then(function () { if (P.artista && P.artista.pais) { d.pais = d.pais || P.artista.pais; d.pais_banda = P.artista.pais; } }) : Promise.resolve();
    antes.then(function () { return api('api_propose', d); }).then(function (r) {
      var h = topProp('Listo') + '<div class="winner"><span class="k" style="color:var(--gold)">Propuesta abierta</span><span class="s">' + esc(d.disco) + '</span><span class="muted">' + esc(d.banda) + ' · ya se puede votar en la app</span></div>' +
        cajaMensaje(r.mensaje, 'Anúncialo en el grupo') + (r.arranca ? cajaMensaje(r.arranca, 'Y esta empieza una ronda nueva') : '') +
        '<div class="note"><b>Y ahora:</b> copia el mensaje de arriba y pégalo en el grupo de WhatsApp. Los demás votan desde la app; tú también puedes votar ya.</div>' +
        '<button class="btn ghost" id="verla">Ver la propuesta y votar</button>' +
        (S && S.me && S.me.esAdmin ? '<button class="linkb" id="erapru">¿Era una prueba? Corregirla o cancelarla</button>' : '');
      abrirHoja(h); $('back').onclick = cerrarHoja; $('verla').onclick = function () { abrirRonda(r.id); };
      if ($('erapru')) $('erapru').onclick = function () { editarRonda(r.id); };
      cargar(true);
    }).catch(function (e) {
      if (!(e && e.red)) { toast(errMsg(e)); boton.disabled = false; boton.textContent = txt; return; }
      // Se cortó la conexión justo al guardar: se comprueba si la propuesta quedó abierta, para no mandarla dos veces
      boton.textContent = 'Comprobando…';
      api('api_state').then(function (st) {
        S = st; memoPon('estado', st);
        var n = function (x) { return String(x || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
        var ya = (st.abiertas || []).filter(function (r) { return n(r.banda) === n(d.banda) && n(r.disco) === n(d.disco); })[0];
        if (ya) { toast('La propuesta SÍ quedó guardada'); cerrarHoja(); render(); abrirRonda(ya.id); return; }
        toast('La propuesta NO se guardó (se cortó la conexión). Toca «Proponer» otra vez.'); boton.disabled = false; boton.textContent = txt;
      }).catch(function () { toast('Sin conexión. Antes de repetirla, abre la app de nuevo y mira si la propuesta ya aparece.'); boton.disabled = false; boton.textContent = txt; });
    });
  }

  /* ---------- Historial (4A–4F) ---------- */
  var H = { vista: 'numero', filtro: '', valor: '', q: '', campo: '', items: [], total: 0, filtros: null, playlist: false, letra: '', orden: '' };
  function vistaHistorial() {
    var v = $('view');
    document.body.setAttribute('data-hf', H.filtro === 'póstuma' && !H.playlist ? 'postuma' : '');   // 28-nov (Carlos): con «Póstumas», el cementerio de cruces blancas
    var chips = [['numero', 'Por número'], ['az', 'A–Z'], ['playlist', 'Playlist A–Z']].map(function (c) {
      var on = c[0] === 'playlist' ? H.playlist : (!H.playlist && H.vista === c[0]);
      return '<button class="fchip' + (on ? ' on' : '') + '" data-v="' + c[0] + '">' + c[1] + '</button>';
    }).join('') + (H.playlist ? '' : '<button class="fchip" id="hord" title="Cambiar el orden">⇅ ' + (H.vista === 'az' ? (H.orden ? 'Z→A' : 'A→Z') : (H.orden ? 'Antiguas primero' : 'Nuevas primero')) + '</button>');   // 22-nov (backlog 23)
    var f = H.filtros, filtros = '';
    if (f && !H.playlist) {
      filtros = '<div class="chips">' + [['', 'Todas'], ['cumpleaños', '🎂 Cumpleaños · ' + f.cumpleanos], ['póstuma', '✝️ Póstumas · ' + f.postumas], ['abiertas', 'Abiertas']].map(function (c) {
        return '<button class="fchip sm' + (H.filtro === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>';
      }).join('') + '<select id="fdec" class="fsel' + (H.filtro === 'decada' ? ' on' : '') + '"><option value="">Década</option>' + f.decadas.map(function (d) { return '<option value="' + d.decada + '"' + (H.filtro === 'decada' && H.valor == d.decada ? ' selected' : '') + '>' + esc(d.etiqueta) + ' · ' + d.rondas + '</option>'; }).join('') + '</select>' +
        '<select id="fmie" class="fsel' + (H.filtro === 'miembro' ? ' on' : '') + '"><option value="">Miembro</option>' + f.miembros.map(function (m) { return '<option' + (H.filtro === 'miembro' && H.valor === m.nombre ? ' selected' : '') + '>' + esc(m.nombre) + '</option>'; }).join('') + '</select>' +
        (f.rondas && f.rondas.length ? '<select id="fron" class="fsel' + (H.filtro === 'ronda' ? ' on' : '') + '"><option value="">Ronda</option>' + f.rondas.map(function (x) { return '<option value="' + x.ronda + '"' + (H.filtro === 'ronda' && String(H.valor) === String(x.ronda) ? ' selected' : '') + '>' + esc(x.etiqueta) + '</option>'; }).join('') + '</select>' : '') + '</div>';   // 21-nov: buscar por Ronda (Chiquito)
    }
    // 22-nov (backlog 27): el contador de arriba dice «propuestas» y se actualiza con cada filtro o búsqueda
    v.innerHTML = '<div class="pagehead"><h2>Historial</h2><span class="k" id="htot"' + (H.total && !H.playlist ? '' : ' hidden') + '>' + cuantasProp(H.total) + '</span></div>' +
      (H.playlist ? '' : '<form id="hs" class="hsf"><input type="search" id="hq" placeholder="' + (H.campo === 'banda' ? 'Buscar solo bandas: Kiss, Iron…' : 'Buscar: #627, ronda XLIII, banda, álbum, canción, miembro, año') + '" value="' + esc(H.q) + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
        '<button type="button" class="fchip sm' + (H.campo === 'banda' ? ' on' : '') + '" id="hqb" title="Buscar solo en el nombre de la banda">🎸 Banda</button>' +   // 28-nov (Carlos)
        '<button type="button" class="btn small ghost" id="hqx"' + (H.q ? '' : ' hidden') + '>✕ Borrar</button></form>') +
      '<div class="chips">' + chips + '</div>' + filtros +
      ((H.filtro === 'estilo' || H.filtro === 'pais' || (H.filtro === 'decada' && H.desdeNum)) && !H.playlist ? '<div class="note filtro-est">' + ({ estilo: 'Estilo', pais: 'País', decada: 'Década' })[H.filtro] + ': <b>' + esc(H.filtro === 'decada' ? 'Años ' + (Number(H.valor) < 2000 ? String(H.valor).slice(2) : H.valor) : H.valor) + '</b><button class="btn small ghost" id="festx">Quitar filtro ✕</button><button class="btn small ghost" id="festn">‹ Volver a Números</button></div>' : '') + '<div id="hl"><div class="spin"></div></div>';
    v.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { var x = b.getAttribute('data-v'); if (x === 'playlist') { H.playlist = true; } else { H.playlist = false; H.vista = x; } cargarHist(); }; });
    // 21-nov (Carlos): elegir un filtro borra la búsqueda escrita, para no quedarse atrapado en la combinación de las dos
    v.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { H.filtro = b.getAttribute('data-f'); H.valor = ''; H.q = ''; cargarHist(); }; });
    var ho = $('hord'); if (ho) ho.onclick = function () { H.orden = H.orden ? '' : 'inverso'; cargarHist(); };
    var fd = $('fdec'); if (fd) fd.onchange = function () { H.filtro = fd.value ? 'decada' : ''; H.valor = fd.value; H.q = ''; H.desdeNum = false; cargarHist(); };
    var fm = $('fmie'); if (fm) fm.onchange = function () { H.filtro = fm.value ? 'miembro' : ''; H.valor = fm.value; H.q = ''; cargarHist(); };
    var fr = $('fron'); if (fr) fr.onchange = function () { H.filtro = fr.value ? 'ronda' : ''; H.valor = fr.value; H.q = ''; cargarHist(); };
    var fx = $('festx'); if (fx) fx.onclick = function () { H.filtro = ''; H.valor = ''; H.desdeNum = false; cargarHist(); };
    var fn = $('festn'); if (fn) fn.onclick = function () { H.filtro = ''; H.valor = ''; TAB = 'numeros'; $('tabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === 'numeros'); }); render(); };
    // Búsqueda (14-nov): busca sola mientras se escribe, y al borrar el texto vuelve la lista completa.
    // Antes solo cambiaba al pulsar «Buscar» en el teclado: si se borraba el texto, la búsqueda vieja seguía puesta.
    var hs = $('hs'), hq = $('hq'), hqx = $('hqx');
    var buscaYa = function (v) {
      v = String(v || '').trim(); if (hqx) hqx.hidden = !v; if (v === H.q) return; H.q = v;
      // 21-nov (Carlos): escribir una búsqueda busca en TODO el historial; si había un filtro puesto (Cumpleaños, Década…), se quita
      if (v && H.filtro) { H.filtro = ''; H.valor = ''; quitarFiltrosVisibles(); }
      cargarHist(false, true);
    };
    if (hs) hs.onsubmit = function (e) { e.preventDefault(); clearTimeout(vistaHistorial.t); buscaYa(hq.value); hq.blur(); };
    if (hq) hq.oninput = hq.onsearch = function () {
      clearTimeout(vistaHistorial.t); var v = hq.value.trim();
      if (hqx) hqx.hidden = !v;
      if (!v) { buscaYa(''); return; }                       // texto borrado: lista completa al instante
      if (v.length >= 2) vistaHistorial.t = setTimeout(function () { buscaYa(hq.value); }, 500);
    };
    if (hqx) hqx.onclick = function () { clearTimeout(vistaHistorial.t); hq.value = ''; buscaYa(''); hq.focus(); };
    // 28-nov (Carlos): «🎸 Banda» busca solo en el nombre de la banda (Kiss = la banda Kiss, no todo lo que tenga «kiss»)
    var hqb = $('hqb'); if (hqb) hqb.onclick = function () { clearTimeout(vistaHistorial.t); bandaModo(!H.campo); };
    v.onclick = function (e) { var t = e.target.closest('[data-r]'); if (t) abrirRonda(t.getAttribute('data-r')); };
  }
  function bandaModo(on) {
    H.campo = on ? 'banda' : '';
    var b = $('hqb'), q = $('hq');
    if (b) b.classList.toggle('on', on);
    if (q) { q.placeholder = on ? 'Buscar solo bandas: Kiss, Iron…' : 'Buscar: #627, ronda XLIII, banda, álbum, canción, miembro, año'; var v = q.value.trim(); if (v !== H.q) { H.q = v; var x = $('hqx'); if (x) x.hidden = !v; } }
    if (H.q) { if (H.filtro) { H.filtro = ''; H.valor = ''; quitarFiltrosVisibles(); } cargarHist(false, true); }
    else if (q && on) q.focus();
  }
  var HSEQ = 0;   // cada pedido lleva su número: una respuesta vieja que llega tarde no pisa a la nueva
  /** Pone «Todas» encendido y los desplegables en blanco sin redibujar la pantalla (el teclado no se cierra). */
  function quitarFiltrosVisibles() {
    document.querySelectorAll('#view [data-f]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-f') === ''); });
    ['fdec', 'fmie', 'fron'].forEach(function (id) { var x = $(id); if (x) { x.value = ''; x.classList.remove('on'); } });
    var fe = document.querySelector('#view .filtro-est'); if (fe) fe.remove();
  }
  function cargarHist(mas, soloLista) {
    if (!mas) {
      H.items = [];
      if (soloLista && $('hl')) $('hl').innerHTML = '<div class="spin"></div>';   // se cambia solo la lista: el cuadro de búsqueda no se toca (no pierde el teclado)
      else vistaHistorial();
    }
    if (H.playlist) return cargarPlaylist();
    var seq = ++HSEQ, q0 = H.q, c0 = H.campo;
    api('api_historial', { vista: H.vista, filtro: H.filtro, valor: H.valor, q: H.q, campo: H.q ? H.campo : '', orden: H.orden, desde: H.items.length, n: 40 }).then(function (r) {
      if (seq !== HSEQ || q0 !== H.q || c0 !== H.campo || TAB !== 'historial') return;
      if (r.filtros) { var redibujar = !H.filtros; H.filtros = r.filtros; if (redibujar && document.activeElement !== $('hq')) { H.total = r.total; vistaHistorial(); } }
      H.total = r.total; var antes = H.items.length; H.items = H.items.concat(r.items);
      if (!antes) { H.resumen = r.resumen || null; H.sugBanda = r.bandaExacta || null; }
      var ht = $('htot'); if (ht) { ht.textContent = cuantasProp(H.total); ht.hidden = !H.total || H.playlist; }
      pintarHist(antes);
    }).catch(function (e) { if (seq !== HSEQ) return; var b = $('hl'); if (b) b.innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }
  function filaHist(x) {
    var h = '';
    if (x.encabezado) h += '<div class="hhead">' + esc(String(x.encabezado).replace(/^Ronda (\d+)/, function (m, n) { return 'Ronda ' + romano(n); })) + '</div>';   // rondas en romanos, como en el cuaderno
    var tipo = x.tipo === 'cumpleaños' ? '🎂 ' : (x.tipo === 'póstuma' ? '✝️ ' : '');
    return h + '<button class="hrow" data-r="' + esc(x.id) + '">' + cover(x) + '<span class="a"><span class="t1"><span class="num">#' + esc(x.numero || '—') + '</span> ' + tipo + esc(x.banda) + ' – ' + esc(x.disco) + (x.anio ? ' <span class="muted">(' + esc(x.anio) + ')</span>' : '') + '</span>' +
      '<span class="w">' + (x.abierta ? '<span class="chip go" style="font-size:9.5px">votándose</span>' : esc(x.ganadora || '—')) + '</span>' +
      (x.coincidencia && x.coincidencia !== 'banda' && x.coincidencia !== 'disco' ? '<span class="muted" style="font-size:12px">por ' + esc(x.coincidencia) + '</span>' : '') + '</span></button>';
  }
  function cuantasProp(n) { n = Number(n) || 0; return n.toLocaleString('es-ES') + (n === 1 ? ' propuesta' : ' propuestas'); }
  /** 22-nov (backlog 27): ficha arriba del Historial de un miembro. */
  function fichaMiembro(x) {
    var fila = function (k, v) { return v || v === 0 ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    var disco = function (r) { return r ? '<button class="linkb" data-r="' + esc(r.id) + '">#' + esc(r.numero) + ' · ' + esc(r.banda) + ' – ' + esc(r.disco) + '</button>' : ''; };
    return '<div class="card ficha-m"><div class="fm-h"><span class="nm">' + esc(x.nombre) + '</span>' + (x.titulo ? parche(x.titulo, 'fm-p') + '<span class="k">' + esc(x.titulo) + '</span>' : '') + '</div><dl class="facts">' +
      (function () { var s = (S.skulls || []).filter(function (k) { return k.nombre === x.nombre; })[0]; return s && s.ciudad ? fila('Vive en', lugar(s)) : ''; })() +   // 26-nov
      fila('Propuestas', '<b>' + x.propuestas + '</b>' + (x.cumpleanos ? ' · 🎂 ' + x.cumpleanos + ' de cumpleaños' : '')) +
      fila('La primera', disco(x.primera)) + (x.ultima && x.primera && x.ultima.id !== x.primera.id ? fila('La última', disco(x.ultima)) : '') +
      (x.rondas ? fila('Votos', '<b>' + x.votos + '</b> de ' + x.rondas + ' · ' + String(x.participacion).replace('.', ',') + '&nbsp;%') : '') +
      (x.votos ? fila('Acierto', 'Votó la ganadora el <b>' + String(x.acierto).replace('.', ',') + '&nbsp;%</b> de las veces') : '') +
      (x.racha ? fila('Mejor racha', '<b>' + x.racha + '</b> votaciones seguidas') : '') +
      fila('Década favorita', esc(String(x.decada || '').replace(/^(\d{4})s$/, function (m, y) { return 'Años ' + (y < 2000 ? y.slice(2) : y); }))) + fila('Estilo favorito', esc(x.estilo)) + fila('País favorito', esc(x.pais)) +
      '</dl></div>';
  }
  function pintarHist(antes) {
    var box = $('hl'); if (!box) return;
    if (!H.items.length) { box.innerHTML = '<div class="note">' + (H.campo === 'banda' && H.q ? 'No hay ninguna banda con «' + esc(H.q) + '». Toca «🎸 Banda» para buscar en todo' : 'No encontré nada' + (H.q ? ' con «' + esc(H.q) + '»' : '') + (H.filtro ? ' con el filtro puesto. Toca «Todas» para quitarlo' : '')) + '.</div>'; return; }
    if (!antes) {
      box.innerHTML = (H.resumen && H.filtro === 'miembro' ? fichaMiembro(H.resumen) : '') +
        (H.sugBanda && !H.campo ? '<button class="fchip sug-banda" id="hsugb">🎸 Ver solo la banda ' + esc(H.sugBanda.banda) + ' (' + H.sugBanda.n + ')</button>' : '') +   // 28-nov (Carlos)
        '<div class="list" id="hll"></div>';
      var sb = $('hsugb'); if (sb) sb.onclick = function (e) { e.stopPropagation(); bandaModo(true); };
    }
    var mas = $('hmas'); if (mas) mas.remove();
    $('hll').insertAdjacentHTML('beforeend', H.items.slice(antes).map(filaHist).join(''));
    if (H.items.length < H.total) {
      box.insertAdjacentHTML('beforeend', '<button class="btn ghost" id="hmas">Ver más (' + (H.total - H.items.length) + ')</button>');
      $('hmas').onclick = function () { this.disabled = true; this.textContent = 'Cargando…'; cargarHist(true); };
      if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); var b = $('hmas'); if (b && !b.disabled) b.click(); } }); io.observe($('hmas')); }
    }
    portadasHist(H.items.slice(antes).map(function (x) { return x.id; }));
  }
  /** Portadas de 8 en 8 (límite de Discogs), a medida que se cargan las filas. */
  function portadasHist(ids) {
    if (!ids.length) return;
    var lote = ids.slice(0, 8);
    api('api_portadas', lote).then(function (m) {
      Object.keys(m).forEach(function (id) {
        var row = document.querySelector('.hrow[data-r="' + id + '"] .cover'); if (!row || row.classList.contains('pic')) return;
        row.classList.add('pic'); row.insertAdjacentHTML('beforeend', '<img alt="" loading="lazy" src="' + esc(m[id].portada) + '" onerror="this.parentNode.classList.remove(\'pic\');this.remove()">');
      });
      if (Object.keys(m).length && !$('hdgs')) { var l = $('hl'); if (l) l.insertAdjacentHTML('afterend', '<a class="dgs" id="hdgs" style="align-self:center" target="_blank" rel="noopener" href="https://www.discogs.com">Portadas: Data provided by Discogs.</a>'); }
      portadasHist(ids.slice(8));
    }).catch(function () {});
  }
  function cargarPlaylist() {   // 4E
    api('api_playlist', { letra: H.letra || 'A' }).then(function (p) {
      H.letra = p.letra || 'A';
      var h = '<div class="letters">' + p.letras.map(function (l) { return '<button class="fchip sm' + (l === H.letra ? ' on' : '') + '" data-l="' + esc(l) + '">' + esc(l) + '</button>'; }).join('') + '</div>' +
        '<div class="row"><button class="btn ghost" id="pcopy">Copiar la ' + esc(H.letra) + ' para WhatsApp</button></div>' +
        '<div class="plist">' + p.bandas.map(function (b) {
          return '<div class="pb"><b>' + esc(b.banda) + '</b>' + b.discos.map(function (d) {
            return '<button class="pd" data-r="' + esc(d.id) + '"><span><span class="num">#' + esc(d.numero || '—') + '</span> ' + esc(d.disco) + (d.anio ? ' <span class="muted">(' + esc(d.anio) + ')</span>' : '') + '</span><span class="w">' + esc(d.ganadora) + '</span></button>';
          }).join('') + '</div>';
        }).join('') + '</div>' + '<textarea id="ptxt" readonly hidden>' + esc(p.texto) + '</textarea>';
      $('hl').innerHTML = h;
      $('hl').querySelectorAll('[data-l]').forEach(function (b) { b.onclick = function () { H.letra = b.getAttribute('data-l'); $('hl').innerHTML = '<div class="spin"></div>'; cargarPlaylist(); }; });
      $('pcopy').onclick = function () { copiar(p.texto, $('ptxt')); };
    }).catch(function (e) { $('hl').innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }

  /* ---------- Números (5A–5D) ---------- */
  function pct(n) { return (Math.round(Number(n) * 10) / 10).toString().replace('.', ',') + ' %'; }
  function miles(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function botonMas(txt, cuerpo) { return '<button class="btn ghost small mas" data-mas="' + esc(txt) + '">' + esc(txt) + ' ▾</button><div class="rk-todos" hidden>' + cuerpo + '</div>'; }
  function ranking(titulo, que, lista, valor, extra, todos, txtMas) {
    if (!lista || !lista.length) return '';
    var fila = function (x, i) { return '<div class="rk"><span class="pos">' + (i + 1) + '</span><span class="nm">' + esc(x.nombre || (x.a + ' & ' + x.b)) + (x.pocos ? ' <span class="muted" style="font-size:12px">(' + x.votos + (x.votos === 1 ? ' voto' : ' votos') + ')</span>' : '') + '</span><span class="v">' + valor(x) + '</span></div>' + (extra ? extra(x, i) : ''); };
    var mas = todos && todos.length > lista.length ? botonMas(txtMas || 'Mostrar todos (' + todos.length + ')', todos.map(fila).join('')) : '';
    return '<div class="rank"><div class="rk-h">' + parche(titulo, 'rk-p') + '<b>' + titulo + '</b><span class="muted">' + que + '</span></div><div class="rk-top">' + lista.map(fila).join('') + '</div>' + mas + '</div>';
  }
  /** Récords con lista de rondas: los primeros y «Mostrar más». */
  function rankingRondas(titulo, que, lista, todas, derecha) {
    if (!lista || !lista.length) return '';
    var fila = function (r) { return filaRonda(r, derecha(r)); };
    var mas = todas && todas.length > lista.length ? botonMas('Mostrar las ' + todas.length + ' primeras', '<div class="list">' + todas.map(fila).join('') + '</div>') : '';
    return '<div class="rank"><div class="rk-h"><b>' + titulo + '</b>' + (que ? '<span class="muted">' + que + '</span>' : '') + '</div><div class="list rk-top">' + lista.map(fila).join('') + '</div>' + mas + '</div>';
  }
  function barrasMas(titulo, que, arr, n, fmt, toca) {
    if (!arr || !arr.length) return '';
    var mas = arr.length > n ? botonMas('Mostrar todos (' + arr.length + ')', barrasSimple(arr, fmt, toca)) : '';
    return '<div class="rank"><div class="rk-h"><b>' + titulo + '</b>' + (que ? '<span class="muted">' + que + '</span>' : '') + '</div><div class="rk-top">' + barrasSimple(arr.slice(0, n), fmt, toca) + '</div>' + mas + '</div>';
  }
  function barrasSimple(arr, fmt, toca) {   // toca: nombre del atributo si cada fila se puede tocar (p. ej. 'data-estilo')
    var max = Math.max.apply(null, arr.map(function (x) { return x[1]; }).concat([1]));
    return '<div class="sec">' + arr.map(function (x) {
      if (toca) return '<button type="button" class="sb toca" ' + toca + '="' + esc(x[2] != null ? x[2] : x[0]) + '"><span>' + esc(x[0]) + ' ›</span><span class="bb"><i style="width:' + Math.round(x[1] * 100 / max) + '%"></i></span><span class="v">' + (fmt ? fmt(x[1]) : x[1]) + '</span></button>';
      return '<div class="sb"><span>' + esc(x[0]) + '</span><span class="bb"><i style="width:' + Math.round(x[1] * 100 / max) + '%"></i></span><span class="v">' + (fmt ? fmt(x[1]) : x[1]) + '</span></div>';
    }).join('') + '</div>';
  }
  function filaRonda(r, derecha) {
    return '<button class="hrow" data-r="' + esc(r.id) + '"><span class="num" style="min-width:44px">#' + esc(r.numero) + '</span><span class="a"><span class="t1">' + esc(r.banda) + ' – ' + esc(r.disco) + '</span><span class="w">' + esc(r.ganadora || '') + '</span></span>' + (derecha ? '<span class="muted" style="margin-left:auto;font-size:12.5px;text-align:right;white-space:nowrap">' + derecha + '</span>' : '') + '</button>';
  }
  var NUM = null, NUM_AT = 0;
  function vistaNumeros() {
    var v = $('view');
    v.innerHTML = '<div class="pagehead"><h2>Números</h2></div><div class="spin"></div>';
    v.onclick = function (e) {
      var m = e.target.closest('[data-mas]');
      if (m) {   // la lista completa sustituye a la corta (no se repiten los primeros)
        var box = m.nextElementSibling, corta = m.previousElementSibling, abrir = box.hidden;
        box.hidden = !abrir; if (corta && corta.classList.contains('rk-top')) corta.hidden = abrir;
        m.textContent = abrir ? 'Mostrar menos ▴' : m.getAttribute('data-mas') + ' ▾';
        return;
      }
      var es = e.target.closest('[data-estilo],[data-pais],[data-decada]');
      if (es) {   // Historial con solo los álbumes de ese estilo, país o década (28-nov: país y década, backlog 19)
        var tipo = es.hasAttribute('data-estilo') ? 'estilo' : (es.hasAttribute('data-pais') ? 'pais' : 'decada');
        H.playlist = false; H.q = ''; H.filtro = tipo; H.valor = es.getAttribute('data-' + tipo); H.desdeNum = true; TAB = 'historial';
        $('tabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === 'historial'); });
        render(); window.scrollTo(0, 0); return;
      }
      var t = e.target.closest('[data-r]'); if (t) abrirRonda(t.getAttribute('data-r'));
    };
    var pintaNum = function (s) {
      NUM = s; var rc = s.records, pr = s.proponentes, rk = s.rankings;
      var h = '<div class="pagehead"><h2>Números</h2><span class="k">' + miles(s.rondas) + ' rondas</span></div>';
      h += '<div class="tiles"><div class="tile"><b>' + miles(s.rondas) + '</b><span class="muted">rondas cerradas</span></div><div class="tile"><b>' + miles(s.bandas) + '</b><span class="muted">bandas distintas</span></div>' +
        '<div class="tile"><b>' + rc.empates + '</b><span class="muted">empates · ' + rc.empatesDoble + ' los decidió el voto doble</span></div><div class="tile"><b>' + pct(rc.tituloGana) + '</b><span class="muted">de las veces gana la canción que da nombre al álbum</span></div></div>';
      var td = rk.todos || {}, ptd = pr.todos || {};
      h += '<span class="k sec-t grp">Los que votan</span>';
      h += ranking('Participación', 'De las rondas en las que estaba en el grupo, a cuántas respondió con un voto', rk.participacion, function (x) { return pct(x.participacion); }, null, td.participacion);
      h += ranking('Ojo de ganador', 'Con qué frecuencia su voto fue para la canción que terminó ganando', rk.ojo, function (x) { return pct(x.ojo); }, null, td.ojo);
      h += ranking('Lobo solitario', 'Con qué frecuencia votó una canción que nadie más votó', rk.lobo, function (x) { return pct(x.solo); }, null, td.lobo);
      h += ranking('Racha', 'La racha más larga de cada uno: Rondas seguidas votando sin faltar. «En curso» = esa racha sigue viva hoy', rk.racha, function (x) { return x.racha + (x.rachaActual === x.racha ? ' <span class="chip done" style="font-size:9px;padding:2px 6px">en curso</span>' : ''); }, null, td.racha);
      // 17-nov (Carlos): para reírse un poco de los amigos. Solo cuentan los votos con fecha (desde la #906 y en la app).
      if ((rk.tardios && rk.tardios.length) || (rk.apaga && rk.apaga.length) || (rk.tortuga && rk.tortuga.length)) {
        h += '<span class="k sec-t grp">Los que llegan tarde</span>';
        h += ranking('El que llega cuando ya se fueron todos', 'Votos que llegaron con la ronda ya cerrada. Cuentan igual, pero quedan anotados', rk.tardios, function (x) { return x.tardios + (x.tardios === 1 ? ' voto' : ' votos'); }, null, td.tardios);
        h += ranking('El apagaluces', 'Cuántas veces fue el último en votar antes del cierre: El que apaga la luz y cierra la puerta', rk.apaga, function (x) { return x.apaga + (x.apaga === 1 ? ' vez' : ' veces'); }, null, td.apaga);
        h += ranking('La tortuga', 'Días de media entre la propuesta y su voto (mínimo 10 votos con fecha)', rk.tortuga, function (x) { return String(x.tortuga).replace('.', ',') + ' días'; }, null, td.tortuga);
        h += '<p class="muted" style="font-size:12.5px;margin:-4px 0 14px">Solo cuentan los votos con fecha: Desde la #906 (chat de WhatsApp) y los de la app.</p>';
      }
      h += '<span class="k sec-t grp">Afinidad</span>';
      // Afinidad (14-nov): arriba, las 5 parejas más fuertes sin repetir a nadie; detrás, una línea por persona
      var apm = s.afinidadPorMiembro || [];
      var porPersona = apm.length ? botonMas('Ver el de cada uno (' + apm.length + ')', apm.map(function (m) {
        var lin = function (et, x) { return '<span class="afe">' + et + '</span><span class="afn">' + esc(x.con) + '</span><span class="afp">' + pct(x.pct) + '</span>'; };
        return '<div class="afm"><div class="afm-n">' + esc(m.nombre) + (m.pocos ? ' <span class="muted">(pocos álbumes en común: ' + m.alma.juntos + ')</span>' : '') + '</div>' +
          '<div class="afm-g">' + lin('💀 Alma gemela', m.alma) + lin('⚡ Opuesto', m.opuesto) + '</div></div>';
      }).join('')) : '';
      h += ranking('Almas gemelas', 'Las parejas que más veces votaron la misma canción. Cada persona sale una sola vez', s.almas, function (x) { return pct(x.pct); });
      h += ranking('Polos opuestos', 'Las parejas que menos veces votaron la misma canción. Cada persona sale una sola vez', s.opuestos, function (x) { return pct(x.pct); });
      if (porPersona) h += '<div class="rank"><div class="rk-h rk-2p">' + parche('Polos opuestos', 'rk-p') + parche('Almas gemelas', 'rk-p rk-p2') + '<b>El alma gemela y el opuesto de cada uno</b><span class="muted">Con quién coincide más y con quién menos cada miembro</span></div>' + porPersona + '</div>';
      h += '<span class="k sec-t grp">Los que proponen</span>';
      h += ranking('El profeta', 'En sus propias propuestas, qué porcentaje de las veces ganó la canción que él mismo votó', pr.profeta, function (x) { return pct(x.profeta); }, null, ptd.profeta);
      h += ranking('El que une', 'Qué tan de acuerdo estuvo el grupo con sus álbumes: Más alto = los votos se juntaron en una sola canción', pr.une, function (x) { return pct(x.une); }, null, ptd.une);
      h += ranking('El explorador', 'Qué porcentaje de sus propuestas fue una banda que el grupo nunca había propuesto', pr.explorador, function (x) { return pct(x.explorador); }, null, ptd.explorador);
      var albs = function (n) { return n + (n === 1 ? ' álbum' : ' álbumes'); };   // 28-nov (Carlos): por cuántos álbumes viejos o nuevos propone, no por el año medio
      h += ranking('El arqueólogo', 'Cuántos álbumes anteriores a 1980 ha propuesto', pr.arqueologo, function (x) { return albs(x.viejos || 0); }, null, ptd.arqueologo);
      h += ranking('El moderno', 'Cuántos álbumes de 2010 en adelante ha propuesto', pr.moderno, function (x) { return albs(x.nuevos || 0); }, null, ptd.moderno);
      h += '<span class="k sec-t grp">Récords</span>';
      h += rankingRondas('Las más unánimes', 'Propuestas donde más gente votó la misma canción (mínimo 8 votos)', rc.unanimes, rc.unanimesTodas, function (r) { return r.ganadoraVotos + ' de ' + r.votos; });
      h += rankingRondas('Las más divididas', 'Propuestas con más canciones distintas votadas (mínimo 8 votos)', rc.divididas, rc.divididasTodas, function (r) { return r.distintas + ' canciones'; });
      h += rankingRondas('Los álbumes más antiguos', 'Los álbumes más viejos que se han propuesto en el grupo', rc.antiguos, rc.antiguosTodos, function (r) { return r.anio; });   // 28-nov (backlog 18)
      h += rankingRondas('Los álbumes más nuevos', 'Los álbumes más recientes que se han propuesto en el grupo', rc.nuevos, rc.nuevosTodos, function (r) { return r.anio; });
      h += barrasMas('Las bandas más propuestas', 'Cuántos de sus álbumes se han propuesto en el grupo', rc.topBandas, 10);
      h += '<div class="rank"><div class="rk-h"><b>Por década</b><span class="muted">Toca una década para ver sus álbumes. Cuántos álbumes propuestos salieron en cada década</span></div>' + barrasSimple(s.decadas.map(function (d) { return [d[0].replace(/^19|^20/, "'").replace('s', 's'), d[1], String(d[0]).slice(0, 4)]; }), null, 'data-decada') + '</div>';   // 28-nov (backlog 19)
      if (s.estilos && s.estilos.length) h += barrasMas('Por estilo', 'Toca un estilo para ver sus álbumes. Según Discogs; un álbum puede tener varios estilos', s.estilos, 10, null, 'data-estilo');
      if (s.paises && s.paises.length) h += barrasMas('Por país', 'Toca un país para ver sus álbumes. País de origen de la banda de cada álbum propuesto', s.paises, 10, null, 'data-pais');   // 28-nov (backlog 19)
      // 2-dic (Carlos): «Las Calaveras», con sus propios títulos y rankings (sus votos cuentan también arriba, con todos)
      var CV = s.calaveras;
      if (CV && CV.miembros && CV.miembros.length) {
        h += '<span class="k sec-t grp">Las Calaveras</span><div class="calb"><img src="img/v2/ph_calaveras.jpg" alt=""><span>Las Calaveras</span></div>';
        h += '<div class="calcards">' + CV.miembros.map(function (x) {
          return '<div class="calcard">' + (x.titulo ? parche(x.titulo.titulo, 'calp') : '<img class="parche calp" src="img/parches/parche_calavera.webp" alt="">') + '<b>' + esc(x.nombre) + '</b>' +
            (x.titulo ? '<span class="gold">' + esc(x.titulo.titulo) + '</span><small class="muted">' + esc(x.titulo.porque) + '</small>' : '<small class="muted">Su título llega con sus primeros ' + CV.minVotos + ' votos' + (x.votos ? ' (lleva ' + x.votos + ')' : '') + '</small>') + '</div>';
        }).join('') + '</div>';
        var vC = { votos: function (x) { return x.votos + (x.votos === 1 ? ' voto' : ' votos'); }, ojo: function (x) { return pct(x.ojo); }, solo: function (x) { return pct(x.solo); }, madruga: function (x) { return x.madruga + (x.madruga === 1 ? ' vez' : ' veces'); } };
        (CV.titulos || []).forEach(function (T) { var l = (CV.rankings || {})[T.k] || []; if (l.length) h += ranking(T.t, T.txt.charAt(0).toUpperCase() + T.txt.slice(1) + ' (mínimo ' + CV.minVotos + ' votos)', l, vC[T.k]); });
      }
      h += '<p class="foot">Las rondas del historial cuentan solo mientras cada uno estaba en el grupo.</p>';
      v.innerHTML = h;
    };
    var mem = NUM || memoLee('numeros'), fresco = NUM_AT && Date.now() - NUM_AT < 120000;
    if (mem) pintaNum(mem);
    if (fresco) return;
    api('api_stats11').then(function (s) {
      NUM_AT = Date.now(); memoPon('numeros', s);
      if (mem && JSON.stringify(s) === JSON.stringify(mem)) { NUM = s; return; }
      if (TAB === 'numeros' && !v.querySelector('.rk-todos:not([hidden])')) pintaNum(s); else NUM = s;
    }).catch(function (e) { if (!mem && TAB === 'numeros') v.innerHTML = '<div class="pagehead"><h2>Números</h2></div><div class="err">' + esc(errMsg(e)) + '</div>'; });
  }

  /* ---------- Yo (6A–6G) ---------- */
  var MES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  /** 22-nov (backlog 20, texto aprobado por Carlos): «Créditos», plegado al final de Inicio. */
  /** 25-nov (Chiquito): «Los Skulls», plegado en Inicio: activos, en pausa, exmiembros y «En memoria», con WhatsApp directo. */
  /** 26-nov (Carlos): títulos de sección más grandes; la cuenta va aparte, en dorado. */
  function cnt(x) { return ' <span class="cnt">· ' + x + '</span>'; }
  /** 26-nov (Carlos): bandera a partir del código de dos letras del país (CO → 🇨🇴). */
  function bandera(cc) { cc = String(cc || '').toUpperCase(); return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65) : ''; }
  function lugar(x) { return x && x.ciudad ? '📍 ' + esc(x.ciudad) + (bandera(x.pais) ? ' ' + bandera(x.pais) : '') : ''; }
  var PAISES_ = [['CO', 'Colombia'], ['ES', 'España'], ['GB', 'Reino Unido'], ['CH', 'Suiza'], ['US', 'Estados Unidos'], ['CA', 'Canadá'], ['MX', 'México'], ['AR', 'Argentina'], ['CL', 'Chile'], ['PE', 'Perú'], ['EC', 'Ecuador'], ['VE', 'Venezuela'], ['PA', 'Panamá'], ['DE', 'Alemania'], ['FR', 'Francia'], ['IT', 'Italia'], ['NL', 'Países Bajos'], ['PT', 'Portugal'], ['AU', 'Australia']];
  function losSkulls() {
    var L = S.skulls || []; if (!L.length) return '';
    var de = function (g) { return L.filter(function (x) { return x.grupo === g; }); };
    var fila = function (x) {
      var b = x.wa ? '<a class="btn ghost small wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(x.wa) + '" aria-label="WhatsApp de ' + esc(x.via || x.nombre) + '">WhatsApp</a>' : '<span class="muted" style="font-size:13px">Sin número</span>';
      return '<div class="skrow"><span><button class="sknom" data-hm="' + esc(x.nombre) + '">' + esc(x.nombre) + '</button>' + (x.via ? ' <span class="muted" style="font-size:13px">· vía ' + esc(x.via) + '</span>' : '') + (x.ciudad ? '<span class="skcity">' + lugar(x) + '</span>' : '') + '</span>' + b + '</div>';   // 26-nov: ciudad
    };
    var bloque = function (t, xs, conWa, plegar) {   // 26-nov (Carlos): títulos grandes; ACTIVOS plegable
      if (!xs.length) return '';
      var cab = t + cnt(xs.length);
      if (plegar) return '<details class="skgrp"><summary class="sk-h">' + cab + '</summary>' + (conWa ? '<div class="sklist">' + xs.map(fila).join('') + '</div>' : '<p class="sknames">' + xs.map(function (x) { return '<button class="sknom" data-hm="' + esc(x.nombre) + '">' + esc(x.nombre) + '</button>'; }).join(', ') + '</p>') + '</details>';   // 28-nov: también sin WhatsApp (Exmiembros)
      return '<p class="sk-h">' + cab + '</p>' + (conWa ? '<div class="sklist">' + xs.map(fila).join('') + '</div>' : '<p class="sknames">' + xs.map(function (x) { return '<button class="sknom" data-hm="' + esc(x.nombre) + '">' + esc(x.nombre) + '</button>'; }).join(', ') + '</p>');
    };
    var cal = L.filter(function (x) { return x.calavera && (x.grupo === 'activo' || x.grupo === 'pausa'); });   // 2-dic (Carlos): «Las Calaveras», bloque propio
    var act = de('activo').filter(function (x) { return !x.calavera; }), pau = de('pausa').filter(function (x) { return !x.calavera; }), ex = de('ex'), mem = de('memoria'), hon = CFG.HONOR;
    var honor = hon && hon.nombre ? '<div class="skhonor"><p class="sk-h">MIEMBRO DE HONOR</p><p class="skh-n"><button class="sknom" data-hq="' + esc(hon.buscar || hon.nombre) + '">' + esc(hon.nombre).replace(/[«»]/g, function (q) { return '<span class="gq">' + q + '</span>'; }) + '</button></p>' +
      '<p class="cr-f">' + esc([hon.titulo, hon.texto].filter(Boolean).join('. ')) + '</p></div>' : '';   // 25-nov (Carlos): Victor «Burbuja»
    return '<details class="skulls"><summary class="btn ghost skbtn">💀 Los Skulls · ' + (act.length + pau.length + cal.length) + '</summary><div class="note creditos skbody"><div class="cr">' + honor +   // 25-nov (Chiquito): un botón de verdad
      (function () {   // 26-nov (Carlos): «Desde 9 ciudades en 4 países»
        var c = {}, p = {}; act.concat(pau).forEach(function (x) { if (x.ciudad) { c[String(x.ciudad).toLowerCase() + '|' + x.pais] = 1; if (x.pais) p[x.pais] = 1; } });
        var nc = Object.keys(c).length, np = Object.keys(p).length;
        return nc ? '<p class="cr-f skdesde">🌎 Desde ' + nc + (nc === 1 ? ' ciudad' : ' ciudades') + (np > 1 ? ' en ' + np + ' países' : '') + '</p>' : '';
      })() +
      bloque('ACTIVOS', act, true, true) +
      (cal.length ? '<details class="skgrp skcal"><summary class="sk-h"><img class="parche skcal-p" src="img/parches/parche_calavera.webp" alt="">LAS CALAVERAS' + cnt(cal.length) + '</summary><img class="skcal-b" src="img/v2/ph_calaveras.jpg" alt="" loading="lazy"><div class="sklist">' + cal.map(fila).join('') + '</div></details>' : '') +
      bloque('EN PAUSA', pau, true, true) + bloque('EXMIEMBROS', ex, false, true) +
      (function () {   // 28-nov (Carlos): Victor «Burbuja» también en «En memoria», junto a los exmiembros que ya no están
        var L = mem.map(function (x) { return { nombre: x.nombre, q: (/«([^»]+)»/.exec(x.nombre) || [])[1] || x.nombre.split(' ')[0] }; });
        if (hon && hon.nombre) L.push({ nombre: hon.nombre, q: hon.buscar || hon.nombre });
        return L.length ? '<details class="skgrp"><summary class="sk-h">✝ EN MEMORIA' + cnt(L.length) + '</summary><p class="sknames">' + L.map(function (x) { return '<button class="sknom" data-hq="' + esc(x.q) + '">' + esc(x.nombre) + '</button>'; }).join(', ') + '</p></details>' : '';
      })() +   // 28-nov (Carlos): plegable
      '</div></div></details>';
  }
  /** 28-nov (Carlos): Pereira primero y luego todas las ciudades donde vive alguien del grupo. Salen de la hoja (Miembros › ciudad), nunca del código. */
  function ciudadesSkull() {
    var vistas = {}, L = [];
    (S.skulls || []).forEach(function (x) { var c = String(x.ciudad || '').trim(), k = c.toLowerCase(); if (c && !vistas[k]) { vistas[k] = 1; L.push(c); } });
    L = L.filter(function (c) { return c.toLowerCase() !== 'pereira'; }).sort(function (a, b) { return a.localeCompare(b, 'es', { sensitivity: 'base' }); });
    return ['Pereira'].concat(L.length ? L : ['Barcelona', 'el mundo']).join(' – ');
  }
  function creditos() {
    var n = Number(S.totalPropuestas) || 0;
    return '<details class="note creditos"><summary><b>Créditos</b></summary><div class="cr">' +
      '<p class="cr-t">THE SKULL · v' + VERSION_APP + '</p>' +
      '<p>Diseñada y construida por Pecoso con Claude.</p>' +
      '<p>Curaduría, reglas y memoria histórica: Chiquito, <i>Master Commander</i> — todas las propuestas anotadas a mano, cuaderno tras cuaderno, desde el primer día.</p>' +   // 28-nov (Carlos): sin el número
      '<p>Idea original: Milena. La idea surgió de un grupo que Mile tenía con unos amigos de Armenia, «Clásicos Metaleros»: Le propuso a Chiquito hacer lo mismo con el combo de Pereira, y así comenzó.</p>' +   // 28-nov (Carlos)
      '<p>Imagen original: Milena.<br>Arte de las pantallas y los parches: Creado con Gemini.</p>' +
      '<p>Motor: Google Apps Script · Pantallas: GitHub Pages · Datos: Discogs y MusicBrainz.<br>Letras: Pirata One, Creepster, Big Shoulders Display, Archivo e IBM Plex Mono (licencia OFL) · Iconos: Tabler (licencia MIT).</p>' +
      (CFG.HONOR && CFG.HONOR.nombre ? '<p class="cr-f">Dedicada a ' + esc(CFG.HONOR.nombre) + ', miembro de honor' + (CFG.HONOR.titulo ? ' y ' + esc(CFG.HONOR.titulo) : '') + '.</p>' : '') +   // 25-nov (Carlos)
      '<p class="cr-f">' + esc(ciudadesSkull()) + '. Para los que siguen escuchando juntos.</p></div></details>';
  }
  function vistaYo(todos) {
    var v = $('view');
    v.innerHTML = '<div class="hero"><span class="who">' + esc(S.me.nombre) + '</span></div><div class="spin"></div>';
    v.onclick = function (e) {
      var t = e.target.closest('[data-r]'); if (t) { abrirRonda(t.getAttribute('data-r')); return; }
      var x = e.target.closest('[data-todo]'); if (x) { vistaYoTodos(x.getAttribute('data-todo')); return; }
      if (e.target.closest('#vreg')) verReglas();
    };
    api('api_me').then(function (me) {
      if (TAB !== 'yo') return;   // 28-nov: si ya se cambió de pestaña, no se pinta
      ME = me; var p = me.perfil || {}, m = p.miembro || {}, q = p.propuestas || {};
      var h = '<div id="chal">' + chaleco(me.nombre, parchesDe(me.nombre, p, NUM)) + '</div>';   // 22-nov: el chaleco con sus parches
      if (!NUM) api('api_stats11').then(function (st) { NUM = NUM || st; var c = $('chal'); if (c && TAB === 'yo') c.innerHTML = chaleco(me.nombre, parchesDe(me.nombre, p, st)); }).catch(function () {});
      // 6A · Tu perfil Skull
      h += '<div class="perfil"><span class="k" style="color:var(--gold)">Tu perfil Skull</span><div class="ptit">' + esc(me.nombre) + '</div>' +
        (p.titulo ? '<div class="titrow">' + parche(p.titulo.titulo, 'yo-p') + '<div><div class="badge">' + esc(p.titulo.titulo) + '</div><div class="muted" style="font-size:13.5px">' + esc(p.titulo.porque) + '</div></div></div>' : '') +
        (p.especial ? '<div class="titrow">' + parche(p.especial.titulo, 'yo-p') + '<div><div class="badge vidente">' + esc(p.especial.titulo) + '</div><div class="muted" style="font-size:13.5px">' + esc(p.especial.porque) + '</div></div></div>' : '') +   // 21-nov: campaña CRÁNEO
        '<div class="tiles" style="margin-top:12px">' +
        (m.rondas ? '<div class="tile"><b>' + pct(m.participacion) + '</b><span class="muted">' + (m.desde ? 'votaste en ' + m.votos + ' de ' + miles(m.rondas) + ' rondas desde la #' + esc(m.desde) : 'participación · ' + m.votos + ' de ' + miles(m.rondas)) + '</span></div>' : '') +
        (m.votos ? '<div class="tile"><b>' + pct(m.ojo) + '</b><span class="muted">ojo de ganador</span></div>' : '') +
        (m.racha ? (m.rachaActual ? '<div class="tile"><b>' + m.rachaActual + '</b><span class="muted">rondas seguidas ahora · récord ' + m.racha + '</span></div>' : '<div class="tile"><b>' + m.racha + '</b><span class="muted">tu mejor racha de rondas seguidas</span></div>') : '') +
        (p.alma ? '<div class="tile"><b style="font-size:24px">' + esc(p.alma.con) + '</b><span class="muted">tu alma gemela · ' + pct(p.alma.pct) + '</span></div>' : '') +
        (q.edad ? '<div class="tile"><b>' + q.edad + '</b><span class="muted">edad musical de tus propuestas</span></div>' : '') +
        (q.estilos && q.estilos.length ? '<div class="tile"><b style="font-size:22px;line-height:1.05">' + esc(q.estilos[0][0]) + '</b><span class="muted">tu estilo' + (q.estilos[1] ? ' · también ' + esc(q.estilos[1][0]) : '') + '</span></div>' : '') +
        (q.decadas && q.decadas.length ? '<div class="tile"><b>' + esc(q.decadas[0][0].replace(/^19|^20/, "'")) + '</b><span class="muted">tu década' + (q.paises && q.paises.length ? ' · ' + esc(q.paises[0][0]) : '') + '</span></div>' : '') +
        '</div></div>';
      // 6B · Tu turno
      var turno;
      if (me.libre) turno = 'No entras en la rotación: Propones por tu cumpleaños y puedes pedir un turno extra sin mover el de nadie.';
      else if (me.turnosParaMi === 0) turno = '<b>Te toca proponer ahora.</b>';
      else if (me.turnosParaMi != null) turno = 'Te toca proponer en <b>' + me.turnosParaMi + (me.turnosParaMi === 1 ? ' turno' : ' turnos') + '</b> · ahora va ' + esc(me.siguiente) + '.';
      var cum = me.cumpleDia ? 'Tu cumpleaños: <b>' + esc(me.cumpleDia) + ' de ' + MES[Number(me.cumpleMes)] + '</b>.' : '';
      if (me.cumple) cum += ' Tienes tu propuesta de cumpleaños pendiente' + (me.cumple.vence ? ': Vence el <b>' + esc(fLarga(me.cumple.vence)) + '</b>' : '') + '.';
      h += '<div class="note"><dl class="facts" style="grid-template-columns:1fr"><dd>' + (turno || '') + '</dd>' + (cum ? '<dd>' + cum + '</dd>' : '') + '</dl></div>';
      h += zonaYo();   // 28-nov (backlog 26)
      // 6C · Tus propuestas
      if (q.lista && q.lista.length) {
        var ganadas = q.lista.filter(function (x) { return x.suya; }).length;
        h += '<span class="k sec-t">Tus propuestas' + cnt(q.lista.length + ' · tu canción ganó ' + ganadas) + '</span><div class="list">' +
          q.lista.slice().reverse().slice(0, 8).map(function (r) { return filaRonda(r, r.suya ? '✓ la tuya' : ''); }).join('') + '</div>' +
          (q.lista.length > 8 ? '<button class="btn ghost" data-todo="propuestas">Ver todas</button>' : '');
      }
      // 6D · Tus votos
      if (me.votos && me.votos.length) {
        var ok = me.votos.filter(function (x) { return x.gano; }).length;
        h += '<span class="k sec-t">Tus votos' + cnt(miles(me.totalVotos)) + '</span><div class="list">' + me.votos.slice(0, 10).map(votoFila).join('') + '</div>' +
          '<button class="btn ghost" data-todo="votos">Ver todos</button>';
      }
      // 6E · Tu afinidad
      if (p.afinidad && p.afinidad.length) {
        h += '<details class="secd"><summary class="k sec-t">Tu afinidad' + cnt('cuánto votan como tú') + '</summary>' + barrasSimple(p.afinidad.map(function (a) { return [a.con, a.pct]; }), function (n) { return Math.round(n) + '%'; }) + '</details>';   // 26-nov (Carlos): plegable
      }
      h += '<button class="btn ghost" id="vreg">📜 Reglas de The Skull</button>';
      // 6G
      h += '<details class="note"><summary><b>Ponla en la pantalla de inicio</b></summary><div style="margin-top:8px">' +
        'Abre primero tu enlace personal (el de WhatsApp) y, desde esa misma página:<br><b>iPhone (Safari):</b> toca el botón de compartir (el cuadrado con la flecha) y elige «Añadir a pantalla de inicio».<br>' +
        '<b>Android (Chrome):</b> toca los tres puntos de arriba a la derecha y elige «Añadir a pantalla de inicio» o «Instalar app».</div></details>' +
        '<div class="note">Este es tu enlace personal: No lo compartas. Si lo pierdes, pídele uno nuevo a Chiquito.</div>' +
        '<p class="foot">' + esc(S.grupo || 'The Skull') + ' · v' + VERSION_APP + (VER && S.me && S.me.esAdmin ? ' · ' + VER : '') + '</p>';
      v.innerHTML = h; zonaYoActivar();
    }).catch(function (e) { if (TAB === 'yo') v.innerHTML = '<div class="hero"></div><div class="err">' + esc(errMsg(e)) + '</div>'; });
  }
  var ME = null;
  /** 28-nov (backlog 26): cada uno elige su zona horaria en Yo (las horas de «Quién votó» salen en la suya). */
  var ZONAS = [['America/Bogota', 'Colombia'], ['Europe/Madrid', 'España'], ['Europe/London', 'Reino Unido'], ['Europe/Zurich', 'Suiza'], ['Europe/Berlin', 'Alemania'],
    ['Europe/Paris', 'Francia'], ['Europe/Rome', 'Italia'], ['America/New_York', 'EE. UU. (este)'], ['America/Chicago', 'EE. UU. (centro)'], ['America/Denver', 'EE. UU. (montaña)'],
    ['America/Los_Angeles', 'EE. UU. (pacífico)'], ['America/Toronto', 'Canadá (este)'], ['America/Mexico_City', 'México'], ['America/Panama', 'Panamá'], ['America/Lima', 'Perú'],
    ['America/Guayaquil', 'Ecuador'], ['America/Caracas', 'Venezuela'], ['America/Santiago', 'Chile'], ['America/Argentina/Buenos_Aires', 'Argentina'], ['America/Sao_Paulo', 'Brasil'], ['Australia/Sydney', 'Australia']];
  function zonaNombre(z) { var x = ZONAS.filter(function (y) { return y[0] === z; })[0]; return x ? x[1] : String(z || '').replace(/_/g, ' '); }
  function zonaYo() {
    var actual = (S.me && S.me.zona) || '', tel = zonaTel(), lista = ZONAS.slice();
    [actual, tel].forEach(function (z) { if (z && !lista.some(function (y) { return y[0] === z; })) lista.push([z, z.replace(/_/g, ' ')]); });
    var sel = actual || tel || 'America/Bogota';
    return '<details class="note" id="zonad"><summary><b>Tu zona horaria</b> · ' + esc(actual ? zonaNombre(actual) : 'sin elegir') + '</summary><div style="margin-top:8px">' +
      'Las horas de la app (por ejemplo en «Quién votó») salen en tu zona. Si te mudas o viajas, cámbiala aquí.' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><select id="zsel" class="fsel">' + lista.map(function (y) { return '<option value="' + esc(y[0]) + '"' + (y[0] === sel ? ' selected' : '') + '>' + esc(y[1] + (y[1] !== y[0] ? ' · ' + y[0].replace(/_/g, ' ') : '')) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn small" id="zok">Guardar</button><span id="zmsg" class="muted"></span></div></div></details>';
  }
  function zonaYoActivar() {
    var b = $('zok'); if (!b) return;
    b.onclick = function () {
      var z = $('zsel').value, msg = $('zmsg'); b.disabled = true; msg.textContent = ' Guardando…';
      api('api_zona', z, true).then(function (r) {
        b.disabled = false;
        if (r && r.ok) { S.me.zona = r.zona; msg.textContent = ' Guardada ✓'; var sm = document.querySelector('#zonad summary'); if (sm) sm.innerHTML = '<b>Tu zona horaria</b> · ' + esc(zonaNombre(r.zona)); }
        else msg.textContent = ' No se pudo guardar.';
      }).catch(function (e) { b.disabled = false; msg.textContent = ' ' + errMsg(e); });
    };
  }
  function votoFila(x) {
    return '<button class="hrow" data-r="' + esc(x.id) + '"><span class="num" style="min-width:44px">#' + esc(x.numero) + '</span><span class="a"><span class="t1">' + esc(x.banda) + ' – ' + esc(x.disco) + '</span><span class="' + (x.gano ? 'w' : 'muted') + '" style="font-size:14px">' + esc(x.cancion === ABST ? 'Abstención' : x.cancion) + '</span></span>' +
      '<span style="margin-left:auto;font-size:13px" class="' + (x.gano ? 'gold' : 'muted') + '">' + (x.abierta ? 'votándose' : (x.gano ? '✓ ganó' : '')) + '</span></button>';
  }
  /** Reglas para todos (solo lectura). *texto* = negrita, como en WhatsApp. */
  function verReglas() {
    var txt = String(S.reglas || '').trim();
    var html = txt ? txt.split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '</p>'; }).join('') : '<p class="muted">Todavía no hay reglas escritas.</p>';
    abrirHoja('<div class="top"><button class="back" id="back">‹ Volver</button><span class="k" style="margin-left:auto">' + esc(S.grupo || 'The Skull') + '</span></div><h2>Reglas</h2><div class="reglas">' + html + '</div>' +
      (S.me.esAdmin ? '<p class="foot">Se cambian en Panel → Ajustes → Texto de las reglas.</p>' : '<p class="foot">Si algo no está claro, pregúntale a Chiquito.</p>'));
    $('back').onclick = cerrarHoja;
  }
  function vistaYoTodos(que) {
    var q = (ME.perfil && ME.perfil.propuestas) || {};
    var h = '<div class="top"><button class="back" id="back">‹ Volver</button><span class="k" style="margin-left:auto">' + (que === 'votos' ? 'Tus votos' : 'Tus propuestas') + '</span></div><div class="list">' +
      (que === 'votos' ? ME.votos.map(votoFila).join('') : q.lista.slice().reverse().map(function (r) { return filaRonda(r, r.suya ? '✓ la tuya' : ''); }).join('')) + '</div>' +
      (que === 'votos' && ME.totalVotos > ME.votos.length ? '<p class="foot">Se ven los últimos ' + ME.votos.length + ' de ' + miles(ME.totalVotos) + '. Los demás están en el Historial.</p>' : '');
    abrirHoja(h); $('back').onclick = cerrarHoja;
    $('sheetIn').onclick = function (e) { var t = e.target.closest('[data-r]'); if (t) abrirRonda(t.getAttribute('data-r')); };
  }

  /* ---------- Panel (7A–7I), solo admins ---------- */
  var PANEL = { abiertos: { hoy: true } };
  function seccion(id, titulo, extra, sub) {
    return '<details class="psec" data-s="' + id + '"' + (PANEL.abiertos[id] ? ' open' : '') + '><summary><span><b class="pt">' + titulo + '</b>' + (sub ? '<small class="ps">' + sub + '</small>' : '') + '</span>' + (extra || '') + '</summary><div class="pbody" id="ps_' + id + '">' +
      (id === 'hoy' ? '' : '<div class="spin" style="margin:20px auto"></div>') + '</div></details>';
  }
  function vistaPanel() {
    var v = $('view'), a = S.admin || {};
    var nAb = S.abiertas.filter(function (r) { return r.estado !== 'desempate'; }).length;
    // 13-dic (backlog 81): «Acciones» siempre a la vista, las secciones con lo que tienen dentro, y «¿Cómo hago…?»
    v.innerHTML = '<div class="pagehead"><h2>Panel</h2><span class="k">' + esc(S.me.nombre) + (S.me.esTecnico ? ' · admin técnico' : ' · admin') + '</span></div>' +
      '<div class="pc acciones"><h3>Acciones</h3><div class="acc3">' +
        '<button class="btn accb" data-elegir="1"><span class="i">👑</span>Proponer como admin</button>' +
        '<button class="btn ghost accb" id="accEdit"><span class="i">✎</span>Corregir una propuesta</button>' +
        '<button class="btn ghost accb" id="accComo"><span class="i">❓</span>¿Cómo hago…?</button>' +
      '</div><p class="why">Proponer: turno de ' + esc(S.siguiente || '—') + ', cumpleaños, póstuma o extra.</p></div>' +
      seccion('hoy', 'Votaciones abiertas' + (nAb ? ' <span class="cnt">· ' + nAb + '</span>' : ''), '', 'Cerrar · recordatorio · resultado del chat · empates') + seccion('revisar', 'Por revisar', a.porRevisar ? '<span class="chip go" id="chipRev">' + a.porRevisar + '</span>' : '', 'Dudas del cuaderno y avisos de la app') +
      seccion('turnos', 'Turnos', '', 'Saltar el turno · elegir quién sigue · cola de cumpleaños') + seccion('miembros', 'Miembros', '', 'Altas · pausas · nombres · enlaces · Calaveras') + seccion('datos', 'Datos', '', 'Corregir una propuesta por su número · registro de actividad') + seccion('ajustes', 'Mensajes y reglas', '', 'Mensajes de WhatsApp · Reglas · valores de la app') +
      '<p class="foot">' + esc(S.grupo || 'The Skull') + ' · v' + VERSION_APP + (VER && S.me && S.me.esAdmin ? ' · ' + VER : '') + '</p>';
    v.onclick = function (e) { var el = e.target.closest('[data-elegir]'); if (el) abrirElegirPropuesta(el.getAttribute('data-elegir')); };
    $('accEdit').onclick = function () {
      abrirHoja('<div class="top"><button class="back" id="back">‹ Volver al Panel</button><span class="k" style="margin-left:auto">Corregir</span></div><h2>¿Qué propuesta?</h2><p class="muted">Cambia la banda, el álbum, las canciones, la ganadora, quién propuso o los votos. Los cambios quedan en el registro con tu nombre.</p>' +
        '<div class="list">' + S.abiertas.map(function (r) { return '<button class="pick" data-e="#' + esc(r.numero) + '"><span class="a"><b><span class="num">#' + esc(r.numero) + '</span> ' + esc(r.banda) + ' · ' + esc(r.disco) + '</b><span>Abierta</span></span></button>'; }).join('') + '</div>' +
        '<form id="dbf2" class="acts" style="margin-top:12px"><label class="f">O cualquier otra, por su número<input type="text" id="dbn2" inputmode="numeric" placeholder="Por ejemplo 627"></label><button class="btn">Abrir esa propuesta</button></form>');
      $('back').onclick = cerrarHoja;
      $('sheetIn').querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { editarRonda(b.getAttribute('data-e')); }; });
      $('dbf2').onsubmit = function (e) { e.preventDefault(); var n = $('dbn2').value.replace(/\D/g, ''); if (n) editarRonda('#' + n); };
    };
    $('accComo').onclick = abrirComoHago;
    v.querySelectorAll('details.psec').forEach(function (d) {
      d.addEventListener('toggle', function () { var id = d.getAttribute('data-s'); PANEL.abiertos[id] = d.open; if (d.open && Date.now() - (d._t || 0) > 1500) { d._t = Date.now(); cargarSeccion(id); } });
      if (d.open) { d._t = Date.now(); cargarSeccion(d.getAttribute('data-s')); }
    });
  }
  function cargarSeccion(id) {
    var box = $('ps_' + id);
    var f = { hoy: panelHoy, revisar: panelRevisar, turnos: panelTurnos, miembros: panelMiembros, datos: panelDatos, ajustes: panelAjustes }[id];
    if (f) f(box);
  }
  /** Botón que pide un segundo toque para confirmar (sin ventanas del navegador). */
  function confirmar(b, fn) {
    if (b.getAttribute('data-ok')) { b.removeAttribute('data-ok'); fn(); return; }
    var t = b.textContent; b.setAttribute('data-ok', '1'); b.textContent = '¿Seguro? Toca otra vez'; b.classList.add('alerta');
    setTimeout(function () { if (b.getAttribute('data-ok')) { b.removeAttribute('data-ok'); b.textContent = t; b.classList.remove('alerta'); } }, 4000);
  }
  function ocupado(b, txt) { b.disabled = true; b.setAttribute('data-t', b.textContent); b.textContent = txt || 'Guardando…'; }
  function libre(b) { b.disabled = false; b.textContent = b.getAttribute('data-t') || b.textContent; }
  function hojaMensajes(titulo, partes) {
    abrirHoja('<div class="top"><button class="back" id="back">‹ Volver al Panel</button><span class="k" style="margin-left:auto">' + esc(titulo) + '</span></div>' +
      partes.filter(function (p) { return p && p[1]; }).map(function (p) { return cajaMensaje(p[1], p[0]); }).join(''));
    $('back').onclick = function () { cerrarHoja(); cargar(true).then(function () { if (TAB === 'panel') vistaPanel(); }); };
  }

  /** Tarjeta del Panel: título, una línea que explica para qué sirve, y debajo lo que se puede hacer (botones a lo ancho). */
  function pc(titulo, porque, cuerpo, cls) {
    return '<div class="pc' + (cls ? ' ' + cls : '') + '"><h3>' + titulo + '</h3>' + (porque ? '<p class="why">' + porque + '</p>' : '') + (cuerpo || '') + '</div>';
  }

  // Hoy: votaciones abiertas, empates, llamadas de atención
  function panelHoy(box) {
    var h = '';
    S.desempates.forEach(function (r) {
      h += pc('Empate en la #' + esc(r.numero) + ' · ' + esc(r.banda), esc(r.desempate), '<div class="acts"><button class="btn" data-r="' + esc(r.id) + '">Elegir la ganadora</button></div>', 'aviso');
    });
    if (!S.abiertas.length && !S.desempates.length) h += pc('No hay votaciones abiertas', 'Cuando alguien proponga un álbum, aparecerá aquí con sus botones para cerrarla, recordar o ver los votos.', '');
    S.abiertas.filter(function (r) { return r.estado !== 'desempate'; }).forEach(function (r) {
      if (r.estado === 'eligiendo_disco') {   // 13-dic (backlog 84)
        h += pc('<span class="num">#' + esc(r.numero || '') + '</span> Póstuma · Homenaje a ' + esc(r.homenaje), r.votaron + ' ya eligieron álbum · Se está eligiendo el álbum',
          '<div class="acts"><button class="btn" data-r="' + esc(r.id) + '">Ver los álbumes y cerrar esta votación</button></div>');
        return;
      }
      var lista = r.todosVotaron ? '<span class="chip done">Todos votaron</span>' : (r.listaParaCerrar ? '<span class="chip gold">Lista para cerrar</span>' : '');
      var lim = (r.estado === 'whatsapp' ? (r.canciones >= 2 ? 'Se vota en el chat y en la app · ' : 'Se vota en WhatsApp · ') + r.diasAbierta + ' días abierta' : (r.diasAbierta ? r.diasAbierta + (r.diasAbierta === 1 ? ' día abierta' : ' días abierta') : ''));
      var cerrar = '<button class="btn" data-cerrar="' + esc(r.id) + '">Cerrar la votación</button>';
      var acts = r.estado === 'whatsapp'
        ? (r.canciones >= 2 ? cerrar : '') + '<button class="btn' + (r.canciones >= 2 ? ' steel' : '') + '" data-wa="' + esc(r.id) + '">Registrar el resultado del chat</button>'
        : cerrar;
      h += '<div class="pc"><h3><span class="num">#' + esc(r.numero) + '</span> ' + esc(r.banda) + ' · ' + esc(r.disco) + '</h3>' + (lista ? '<div>' + lista + '</div>' : '') +
        '<p class="why">' + r.votaron + ' de ' + r.total + ' votaron' + (lim ? ' · ' + esc(lim) : '') + '</p>' +
        (r.faltan && r.faltan.length ? '<div class="faltan">Faltan: <b>' + esc(r.faltan.join(', ')) + '</b></div>' : '') +
        '<div class="acts">' + acts + '<div class="dos"><button class="btn ghost" data-recordar="' + esc(r.id) + '">Preparar recordatorio</button><button class="btn ghost" data-r="' + esc(r.id) + '">Ver la ronda</button></div></div>' +
        '<div class="wa-box" id="wa_' + esc(r.id) + '" hidden><label class="f">Pega aquí el resultado como lo escribes en el chat (una línea por canción: «Canción   número»)<textarea id="wat_' + esc(r.id) + '" style="min-height:150px"></textarea></label><button class="btn" data-wago="' + esc(r.id) + '">Guardar y cerrar</button></div></div>';
    });
    box.innerHTML = h;
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-r')) { abrirRonda(b.getAttribute('data-r')); return; }
      if (b.hasAttribute('data-cerrar')) return confirmar(b, function () {
        ocupado(b, 'Cerrando…');
        api('api_close', b.getAttribute('data-cerrar')).then(function (x) { hojaMensajes(x.desempate ? 'Cerrada con empate' : 'Votación cerrada', [[x.desempate ? 'Aviso de empate para el grupo' : 'Resultados para el grupo', x.mensaje], ['Resumen de la ronda', x.resumen]]); })
          .catch(function (er) { toast(errMsg(er)); libre(b); });
      });
      if (b.hasAttribute('data-prorroga')) return confirmar(b, function () {
        ocupado(b); api('api_extend', b.getAttribute('data-prorroga')).then(function () { toast('Tres días más'); cargar(true).then(function () { panelHoy(box); }); }).catch(function (er) { toast(errMsg(er)); libre(b); });
      });
      if (b.hasAttribute('data-recordar')) { ocupado(b, '…'); api('api_mensaje11', 'recordatorio', b.getAttribute('data-recordar')).then(function (m) { libre(b); hojaMensajes('Recordatorio', [['Recordatorio para el grupo', m]]); }).catch(function (er) { toast(errMsg(er)); libre(b); }); return; }
      if (b.hasAttribute('data-llamada')) { ocupado(b, '…'); api('api_mensaje11', 'llamada', '', b.getAttribute('data-llamada')).then(function (m) { libre(b); hojaMensajes('Llamada de atención', [['Mensaje amable', m]]); }).catch(function (er) { toast(errMsg(er)); libre(b); }); return; }
      if (b.hasAttribute('data-wa')) { var w = $('wa_' + b.getAttribute('data-wa')); w.hidden = !w.hidden; return; }
      if (b.hasAttribute('data-wago')) { var id = b.getAttribute('data-wago'); ocupado(b);
        api('api_registerWhatsapp', id, $('wat_' + id).value).then(function (x) { hojaMensajes('Resultado guardado', [['Resultados para el grupo', x && x.mensaje]]); }).catch(function (er) { toast(errMsg(er)); libre(b); }); }
    };
  }

  // Por revisar (7F)
  function panelRevisar(box) {
    api('api_inbox').then(function (ib) {
      // 12-nov: el número del Panel se pone al día con lo que de verdad queda (algunas preguntas se cierran solas al abrir la bandeja)
      var chipRev = $('chipRev'); if (chipRev) { if (ib.preguntas.length) chipRev.textContent = ib.preguntas.length; else chipRev.style.display = 'none'; }
      var dl = '<datalist id="dlm">' + (ib.miembros || []).map(function (m) { return '<option value="' + esc(m) + '">'; }).join('') + '</datalist>';
      var h = dl + (ib.preguntas.length ? '' : pc('Nada por revisar 🤘', 'Cuando el cuaderno tenga una duda que solo tú puedes resolver, saldrá aquí.', ''));
      ib.preguntas.forEach(function (q) {
        var accion = { homenaje: 'Escribe a quién homenajea', proponente: 'Quién la propuso', cumpleanos: 'De quién era el cumpleaños', voto: 'La canción correcta', ganadora: 'La ganadora correcta' }[q.accion];
        h += '<div class="pc"><div class="k kg">' + esc(q.tipo) + '</div>' + (q.ronda ? '<button class="linkb" data-r="' + esc(q.rid) + '">' + esc(q.ronda) + '</button>' : (q.banda ? '<h3>' + esc(q.banda + (q.disco ? ' – ' + q.disco : '')) + '</h3>' : '')) +
          '<p class="why">' + esc(q.detalle) + '</p>' +
          (accion ? '<label class="f">' + esc(accion) + '<input type="text" id="qa_' + q.fila + '" placeholder="' + esc(accion) + '"' + (/proponente|cumpleanos/.test(q.accion) ? ' list="dlm"' : '') + '></label>' +
              '<div class="acts"><button class="btn" data-aplicar="' + q.fila + '">Aplicar esta respuesta</button>' + (q.accion === 'proponente' ? '<button class="btn ghost" data-postuma="' + q.fila + '">Es póstuma (decisión colectiva)</button>' : '') + '</div>'
            : '<label class="f">Tu respuesta<input type="text" id="qa_' + q.fila + '"></label><div class="acts"><button class="btn ghost" data-texto="' + q.fila + '">Guardar mi respuesta</button></div>') + '</div>';
      });
      if (ib.avisos) h += pc('Avisos de la importación', '<b>' + ib.avisos + ' avisos</b>: Lo que el cuaderno corrigió del chat y cosas así. Son solo para leer.', '<div class="acts"><button class="btn ghost" id="vav">Ver los avisos</button><button class="btn ghost" id="mav">Marcar todos como vistos</button></div><div id="lav"></div>');
      box.innerHTML = h;
      box.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-r')) { abrirRonda(b.getAttribute('data-r')); return; }
        if (b.hasAttribute('data-postuma')) { ocupado(b); api('api_inboxAnswer', Number(b.getAttribute('data-postuma')), 'Es póstuma (decisión colectiva)', true).then(function () { toast('Listo'); cargar(true).then(function () { panelRevisar(box); }); }).catch(function (er) { toast(errMsg(er)); libre(b); }); return; }
        var fila = b.getAttribute('data-aplicar') || b.getAttribute('data-texto');
        if (fila) { var v = $('qa_' + fila).value.trim(); if (!v) { toast('Escribe la respuesta'); return; } ocupado(b);
          api('api_inboxAnswer', Number(fila), v, b.hasAttribute('data-aplicar')).then(function () { toast('Listo'); cargar(true).then(function () { panelRevisar(box); }); }).catch(function (er) { toast(errMsg(er)); libre(b); }); return; }
        if (b.id === 'vav') { ocupado(b, '…'); api('api_inbox', { avisos: true }).then(function (x) { libre(b); $('lav').innerHTML = '<div class="list who-l" style="margin-top:8px">' + (x.listaAvisos || []).slice(0, 200).map(function (a) { return '<div class="li"><span class="nm">' + esc(a.tipo) + '</span><span></span><span class="cm">' + esc(a.detalle) + '</span></div>'; }).join('') + '</div>'; }); return; }
        if (b.id === 'mav') return confirmar(b, function () { ocupado(b); api('api_inboxSeen').then(function () { toast('Avisos marcados como vistos'); cargar(true).then(function () { panelRevisar(box); }); }); });
      };
    }).catch(function (e) { box.innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }

  // Turnos y cumpleaños: tres tarjetas separadas (turno, proponer por otro, cumpleaños)
  function panelTurnos(box) {
    var a = S.admin, rot = a.rotacion || [], hu = S.huecos || {};
    var llenas = hu.normalSlot === false, abiertas = (hu.normalOpen || 0) + (hu.specialOpen || 0);
    var opts = function (lista) { return lista.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join(''); };
    var h = pc('Turno de proponer', 'Quién propone el próximo álbum. Si alguien no puede, aquí lo saltas o eliges a otro.',
      '<dl class="facts"><dt>Le toca a</dt><dd><b>' + esc(S.siguiente || '—') + '</b></dd><dt>Último turno</dt><dd>' + esc(a.ultimoTurno || '—') + '</dd>' +
      (a.enPausa && a.enPausa.length ? '<dt>En pausa</dt><dd>' + esc(a.enPausa.join(', ')) + '</dd>' : '') + '</dl>' +
      '<div class="acts"><button class="btn ghost" id="tsk">Saltar el turno de ' + esc(S.siguiente || '') + '</button></div>' +
      '<label class="f">O elige a quién le toca ahora<div class="acts"><select id="tnx" class="sel"><option value="">Elige a un miembro…</option>' + opts(rot) + '</select><button class="btn ghost" id="tnxb">Que le toque a esa persona</button></div></label>' +
      '<details class="mini"><summary>Ver el orden de la rotación · ' + rot.length + '</summary><ol class="rotlist">' + rot.map(function (n) { return '<li' + (n === S.siguiente ? ' class="next"' : '') + '>' + esc(n) + '</li>'; }).join('') + '</ol></details>');
    h += pc('Cumpleaños', 'Quien cumple años propone aparte del turno normal. Aquí está la cola de los que esperan.',
      '<div class="chips">' + (S.colaCumples.length ? S.colaCumples.map(function (n) { return '<span class="fchip sm">' + esc(n) + ' <button class="x" data-quitar="' + esc(n) + '" aria-label="Quitar a ' + esc(n) + ' de la cola">×</button></span>'; }).join('') : '<span class="muted">La cola está vacía</span>') + '</div>' +
      ((a.proximosCumples || []).length ? '<p class="why">Próximos cumpleaños: ' + a.proximosCumples.map(function (c) { return esc(c.miembro) + ' (' + (c.dias === 0 ? 'hoy' : 'en ' + c.dias + ' días') + ')'; }).join(', ') + '</p>' : '') +
      (S.colaCumples.length ? '<div class="acts">' + S.colaCumples.map(function (n) { return '<button class="btn small" data-cpor="' + esc(n) + '">🎂 Proponer la de ' + esc(n) + '</button>'; }).join('') + '</div><p class="why">Se guarda como su propuesta de cumpleaños: No mueve la rotación.</p>' : '') +   // 25-nov (Chiquito)
      '<label class="f">Añadir a la cola<div class="acts"><select id="cad" class="sel"><option value="">Elige a un miembro…</option>' + opts(S.miembros) + '</select><button class="btn ghost" id="cadb">Añadir a la cola de cumpleaños</button></div></label>');
    box.innerHTML = h;
    var hecho = function (msg) { toast(msg); cargar(true).then(function () { panelTurnos(box); }); };
    $('tsk').onclick = function () { var b = this; confirmar(b, function () { ocupado(b); api('api_skipTurn').then(function () { hecho('Turno saltado'); }).catch(function (e) { toast(errMsg(e)); libre(b); }); }); };
    $('tnxb').onclick = function () { var n = $('tnx').value; if (!n) { toast('Elige a quién'); return; } var b = this; ocupado(b); api('api_setNext', n).then(function () { hecho('Ahora le toca a ' + n); }).catch(function (e) { toast(errMsg(e)); libre(b); }); };
    $('cadb').onclick = function () { var n = $('cad').value; if (!n) { toast('Elige a quién'); return; } var b = this; ocupado(b); api('api_cumpleAdd', n).then(function () { hecho(n + ' está en la cola'); }).catch(function (e) { toast(errMsg(e)); libre(b); }); };
    box.querySelectorAll('[data-quitar]').forEach(function (b) { b.onclick = function () { var n = b.getAttribute('data-quitar'); confirmar(b, function () { api('api_cumpleRemove', n).then(function () { hecho(n + ' salió de la cola'); }).catch(function (e) { toast(errMsg(e)); }); }); }; });
    box.querySelectorAll('[data-cpor]').forEach(function (b) { b.onclick = function () { abrirProponer('cumpleaños', b.getAttribute('data-cpor')); }; });
  }
  // Póstuma: a quién se homenajea + discos candidatos (de la discografía) → el grupo vota el disco
  var PO = null;
  /** 22-nov (backlog 9): ficha de un álbum dentro de la póstuma, con «Añadir como candidato». */
  function verAlbumPostuma(d, x, volverLista) {
    var box = $('pol'); box.innerHTML = '<div class="spin" style="margin:16px auto"></div>';
    var yaEs = function () { return PO.candidatos.some(function (c) { return c.disco === x.titulo && c.banda === d.artista.nombre; }); };
    var pinta = function (e) {
      e = e || {};
      var img = e.portada || x.imagen || '', can = e.canciones || [];
      box.innerHTML = '<div class="note po-al">' + (img ? '<img class="po-img" src="' + esc(img) + '" alt="">' : '') +
        '<div class="ci"><span class="b">' + esc(d.artista.nombre) + '</span><span class="t" style="font-family:var(--f-head);font-weight:800;font-size:22px;text-transform:uppercase;line-height:1.05">' + esc(e.disco || x.titulo) + '</span>' +
        '<span class="m">' + esc([d.artista.pais, e.anio || x.anio].filter(Boolean).join(' · ')) + '</span></div>' +
        (e.descripcion ? '<div class="muted" style="font-size:13px;margin-top:6px"><b>Edición:</b> ' + esc(e.descripcion) + '</div>' : '') +
        (e.avisos || []).map(function (a) { return '<div class="warn"><span>' + esc(a) + '</span></div>'; }).join('') +
        (can.length ? '<span class="k sec-t">Canciones' + cnt(can.length) + '</span><div class="list">' + can.map(function (c, i) { return '<div class="track" style="cursor:default"><span class="n">' + esc(c.pos || i + 1) + '</span><span>' + esc(c.titulo) + '</span><span class="c">' + esc(c.duracion || '') + '</span></div>'; }).join('') + '</div>' : '<div class="muted" style="margin-top:6px">No encontré la lista de canciones de este álbum.</div>') +
        '<div class="row" style="margin-top:10px"><button class="btn small" id="poadd"' + (yaEs() ? ' disabled' : '') + '>' + (yaEs() ? '✓ Ya es candidato' : 'Añadir como candidato') + '</button><button class="btn small ghost" id="povol">‹ Volver a los álbumes</button></div></div>';
      $('povol').onclick = volverLista;
      $('poadd').onclick = function () {
        if (!yaEs()) PO.candidatos.push({ banda: d.artista.nombre, disco: x.titulo, anio: x.anio, mbid: x.mbid || '', id: x.id, codigo: d.artista.codigo || '' });
        PO.pintar(); toast('Añadido'); volverLista();
      };
    };
    api('api_edicion', x.id, d.artista.codigo || '', {}).then(pinta).catch(function () { pinta({}); });
  }
  function abrirPostuma() {
    PO = { homenaje: '', candidatos: [] };
    var h = '<div class="top"><button class="back" id="back">‹ Cancelar</button><span class="k" style="margin-left:auto">Propuesta póstuma</span></div><h2>✝️ Póstuma</h2>' +
      '<label class="f">¿A quién se le hace el homenaje?<input type="text" id="poh" placeholder="Nombre del músico"></label>' +
      '<div class="note">Busca su banda y toca los álbumes que el grupo podrá elegir. Después todos votan el álbum, y luego la canción.</div>' +
      '<form id="pof" class="row" style="flex-wrap:nowrap"><input type="text" id="poq" placeholder="Banda" style="flex:1"><button class="btn small">Buscar</button></form><div id="pol"></div>' +
      '<span class="k sec-t">Álbumes candidatos</span><div id="poc" class="chips"><span class="muted">Ninguno todavía</span></div>' +
      '<div class="note pasara"><b>Al tocar «Empezar la póstuma» pasa esto:</b><ol><li>Se abre en la app la votación del <b>álbum</b> entre los candidatos.</li>' +
      '<li>Te mostramos el <b>mensaje listo</b> para el grupo de WhatsApp.</li><li>Cuando el grupo elige el álbum, se vota la <b>canción</b> como en cualquier propuesta.</li></ol>' +
      '<span class="muted">Se puede corregir o cancelar después desde el editor.</span></div><button class="btn" id="pogo">Empezar la póstuma</button>';
    abrirHoja(h); $('back').onclick = cerrarHoja;
    var pinta = function () { $('poc').innerHTML = PO.candidatos.length ? PO.candidatos.map(function (c, i) { return '<span class="fchip sm on">' + esc(c.banda + ' – ' + c.disco) + ' <button class="x" data-q="' + i + '">×</button></span>'; }).join('') : '<span class="muted">Ninguno todavía</span>';
      $('poc').querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { PO.candidatos.splice(Number(b.getAttribute('data-q')), 1); pinta(); }; }); };
    PO.pintar = pinta;
    $('pof').onsubmit = function (e) {
      e.preventDefault(); var q = $('poq').value.trim(); if (q.length < 2) return;
      $('pol').innerHTML = '<div class="spin" style="margin:16px auto"></div>';
      api('api_buscarBanda', q).then(function (r) {
        $('pol').innerHTML = '<div class="list">' + r.bandas.slice(0, 6).map(function (x, i) { return '<button class="pick" data-b="' + esc(x.id) + '">' + (x.imagen ? '<img class="th" src="' + esc(x.imagen) + '">' : '<span class="th"></span>') + '<span class="a"><b>' + esc(x.nombre) + '</b></span></button>'; }).join('') + '</div>';
        $('pol').querySelectorAll('[data-b]').forEach(function (b) { b.onclick = function () {
          $('pol').innerHTML = '<div class="spin" style="margin:16px auto"></div>';
          api('api_discografia', b.getAttribute('data-b')).then(function (d) {
            var ds = d.discos.filter(function (x) { return x.valido; });
            // 22-nov (backlog 9): tocar un álbum lo abre (portada, edición, canciones) y desde ahí se añade como candidato
            var lista = function () {
              $('pol').innerHTML = '<div class="list">' + ds.map(function (x, i) { var ya = PO.candidatos.some(function (c) { return c.disco === x.titulo && c.banda === d.artista.nombre; }); return '<button class="pick" data-i="' + i + '"' + (x.ya ? ' disabled' : '') + '>' + (x.imagen ? '<img class="th" src="' + esc(x.imagen) + '">' : '<span class="th"></span>') + '<span class="a"><b>' + esc(x.titulo) + '</b><span>' + esc(x.anio) + (x.ya ? ' · ' + esc(x.ya.texto) : '') + (ya ? ' · ✓ candidato' : '') + '</span></span></button>'; }).join('') + '</div>';
              $('pol').querySelectorAll('[data-i]').forEach(function (bb) { bb.onclick = function () { verAlbumPostuma(d, ds[Number(bb.getAttribute('data-i'))], lista); }; });
            };
            lista();
          }).catch(function (er) { toast(errMsg(er)); });
        }; });
      }).catch(function (er) { toast(errMsg(er)); });
    };
    $('pogo').onclick = function () {
      var b = this, hom = $('poh').value.trim();
      if (!hom) { toast('Escribe a quién se homenajea'); return; } if (!PO.candidatos.length) { toast('Elige al menos un álbum'); return; }
      if (!b.getAttribute('data-ok')) { confirmar(b, function () {}); return; }   // 22-nov (backlog 24): segundo toque para confirmar, como en Proponer
      b.removeAttribute('data-ok'); b.classList.remove('alerta');
      ocupado(b, 'Empezando…');
      api('api_postumaStart', hom, PO.candidatos).then(function (x) { hojaMensajes('Póstuma', [['Para el grupo', x && (x.mensaje || x.mensajeVoto)]]); toast('Póstuma abierta'); })
        .catch(function (er) { toast(errMsg(er)); libre(b); });
    };
  }

  // Miembros y enlaces (7D)
  function panelMiembros(box) {
    api('api_miembros').then(function (ms) {
      var act = ms.filter(function (m) { return m.activo === 'SI'; }), ex = ms.filter(function (m) { return m.activo !== 'SI'; });
      // 28-nov (lanzamiento): el enlace va directo al chat de esa persona (o de su contacto), y «Copiar» por si WhatsApp no abre
      var porNom = {}; ms.forEach(function (x) { porNom[String(x.nombre).toLowerCase()] = x; });
      var waA = function (m) {
        var dest = m.sin_whatsapp === 'SI' && m.contacto ? porNom[String(m.contacto).toLowerCase()] || m : m;
        var num = String(dest.whatsapp || '').replace(/\D/g, '');
        return 'https://wa.me/' + num + '?text=' + encodeURIComponent(m.mensaje || '');
      };
      var fila = function (m) {
        var tags = [m.rol === 'admin' ? 'admin' : m.rol === 'tecnico' ? 'admin técnico' : '', m.tipo === 'libre' ? 'libre' : '', m.en_pausa === 'SI' ? 'en pausa' : '', m.sin_whatsapp === 'SI' ? 'sin WhatsApp · enlace a ' + m.contacto : '', m.en_rotacion !== 'SI' && m.activo === 'SI' && m.tipo !== 'libre' ? 'fuera de la rotación' : ''].filter(String).map(cap1);
        return '<div class="mrow"><div><b>' + esc(m.nombre) + '</b>' + (m.cumple_dia ? ' <span class="muted" style="font-size:12.5px">🎂 ' + esc(m.cumple_dia) + '/' + esc(m.cumple_mes) + '</span>' : '') +
          (tags.length ? '<div class="muted" style="font-size:12px">' + esc(tags.join(' · ')) + '</div>' : '') + '</div><div class="dos">' +
          (m.activo === 'SI' ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + waA(m) + '">Enviar su enlace</a><button class="btn ghost" data-cp="' + esc(m.nombre) + '">Copiar</button><button class="btn ghost" data-m="' + esc(m.nombre) + '">Editar</button>'
            : '<button class="btn ghost" data-m="' + esc(m.nombre) + '">Editar</button>') + '</div></div>';
      };
      box.innerHTML = pc('Miembros del grupo', '«Enviar su enlace» abre el chat de WhatsApp de esa persona con su enlace (el de Pablo va a Elkin). «Copiar» copia el mensaje, por si WhatsApp no abre. «Editar» cambia sus datos, su pausa o le da un enlace nuevo.', '<div class="list">' + act.map(fila).join('') + '</div>') +
        (ex.length ? '<details class="pc mini"><summary><h3>Ya no están en el grupo · ' + ex.length + '</h3></summary><div class="list">' + ex.map(fila).join('') + '</div></details>' : '') +
        pc('Añadir un miembro', 'Se le crea su enlace personal para que entre a la app.', '<div class="acts"><button class="btn" id="madd">Añadir un miembro</button></div>');
      box.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { editarMiembro(ms.filter(function (m) { return m.nombre === b.getAttribute('data-m'); })[0], box); }; });
      box.querySelectorAll('[data-cp]').forEach(function (b) { b.onclick = function () { var m = ms.filter(function (x) { return x.nombre === b.getAttribute('data-cp'); })[0]; if (m) copiar(m.mensaje); }; });
      $('madd').onclick = function () { editarMiembro(null, box); };
    }).catch(function (e) { box.innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }
  function editarMiembro(m, box) {
    var nuevo = !m; m = m || { nombre: '', cumple_dia: '', cumple_mes: '', orden: '', en_rotacion: 'SI', activo: 'SI', tipo: 'normal', sin_whatsapp: '', contacto: '', notas: '' };
    var si = function (k, t) { return '<label class="f">' + t + '<select id="me_' + k + '" class="sel"><option' + (m[k] === 'SI' ? ' selected' : '') + '>SI</option><option' + (m[k] !== 'SI' ? ' selected' : '') + '>NO</option></select></label>'; };
    var h = '<div class="top"><button class="back" id="back">‹ Volver</button><span class="k" style="margin-left:auto">' + (nuevo ? 'Miembro nuevo' : esc(m.nombre)) + '</span></div>' +
      (nuevo ? '<label class="f">Nombre o apodo<input type="text" id="me_nombre"></label>' : '<h2>' + esc(m.nombre) + '</h2>' +
        '<details class="mini"><summary>Cambiar el nombre o apodo</summary><label class="f">Nombre nuevo (cambia en todo el historial: Propuestas, votos y cumpleaños)<input type="text" id="me_renom" value="' + esc(m.nombre) + '" autocomplete="off"></label>' +
        '<div class="acts"><button class="btn ghost" id="merenb">Cambiar el nombre</button></div></details>') +   // 25-nov (Carlos)
      '<div class="row"><label class="f" style="flex:1">Día del cumpleaños<input type="text" inputmode="numeric" id="me_cumple_dia" value="' + esc(m.cumple_dia) + '"></label><label class="f" style="flex:1">Mes<input type="text" inputmode="numeric" id="me_cumple_mes" value="' + esc(m.cumple_mes) + '"></label></div>' +
      (nuevo ? '' : '<label class="f">Puesto en el orden de la rotación<input type="text" inputmode="numeric" id="me_orden" value="' + esc(m.orden) + '"></label>') +
      '<div class="row">' + si('en_rotacion', 'En la rotación') + (nuevo ? '' : si('activo', 'En el grupo')) + si('sin_whatsapp', 'Sin WhatsApp') + '</div>' +
      '<div class="row">' + si('calavera', '💀 Las Calaveras') + '</div>' +   // 2-dic (Carlos)
      '<label class="f">Si no tiene WhatsApp, a quién se le manda su enlace<input type="text" id="me_contacto" list="dlm2" value="' + esc(m.contacto) + '"></label><datalist id="dlm2">' + S.miembros.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
      '<label class="f">Notas<input type="text" id="me_notas" value="' + esc(m.notas) + '"></label>' +
      '<label class="f">WhatsApp (con el código del país, ej. +57 310 1234567)<input type="text" inputmode="tel" id="me_whatsapp" autocomplete="off" value="' + esc(m.whatsapp || '') + '"></label>' +
      (!nuevo && m.activo !== 'SI' ? '<div class="row">' + si('en_memoria', '✝ En memoria') + '</div>' : '') +   // 25-nov: «Los Skulls»
      (nuevo ? '' : '<div class="row"><label class="f" style="flex:1">Ciudad donde vive<input type="text" id="me_ciudad" autocomplete="off" value="' + esc(m.ciudad || '') + '"></label>' +
        '<label class="f" style="flex:1">País<select id="me_pais" class="sel"><option value="">—</option>' + PAISES_.concat(m.pais && !PAISES_.some(function (p) { return p[0] === m.pais; }) ? [[m.pais, m.pais]] : []).map(function (p) { return '<option value="' + p[0] + '"' + (m.pais === p[0] ? ' selected' : '') + '>' + bandera(p[0]) + ' ' + esc(p[1]) + '</option>'; }).join('') + '</select></label></div>') +   // 26-nov (Carlos)
      (nuevo ? '' : '<label class="f">Zona horaria (sale sola de su teléfono; ej. America/Bogota, Europe/Madrid)<input type="text" id="me_zona_horaria" autocapitalize="off" value="' + esc(m.zona_horaria || '') + '"></label>') +
      '<button class="btn" id="mego">' + (nuevo ? 'Añadir y crear su enlace' : 'Guardar') + '</button>' +
      (nuevo ? '' : '<div class="row"><button class="btn small ghost" id="mepa">' + (m.en_pausa === 'SI' ? 'Quitar la pausa' : 'Poner en pausa') + '</button><button class="btn small ghost" id="mtok">Enlace nuevo (el viejo deja de servir)</button></div>');
    abrirHoja(h);
    var volver = function () { cerrarHoja(); panelMiembros(box); };
    $('back').onclick = volver;
    var val = function (k) { var e = $('me_' + k); return e ? e.value.trim() : undefined; };
    $('mego').onclick = function () {
      var b = this; ocupado(b);
      if (nuevo) {
        api('api_addMember', { nombre: val('nombre'), cumple_dia: val('cumple_dia'), cumple_mes: val('cumple_mes'), en_rotacion: val('en_rotacion'), sin_whatsapp: val('sin_whatsapp') === 'SI' ? 'SI' : '', contacto: val('contacto'), notas: val('notas'), whatsapp: val('whatsapp'), calavera: val('calavera') === 'SI' ? 'SI' : '' })
          .then(function (x) { hojaMensajes('Miembro nuevo', [['Su enlace personal', x.mensaje]]); }).catch(function (e) { toast(errMsg(e)); libre(b); });
        return;
      }
      var c = {}; ['cumple_dia', 'cumple_mes', 'orden', 'en_rotacion', 'activo', 'contacto', 'notas', 'zona_horaria', 'whatsapp', 'ciudad', 'pais'].forEach(function (k) { var v = val(k); if (v !== undefined && v !== String(m[k] || '')) c[k] = v; });
      var sw = val('sin_whatsapp') === 'SI' ? 'SI' : ''; if (sw !== (m.sin_whatsapp || '')) c.sin_whatsapp = sw;
      var cv = val('calavera') === 'SI' ? 'SI' : ''; if (cv !== (m.calavera || '')) c.calavera = cv;   // 2-dic: «Las Calaveras»
      if (val('en_memoria') !== undefined) { var em = val('en_memoria') === 'SI' ? 'SI' : ''; if (em !== (m.en_memoria || '')) c.en_memoria = em; }
      if (!Object.keys(c).length) { volver(); return; }
      api('api_memberUpdate', m.nombre, c).then(function (st) { S = st; toast('Guardado'); volver(); }).catch(function (e) { toast(errMsg(e)); libre(b); });
    };
    if (!nuevo) {
      $('merenb').onclick = function () {
        var b = this, nn = val('renom');
        if (!nn || nn === m.nombre) { toast('Escribe el nombre nuevo'); return; }
        confirmar(b, function () { ocupado(b); api('api_memberRename', m.nombre, nn).then(function (st) { S = st; toast(m.nombre + ' ahora es ' + nn); volver(); }).catch(function (e) { toast(errMsg(e)); libre(b); }); });
      };
      $('mepa').onclick = function () { var b = this; ocupado(b); api('api_setPause', m.nombre, m.en_pausa !== 'SI', '').then(function () { toast(m.en_pausa === 'SI' ? 'Volvió de la pausa' : 'En pausa'); volver(); }).catch(function (e) { toast(errMsg(e)); libre(b); }); };
      $('mtok').onclick = function () { var b = this; confirmar(b, function () { ocupado(b); api('api_newToken', m.nombre).then(function (x) { hojaMensajes('Enlace nuevo', [['Su enlace nuevo', x.mensaje]]); }).catch(function (e) { toast(errMsg(e)); libre(b); }); }); };
    }
  }

  // Datos: editar una ronda (7A), canciones, votos (7B), cancelar o reabrir (7C), registro (7G)
  function panelDatos(box) {
    box.innerHTML = pc('Corregir una ronda', 'Cambia la banda, el álbum, la ganadora, quién propuso, las canciones o los votos de cualquier ronda. Los cambios quedan en el registro con tu nombre.',
        '<form id="dbf" class="acts"><input type="text" id="dbn" inputmode="numeric" placeholder="Número de la ronda, por ejemplo 627"><button class="btn">Abrir esa ronda</button></form>') +
      pc('Registro de actividad', 'Lo último que se ha hecho en la app y quién lo hizo.', '<div id="dblog"><div class="spin" style="margin:16px auto"></div></div>');
    $('dbf').onsubmit = function (e) { e.preventDefault(); var n = $('dbn').value.replace(/\D/g, ''); if (n) editarRonda('#' + n); };
    registro($('dblog'), 0);
  }
  function registro(el, desde) {
    api('api_log', { n: 20, desde: desde }).then(function (lg) {
      var h = lg.items.map(function (x) { return '<div class="li"><span class="nm">' + esc(x.quien) + ' · ' + esc(x.accion) + '</span><span class="sg a">' + esc(String(x.fecha).slice(5)) + '</span><span class="cm">' + esc(x.detalle) + '</span></div>'; }).join('');
      if (!desde) el.innerHTML = '<div class="list who-l" id="dbll"></div>';
      $('dbll').insertAdjacentHTML('beforeend', h);
      var mas = $('dblm'); if (mas) mas.remove();
      if (desde + lg.items.length < lg.total) { el.insertAdjacentHTML('beforeend', '<button class="btn small ghost" id="dblm">Ver más</button>'); $('dblm').onclick = function () { registro(el, desde + lg.items.length); }; }
    }).catch(function (e) { el.innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }
  function editarRonda(ref, pre) {
    abrirHoja('<div class="top"><button class="back" id="back">‹ Volver al Panel</button></div><div class="spin"></div>'); $('back').onclick = cerrarHoja;
    (pre ? Promise.resolve(pre) : api('api_roundEditInfo', ref)).then(function (r) {
      var campo = function (k, t, tipo) { return '<label class="f">' + t + '<input type="text" id="re_' + k + '" value="' + esc(r[k] || '') + '"' + (tipo ? ' inputmode="' + tipo + '"' : '') + '></label>'; };
      var nn = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); };
      var sel = function (k, t, ops, lab) {
        var cur = String(r[k] || ''), hay = ops.some(function (o) { return nn(o) === nn(cur); });
        if (cur && !hay) ops = ops.concat([cur]);
        var elegido = false;
        return '<label class="f">' + t + '<select id="re_' + k + '" class="sel">' + ops.map(function (o) { var s = !elegido && nn(o) === nn(cur); if (s) elegido = true; return '<option value="' + esc(o) + '"' + (s ? ' selected' : '') + '>' + esc(lab ? lab(o) : (o || '—')) + '</option>'; }).join('') + '</select></label>'; };
      var cs = r.canciones || [];
      // 17-nov: también los que ya no están en el grupo (Archie, Fabián, Mora, Paul), para completar votos y proponentes de las primeras propuestas
      var ant = (r.miembros || []).filter(function (m) { return !m.activo && S.miembros.indexOf(m.nombre) < 0; }).map(function (m) { return m.nombre; });
      var todos = S.miembros.concat(ant);
      var capi = function (x) { return x ? cap1(x) : '—'; };   // 17-nov: Normal, Cumpleaños, Póstuma
      var h = '<div class="top"><button class="back" id="back">‹ Volver al Panel</button><span class="k" style="margin-left:auto">Editar ' + esc('#' + r.numero) + '</span></div>' +
        '<h2>#' + esc(r.numero) + ' · ' + esc(r.banda) + '</h2>' + (r.historica ? '<div class="note">Ronda del historial: Los cambios quedan en el registro con tu nombre.</div>' : '') +
        campo('banda', 'Banda') + campo('disco', 'Álbum') + '<div class="row">' + campo('anio', 'Año', 'numeric') + campo('pais', 'País') + '</div>' +
        sel('ganadora', 'Ganadora', [''].concat(cs.map(function (c) { return c.titulo; }))) +
        sel('proponente', 'Propuso', [''].concat(todos).concat(['Decisión colectiva'])) + sel('tipo', 'Tipo', r.tipos || ['normal', 'cumpleaños', 'póstuma'], capi) + campo('homenaje', 'Homenaje a (póstumas)') +
        '<div class="row">' + campo('numero', 'Número', 'numeric') + campo('rotacion', 'Ronda', 'numeric') + '</div>' + campo('desempate', 'Cómo se decidió (empates)') +
        '<label class="f">Presentación de la propuesta (pégala del chat)<textarea id="re_presentacion" rows="6" placeholder="Lo que escribió quien propuso el álbum">' + esc(r.presentacion || '') + '</textarea></label>' +   // 22-nov (Chiquito)
        '<button class="btn" id="rego">Guardar cambios</button>' +
        '<details class="note"><summary><b>Canciones · ' + cs.length + '</b></summary><div id="recs" style="margin-top:8px">' + cs.map(function (c, i) {
          return '<div class="row cs" style="flex-wrap:nowrap" data-antes="' + esc(c.titulo) + '"><input type="text" value="' + esc(c.titulo) + '" style="flex:1"><span class="muted" style="font-size:12px;align-self:center">' + (c.votos || 0) + '</span><button class="btn small ghost" data-up="' + i + '">↑</button></div>';
        }).join('') + '</div><div class="row" style="flex-wrap:nowrap;margin-top:6px"><input type="text" id="renew" placeholder="Añadir una canción" style="flex:1"><button class="btn small ghost" id="readdc">Añadir</button></div><button class="btn small" id="recsgo" style="margin-top:8px">Guardar canciones</button></details>' +
        '<details class="note"><summary><b>Corregir votos</b></summary><div class="row" style="flex-wrap:nowrap;margin-top:8px"><select id="vfm" class="sel" style="flex:1"><option value="">Miembro…</option>' + todos.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select>' +
        '<select id="vfc" class="sel" style="flex:1"><option value="">Canción…</option>' + cs.map(function (c) { return '<option>' + esc(c.titulo) + '</option>'; }).join('') + '<option value="(abstención)">Abstención</option><option value="__quitar">Quitar su voto</option></select></div><label class="f" style="margin-top:8px">Comentario (opcional: Pégalo del chat)<textarea id="vfcom" rows="3"></textarea></label><button class="btn small" id="vfgo" style="margin-top:8px">Guardar voto</button></details>' +
        '<div class="row">' + (r.puedeCancelar ? '<button class="btn small ghost" id="recan">Cancelar esta propuesta</button>' : '') + (r.puedeReabrir ? '<button class="btn small ghost" id="reabr">Reabrir la votación</button>' : '') + '</div>';
      abrirHoja(h); $('back').onclick = cerrarHoja;
      var camposR = ['banda', 'disco', 'anio', 'pais', 'ganadora', 'proponente', 'tipo', 'homenaje', 'numero', 'rotacion', 'desempate', 'presentacion'];
      $('rego').onclick = function () {
        var b = this, c = {}; camposR.forEach(function (k) { var v = $('re_' + k).value.trim(); if (v !== String(r[k] || '').trim()) c[k] = v; });
        if (!Object.keys(c).length) { toast('No hay cambios'); return; }
        ocupado(b); api('api_roundEdit', ref, c).then(function (x) { toast('Guardado'); if (x && x.avisos && x.avisos.length) toast(x.avisos.join(' ')); editarRonda('#' + ($('re_numero').value || r.numero)); }).catch(function (e) { toast(errMsg(e)); libre(b); });
      };
      var recs = $('recs');
      recs.onclick = function (e) { var b = e.target.closest('[data-up]'); if (!b) return; var row = b.closest('.cs'), prev = row.previousElementSibling; if (prev) recs.insertBefore(row, prev); };
      $('readdc').onclick = function () { var t = $('renew').value.trim(); if (!t) return; recs.insertAdjacentHTML('beforeend', '<div class="row cs" style="flex-wrap:nowrap" data-antes=""><input type="text" value="' + esc(t) + '" style="flex:1"><span class="muted" style="font-size:12px;align-self:center">nueva</span></div>'); $('renew').value = ''; };
      $('recsgo').onclick = function () {
        var b = this, lista = [].map.call(recs.querySelectorAll('.cs'), function (row) { return { titulo: row.querySelector('input').value.trim(), antes: row.getAttribute('data-antes') || '' }; }).filter(function (x) { return x.titulo; });
        ocupado(b); api('api_roundSongs', ref, lista).then(function () { toast('Canciones guardadas'); editarRonda(ref); }).catch(function (e) { toast(errMsg(e)); libre(b); });
      };
      $('vfgo').onclick = function () {
        var b = this, m = $('vfm').value, c = $('vfc').value; if (!m || !c) { toast('Elige miembro y canción'); return; }
        var com = ($('vfcom').value || '').trim(), op = com ? { comentario: com } : {};
        ocupado(b); api('api_voteFix', ref, m, c === '__quitar' ? '' : c, op).then(function (x) { toast('Voto guardado'); if (x && x.aviso) toast(x.aviso); editarRonda(ref, x && x.info); }).catch(function (e) { toast(errMsg(e)); libre(b); });
      };
      var can = $('recan'); if (can) can.onclick = function () { var b = this; confirmar(b, function () { ocupado(b); api('api_roundCancel', ref, '').then(function (x) { toast('Propuesta cancelada'); cerrarHoja(); cargar(true); }).catch(function (e) { toast(errMsg(e)); libre(b); }); }); };
      var reo = $('reabr'); if (reo) reo.onclick = function () { var b = this; confirmar(b, function () { ocupado(b); api('api_roundReopen', ref).then(function () { toast('Reabierta'); cerrarHoja(); cargar(true); }).catch(function (e) { toast(errMsg(e)); libre(b); }); }); };
    }).catch(function (e) { abrirHoja('<div class="top"><button class="back" id="back">‹ Volver al Panel</button></div><div class="err">' + esc(errMsg(e)) + '</div>'); $('back').onclick = cerrarHoja; });
  }

  // Ajustes (7E, 8F, 9D): mensajes, reglas y valores
  function panelAjustes(box) {
    var cj = function (titulo, porque, id, cuerpo) { return '<details class="pc mini" data-aj="' + id + '"><summary><h3>' + titulo + '</h3><p class="why">' + porque + '</p></summary><div class="pcb">' + cuerpo + '</div></details>'; };
    box.innerHTML = cj('Mensajes de WhatsApp', 'Los textos que la app prepara para pegar en el chat (resultados, recordatorios, enlaces). Toca para abrir y cambiarlos.', 'm', '<div id="ajm"><div class="spin" style="margin:16px auto"></div></div>') +
      cj('Texto de las reglas', 'Lo que ve cada miembro en «Ver las reglas».', 'r', '<textarea id="ajr" style="min-height:320px">' + esc(S.reglas || '') + '</textarea><div class="acts"><button class="btn" id="ajrgo">Guardar las reglas</button></div>') +
      cj('Valores de la app', 'Cifras y opciones: Cuántas propuestas a la vez, días para votar, etc.', 'v', '<div id="ajv"><div class="spin" style="margin:16px auto"></div></div>');
    $('ajrgo').onclick = function () { var b = this; ocupado(b); api('api_setRules', $('ajr').value).then(function (x) { S.reglas = x.reglas; toast('Reglas guardadas'); libre(b); }).catch(function (e) { toast(errMsg(e)); libre(b); }); };
    api('api_mensajes').then(function (ms) {
      $('ajm').innerHTML = ms.map(function (m) {
        return '<div class="pcard"><b>' + esc(m.nombre) + '</b>' + (m.cambiado ? ' <span class="chip gold">cambiado</span>' : '') +
          '<textarea id="am_' + esc(m.tipo) + '" style="min-height:130px;margin-top:6px">' + esc(m.texto) + '</textarea>' +
          '<div class="muted" style="font-size:12px">Campos: ' + esc((m.campos || []).join(' ')) + '</div>' +
          '<details style="font-size:13px;margin-top:4px"><summary class="muted">Ejemplo</summary><div class="pres" style="font-size:13px">' + esc(m.ejemplo || '') + '</div></details>' +
          '<div class="acts" style="margin-top:6px"><button class="btn" data-ms="' + esc(m.tipo) + '">Guardar este mensaje</button>' + (m.cambiado ? '<button class="btn ghost" data-mr="' + esc(m.tipo) + '">Volver al original</button>' : '') + '</div></div>';
      }).join('');
      $('ajm').onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var t = b.getAttribute('data-ms') || b.getAttribute('data-mr'); if (!t) return;
        ocupado(b); api('api_mensajeSet', t, b.hasAttribute('data-ms') ? $('am_' + t).value : '').then(function () { toast('Guardado'); panelAjustes(box); }).catch(function (er) { toast(errMsg(er)); libre(b); });
      };
    }).catch(function (e) { $('ajm').innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
    api('api_ajustes').then(function (as) {
      $('ajv').innerHTML = as.map(function (a) {
        var inp = a.tipo === 'sino' || a.tipo === 'opcion' ? '<select id="av_' + a.clave + '" class="sel"' + (a.editable ? '' : ' disabled') + '>' + (a.opciones || ['SI', 'NO']).map(function (o) { return '<option' + (o === a.valor ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'
          : '<input type="text" id="av_' + a.clave + '" value="' + esc(a.tipo === 'secreto' ? '' : a.tipo === 'fraccion' && a.valor !== '' ? Math.round(Number(a.valor) * 100) + ' %' : a.valor) + '" placeholder="' + esc(a.tipo === 'secreto' ? (a.valor || 'Sin poner') : '') + '"' + (a.editable ? '' : ' disabled') + (a.tipo === 'num' ? ' inputmode="numeric"' : '') + '>';
        return '<div class="aj"><label class="f">' + esc(a.titulo) + (a.editable ? '' : ' <span class="muted">(solo el admin técnico)</span>') + inp + '</label>' + (a.editable ? '<button class="btn ghost" data-av="' + a.clave + '">Guardar este valor</button>' : '') + '</div>';
      }).join('');
      $('ajv').onclick = function (e) {
        var b = e.target.closest('[data-av]'); if (!b) return; var k = b.getAttribute('data-av');
        ocupado(b); api('api_ajusteSet', k, $('av_' + k).value).then(function () { toast('Guardado'); libre(b); cargar(true); }).catch(function (er) { toast(errMsg(er)); libre(b); });
      };
    }).catch(function (e) { $('ajv').innerHTML = '<div class="err">' + esc(errMsg(e)) + '</div>'; });
  }

  /* ---------- inicio ---------- */
  /* Manifest generado con la dirección personal como start_url (Android/Chrome: «Instalar app» abre directo con el enlace).
   * En iPhone no se pone manifest: Safari guarda la dirección exacta de la página al añadirla a la pantalla de inicio. */
  function manifestPersonal() {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || !window.Blob || !window.URL || !URL.createObjectURL) return;
    var base = location.href.replace(/[^/]*$/, '');
    var m = { name: CFG.GRUPO || 'The Skull', short_name: CFG.GRUPO || 'The Skull', start_url: location.href, scope: base, display: 'standalone',
      background_color: '#0F0E11', theme_color: '#0F0E11', lang: 'es',
      icons: [{ src: base + 'img/icono_192.png', sizes: '192x192', type: 'image/png' }, { src: base + 'img/icono_512.png', sizes: '512x512', type: 'image/png' }] };
    var link = document.createElement('link'); link.rel = 'manifest';
    link.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }));
    document.head.appendChild(link);
  }
  function start() {
    TOKEN = leerToken();
    if (TOKEN) manifestPersonal();
    if (typeof window.SKULL_DEMO === 'function' && !TOKEN) TOKEN = 'demo';
    cargar(false).then(function () {
      var r = new URLSearchParams(location.search).get('r'); if (r && S) abrirRonda(r);
    });
  }
  window.SKULL_APP = { verReglas: verReglas,  abrirRonda: abrirRonda, abrirProponer: abrirProponer, tab: function (t) { TAB = t; tabs(); render(); }, render: render, get S() { return S; }, set S(v) { S = v; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
