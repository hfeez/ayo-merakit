// Web version support: stores the LDraw library in the browser (IndexedDB), opens .io files (password-protected zip) with zip.js.
(function () {
  var WEB_LD = 'https://appassets.androidplatform.net/ldraw/';
  var memFiles = {}, dbp = null, busy = false;
  function $e(id) { return document.getElementById(id); }
  function idb() {
    return dbp || (dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('ldraw-lib', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('f'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    }));
  }
  function idbGet(k) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) { var q = db.transaction('f').objectStore('f').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; });
    }).catch(function () { return null; });
  }
  function idbPutMany(pairs) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('f', 'readwrite'), st = tx.objectStore('f');
        pairs.forEach(function (p) { st.put(p[1], p[0]); });
        tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  var origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf(WEB_LD) !== 0) return origFetch(input, init);
    var path = decodeURIComponent(url.slice(WEB_LD.length).split('?')[0]).toLowerCase();
    if (memFiles[path] !== undefined) return Promise.resolve(new Response(memFiles[path], { status: 200 }));
    return idbGet(path).then(function (v) {
      if (v) return new Response(v, { status: 200 });
      var base = siteBase();
      if (base && manifest && manifest[path]) {
        // ambil dari situs ini, simpan di browser (cache) supaya berikutnya instan
        return origFetch(base + (path === 'ldconfig.ldr' ? 'LDConfig.ldr' : path)).then(function (r) {
          if (!r.ok) return r;
          return r.arrayBuffer().then(function (buf) { idbPutMany([[path, buf]]).catch(function () {}); return new Response(buf, { status: 200 }); });
        });
      }
      return new Response('', { status: 404, statusText: 'Not Found' });
    });
  };
  var manifest = null;
  function siteBase() {
    var b = (window.TEACHER_CONFIG && window.TEACHER_CONFIG.libBase) || ''; if (!b) return '';
    b = new URL(b, location.href).href; return /\/$/.test(b) ? b : b + '/';
  }
  async function loadManifest() {
    var base = siteBase(); if (!base) return false;
    try {
      var r = await origFetch(base + 'index.json'); if (!r.ok) return false;
      var arr = await r.json(); manifest = {}; arr.forEach(function (k) { manifest[k] = 1; });
      return arr.length > 0;
    } catch (e) { return false; }
  }
  function libOK() {
    return idbGet('ldconfig.ldr').then(function (v) { return !!v || !!manifest; });
  }
  async function importZip(file) {
    if (busy) return; busy = true;
    try {
      zip.configure({ useWebWorkers: false });
      libMsg('Reading zip…');
      var rd = new zip.ZipReader(new zip.BlobReader(file)), entries = await rd.getEntries(), batch = [], total = entries.length, done = 0;
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i]; done++;
        if (e.directory) continue;
        var m = e.filename.match(/(?:^|\/)(parts\/.+|p\/.+|LDConfig\.ldr)$/i); if (!m) continue;
        var key = /^ldconfig/i.test(m[1]) ? 'ldconfig.ldr' : m[1].toLowerCase();
        batch.push([key, await e.getData(new zip.Uint8ArrayWriter())]);
        if (batch.length >= 300) { await idbPutMany(batch); batch = []; libMsg('Importing… ' + Math.round(done / total * 100) + '%'); }
      }
      if (batch.length) await idbPutMany(batch);
      await rd.close();
      if (!(await idbGet('ldconfig.ldr'))) throw new Error('Not a valid LDraw complete.zip (LDConfig.ldr / parts missing)');
      libMsg(''); toast('Library ready'); setLib(true);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (err) { libMsg('Error: ' + (err.message || err)); } finally { busy = false; }
  }
  async function ioToLdr(blob) {
    zip.configure({ useWebWorkers: false });
    var rd = new zip.ZipReader(new zip.BlobReader(blob), { password: 'soho0909' }), entries = await rd.getEntries();
    var e = entries.find(function (x) { return x.filename.toLowerCase() === 'model.ldr'; }) || entries.find(function (x) { return x.filename.toLowerCase() === 'modelv2.ldr'; }) ||
      entries.find(function (x) { return /(^|\/)model[^\/]*\.ldr$/i.test(x.filename); });
    if (!e) throw new Error('model.ldr not found in .io file');
    var text = await e.getData(new zip.TextWriter(), { password: 'soho0909' });
    await rd.close(); return text;
  }
  async function loadText(text) { memFiles['_model.ldr'] = text; await window.loadModel(); }
  window.webImportLib = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.zip';
    inp.onchange = function () { if (inp.files[0]) importZip(inp.files[0]); }; inp.click();
  };
  window.webOpenFile = async function (file) {
    if (!file) return;
    try {
      if (!(await libOK())) { status('Parts library not installed', 'err'); return; }
      status('Loading model…');
      loadText(/\.io$/i.test(file.name) ? await ioToLdr(file) : await file.text());
    } catch (err) { status('Error: ' + (err.message || err), 'err'); }
  };
  window.webOpenRemote = async function (url, name) {
    try {
      if (!(await libOK())) { status('Parts library not installed', 'err'); return; }
      status('Downloading ' + name + '…');
      var r = await origFetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
      var blob = await r.blob(); status('Loading model…');
      loadText(await ioToLdr(blob));
    } catch (err) { status('Error: ' + (err.message || err), 'err'); }
  };
  async function downloadLibZip() {
    var cfg = window.TEACHER_CONFIG || {};
    if (busy) return false; busy = true;
    try {
      libMsg('Downloading library…');
      var r = await origFetch(cfg.libZip); if (!r.ok) throw new Error('HTTP ' + r.status + ' (' + cfg.libZip + ')');
      var total = +r.headers.get('Content-Length') || 0, rd = r.body.getReader(), chunks = [], got = 0;
      for (;;) {
        var x = await rd.read(); if (x.done) break;
        chunks.push(x.value); got += x.value.length;
        libMsg('Downloading library… ' + (total ? Math.round(got / total * 100) + '%' : (got / 1048576).toFixed(0) + ' MB'));
      }
      busy = false; await importZip(new Blob(chunks));
      return !!(await idbGet('ldconfig.ldr'));
    } catch (err) { busy = false; libMsg('Error: ' + (err.message || err)); return false; }
  }
  window.webInit = async function () {
    var cfg = window.TEACHER_CONFIG || {};
    I.en.libNeed = 'The parts library (LDraw complete.zip) is required once. Download it from the link below, then import it here. It is stored in this browser.';
    I.id.libNeed = 'Library part (LDraw complete.zip) diperlukan satu kali. Unduh dari tautan di bawah, lalu impor di sini. Disimpan di browser ini.';
    var p = document.createElement('p'); p.innerHTML = '<a href="https://library.ldraw.org/library/updates/complete.zip" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">complete.zip (ldraw.org)</a>';
    p.style.textAlign = 'center'; $e('libNeed').parentNode.insertBefore(p, $e('bDl'));
    await loadManifest();
    var ok = await libOK();
    if (!ok && cfg.libZip) {
      // otomatis: unduh library dari situs ini sekali, simpan di browser
      I.en.libNeed = 'Preparing the parts library. This happens only once on this device and may take a minute…';
      I.id.libNeed = 'Menyiapkan library part. Ini hanya sekali di perangkat ini dan bisa memakan waktu sekitar satu menit…';
      p.style.display = 'none'; $e('bDl').onclick = function () { downloadLibZip().then(function (g) { if (!g) p.style.display = ''; }); };
      applyLang(); setLib(false);
      downloadLibZip().then(function (g) { if (!g) p.style.display = ''; });
      return;
    }
    $e('bDl').style.display = 'none';
    setLib(ok); applyLang();
  };
})();
