/* Track AI by Hanubees. No cookies, nothing stored in the browser.
   <script defer src="https://hanubees.com/hb.js" data-site="your-site-id"></script>

   What it records, without any setup:
     - every page view (also client-side navigations)
     - every button and link pressed, with its text
     - how many active seconds each page was open, and how far it was scrolled
   Custom events:  window.hb('signup_clicked', { plan: 'growth' })
   To leave your own visits out:  localStorage.hb_ignore = 1                 */
(function () {
  var w = window, d = document, n = navigator;
  var s = d.currentScript || (function () { var a = d.getElementsByTagName('script'); return a[a.length - 1]; })();
  if (!s) return;
  var site = s.getAttribute('data-site');
  if (!site) return;
  var host = s.getAttribute('data-host') || s.src.replace(/\/[^\/]*$/, '');
  var endpoint = host + '/api/hb';
  var last = null;

  function ignored() {
    try {
      if (localStorage.getItem('hb_ignore')) return true;
    } catch (e) {}
    if (n.webdriver) return true;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !s.hasAttribute('data-dev')) return true;
    return false;
  }

  function send(kind, name, data, path) {
    if (ignored()) return;
    var body = JSON.stringify({
      site: site,
      kind: kind,
      path: path || (location.pathname + location.search),
      url: location.href,
      title: d.title,
      ref: d.referrer,
      screen: (w.screen && w.screen.width + 'x' + w.screen.height) || '',
      lang: n.language || '',
      name: name,
      data: data
    });
    // fetch with keepalive first: it survives the page closing like a beacon
    // does. sendBeacon is only the fallback because Brave (and some privacy
    // extensions) drop cross-site beacons silently while still returning
    // true, so a beacon-first script loses every one of those visitors.
    function beacon() {
      try { if (n.sendBeacon) n.sendBeacon(endpoint, body); } catch (e) {}
    }
    if (!w.fetch) return beacon();
    try {
      w.fetch(endpoint, { method: 'POST', body: body, keepalive: true, mode: 'cors', credentials: 'omit' })
        .catch(beacon);
    } catch (e) { beacon(); }
  }

  /* ---------------------------------------------------- time on page */
  // Active seconds: the clock runs only while the tab is visible. Sent once
  // when the page is left (tab closed, hidden, or navigated away from).
  var openedAt = 0, active = 0, visible = !d.hidden, maxScroll = 0, leftFor = null;

  function tick() {
    var now = Date.now();
    if (visible && openedAt) active += now - openedAt;
    openedAt = now;
  }

  function measureScroll() {
    var doc = d.documentElement, body = d.body;
    var h = Math.max(doc.scrollHeight, body ? body.scrollHeight : 0) - w.innerHeight;
    var pct = h > 0 ? Math.round(((w.pageYOffset || doc.scrollTop) / h) * 100) : 100;
    if (pct > maxScroll) maxScroll = Math.min(pct, 100);
  }

  function leave() {
    if (leftFor === last) return;      // already reported for this page
    tick();
    var secs = Math.round(active / 1000);
    if (secs < 1) return;
    leftFor = last;
    measureScroll();
    send('leave', null, { secs: secs, scroll: maxScroll }, last);
  }

  function reset() {
    openedAt = Date.now();
    active = 0;
    maxScroll = 0;
    leftFor = null;
    visible = !d.hidden;
    setTimeout(measureScroll, 300);
  }

  d.addEventListener('visibilitychange', function () {
    tick();
    visible = !d.hidden;
    if (d.hidden) leave(); else leftFor = null;   // came back: count again from here
  });
  w.addEventListener('pagehide', leave);
  w.addEventListener('scroll', measureScroll, { passive: true });

  /* ------------------------------------------------------ autocapture */
  // Every press on anything that looks pressable, with the words on it.
  function label(el) {
    var t = el.getAttribute('aria-label') || el.getAttribute('title') || '';
    if (!t) {
      if (el.tagName === 'INPUT') t = el.value || el.getAttribute('placeholder') || '';
      else t = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    }
    if (!t) {
      var img = el.querySelector && el.querySelector('img[alt]');
      if (img) t = img.getAttribute('alt');
    }
    if (!t && el.tagName === 'A' && el.getAttribute('href')) t = el.getAttribute('href');
    return (t || '').slice(0, 80);
  }

  function selector(el) {
    var out = el.tagName.toLowerCase();
    if (el.id) return out + '#' + el.id;
    var cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(function (c) { return c && c.length < 30; }).slice(0, 2);
    if (cls.length) out += '.' + cls.join('.');
    return out;
  }

  d.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('a,button,[role=button],input[type=submit],input[type=button],summary,label,[onclick],[data-hb]');
    if (!el) return;
    var name = el.getAttribute('data-hb') || label(el);
    if (!name) return;
    var href = el.getAttribute('href') || '';
    if (href && href.charAt(0) !== '#' && href.indexOf('javascript:') !== 0) {
      try { href = new URL(href, location.href).href.slice(0, 300); } catch (err) {}
    }
    send('click', name, { href: href || undefined, sel: selector(el), tag: el.tagName.toLowerCase() });
  }, true);

  /* ------------------------------------------------------- page views */
  function view() {
    var p = location.pathname + location.search;
    if (p === last) return;
    if (last !== null) leave();
    last = p;
    reset();
    send('view');
  }

  if (w.history && w.history.pushState) {
    var push = w.history.pushState;
    w.history.pushState = function () {
      push.apply(this, arguments);
      setTimeout(view, 0);
    };
    var replace = w.history.replaceState;
    w.history.replaceState = function () {
      replace.apply(this, arguments);
      setTimeout(view, 0);
    };
    w.addEventListener('popstate', function () { setTimeout(view, 0); });
  }

  w.hb = function (name, data) { if (name) send('event', String(name), data); };

  if (w.hbq && w.hbq.length) {
    for (var i = 0; i < w.hbq.length; i++) w.hb.apply(null, w.hbq[i]);
  }

  view();
})();
