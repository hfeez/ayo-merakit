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
      var base = (window.TEACHER_CONFIG && window.TEACHER_CONFIG.libBase) || '';
      if (base) return origFetch(base + (path === 'ldconfig.ldr' ? 'LDConfig.ldr' : path));
      return new Response('', { status: 404, statusText: 'Not Found' });
    });
  };
  function libOK() {
    if (window.TEACHER_CONFIG && window.TEACHER_CONFIG.libBase) return Promise.resolve(true);
    return idbGet('ldconfig.ldr').then(function (v) { return !!v; });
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
  window.webInit = async function () {
    $e('bDl').style.display = 'none';
    I.en.libNeed = 'The parts library (LDraw complete.zip) is required once. Download it from the link below, then import it here. It is stored in this browser.';
    I.id.libNeed = 'Library part (LDraw complete.zip) diperlukan satu kali. Unduh dari tautan di bawah, lalu impor di sini. Disimpan di browser ini.';
    var p = document.createElement('p'); p.innerHTML = '<a href="https://library.ldraw.org/library/updates/complete.zip" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">complete.zip (ldraw.org)</a>';
    p.style.textAlign = 'center'; $e('libNeed').parentNode.insertBefore(p, $e('bDl'));
    setLib(await libOK()); applyLang();
  };
})();
