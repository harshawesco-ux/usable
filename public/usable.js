/*! Usable site script v0.1.1
 *  This version ONLY answers the "install check" in the Usable app. It records nothing, stores nothing and makes no
 *  network requests. When Usable opens your page for a check, it replies once (project key, script version, page address
 *  without query or hash) to the Usable address this file was loaded from, and to no one else.
 */
(function () {
  'use strict';
  var VERSION = '0.1.1';
  var el = document.currentScript;
  if (!el) {
    var all = document.getElementsByTagName('script');
    for (var i = 0; i < all.length; i++) { if (/\/usable\.js(\?|#|$)/.test(all[i].src || '')) { el = all[i]; break; } }
  }
  var project = el ? String(el.getAttribute('data-project') || '').slice(0, 64) : '';
  var home = '';
  try { home = new URL(el.src).origin; } catch (e) { home = ''; }
  var u = (window.usable = window.usable || {});
  if (u.loaded) return;
  u.loaded = true; u.version = VERSION; u.project = project;
  try {
    // Usable puts the check data in the address hash AND in the window name, because pages that rewrite their own
    // address on load (single-page apps, sign-in redirects) drop the hash but keep the window name.
    var src = String(location.hash || '') + '&' + String(window.name || '');
    var t = /(?:^|[#&])usable-check=([A-Za-z0-9_-]{8,64})(?:&|$)/.exec(src);
    var o = /(?:^|[#&])usable-origin=([^&]*)/.exec(src);
    if (t && o && home && window.opener && window.opener !== window && decodeURIComponent(o[1]) === home) {
      window.opener.postMessage({ usable: 'installed', token: t[1], project: project, version: VERSION, url: location.origin + location.pathname }, home);
      if (/^usable-check=/.test(String(window.name || ''))) window.name = '';
      if (/[#&]usable-check=/.test(String(location.hash || ''))) history.replaceState(history.state, '', location.pathname + location.search);
    }
  } catch (e) { /* never break the host page */ }
})();
