(function () {
    if (document.getElementById('awFab')) {
        document.getElementById('awFab').remove();
    }
    if (document.getElementById('awPanel')) {
        document.getElementById('awPanel').remove();
    }

    var BASE = 'https://www.btkakademi.gov.tr/api/service/v1';
    var START = BASE + '/course/deliver/start';
    var STATUS = BASE + '/course/status';
    var BUCKET_MAX = 60;
    var REFILL_RATE = 2.5;
    var WATCHABLE_PLUGINS = {
        C8Video: true,
        C8Interactive: true,
        C8Podcast: true,
        Kaltura: true,
        Youtube: true,
        Vimeo: true,
        WebCourse: true
    };

    var fab = document.createElement('div');
    fab.id = 'awFab';
    fab.innerHTML = '🎓';
    fab.style.cssText = 'position:fixed;bottom:24px;right:24px;width:56px;height:56px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;z-index:999999;box-shadow:0 8px 32px rgba(99,102,241,0.4);transition:transform 0.2s;user-select:none';
    fab.onmouseenter = function () { fab.style.transform = 'scale(1.1)'; };
    fab.onmouseleave = function () { fab.style.transform = 'scale(1)'; };
    document.body.appendChild(fab);

    var panel = document.createElement('div');
    panel.id = 'awPanel';
    panel.style.cssText = 'position:fixed;bottom:90px;right:24px;width:440px;max-width:calc(100vw - 32px);max-height:82vh;background:#111827;border:1px solid rgba(255,255,255,0.1);border-radius:16px;z-index:999998;display:none;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.5);color:#f1f5f9;font-family:Segoe UI,system-ui,sans-serif';
    document.body.appendChild(panel);
    fab.onclick = function () { panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex'; };

    panel.innerHTML =
        '<div style="padding:16px 20px;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;gap:10px">' +
            '<span style="font-size:20px">🎓</span>' +
            '<span style="font-size:16px;font-weight:700;color:#fff;flex:1">BTK Auto Watcher v4</span>' +
            '<span style="cursor:pointer;font-size:18px;color:rgba(255,255,255,0.7);padding:4px 8px" id="awClose">✕</span>' +
        '</div>' +
        '<div style="padding:16px 20px;overflow-y:auto;flex:1">' +
            '<div style="background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.2);border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:11px;color:#10b981">' +
                '⚡ Raw JWT + X-Session-Id + Akıllı Kota Havuzu (2.5x/sn · %50 Tamamlama)' +
            '</div>' +
            '<div id="awMsg" style="display:none;padding:10px 12px;border-radius:8px;font-size:12px;font-weight:500;margin-bottom:12px;line-height:1.4"></div>' +
            '<label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">Kurs ID</label>' +
            '<input id="awCid" style="width:100%;box-sizing:border-box;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#f1f5f9;font-size:13px;outline:none;margin-bottom:12px" placeholder="Örn: 12565">' +
            '<label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">Eşzamanlı Video Havuzu (Hız Çarpanı)</label>' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
                '<input type="range" id="awBatch" min="1" max="20" step="1" value="10" style="flex:1;accent-color:#6366f1">' +
                '<span id="awBv" style="min-width:68px;text-align:center;font-size:12px;font-weight:600;color:#6366f1;background:rgba(99,102,241,0.1);padding:4px 8px;border-radius:6px">10 (~25x)</span>' +
            '</div>' +
            '<label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">İstek Aralığı (sn)</label>' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
                '<input type="range" id="awDel" min="0.2" max="3" step="0.1" value="0.3" style="flex:1;accent-color:#6366f1">' +
                '<span id="awDv" style="min-width:46px;text-align:center;font-size:12px;font-weight:600;color:#6366f1;background:rgba(99,102,241,0.1);padding:4px 8px;border-radius:6px">0.3s</span>' +
            '</div>' +
            '<button id="awGo" style="width:100%;padding:12px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;box-shadow:0 4px 16px rgba(99,102,241,0.3);margin-bottom:8px">▶ Başlat</button>' +
            '<button id="awStp" style="width:100%;padding:12px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3)" disabled>⏹ Durdur</button>' +
            '<div id="awProg" style="display:none;margin-top:16px">' +
                '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px">' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awST" style="display:block;font-size:20px;color:#3b82f6">0</b><span style="font-size:10px;color:#64748b">TOPLAM</span></div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSS" style="display:block;font-size:20px;color:#10b981">0</b><span style="font-size:10px;color:#64748b">BAŞARILI</span></div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSF" style="display:block;font-size:20px;color:#ef4444">0</b><span style="font-size:10px;color:#64748b">BAŞARISIZ</span></div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSR" style="display:block;font-size:20px;color:#f59e0b">0</b><span style="font-size:10px;color:#64748b">KALAN</span></div>' +
                '</div>' +
                '<div style="background:rgba(255,255,255,0.06);border-radius:6px;height:6px;overflow:hidden;margin-bottom:6px"><div id="awPB" style="height:100%;background:linear-gradient(90deg,#6366f1,#8b5cf6);border-radius:6px;width:0%;transition:width 0.4s"></div></div>' +
                '<div id="awPT" style="font-size:11px;color:#64748b;text-align:right;margin-bottom:10px">0/0</div>' +
                '<div id="awCur" style="display:none;background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.2);border-radius:8px;padding:8px 12px;margin-bottom:10px;align-items:center;gap:8px;font-size:12px;color:#94a3b8"><div style="width:16px;height:16px;border:2px solid rgba(99,102,241,0.2);border-top-color:#6366f1;border-radius:50%;animation:awsp 0.8s linear infinite;flex-shrink:0"></div><span id="awCurT" style="flex:1;line-height:1.35"></span></div>' +
                '<style>@keyframes awsp{to{transform:rotate(360deg)}}</style>' +
                '<div id="awLog" style="max-height:240px;overflow-y:auto"></div>' +
            '</div>' +
        '</div>';

    document.getElementById('awClose').onclick = function () { panel.style.display = 'none'; };
    document.getElementById('awDel').oninput = function () { document.getElementById('awDv').textContent = this.value + 's'; };
    document.getElementById('awBatch').oninput = function () {
        var n = parseInt(this.value, 10);
        document.getElementById('awBv').textContent = n + ' (~' + (n * 2.5).toFixed(n === 1 ? 1 : 0) + 'x)';
    };

    var cidMatch = location.pathname.replace(/\/+$/, '').match(/-(\d+)$/) || location.pathname.match(/(\d+)\/?$/);
    if (cidMatch) document.getElementById('awCid').value = cidMatch[1];

    var run = false;
    var s = { t: 0, s: 0, f: 0, r: 0 };
    var clockSkewMs = 0;

    function escHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function msg(t, c) {
        var e = document.getElementById('awMsg');
        e.style.display = 'block';
        e.style.background = c === 'ok' ? 'rgba(16,185,129,0.1)' : c === 'err' ? 'rgba(239,68,68,0.1)' : 'rgba(59,130,246,0.1)';
        e.style.color = c === 'ok' ? '#10b981' : c === 'err' ? '#ef4444' : '#3b82f6';
        e.textContent = t;
    }

    function us() {
        document.getElementById('awST').textContent = s.t;
        document.getElementById('awSS').textContent = s.s;
        document.getElementById('awSF').textContent = s.f;
        document.getElementById('awSR').textContent = s.r;
        var d = s.s + s.f;
        document.getElementById('awPB').style.width = (s.t > 0 ? (d / s.t * 100) : 0) + '%';
        document.getElementById('awPT').textContent = d + '/' + s.t;
    }

    function sl(sec) {
        return new Promise(function (resolve) {
            var remaining = Math.max(0, sec * 1000);
            if (remaining === 0) return resolve();
            var start = Date.now();
            function tick() {
                if (!run) return resolve();
                var left = remaining - (Date.now() - start);
                if (left <= 0) return resolve();
                setTimeout(tick, Math.min(250, left));
            }
            setTimeout(tick, Math.min(250, remaining));
        });
    }

    function readCookie(name) {
        var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
        if (!m) return null;
        try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
    }

    function parseJwt(token) {
        try {
            var parts = String(token || '').split('.');
            if (parts.length < 2) return null;
            var b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            return JSON.parse(atob(b64));
        } catch (e) {
            return null;
        }
    }

    function getAuth() {
        var urlToken = null;
        try {
            urlToken = new URLSearchParams(window.location.search || '').get('token');
        } catch (e) {}

        var raw = null;
        try { raw = localStorage.getItem('acdt'); } catch (e) {}
        if (!raw) raw = readCookie('access_token');
        if (!raw) raw = urlToken;
        if (!raw) return null;

        raw = String(raw).replace(/^Bearer\s+/i, '').trim();
        var claims = parseJwt(raw);
        if (claims && claims.exp && (claims.exp * 1000) < Date.now()) {
            return { expired: true, token: raw, claims: claims };
        }

        var tenantId = (claims && claims.oid) ? String(claims.oid) : null;
        if (!tenantId) {
            try {
                var persisted = JSON.parse(localStorage.getItem('persist:akademi') || 'null');
                var cfg = persisted && persisted.accountConfig ? JSON.parse(persisted.accountConfig) : null;
                if (cfg && cfg.id) tenantId = String(cfg.id);
            } catch (e) {}
        }
        if (!tenantId) tenantId = '51';

        var sessionId = null;
        try {
            var sp = new URLSearchParams(window.location.search || '');
            var keys = ['usid', 'sessionId', 'xSessionId', 'x-session-id', 'X-Session-Id'];
            for (var ki = 0; ki < keys.length; ki++) {
                var val = sp.get(keys[ki]);
                if (val) { sessionId = val; break; }
            }
        } catch (e) {}
        if (!sessionId) sessionId = readCookie('_kb_sess');
        if (!sessionId) {
            sessionId = (window.crypto && window.crypto.randomUUID)
                ? window.crypto.randomUUID()
                : (Date.now() + '-' + Math.random().toString(16).slice(2) + '-' + Math.random().toString(16).slice(2));
        }

        return {
            expired: false,
            token: raw,
            tenantId: tenantId,
            sessionId: sessionId,
            claims: claims
        };
    }

    async function apiReq(method, url, body, auth) {
        var headers = {
            'Content-Type': 'application/json',
            'Accept': '*/*',
            'Authorization': 'Bearer ' + auth.token,
            'X-Session-Id': auth.sessionId
        };
        if (auth.tenantId) headers['X-Tenant-Id'] = String(auth.tenantId);

        var res = await fetch(url, {
            method: method,
            headers: headers,
            credentials: 'include',
            body: body != null ? JSON.stringify(body) : undefined
        });

        var nextSid = res.headers.get('x-session-id');
        if (nextSid) auth.sessionId = nextSid;

        var dateHdr = res.headers.get('date');
        if (dateHdr) {
            var serverMs = Date.parse(dateHdr);
            if (!isNaN(serverMs)) clockSkewMs = serverMs - Date.now();
        }

        var text = '';
        try { text = await res.text(); } catch (e) {}
        var data = text;
        try { data = text ? JSON.parse(text) : {}; } catch (e) {}

        return { status: res.status, ok: res.ok, data: data };
    }

    function addL(i, t, vid, cls, rq, rs, badgeText) {
        var log = document.getElementById('awLog');
        var bd = { s: 'Başarılı', e: 'Başarısız', p: 'İşleniyor', sk: 'Atlandı' };
        var bgc = { s: '#10b981', e: '#ef4444', p: '#f59e0b', sk: '#64748b' };
        var el = document.createElement('div');
        el.id = 'awe' + vid;
        el.style.cssText = 'background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:8px;margin-bottom:6px;overflow:hidden;border-left:3px solid ' + bgc[cls];
        el.innerHTML =
            '<div style="display:flex;align-items:center;padding:8px 10px;cursor:pointer;gap:8px;font-size:12px" onclick="var d=this.nextElementSibling;d.style.display=d.style.display===\'block\'?\'none\':\'block\'">' +
                '<span style="width:6px;height:6px;border-radius:50%;background:' + bgc[cls] + ';flex-shrink:0"></span>' +
                '<span style="font-size:10px;color:#64748b;background:rgba(255,255,255,0.05);padding:1px 6px;border-radius:4px">#' + (i + 1) + '</span>' +
                '<span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e2e8f0" title="' + escHtml(t) + '">' + escHtml(t) + '</span>' +
                '<span style="font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.05);color:' + bgc[cls] + ';white-space:nowrap">' + escHtml(badgeText || bd[cls]) + '</span>' +
            '</div>' +
            '<div style="display:none;border-top:1px solid rgba(255,255,255,0.06);padding:10px">' +
                '<div style="font-size:10px;font-weight:600;color:#64748b;margin-bottom:4px">📤 İSTEK</div>' +
                '<pre style="background:rgba(0,0,0,0.3);border-radius:6px;padding:8px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:120px;overflow-y:auto;margin-bottom:8px"></pre>' +
                '<div style="font-size:10px;font-weight:600;color:#64748b;margin-bottom:4px">📥 CEVAP</div>' +
                '<pre style="background:rgba(0,0,0,0.3);border-radius:6px;padding:8px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:120px;overflow-y:auto"></pre>' +
            '</div>';
        var pres = el.querySelectorAll('pre');
        pres[0].textContent = rq || '-';
        pres[1].textContent = rs || '-';
        log.insertBefore(el, log.firstChild);
    }

    function upL(vid, cls, rq, rs, badgeText) {
        var el = document.getElementById('awe' + vid);
        if (!el) return;
        var bgc = { s: '#10b981', e: '#ef4444', p: '#f59e0b', sk: '#64748b' };
        var bd = { s: 'Başarılı', e: 'Başarısız', p: 'İşleniyor', sk: 'Atlandı' };
        el.style.borderLeftColor = bgc[cls];
        var spans = el.querySelectorAll('span');
        if (spans.length >= 4) {
            spans[3].style.color = bgc[cls];
            spans[3].textContent = badgeText || bd[cls];
        }
        var pres = el.querySelectorAll('pre');
        if (rq != null) pres[0].textContent = rq;
        if (rs != null) pres[1].textContent = rs;
    }

    function calcInitialAllowance(props) {
        if (!props || typeof props.__watchAllowance !== 'number' || typeof props.__serverTs !== 'number') {
            return BUCKET_MAX;
        }
        var serverNow = Date.now() + clockSkewMs;
        // 1.2s safety margin accounts for 1-second HTTP Date header resolution
        var elapsedSec = Math.max(0, (serverNow - props.__serverTs - 1200) / 1000);
        return Math.min(BUCKET_MAX, props.__watchAllowance + elapsedSec * REFILL_RATE);
    }

    function getLiveAllowance(v) {
        if (!v.startedOnce) return BUCKET_MAX;
        var elapsedSec = Math.max(0, (Date.now() - v.lastClientTs - 150) / 1000);
        return Math.min(BUCKET_MAX, v.allowance + elapsedSec * REFILL_RATE);
    }

    function formatTimeLeft(sec) {
        sec = Math.max(0, Math.round(sec));
        var m = Math.floor(sec / 60);
        var r = sec % 60;
        return m > 0 ? (m + 'dk ' + r + 'sn') : (r + 'sn');
    }

    document.getElementById('awGo').onclick = async function () {
        if (run) return;
        var auth = getAuth();
        var cid = document.getElementById('awCid').value.trim();
        var batchSize = parseInt(document.getElementById('awBatch').value, 10) || 10;
        var delay = parseFloat(document.getElementById('awDel').value) || 0.3;

        if (!auth) { msg('Token bulunamadı! Lütfen BTK Akademi hesabınıza giriş yapın.', 'err'); return; }
        if (auth.expired) { msg('Oturum token süresi dolmuş! Sayfayı yenileyip tekrar giriş yapın.', 'err'); return; }
        if (!cid || !/^\d+$/.test(cid)) { msg('Geçerli bir Kurs ID girin!', 'err'); return; }

        run = true;
        document.getElementById('awGo').disabled = true;
        document.getElementById('awStp').disabled = false;
        document.getElementById('awProg').style.display = 'block';
        document.getElementById('awLog').innerHTML = '';

        try {
            msg('Kurs yapısı alınıyor...', 'info');
            document.getElementById('awCur').style.display = 'flex';
            document.getElementById('awCurT').textContent = 'Kurs bilgileri yükleniyor...';

            var cr = await apiReq('POST', START + '/' + cid, null, auth);
            if (!cr.ok) {
                if (cr.status === 401) {
                    msg('Oturum geçersiz (HTTP 401). Sayfayı yenileyip tekrar giriş yapın.', 'err');
                } else {
                    msg('Kurs başlatma hatası: HTTP ' + cr.status + (cr.data && cr.data.message ? ' (' + cr.data.message + ')' : ''), 'err');
                }
                rst();
                return;
            }

            // Marketplace course proxy handling (matching official player saga)
            if (cr.data && cr.data.pluginId === 'Marketplace' && cr.data.remoteAttendeeReference) {
                try {
                    var ref = JSON.parse(cr.data.remoteAttendeeReference);
                    if (ref && ref.ac && ref.cid) {
                        var mpClaims = parseJwt(ref.ac);
                        auth = {
                            expired: false,
                            token: ref.ac,
                            tenantId: (mpClaims && mpClaims.oid) ? String(mpClaims.oid) : auth.tenantId,
                            sessionId: auth.sessionId,
                            claims: mpClaims
                        };
                        cid = String(ref.cid);
                        cr = await apiReq('POST', START + '/' + cid, null, auth);
                        if (!cr.ok) {
                            msg('Marketplace kurs hatası: HTTP ' + cr.status, 'err');
                            rst();
                            return;
                        }
                    }
                } catch (e) {}
            }

            if (cr.data && cr.data.preTest && cr.data.preTest.attendeeStatus !== 'COMPLETED') {
                msg('Uyarı: Bu kursta önce Ön Test ("' + cr.data.preTest.title + '") tamamlanmalı.', 'err');
                rst();
                return;
            }
            if (cr.data && cr.data.preConditions && cr.data.preConditions.length) {
                for (var pi = 0; pi < cr.data.preConditions.length; pi++) {
                    if (!cr.data.preConditions[pi].completed) {
                        msg('Uyarı: Ön koşul eğitimi ("' + cr.data.preConditions[pi].title + '") tamamlanmamış.', 'err');
                        rst();
                        return;
                    }
                }
            }

            var programId = parseInt(cid, 10);
            var isStandalone = false;
            var items = [];
            var skippedNonVideo = 0;

            if (cr.data && cr.data.folders && cr.data.folders.length) {
                for (var fi = 0; fi < cr.data.folders.length; fi++) {
                    var fo = cr.data.folders[fi];
                    if (!fo.courses) continue;
                    for (var ci = 0; ci < fo.courses.length; ci++) {
                        var c = fo.courses[ci];
                        if (WATCHABLE_PLUGINS[c.pluginId]) {
                            items.push({
                                idx: items.length,
                                id: c.id,
                                title: c.title,
                                folder: fo.title,
                                pluginId: c.pluginId,
                                status: c.attendeeStatus || 'NONE',
                                attendeeId: c.attendeeId || null,
                                duration: c.duration || 0,
                                credited: c.attendeeDuration || 0,
                                targetWatch: c.duration > 0 ? Math.ceil(c.duration * 0.5) : 10,
                                lastPosition: 0,
                                allowance: BUCKET_MAX,
                                lastClientTs: Date.now(),
                                startedOnce: false,
                                reqLogs: [],
                                resLogs: [],
                                cardAdded: false,
                                retries: 0
                            });
                        } else {
                            skippedNonVideo++;
                        }
                    }
                }
            } else if (cr.data && WATCHABLE_PLUGINS[cr.data.pluginId]) {
                isStandalone = true;
                var sc = cr.data;
                items.push({
                    idx: 0,
                    id: sc.id,
                    title: sc.title,
                    folder: 'Kurs',
                    pluginId: sc.pluginId,
                    status: sc.attendeeStatus || 'NONE',
                    attendeeId: sc.attendeeId || null,
                    duration: sc.duration || 0,
                    credited: sc.attendeeDuration || 0,
                    targetWatch: sc.duration > 0 ? Math.ceil(sc.duration * 0.5) : 10,
                    lastPosition: (sc.properties && sc.properties.lastPosition) || 0,
                    allowance: calcInitialAllowance(sc.properties),
                    lastClientTs: Date.now(),
                    startedOnce: true,
                    reqLogs: [],
                    resLogs: [],
                    cardAdded: false,
                    retries: 0
                });
            }

            if (!items.length) {
                msg('İzlenebilir video/içerik bulunamadı!', 'err');
                rst();
                return;
            }

            var pending = [];
            var preCompleted = 0;
            for (var vi = 0; vi < items.length; vi++) {
                var item = items[vi];
                if (item.status === 'COMPLETED' || item.status === 'ATTENDED_COURSE') {
                    preCompleted++;
                } else {
                    pending.push(item);
                }
            }

            s = { t: items.length, s: preCompleted, f: 0, r: pending.length };
            us();

            var infoMsg = (cr.data.title || 'Kurs') + ' — ' + items.length + ' içerik';
            if (preCompleted > 0) infoMsg += ' (' + preCompleted + ' zaten tamamlanmış)';
            if (skippedNonVideo > 0) infoMsg += ' · ' + skippedNonVideo + ' sınav/anket hariç';
            msg(infoMsg, 'ok');

            if (preCompleted > 0) {
                for (var ki = 0; ki < items.length; ki++) {
                    var doneItem = items[ki];
                    if (doneItem.status === 'COMPLETED' || doneItem.status === 'ATTENDED_COURSE') {
                        addL(doneItem.idx, '[' + doneItem.folder + '] ' + doneItem.title, doneItem.id, 'sk', 'Zaten tamamlanmış', 'Atlandı (' + (doneItem.duration || 0) + 'sn)', 'Atlandı');
                    }
                }
            }

            if (!pending.length) {
                document.getElementById('awCur').style.display = 'none';
                msg('Tüm videolar zaten tamamlanmış! 🎉', 'ok');
                rst();
                return;
            }

            var pool = [];
            var nextQueueIdx = 0;
            var lastStartedId = isStandalone ? items[0].id : programId;

            function refillPool() {
                while (pool.length < batchSize && nextQueueIdx < pending.length) {
                    var nxt = pending[nextQueueIdx++];
                    pool.push(nxt);
                }
            }

            function appendLog(v, reqLine, resLine) {
                if (reqLine) v.reqLogs.push(reqLine);
                if (resLine) v.resLogs.push(resLine);
                if (v.reqLogs.length > 12) v.reqLogs = v.reqLogs.slice(-12);
                if (v.resLogs.length > 12) v.resLogs = v.resLogs.slice(-12);
            }

            function updateCurrentBanner(waitSec) {
                var totalWatchRem = 0;
                for (var i = 0; i < pool.length; i++) {
                    totalWatchRem += Math.max(0, pool[i].targetWatch - pool[i].credited);
                }
                for (var j = nextQueueIdx; j < pending.length; j++) {
                    totalWatchRem += Math.max(0, pending[j].targetWatch - pending[j].credited);
                }
                var activeCnt = pool.length || 1;
                var approxSec = (totalWatchRem / (activeCnt * REFILL_RATE));
                var prefix = waitSec > 0
                    ? ('Kota dolumu bekleniyor (' + waitSec.toFixed(1) + 'sn) · ')
                    : ('Aktif havuz: ' + pool.length + ' video · ');
                document.getElementById('awCurT').textContent = prefix + 'Kalan: ' + s.r + ' · Tahmini: ~' + formatTimeLeft(approxSec);
            }

            function buildStatusPayload(v, sendDur, newPos) {
                if (v.pluginId === 'WebCourse') {
                    return { duration: sendDur };
                }
                return { duration: sendDur, lastPosition: newPos };
            }

            async function startSection(v, force) {
                if (!force && lastStartedId === v.id && v.startedOnce && v.attendeeId) {
                    return { ok: true, skipped: true };
                }
                var startBody = isStandalone ? null : { programId: programId };
                var r1 = await apiReq('POST', START + '/' + v.id, startBody, auth);
                lastStartedId = v.id;

                if (!r1.ok) {
                    appendLog(v, 'POST ' + START + '/' + v.id + ' ' + JSON.stringify(startBody), 'HTTP ' + r1.status + ' ' + JSON.stringify(r1.data).slice(0, 200));
                    return { ok: false, res: r1 };
                }

                var d = r1.data || {};
                v.attendeeId = d.attendeeId || v.attendeeId;
                if (d.duration > 0) {
                    v.duration = d.duration;
                    if (v.targetWatch < Math.ceil(d.duration * 0.5)) {
                        v.targetWatch = Math.ceil(d.duration * 0.5);
                    }
                }
                if (typeof d.attendeeDuration === 'number') {
                    v.credited = Math.max(v.credited, d.attendeeDuration);
                }
                if (d.attendeeStatus) v.status = d.attendeeStatus;
                if (d.properties && typeof d.properties.lastPosition === 'number') {
                    v.lastPosition = d.properties.lastPosition;
                }

                if (!v.startedOnce) {
                    v.allowance = calcInitialAllowance(d.properties);
                    v.lastClientTs = Date.now();
                    v.startedOnce = true;
                    appendLog(
                        v,
                        'POST ' + START + '/' + v.id + ' ' + JSON.stringify(startBody),
                        'HTTP 200 · aid=' + v.attendeeId + ' dur=' + v.duration + 's att=' + v.credited + 's kota=' + v.allowance.toFixed(1) + 's'
                    );
                }
                return { ok: true, res: r1 };
            }

            function removeFromPool(v) {
                var idx = pool.indexOf(v);
                if (idx !== -1) pool.splice(idx, 1);
            }

            function estimateReadyAt(v) {
                if (!v.startedOnce) return 0;
                var rem = Math.max(1, v.targetWatch - v.credited);
                var needChunk = Math.min(BUCKET_MAX, rem);
                var deficit = Math.max(0, needChunk - v.allowance);
                return v.lastClientTs + (deficit / REFILL_RATE) * 1000 + 180;
            }

            refillPool();

            while (run && pool.length > 0) {
                // Pick the video in pool that is ready soonest (unstarted first)
                var chosen = pool[0];
                var bestReadyAt = estimateReadyAt(chosen);
                for (var pi2 = 1; pi2 < pool.length; pi2++) {
                    var candReady = estimateReadyAt(pool[pi2]);
                    if (candReady < bestReadyAt) {
                        bestReadyAt = candReady;
                        chosen = pool[pi2];
                    }
                }

                var lbl = '[' + chosen.folder + '] ' + chosen.title;
                if (!chosen.cardAdded) {
                    chosen.cardAdded = true;
                    addL(chosen.idx, lbl, chosen.id, 'p', 'Hazırlanıyor...', 'Kota kontrol ediliyor...', '0/' + chosen.targetWatch + 's');
                }

                var now = Date.now();
                if (bestReadyAt > now) {
                    var waitSec = (bestReadyAt - now) / 1000;
                    updateCurrentBanner(waitSec);
                    await sl(waitSec);
                    if (!run) break;
                }

                updateCurrentBanner(0);

                // Ensure active section lock on server
                var stRes = await startSection(chosen, false);
                if (!run) break;
                if (!stRes.ok) {
                    var errCode = stRes.res && stRes.res.data && stRes.res.data.code;
                    if (stRes.res && stRes.res.status === 401) {
                        msg('Oturum süresi doldu (HTTP 401)! Sayfayı yenileyip tekrar giriş yapın.', 'err');
                        upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'Yetki Hatası');
                        s.f++; s.r--; us();
                        removeFromPool(chosen);
                        break;
                    }
                    var errLabel = errCode === 50047 ? 'Tekrar Limiti (50047)' : 'Başlatma Hatası';
                    upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), errLabel);
                    s.f++; s.r--; us();
                    removeFromPool(chosen);
                    refillPool();
                    await sl(delay);
                    continue;
                }

                if (chosen.status === 'COMPLETED' || chosen.status === 'ATTENDED_COURSE') {
                    upL(chosen.id, 's', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n') + '\n✓ Tamamlandı (' + chosen.credited + 's)', 'Tamamlandı');
                    s.s++; s.r--; us();
                    removeFromPool(chosen);
                    refillPool();
                    await sl(delay);
                    continue;
                }

                if (!chosen.attendeeId) {
                    appendLog(chosen, null, 'Hata: attendeeId alınamadı');
                    upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'attendeeId Yok');
                    s.f++; s.r--; us();
                    removeFromPool(chosen);
                    refillPool();
                    continue;
                }

                // If credited already meets targetWatch (e.g. already watched before), verify directly
                if (chosen.credited < chosen.targetWatch) {
                    var avail = getLiveAllowance(chosen);
                    var remaining = Math.max(0, chosen.targetWatch - chosen.credited);
                    var want = Math.min(BUCKET_MAX, remaining);
                    if (avail < want) {
                        var hasOtherReady = false;
                        var nowCheck = Date.now();
                        for (var hi = 0; hi < pool.length; hi++) {
                            if (pool[hi] !== chosen && estimateReadyAt(pool[hi]) <= nowCheck) {
                                hasOtherReady = true;
                                break;
                            }
                        }
                        if (hasOtherReady) continue;
                        var extraWait = (want - avail) / REFILL_RATE + 0.25;
                        updateCurrentBanner(extraWait);
                        await sl(extraWait);
                        if (!run) break;
                        avail = getLiveAllowance(chosen);
                    }

                    var sendDur = Math.min(Math.floor(avail), remaining);
                    if (sendDur < 1) {
                        await sl(0.6);
                        continue;
                    }

                    var newPos = chosen.duration > 0
                        ? Math.min(chosen.duration, Math.max(chosen.lastPosition, chosen.credited + sendDur))
                        : (chosen.credited + sendDur);
                    var putBody = buildStatusPayload(chosen, sendDur, newPos);

                    await sl(Math.min(delay, 0.25));
                    if (!run) break;

                    var r2 = await apiReq('PUT', STATUS + '/' + chosen.attendeeId, putBody, auth);
                    if (r2.status === 409) {
                        // Re-acquire active lock if superseded
                        appendLog(chosen, 'PUT ' + STATUS + '/' + chosen.attendeeId + ' (409 -> yeniden kilitleniyor)', 'HTTP 409');
                        await startSection(chosen, true);
                        await sl(0.25);
                        r2 = await apiReq('PUT', STATUS + '/' + chosen.attendeeId, putBody, auth);
                    }

                    appendLog(
                        chosen,
                        'PUT ' + STATUS + '/' + chosen.attendeeId + ' ' + JSON.stringify(putBody),
                        'HTTP ' + r2.status + (r2.ok ? ' ✓ +' + sendDur + 's' : ' ' + JSON.stringify(r2.data).slice(0, 180))
                    );

                    if (!r2.ok) {
                        if (r2.status === 401) {
                            msg('Oturum süresi doldu (HTTP 401)!', 'err');
                            upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'Yetki Hatası');
                            s.f++; s.r--; us();
                            removeFromPool(chosen);
                            break;
                        }
                        chosen.retries++;
                        if (chosen.retries >= 3) {
                            upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'HTTP ' + r2.status);
                            s.f++; s.r--; us();
                            removeFromPool(chosen);
                            refillPool();
                        }
                        await sl(delay);
                        continue;
                    }

                    chosen.allowance = Math.max(0, avail - sendDur);
                    chosen.lastClientTs = Date.now();
                    chosen.credited += sendDur;
                    chosen.lastPosition = newPos;
                    upL(chosen.id, 'p', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), chosen.credited + '/' + chosen.targetWatch + 's');
                }

                // Verify completion via GET /course/status/{aid} once credited reaches targetWatch
                if (chosen.credited >= chosen.targetWatch) {
                    await sl(1.25);
                    if (!run) break;
                    var g = await apiReq('GET', STATUS + '/' + chosen.attendeeId, null, auth);
                    if (g.ok && g.data) {
                        var st = g.data.attendeeStatus || '';
                        var realAtt = typeof g.data.attendeeDuration === 'number' ? g.data.attendeeDuration : chosen.credited;
                        var realProg = g.data.progress != null ? g.data.progress : '?';

                        if (st !== 'COMPLETED' && st !== 'ATTENDED_COURSE' && realAtt < chosen.targetWatch) {
                            // Async DB commit might still be in flight; wait once more
                            await sl(1.1);
                            if (!run) break;
                            g = await apiReq('GET', STATUS + '/' + chosen.attendeeId, null, auth);
                            if (g.ok && g.data) {
                                st = g.data.attendeeStatus || st;
                                realAtt = typeof g.data.attendeeDuration === 'number' ? g.data.attendeeDuration : realAtt;
                                realProg = g.data.progress != null ? g.data.progress : realProg;
                            }
                        }

                        appendLog(
                            chosen,
                            'GET ' + STATUS + '/' + chosen.attendeeId,
                            'HTTP ' + g.status + ' status=' + st + ' att=' + realAtt + '/' + chosen.duration + 's prog=' + realProg + '%'
                        );

                        if (st === 'COMPLETED' || st === 'ATTENDED_COURSE') {
                            chosen.status = st;
                            upL(chosen.id, 's', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'Başarılı (' + realAtt + 's · %100)');
                            s.s++; s.r--; us();
                            removeFromPool(chosen);
                            refillPool();
                        } else {
                            // Sync exact server duration & bump target if server needs higher watch percentage
                            chosen.credited = realAtt;
                            if (chosen.credited >= chosen.targetWatch) {
                                if (chosen.duration > 0 && chosen.targetWatch < chosen.duration) {
                                    chosen.targetWatch = Math.min(chosen.duration, chosen.targetWatch + Math.max(15, Math.ceil(chosen.duration * 0.1)));
                                    upL(chosen.id, 'p', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), chosen.credited + '/' + chosen.targetWatch + 's');
                                } else {
                                    chosen.retries++;
                                    if (chosen.retries >= 2) {
                                        upL(chosen.id, 'e', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), 'Tamamlanamadı (%' + realProg + ')');
                                        s.f++; s.r--; us();
                                        removeFromPool(chosen);
                                        refillPool();
                                    }
                                }
                            } else {
                                // Re-sync allowance from server on next pass in case clamping happened
                                chosen.startedOnce = false;
                                upL(chosen.id, 'p', chosen.reqLogs.join('\n'), chosen.resLogs.join('\n'), chosen.credited + '/' + chosen.targetWatch + 's');
                            }
                        }
                    }
                }

                if (run) await sl(delay);
            }

            document.getElementById('awCur').style.display = 'none';
            if (run) {
                if (s.f === 0) {
                    msg('Tamamlandı! ' + s.s + ' video başarılı 🎉 (Güncel ilerlemeyi görmek için sayfayı yenileyebilirsiniz)', 'ok');
                } else {
                    msg('Bitti. ' + s.s + ' başarılı, ' + s.f + ' başarısız.', 'err');
                }
            }
        } catch (err) {
            msg('Hata: ' + err.message, 'err');
        } finally {
            rst();
        }
    };

    document.getElementById('awStp').onclick = function () {
        run = false;
        document.getElementById('awCur').style.display = 'none';
        msg('Durduruldu.', 'err');
        rst();
    };

    function rst() {
        run = false;
        document.getElementById('awGo').disabled = false;
        document.getElementById('awStp').disabled = true;
        document.getElementById('awCur').style.display = 'none';
    }

    console.log('✅ BTK Auto Watcher v4 yüklendi! Sağ alttaki 🎓 butonuna tıklayın.');
})();
