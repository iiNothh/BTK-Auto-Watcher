(function () {
    // Önceki açık widget varsa temizle (çift yüklemeyi engeller)
    var oldFab = document.getElementById('btk-aw-fab');
    if (oldFab) oldFab.remove();
    var oldPanel = document.getElementById('btk-aw-panel');
    if (oldPanel) oldPanel.remove();

    // ==========================================
    // 0. ÖLÇÜLMÜŞ SUNUCU PARAMETRELERİ (CONFIG)
    // ==========================================
    // Kaynak: btkakademi.gov.tr (x-app-build-version: 1e6ef8d, 2026-11-30, kurs 12565 & 61641)
    // Canlı trafik ölçümü:
    //   - Hem C8Video (12565) hem C8Interactive (61641) aynı API, 60sn kota ve %50 tamamlama akışını kullanır.
    //   - C8Podcast de resmi oynatıcıda aynı course/status hattından ilerleme bildirir.
    //   - PUT /api/service/v1/course/status/{attendeeId} her zaman boş HTTP 204 döner.
    //   - Her dersin properties alanında __watchAllowance (tavan 60.0 sn) ve __serverTs tutulur.
    //   - Kota gerçek zamanda saniyede 2.5 sn hızla dolar (0 -> 60 sn = 24.0 sn).
    //   - duration: null göndermek __watchAllowance değerini 0.0'a sıfırlar; asla gönderilmez.
    //   - singleSessionEnabled: true -> başka sekme/cihaz oturumu devralırsa HTTP 409 (code 50045) döner.
    //   - Gerçek tamamlanma durumu GET /api/service/v1/course/status/{courseAttendeeId} veya
    //     POST /api/service/v1/course/deliver/start/{dersId} cevabından doğrulanır.
    var SERVER_CONFIG = {
        BASE_URL: (/btkakademi\.gov\.tr$/i.test(location.hostname) ? location.origin : 'https://www.btkakademi.gov.tr') + '/api/service/v1',
        SUPPORTED_PLUGINS: ['C8Video', 'C8Interactive', 'C8Podcast'],
        ALLOWANCE_CAP_SEC: 60,
        REFILL_RATE_PER_SEC: 2.5,
        SAFETY_MARGIN_SEC: 1.5,
        MIN_CHUNK_SEC: 1,
        MAX_RETRIES: 3,
        MAX_STALL_ROUNDS: 3,
        MAX_LOG_LINES: 40
    };

    // ==========================================
    // 1. OTOMATİK AĞ DİNLEYİCİSİ (TOKEN & HEADER SNIFFER)
    // ==========================================
    if (!window.__btkSnifferInstalled) {
        window.__btkSnifferInstalled = true;
        window.__BTK_CAPTURED_TOKEN = window.__BTK_CAPTURED_TOKEN || '';
        window.__BTK_CAPTURED_SESSION_ID = window.__BTK_CAPTURED_SESSION_ID || '';
        window.__BTK_CAPTURED_TENANT_ID = window.__BTK_CAPTURED_TENANT_ID || '';

        function captureHeader(name, value) {
            if (!name || !value || typeof name !== 'string') return;
            var k = name.toLowerCase();
            var v = String(value).trim();
            if (k === 'authorization' && v.indexOf('Bearer') !== -1) {
                var t = v.replace(/^Bearer\s+/i, '').trim();
                if (t.length > 20) {
                    window.__BTK_CAPTURED_TOKEN = t;
                    syncTokenToUI(t, 'Ağ İsteği');
                }
            } else if (k === 'x-session-id' && v.length > 5) {
                window.__BTK_CAPTURED_SESSION_ID = v;
            } else if (k === 'x-tenant-id' && /^\d+$/.test(v)) {
                window.__BTK_CAPTURED_TENANT_ID = v;
            }
        }

        // XMLHttpRequest kancası
        var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
        XMLHttpRequest.prototype.setRequestHeader = function (header, value) {
            try {
                captureHeader(header, value);
            } catch (e) { }
            return origSetHeader.apply(this, arguments);
        };

        // Fetch API kancası
        var origFetch = window.fetch;
        window.fetch = function (url, init) {
            try {
                if (init && init.headers) {
                    if (init.headers instanceof Headers) {
                        init.headers.forEach(function (val, key) { captureHeader(key, val); });
                    } else if (Array.isArray(init.headers)) {
                        for (var hi = 0; hi < init.headers.length; hi++) {
                            if (init.headers[hi] && init.headers[hi].length >= 2) {
                                captureHeader(init.headers[hi][0], init.headers[hi][1]);
                            }
                        }
                    } else if (typeof init.headers === 'object') {
                        var hKeys = Object.keys(init.headers);
                        for (var hk = 0; hk < hKeys.length; hk++) {
                            captureHeader(hKeys[hk], init.headers[hKeys[hk]]);
                        }
                    }
                }
            } catch (e) { }
            return origFetch.apply(this, arguments);
        };
    }

    function syncTokenToUI(token, source) {
        var inp = document.getElementById('awTok');
        var badge = document.getElementById('awTokBadge');
        if (inp && (!inp.value || inp.dataset.auto === 'true')) {
            inp.value = token;
            inp.dataset.auto = 'true';
            if (badge) {
                badge.textContent = '🟢 ' + source;
                badge.style.color = '#10b981';
            }
        }
    }

    // ==========================================
    // 2. TOKEN, TENANT & KURS ID BULUCU
    // ==========================================
    function getCookieValue(name) {
        try {
            var rx = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)', 'i');
            var m = document.cookie.match(rx);
            return m && m[1] ? decodeURIComponent(m[1]).trim() : '';
        } catch (e) {
            return '';
        }
    }

    function getTenantId() {
        if (window.__BTK_CAPTURED_TENANT_ID) return window.__BTK_CAPTURED_TENANT_ID;
        var accId = getCookieValue('account_id');
        if (/^\d+$/.test(accId)) return accId;
        return '';
    }

    function findToken() {
        if (window.__BTK_CAPTURED_TOKEN && window.__BTK_CAPTURED_TOKEN.length > 20) {
            return { token: window.__BTK_CAPTURED_TOKEN, source: 'Ağ Dinleyicisi' };
        }

        // 1. Redux Store / Next.js State
        try {
            if (window.__NEXT_DATA__ && window.__NEXT_DATA__.props && window.__NEXT_DATA__.props.pageProps) {
                var pp = window.__NEXT_DATA__.props.pageProps;
                var tok = pp.token || pp.accessToken || (pp.session && pp.session.token) || (pp.initialState && pp.initialState.authentication && pp.initialState.authentication.token);
                if (tok && typeof tok === 'string' && tok.length > 20) {
                    return { token: tok, source: 'NextData State' };
                }
            }
        } catch (e) { }

        // 2. Cookie tara (HttpOnly olmayanlar)
        try {
            var cookieMatches = document.cookie.match(/(?:^|;\s*)(?:access_token|accessToken|token|jwt)=([^;]+)/i);
            if (cookieMatches && cookieMatches[1]) {
                var ct = decodeURIComponent(cookieMatches[1]).replace(/^Bearer\s+/i, '').trim();
                if (ct.length > 20) {
                    return { token: ct, source: 'Tarayıcı Çerezi' };
                }
            }
        } catch (e) { }

        // 3. localStorage
        var jwtRx = /eyJ[a-zA-Z0-9_-]{10,}\.eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/;
        try {
            for (var i = 0; i < localStorage.length; i++) {
                var k = localStorage.key(i);
                var val = localStorage.getItem(k);
                if (val) {
                    var match = val.match(jwtRx);
                    if (match) {
                        return { token: match[0], source: 'localStorage (' + k + ')' };
                    }
                }
            }
        } catch (e) { }

        // 4. sessionStorage
        try {
            for (var s = 0; s < sessionStorage.length; s++) {
                var sk = sessionStorage.key(s);
                var sVal = sessionStorage.getItem(sk);
                if (sVal) {
                    var sMatch = sVal.match(jwtRx);
                    if (sMatch) {
                        return { token: sMatch[0], source: 'sessionStorage (' + sk + ')' };
                    }
                }
            }
        } catch (e) { }

        return null;
    }

    function findCourseId() {
        // 1. URL path sonundaki ID (örn: /algoritma-programlama-ve-veri-yapilarina-giris-12565)
        var m = location.pathname.match(/(?:-|\/)(\d{3,8})(?:\/|\?|#|$)/);
        if (m) return m[1];

        var mFallback = location.pathname.match(/(\d{4,8})(?:\/|\?|#|$)/);
        if (mFallback) return mFallback[1];

        // 2. URL query parametreleri
        var qm = location.search.match(/(?:id|courseId|programId|cid)=(\d{3,8})/i);
        if (qm) return qm[1];

        // 3. Next.js state
        try {
            if (window.__NEXT_DATA__ && window.__NEXT_DATA__.query) {
                var q = window.__NEXT_DATA__.query;
                var val = q.detail || q.id || q.courseId;
                if (val) {
                    var vm = String(val).match(/(\d{3,8})/);
                    if (vm) return vm[1];
                }
            }
        } catch (e) { }

        return '';
    }

    // ==========================================
    // 3. KOTA & İLERLEME HESAPLAMA (SAF FONKSİYONLAR)
    // ==========================================
    function isSupportedMediaLesson(item) {
        if (!item || item.id == null) return false;
        if (!item.pluginId) return true;
        return SERVER_CONFIG.SUPPORTED_PLUGINS.indexOf(item.pluginId) !== -1;
    }

    function isSessionSupersededResponse(res) {
        if (!res || res.status !== 409) return false;
        if (!res.data || typeof res.data !== 'object') return true;
        return res.data.code === 50045 || res.data.message === 'COURSE_SESSION_SUPERSEDED';
    }

    function isLessonCompleted(status, progress) {
        if (status === 'COMPLETED' || status === 'SUCCESS') return true;
        if (status && status !== 'NONE' && status !== 'UNKNOWN') return false;
        if (typeof progress === 'number' && Number.isFinite(progress) && progress >= 100) return true;
        return false;
    }

    function parseServerNowMs(data, dateHeader) {
        if (data && data.defaultLocale && typeof data.defaultLocale.createdAt === 'number' &&
            Number.isFinite(data.defaultLocale.createdAt) && data.defaultLocale.createdAt > 1e12) {
            return data.defaultLocale.createdAt;
        }
        if (dateHeader) {
            var parsed = Date.parse(dateHeader);
            if (Number.isFinite(parsed) && parsed > 1e12) return parsed;
        }
        return null;
    }

    function computeAvailableAllowance(props, serverNowMs, fallbackElapsedSec) {
        var cap = SERVER_CONFIG.ALLOWANCE_CAP_SEC;
        var rate = SERVER_CONFIG.REFILL_RATE_PER_SEC;
        if (!props || typeof props.__watchAllowance !== 'number' || !Number.isFinite(props.__watchAllowance)) {
            return cap;
        }
        var base = Math.max(0, Math.min(cap, props.__watchAllowance));
        if (typeof props.__serverTs === 'number' && Number.isFinite(props.__serverTs) &&
            typeof serverNowMs === 'number' && Number.isFinite(serverNowMs)) {
            var elapsed = Math.max(0, (serverNowMs - props.__serverTs) / 1000);
            return Math.min(cap, base + elapsed * rate);
        }
        if (typeof fallbackElapsedSec === 'number' && Number.isFinite(fallbackElapsedSec) && fallbackElapsedSec >= 0) {
            return Math.min(cap, base + fallbackElapsedSec * rate);
        }
        return base;
    }

    function estimateRequiredDuration(v) {
        if (typeof v.attendeeDuration === 'number' && Number.isFinite(v.attendeeDuration) && v.attendeeDuration > 0 &&
            typeof v.progress === 'number' && Number.isFinite(v.progress) && v.progress > 0 && v.progress < 100) {
            var inferred = v.attendeeDuration / (v.progress / 100);
            if (Number.isFinite(inferred) && inferred > v.attendeeDuration) {
                return inferred;
            }
        }
        if (typeof v.duration === 'number' && Number.isFinite(v.duration) && v.duration > 0) {
            return v.duration * 0.5;
        }
        return null;
    }

    function computeTargetChunk(v) {
        var cap = SERVER_CONFIG.ALLOWANCE_CAP_SEC;
        if (typeof v.attendeeDuration === 'number' && Number.isFinite(v.attendeeDuration) && v.attendeeDuration > 0 &&
            typeof v.progress === 'number' && Number.isFinite(v.progress) && v.progress > 0) {
            if (v.progress >= 99) {
                // Yuvarlama nedeniyle %99-100 görünürken hâlâ CONTINUING olabilir; küçük bitiriş paketi yeter.
                var nudge = Math.ceil(((typeof v.duration === 'number' && v.duration > 0) ? v.duration : 600) * 0.02);
                return Math.max(10, Math.min(cap, nudge));
            }
            var inferred = v.attendeeDuration / (v.progress / 100);
            var rem = Math.ceil(inferred - v.attendeeDuration) + 5;
            if (Number.isFinite(rem) && rem > 0) {
                return Math.max(5, Math.min(cap, rem));
            }
        }
        if (typeof v.duration === 'number' && Number.isFinite(v.duration) && v.duration > 0 && v.duration < cap) {
            return Math.max(SERVER_CONFIG.MIN_CHUNK_SEC, Math.ceil(v.duration));
        }
        return cap;
    }

    function computeWaitSeconds(available, target) {
        if (!Number.isFinite(available) || !Number.isFinite(target)) return 0;
        if (available >= target) return 0;
        var deficit = target - available;
        var waitSec = (deficit / SERVER_CONFIG.REFILL_RATE_PER_SEC) + SERVER_CONFIG.SAFETY_MARGIN_SEC;
        return Math.ceil(waitSec * 10) / 10;
    }

    function computeLastPosition(v, sendChunk) {
        var dur = (typeof v.duration === 'number' && Number.isFinite(v.duration) && v.duration > 0) ? Math.floor(v.duration) : 0;
        var prevAtt = (typeof v.attendeeDuration === 'number' && Number.isFinite(v.attendeeDuration) && v.attendeeDuration >= 0) ? v.attendeeDuration : 0;
        var nextEst = Math.round((prevAtt + sendChunk) * 2);
        if (dur > 0) return Math.max(1, Math.min(dur, nextEst));
        return Math.max(1, Math.round(sendChunk));
    }

    function computeNextReadyDelayMs(v, sentChunk) {
        var cap = SERVER_CONFIG.ALLOWANCE_CAP_SEC;
        var rate = SERVER_CONFIG.REFILL_RATE_PER_SEC;
        var prevAtt = (typeof v.attendeeDuration === 'number' && Number.isFinite(v.attendeeDuration) && v.attendeeDuration >= 0) ? v.attendeeDuration : 0;
        var reqDur = estimateRequiredDuration(v);
        var nextNeed = cap;
        if (reqDur != null) {
            var remAfter = reqDur - (prevAtt + sentChunk);
            if (remAfter <= 0) {
                // Bu PUT ile tamamlanması bekleniyor; kısa süre sonra doğrulamak yeterli.
                return 1000;
            }
            nextNeed = Math.max(5, Math.min(cap, Math.ceil(remAfter) + 5));
        } else if (typeof v.duration === 'number' && v.duration > 0 && v.duration < cap) {
            nextNeed = Math.max(SERVER_CONFIG.MIN_CHUNK_SEC, Math.ceil(v.duration));
        }
        return Math.ceil(((nextNeed / rate) + SERVER_CONFIG.SAFETY_MARGIN_SEC) * 1000);
    }

    // ==========================================
    // 4. HTTP İSTEK YARDIMCILARI (RETRY + HEADER SYNC)
    // ==========================================
    var run = false;
    var activeRunId = 0;

    function nowPerf() {
        return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    }

    function slInterruptible(sec, runId, onTick) {
        return new Promise(function (resolve) {
            var totalMs = Math.max(0, Math.round(sec * 1000));
            if (totalMs === 0) { resolve(); return; }
            var endAt = nowPerf() + totalMs;
            function step() {
                if (!run || activeRunId !== runId) { resolve(); return; }
                var remMs = endAt - nowPerf();
                if (remMs <= 0) { resolve(); return; }
                if (onTick) onTick(remMs / 1000);
                setTimeout(step, Math.min(250, remMs));
            }
            step();
        });
    }

    function apiReqOnce(method, url, body, rawToken) {
        return new Promise(function (resolve, reject) {
            var cleanToken = (rawToken || '').replace(/^Bearer\s+/i, '').trim();
            var x = new XMLHttpRequest();
            x.open(method, url, true);
            x.setRequestHeader('Content-Type', 'application/json');
            x.setRequestHeader('Accept', 'application/json, text/plain, */*');
            if (cleanToken) {
                x.setRequestHeader('Authorization', 'Bearer ' + cleanToken);
            }
            var tenantId = getTenantId();
            if (tenantId) {
                x.setRequestHeader('x-tenant-id', tenantId);
            }
            if (window.__BTK_CAPTURED_SESSION_ID) {
                x.setRequestHeader('x-session-id', window.__BTK_CAPTURED_SESSION_ID);
            }
            x.withCredentials = true;
            x.timeout = 25000;
            x.onload = function () {
                var respSession = null;
                var respDate = null;
                try {
                    respSession = x.getResponseHeader('x-session-id');
                    respDate = x.getResponseHeader('date');
                } catch (e) { }
                if (respSession && respSession.trim().length > 5) {
                    window.__BTK_CAPTURED_SESSION_ID = respSession.trim();
                }
                var d = null;
                if (x.responseText) {
                    try {
                        d = JSON.parse(x.responseText);
                    } catch (e) {
                        d = x.responseText;
                    }
                }
                resolve({
                    status: x.status,
                    ok: x.status >= 200 && x.status < 300,
                    data: d,
                    dateHeader: respDate
                });
            };
            x.onerror = function () { reject(new Error('Ağ bağlantı hatası')); };
            x.ontimeout = function () { reject(new Error('İstek zaman aşımına uğradı')); };
            x.send(body != null ? JSON.stringify(body) : null);
        });
    }

    async function apiReq(method, url, body, rawToken, runId) {
        var attempt = 0;
        var lastErr = null;
        while (attempt <= SERVER_CONFIG.MAX_RETRIES) {
            if (runId != null && (!run || activeRunId !== runId)) {
                throw new Error('İşlem durduruldu');
            }
            try {
                var res = await apiReqOnce(method, url, body, rawToken);
                if (res.status === 429 || res.status >= 500) {
                    if (attempt < SERVER_CONFIG.MAX_RETRIES) {
                        attempt++;
                        await slInterruptible(1.5 * Math.pow(2, attempt - 1), runId != null ? runId : activeRunId);
                        continue;
                    }
                }
                return res;
            } catch (err) {
                lastErr = err;
                if (attempt < SERVER_CONFIG.MAX_RETRIES) {
                    attempt++;
                    await slInterruptible(1.5 * Math.pow(2, attempt - 1), runId != null ? runId : activeRunId);
                    continue;
                }
                throw lastErr;
            }
        }
        throw lastErr || new Error('Bilinmeyen istek hatası');
    }

    function apiGet(url, token, runId) { return apiReq('GET', url, null, token, runId); }
    function apiPost(url, body, token, runId) { return apiReq('POST', url, body, token, runId); }
    function apiPut(url, body, token, runId) { return apiReq('PUT', url, body, token, runId); }

    // ==========================================
    // 5. KULLANICI ARAYÜZÜ (UI)
    // ==========================================
    var fab = document.createElement('div');
    fab.id = 'btk-aw-fab';
    fab.textContent = '🎓';
    fab.title = 'BTK Auto Watcher';
    fab.style.cssText = 'position:fixed;bottom:24px;right:24px;width:56px;height:56px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;z-index:999999;box-shadow:0 8px 32px rgba(99,102,241,0.4);transition:transform 0.2s,box-shadow 0.2s;user-select:none';
    fab.onmouseenter = function () { fab.style.transform = 'scale(1.1)'; fab.style.boxShadow = '0 12px 36px rgba(99,102,241,0.6)'; };
    fab.onmouseleave = function () { fab.style.transform = 'scale(1)'; fab.style.boxShadow = '0 8px 32px rgba(99,102,241,0.4)'; };
    document.body.appendChild(fab);

    var panel = document.createElement('div');
    panel.id = 'btk-aw-panel';
    panel.style.cssText = 'position:fixed;bottom:90px;right:24px;width:460px;max-height:85vh;background:#0f172a;border:1px solid rgba(255,255,255,0.12);border-radius:18px;z-index:999998;display:none;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.6);color:#f1f5f9;font-family:Segoe UI,system-ui,-apple-system,sans-serif';
    document.body.appendChild(panel);

    fab.onclick = function () {
        panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex';
    };

    panel.innerHTML =
        '<div style="padding:14px 18px;background:linear-gradient(135deg,#4f46e5,#7c3aed);display:flex;align-items:center;gap:10px">' +
            '<span style="font-size:22px">🎓</span>' +
            '<div style="flex:1">' +
                '<div style="font-size:15px;font-weight:700;color:#fff">BTK Auto Watcher <span style="font-size:11px;background:rgba(255,255,255,0.2);padding:2px 6px;border-radius:6px;margin-left:4px">v5.0</span></div>' +
                '<div style="font-size:11px;color:rgba(255,255,255,0.8)">Kota Senkronlu & Sunucu Doğrulamalı</div>' +
            '</div>' +
            '<span style="cursor:pointer;font-size:18px;color:rgba(255,255,255,0.8);padding:4px 8px;border-radius:6px;transition:background 0.2s" id="awClose">✕</span>' +
        '</div>' +
        '<div style="padding:16px 18px;overflow-y:auto;flex:1">' +
            '<div id="awMsg" style="display:none;padding:10px 12px;border-radius:8px;font-size:12px;font-weight:500;margin-bottom:12px;line-height:1.4"></div>' +

            // Token Alanı
            '<div style="margin-bottom:12px">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">' +
                    '<label style="font-size:12px;font-weight:600;color:#94a3b8">Bearer Token</label>' +
                    '<span id="awTokBadge" style="font-size:11px;font-weight:600;color:#94a3b8">Kontrol ediliyor...</span>' +
                '</div>' +
                '<input id="awTok" type="password" style="width:100%;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:9px 12px;color:#f1f5f9;font-size:12px;outline:none;box-sizing:border-box" placeholder="Otomatik bulunur veya yapıştırın">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">' +
                    '<span style="font-size:10px;color:#64748b">Giriş yapılmışsa otomatik çekilir</span>' +
                    '<span id="awToggleTok" style="font-size:11px;color:#818cf8;cursor:pointer;font-weight:500">Göster / Gizle</span>' +
                '</div>' +
            '</div>' +

            // Kurs ID
            '<div style="margin-bottom:12px">' +
                '<label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">Kurs ID</label>' +
                '<input id="awCid" style="width:100%;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:9px 12px;color:#f1f5f9;font-size:13px;outline:none;box-sizing:border-box" placeholder="Örn: 12565">' +
            '</div>' +

            // Gecikme Ayarı ve Seçenekler
            '<div style="margin-bottom:12px">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
                    '<label style="font-size:12px;font-weight:600;color:#94a3b8">Gecikme (ders arası)</label>' +
                    '<span id="awDv" style="font-size:12px;font-weight:600;color:#818cf8;background:rgba(99,102,241,0.1);padding:2px 8px;border-radius:6px">0.6s</span>' +
                '</div>' +
                '<input type="range" id="awDel" min="0.2" max="3" step="0.2" value="0.6" style="width:100%;accent-color:#6366f1">' +
            '</div>' +

            '<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;background:rgba(255,255,255,0.03);padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.06)">' +
                '<div style="display:flex;align-items:center;gap:8px">' +
                    '<input type="checkbox" id="awSkipComp" checked style="accent-color:#6366f1;cursor:pointer;width:15px;height:15px">' +
                    '<label for="awSkipComp" style="font-size:11px;color:#cbd5e1;cursor:pointer;user-select:none">Sunucuda tamamlanmış videoları atla (Tavsiye edilir)</label>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:8px">' +
                    '<input type="checkbox" id="awMultiPass" checked style="accent-color:#6366f1;cursor:pointer;width:15px;height:15px">' +
                    '<label for="awMultiPass" style="font-size:11px;color:#cbd5e1;cursor:pointer;user-select:none">Kilitli dersleri otomatik tekrar dene (Önkoşul çözücü)</label>' +
                '</div>' +
            '</div>' +

            // Butonlar
            '<div style="display:flex;gap:8px;margin-bottom:12px">' +
                '<button id="awGo" style="flex:2;padding:11px;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;box-shadow:0 4px 16px rgba(79,70,229,0.35);transition:opacity 0.2s">▶ Başlat</button>' +
                '<button id="awStp" style="flex:1;padding:11px;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);transition:opacity 0.2s" disabled>⏹ Durdur</button>' +
            '</div>' +

            // İlerleme Alanı
            '<div id="awProg" style="display:none;margin-top:14px">' +
                '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px">' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:6px 2px">' +
                        '<b id="awST" style="display:block;font-size:18px;color:#3b82f6">0</b>' +
                        '<span style="font-size:9px;color:#64748b">TOPLAM</span>' +
                    '</div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:6px 2px">' +
                        '<b id="awSS" style="display:block;font-size:18px;color:#10b981">0</b>' +
                        '<span style="font-size:9px;color:#64748b">BİTEN</span>' +
                    '</div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:6px 2px">' +
                        '<b id="awSF" style="display:block;font-size:18px;color:#ef4444">0</b>' +
                        '<span style="font-size:9px;color:#64748b">HATALI</span>' +
                    '</div>' +
                    '<div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:6px 2px">' +
                        '<b id="awSR" style="display:block;font-size:18px;color:#f59e0b">0</b>' +
                        '<span style="font-size:9px;color:#64748b">KALAN</span>' +
                    '</div>' +
                '</div>' +

                '<div style="background:rgba(255,255,255,0.06);border-radius:6px;height:6px;overflow:hidden;margin-bottom:6px">' +
                    '<div id="awPB" style="height:100%;background:linear-gradient(90deg,#4f46e5,#10b981);border-radius:6px;width:0%;transition:width 0.3s"></div>' +
                '</div>' +
                '<div id="awPT" style="font-size:11px;color:#94a3b8;text-align:right;margin-bottom:10px">0/0 (%0)</div>' +

                '<div id="awCur" style="display:none;background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.2);border-radius:8px;padding:8px 12px;margin-bottom:10px;align-items:center;gap:8px;font-size:11px;color:#94a3b8">' +
                    '<div style="width:14px;height:14px;border:2px solid rgba(99,102,241,0.2);border-top-color:#6366f1;border-radius:50%;animation:awsp 0.8s linear infinite;flex-shrink:0"></div>' +
                    '<span id="awCurT" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span>' +
                '</div>' +
                '<style>@keyframes awsp{to{transform:rotate(360deg)}}</style>' +
                '<div id="awLog" style="max-height:240px;overflow-y:auto"></div>' +
            '</div>' +
        '</div>';

    document.getElementById('awClose').onclick = function () { panel.style.display = 'none'; };
    document.getElementById('awDel').oninput = function () { document.getElementById('awDv').textContent = this.value + 's'; };

    var tokInp = document.getElementById('awTok');
    document.getElementById('awToggleTok').onclick = function () {
        tokInp.type = tokInp.type === 'password' ? 'text' : 'password';
    };

    // Otomatik ilk tespit
    var detectedCid = findCourseId();
    if (detectedCid) document.getElementById('awCid').value = detectedCid;

    var initialTok = findToken();
    if (initialTok) {
        tokInp.value = initialTok.token;
        tokInp.dataset.auto = 'true';
        document.getElementById('awTokBadge').textContent = '🟢 ' + initialTok.source;
        document.getElementById('awTokBadge').style.color = '#10b981';
    } else {
        document.getElementById('awTokBadge').textContent = '🟡 Giriş bekleniyor...';
        document.getElementById('awTokBadge').style.color = '#f59e0b';
    }

    var stats = { total: 0, completed: 0, failed: 0, remaining: 0, serverProgress: null, round: 0 };

    function msg(text, type) {
        var e = document.getElementById('awMsg');
        e.style.display = 'block';
        if (type === 'ok') {
            e.style.background = 'rgba(16,185,129,0.12)';
            e.style.border = '1px solid rgba(16,185,129,0.25)';
            e.style.color = '#10b981';
        } else if (type === 'err') {
            e.style.background = 'rgba(239,68,68,0.12)';
            e.style.border = '1px solid rgba(239,68,68,0.25)';
            e.style.color = '#ef4444';
        } else {
            e.style.background = 'rgba(59,130,246,0.12)';
            e.style.border = '1px solid rgba(59,130,246,0.25)';
            e.style.color = '#60a5fa';
        }
        e.textContent = text;
    }

    function updateStatsUI() {
        document.getElementById('awST').textContent = stats.total;
        document.getElementById('awSS').textContent = stats.completed;
        document.getElementById('awSF').textContent = stats.failed;
        document.getElementById('awSR').textContent = stats.remaining;
        var videoPct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
        var barPct = (typeof stats.serverProgress === 'number' && Number.isFinite(stats.serverProgress))
            ? Math.max(0, Math.min(100, Math.round(stats.serverProgress)))
            : videoPct;
        document.getElementById('awPB').style.width = barPct + '%';
        var parts = [stats.completed + '/' + stats.total + ' video'];
        if (typeof stats.serverProgress === 'number' && Number.isFinite(stats.serverProgress)) {
            parts.push('Sunucu: %' + Math.round(stats.serverProgress));
        } else {
            parts.push('%' + videoPct);
        }
        if (stats.round > 0) {
            parts.push('Tur ' + stats.round);
        }
        document.getElementById('awPT').textContent = parts.join(' • ');
    }

    function trimLogText(text) {
        if (!text) return '-';
        var lines = String(text).split('\n');
        if (lines.length > SERVER_CONFIG.MAX_LOG_LINES) {
            lines = ['... (önceki turlar kısaltıldı)'].concat(lines.slice(lines.length - SERVER_CONFIG.MAX_LOG_LINES));
        }
        return lines.join('\n');
    }

    function setLessonLog(idx, title, vid, state, badgeText, rq, rs) {
        var log = document.getElementById('awLog');
        var colors = { s: '#10b981', e: '#ef4444', p: '#f59e0b', sk: '#64748b', l: '#a855f7' };
        var defaultBadges = { s: 'Tamamlandı', e: 'Başarısız', p: 'Devam', sk: 'Atlandı', l: 'Kilitli' };
        var color = colors[state] || '#94a3b8';
        var label = badgeText || defaultBadges[state] || state;

        var el = document.getElementById('awe' + vid);
        if (!el) {
            el = document.createElement('div');
            el.id = 'awe' + vid;
            el.style.cssText = 'background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:8px;margin-bottom:5px;overflow:hidden;border-left:3px solid ' + color;

            var hdr = document.createElement('div');
            hdr.style.cssText = 'display:flex;align-items:center;padding:7px 10px;cursor:pointer;gap:8px;font-size:11px';

            var dot = document.createElement('span');
            dot.dataset.role = 'dot';
            dot.style.cssText = 'width:6px;height:6px;border-radius:50%;background:' + color + ';flex-shrink:0';

            var num = document.createElement('span');
            num.style.cssText = 'font-size:10px;color:#64748b;background:rgba(255,255,255,0.05);padding:1px 5px;border-radius:4px;flex-shrink:0';
            num.textContent = '#' + (idx + 1);

            var ttl = document.createElement('span');
            ttl.style.cssText = 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e2e8f0';
            ttl.textContent = title;

            var bdg = document.createElement('span');
            bdg.dataset.role = 'badge';
            bdg.style.cssText = 'font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.05);color:' + color + ';flex-shrink:0';
            bdg.textContent = label;

            hdr.appendChild(dot);
            hdr.appendChild(num);
            hdr.appendChild(ttl);
            hdr.appendChild(bdg);

            var details = document.createElement('div');
            details.style.cssText = 'display:none;border-top:1px solid rgba(255,255,255,0.06);padding:8px 10px';

            var rqLbl = document.createElement('div');
            rqLbl.style.cssText = 'font-size:10px;font-weight:600;color:#64748b;margin-bottom:3px';
            rqLbl.textContent = '📤 İSTEK';

            var rqPre = document.createElement('pre');
            rqPre.dataset.role = 'req';
            rqPre.style.cssText = 'background:rgba(0,0,0,0.35);border-radius:6px;padding:6px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:110px;overflow-y:auto;margin:0 0 6px 0';
            rqPre.textContent = trimLogText(rq);

            var rsLbl = document.createElement('div');
            rsLbl.style.cssText = 'font-size:10px;font-weight:600;color:#64748b;margin-bottom:3px';
            rsLbl.textContent = '📥 CEVAP';

            var rsPre = document.createElement('pre');
            rsPre.dataset.role = 'res';
            rsPre.style.cssText = 'background:rgba(0,0,0,0.35);border-radius:6px;padding:6px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:110px;overflow-y:auto;margin:0';
            rsPre.textContent = trimLogText(rs);

            details.appendChild(rqLbl);
            details.appendChild(rqPre);
            details.appendChild(rsLbl);
            details.appendChild(rsPre);

            hdr.onclick = function () {
                details.style.display = details.style.display === 'block' ? 'none' : 'block';
            };

            el.appendChild(hdr);
            el.appendChild(details);
            log.insertBefore(el, log.firstChild);
        } else {
            el.style.borderLeftColor = color;
            var d = el.querySelector('[data-role="dot"]');
            var b = el.querySelector('[data-role="badge"]');
            var rqp = el.querySelector('[data-role="req"]');
            var rsp = el.querySelector('[data-role="res"]');
            if (d) d.style.background = color;
            if (b) { b.style.color = color; b.textContent = label; }
            if (rq != null && rqp) rqp.textContent = trimLogText(rq);
            if (rs != null && rsp) rsp.textContent = trimLogText(rs);
        }
    }

    // ==========================================
    // 6. KURS YAPISINI YÜKLEME & SUNUCU SENKRONİZASYONU
    // ==========================================
    function extractCourseStatusMap(data) {
        var map = {};
        if (!data) return map;
        var folders = data.folders || (Array.isArray(data) ? data : null) || data.modules || data.sections;
        if (!Array.isArray(folders)) return map;
        for (var fi = 0; fi < folders.length; fi++) {
            var fo = folders[fi];
            var courses = fo.courses || fo.items || fo.lessons || [];
            for (var ci = 0; ci < courses.length; ci++) {
                var c = courses[ci];
                if (c && c.id != null) {
                    map[c.id] = c;
                }
            }
        }
        return map;
    }

    async function loadCourse(cid, token, runId) {
        var BASE = SERVER_CONFIG.BASE_URL;
        var START = BASE + '/course/deliver/start';
        var SYLLABUS = BASE + '/public/51/course/details/program/syllabus/' + cid + '?language=tr';
        var DETAILS = BASE + '/public/51/course/details';
        var videos = [];
        var nonVideoCount = 0;
        var unsupportedPlugins = {};
        var extras = [];
        var programId = parseInt(cid, 10);
        var courseTitle = '';
        var courseAttendeeId = null;
        var courseProgress = null;

        function makeVideoItem(c, folderTitle, fallbackIdx) {
            var prog = (typeof c.progress === 'number' && Number.isFinite(c.progress)) ? c.progress : 0;
            var st = c.attendeeStatus || c.status || 'NONE';
            var done = isLessonCompleted(st, prog);
            return {
                index: videos.length,
                id: c.id,
                pluginId: c.pluginId || 'C8Video',
                title: c.title || c.name || ('Ders ' + (fallbackIdx + 1)),
                folder: folderTitle || 'Dersler',
                status: st,
                progress: prog,
                attendeeId: c.attendeeId || null,
                duration: (typeof c.duration === 'number' && Number.isFinite(c.duration)) ? c.duration : 0,
                attendeeDuration: (typeof c.attendeeDuration === 'number' && Number.isFinite(c.attendeeDuration)) ? c.attendeeDuration : null,
                completed: done,
                alreadyCompleted: done,
                loggedComplete: false,
                failed: false,
                locked: false,
                stallCount: 0,
                sentAnyPut: false,
                prevPutProgress: prog,
                prevPutAttDur: null,
                lastPutPerfMs: null,
                nextReadyPerfMs: 0,
                reqLog: '',
                resLog: ''
            };
        }

        // Yöntem 1: Resmi deliver/start/{cid} çağrısı (süreler + gerçek ilerleme dahil)
        try {
            var cr = await apiPost(START + '/' + cid, null, token, runId);
            if (cr.status === 401) {
                throw new Error('AUTH_401');
            }
            if (isSessionSupersededResponse(cr)) {
                throw new Error('SESSION_SUPERSEDED_409');
            }
            if (cr.ok && cr.data) {
                courseTitle = cr.data.title || cr.data.name || '';
                courseAttendeeId = cr.data.attendeeId || null;
                if (typeof cr.data.progress === 'number' && Number.isFinite(cr.data.progress)) {
                    courseProgress = cr.data.progress;
                }
                if (cr.data.postTest && !isLessonCompleted(cr.data.postTest.attendeeStatus, cr.data.postTest.progress)) {
                    extras.push('Son Test');
                }
                if (cr.data.evaluationForm && !isLessonCompleted(cr.data.evaluationForm.attendeeStatus, cr.data.evaluationForm.progress)) {
                    extras.push('Değerlendirme Formu');
                }

                var folders = cr.data.folders || (Array.isArray(cr.data) ? cr.data : null) || cr.data.modules || cr.data.sections;
                if (Array.isArray(folders)) {
                    for (var fi = 0; fi < folders.length; fi++) {
                        var fo = folders[fi];
                        var courses = fo.courses || fo.items || fo.lessons || [];
                        for (var ci = 0; ci < courses.length; ci++) {
                            var c = courses[ci];
                            if (!c || c.id == null) continue;
                            if (isSupportedMediaLesson(c)) {
                                videos.push(makeVideoItem(c, fo.title || fo.name || ('Bölüm ' + (fi + 1)), ci));
                            } else {
                                nonVideoCount++;
                                if (c.pluginId) unsupportedPlugins[c.pluginId] = true;
                            }
                        }
                    }
                } else if (cr.data.courseType !== 'PROGRAM' && isSupportedMediaLesson(cr.data)) {
                    // Tekil (folders dizisi olmayan) bağımsız medya kursu
                    videos.push(makeVideoItem(cr.data, courseTitle || 'Ders', 0));
                }
            }
        } catch (e) {
            if (e && (e.message === 'AUTH_401' || e.message === 'SESSION_SUPERSEDED_409')) throw e;
            console.warn('[BTK Watcher] deliver/start başarısız, syllabus deneniyor:', e);
        }

        // Yöntem 2: Yedek olarak Syllabus API
        if (!videos.length) {
            try {
                var sr = await apiGet(SYLLABUS, token, runId);
                if (sr.ok && Array.isArray(sr.data)) {
                    for (var sfi = 0; sfi < sr.data.length; sfi++) {
                        var sfo = sr.data[sfi];
                        var sCourses = sfo.courses || [];
                        for (var sci = 0; sci < sCourses.length; sci++) {
                            var sc = sCourses[sci];
                            if (!sc || sc.id == null) continue;
                            if (isSupportedMediaLesson(sc)) {
                                videos.push(makeVideoItem(sc, sfo.title || ('Bölüm ' + (sfi + 1)), sci));
                            } else {
                                nonVideoCount++;
                                if (sc.pluginId) unsupportedPlugins[sc.pluginId] = true;
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn('[BTK Watcher] Syllabus API hatası:', e);
            }
        }

        // Eksik süre varsa sadece eksik olanları çek
        var missingDurations = videos.filter(function (v) { return !v.duration || v.duration <= 0; });
        if (missingDurations.length > 0 && run && activeRunId === runId) {
            document.getElementById('awCurT').textContent = missingDurations.length + ' videonun süreleri alınıyor...';
            var BATCH_SIZE = 10;
            for (var bi = 0; bi < missingDurations.length; bi += BATCH_SIZE) {
                if (!run || activeRunId !== runId) break;
                var batch = missingDurations.slice(bi, bi + BATCH_SIZE);
                await Promise.all(batch.map(async function (item) {
                    try {
                        var dr = await apiGet(DETAILS + '/' + item.id, null, runId);
                        if (dr.ok && dr.data) {
                            var actualDur = dr.data.duration || (dr.data.data && dr.data.data.duration) || 0;
                            if (typeof actualDur === 'number' && Number.isFinite(actualDur) && actualDur > 0) {
                                item.duration = actualDur;
                            }
                        }
                    } catch (err) { }
                }));
            }
        }

        if (!courseAttendeeId && run && activeRunId === runId) {
            try {
                var cstat = await apiGet(BASE + '/course/status/by-course-id/' + cid, token, runId);
                if (cstat.ok && cstat.data) {
                    courseAttendeeId = cstat.data.attendeeId || cstat.data.id || null;
                    if (typeof cstat.data.progress === 'number' && Number.isFinite(cstat.data.progress)) {
                        courseProgress = cstat.data.progress;
                    }
                }
            } catch (e) { }
        }

        return {
            videos: videos,
            nonVideoCount: nonVideoCount,
            unsupportedPlugins: Object.keys(unsupportedPlugins),
            extras: extras,
            title: courseTitle,
            courseAttendeeId: courseAttendeeId,
            courseProgress: courseProgress,
            programId: programId
        };
    }

    async function syncCourseFromServer(courseAttendeeId, videos, token, runId) {
        if (!courseAttendeeId) return null;
        var r = await apiGet(SERVER_CONFIG.BASE_URL + '/course/status/' + courseAttendeeId, token, runId);
        if (r.status === 401) throw new Error('AUTH_401');
        if (!r.ok || !r.data) return null;

        if (typeof r.data.progress === 'number' && Number.isFinite(r.data.progress)) {
            stats.serverProgress = r.data.progress;
        }
        var statusMap = extractCourseStatusMap(r.data);
        for (var i = 0; i < videos.length; i++) {
            var v = videos[i];
            var sv = statusMap[v.id];
            if (!sv) continue;
            if (sv.attendeeId) v.attendeeId = sv.attendeeId;
            if (typeof sv.duration === 'number' && Number.isFinite(sv.duration) && sv.duration > 0) {
                v.duration = sv.duration;
            }
            if (typeof sv.progress === 'number' && Number.isFinite(sv.progress)) {
                v.progress = sv.progress;
            }
            if (sv.attendeeStatus) {
                v.status = sv.attendeeStatus;
            }
            if (isLessonCompleted(v.status, v.progress)) {
                v.completed = true;
                v.locked = false;
            }
        }
        return r.data;
    }

    // ==========================================
    // 7. TEK DERS ADIMI (KOTA SENKRONLU)
    // ==========================================
    async function stepLesson(v, roundNum, programId, token, runId) {
        var BASE = SERVER_CONFIG.BASE_URL;
        var START = BASE + '/course/deliver/start';
        var STATUS = BASE + '/course/status';
        var lbl = '[' + v.folder + '] ' + v.title;

        // Önceki turdan bilinen yerel kota dolum zamanını bekle (gereksiz istek atma)
        if (v.nextReadyPerfMs > 0) {
            var preWaitSec = (v.nextReadyPerfMs - nowPerf()) / 1000;
            if (preWaitSec > 0.2) {
                await slInterruptible(preWaitSec, runId, function (rem) {
                    document.getElementById('awCurT').textContent =
                        '[Tur ' + roundNum + '] Kota dolumu bekleniyor (' + Math.ceil(rem) + 'sn) — ' + v.title;
                });
                if (!run || activeRunId !== runId) return { action: 'stopped' };
            }
        }

        // ADIM 1: POST /course/deliver/start/{v.id} -> gerçek attendeeDuration, progress, __watchAllowance, __serverTs
        var startBody = { programId: programId };
        v.reqLog += (v.reqLog ? '\n' : '') + '[Tur ' + roundNum + '] POST /deliver/start/' + v.id + ' ' + JSON.stringify(startBody);
        setLessonLog(v.index, lbl, v.id, 'p', '%' + Math.round(v.progress) + ' (Tur ' + roundNum + ')', v.reqLog, v.resLog || 'Ders durumu okunuyor...');

        var r1 = await apiPost(START + '/' + v.id, startBody, token, runId);
        if (r1.status === 401) throw new Error('AUTH_401');
        if (isSessionSupersededResponse(r1)) throw new Error('SESSION_SUPERSEDED_409');

        if (!r1.ok || !r1.data) {
            var errText = r1.data ? (typeof r1.data === 'object' ? JSON.stringify(r1.data) : String(r1.data)).substring(0, 180) : ('HTTP ' + r1.status);
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] start HTTP ' + r1.status + ': ' + errText;
            // 400 / 403 / 412 genelde önkoşul kilidi
            if (r1.status === 400 || r1.status === 403 || r1.status === 412) {
                v.locked = true;
                setLessonLog(v.index, lbl, v.id, 'l', 'Kilitli (HTTP ' + r1.status + ')', v.reqLog, v.resLog);
                return { action: 'locked' };
            }
            v.stallCount++;
            setLessonLog(v.index, lbl, v.id, 'e', 'Hata (HTTP ' + r1.status + ')', v.reqLog, v.resLog);
            return { action: 'error' };
        }

        v.locked = false;
        var d1 = r1.data;
        var attendeeId = d1.attendeeId || (d1.attendee && d1.attendee.id) || v.attendeeId || null;
        if (attendeeId) v.attendeeId = attendeeId;
        if (typeof d1.duration === 'number' && Number.isFinite(d1.duration) && d1.duration > 0) {
            v.duration = d1.duration;
        }
        var newAttDur = (typeof d1.attendeeDuration === 'number' && Number.isFinite(d1.attendeeDuration)) ? d1.attendeeDuration : v.attendeeDuration;
        var newProg = (typeof d1.progress === 'number' && Number.isFinite(d1.progress)) ? d1.progress : v.progress;
        var newStatus = d1.attendeeStatus || d1.status || v.status;

        // Önceki turda PUT gönderdiysek gerçekten ilerleme kaydedildi mi kontrol et (takılma tespiti)
        if (v.sentAnyPut) {
            var baseAttDur = (v.prevPutAttDur != null) ? v.prevPutAttDur : 0;
            var durIncreased = (newAttDur != null && newAttDur > baseAttDur);
            var progIncreased = (newProg > v.prevPutProgress);
            if (durIncreased || progIncreased || isLessonCompleted(newStatus, newProg)) {
                v.stallCount = 0;
            } else {
                v.stallCount++;
            }
        }

        v.attendeeDuration = newAttDur;
        v.progress = newProg;
        v.status = newStatus;

        if (!v.attendeeId) {
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] attendeeId alınamadı';
            v.failed = true;
            setLessonLog(v.index, lbl, v.id, 'e', 'attendeeId yok', v.reqLog, v.resLog);
            return { action: 'failed' };
        }

        // Sunucu zaten tamamlandı diyorsa (önceki turun PUT'u tamamladı)
        if (isLessonCompleted(v.status, v.progress)) {
            v.completed = true;
            v.loggedComplete = true;
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] ✓ Sunucu doğruladı: ' + v.status + ' (%' + Math.round(v.progress) + ', izlenen=' + (v.attendeeDuration != null ? v.attendeeDuration + 's' : '?') + ')';
            setLessonLog(v.index, lbl, v.id, 's', 'Tamamlandı (%100)', v.reqLog, v.resLog);
            return { action: 'completed' };
        }

        if (v.stallCount >= SERVER_CONFIG.MAX_STALL_ROUNDS) {
            v.failed = true;
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] Sunucu ' + v.stallCount + ' tur boyunca ilerlemeyi artırmadı (%' + Math.round(v.progress) + ', izlenen=' + (v.attendeeDuration != null ? v.attendeeDuration + 's' : '?') + '). Durduruldu.';
            setLessonLog(v.index, lbl, v.id, 'e', 'Takıldı (%' + Math.round(v.progress) + ')', v.reqLog, v.resLog);
            return { action: 'failed' };
        }

        // Gerçek sunucu kotasını hesapla
        var serverNowMs = parseServerNowMs(d1, r1.dateHeader);
        var fallbackElapsed = (v.lastPutPerfMs != null) ? Math.max(0, (nowPerf() - v.lastPutPerfMs) / 1000) : null;
        var available = computeAvailableAllowance(d1.properties, serverNowMs, fallbackElapsed);
        var targetChunk = computeTargetChunk(v);

        // Eğer kota henüz hedef paket için dolmadıysa tam gerektiği kadar bekle
        var waitSec = computeWaitSeconds(available, targetChunk);
        if (waitSec > 0) {
            var waitedStart = nowPerf();
            await slInterruptible(waitSec, runId, function (rem) {
                document.getElementById('awCurT').textContent =
                    '[Tur ' + roundNum + '] Kota doluyor (' + Math.ceil(rem) + 'sn, mevcut ' + available.toFixed(1) + '/' + targetChunk + 'sn) — ' + v.title;
            });
            if (!run || activeRunId !== runId) return { action: 'stopped' };
            var actualWaited = Math.max(0, (nowPerf() - waitedStart) / 1000);
            available = Math.min(SERVER_CONFIG.ALLOWANCE_CAP_SEC, available + actualWaited * SERVER_CONFIG.REFILL_RATE_PER_SEC);
        }

        // ADIM 2: PUT /course/status/{attendeeId} — asla null veya 0 gönderme!
        var sendChunk = Math.max(
            SERVER_CONFIG.MIN_CHUNK_SEC,
            Math.min(SERVER_CONFIG.ALLOWANCE_CAP_SEC, Math.floor(Math.min(targetChunk, available)))
        );
        var lastPos = computeLastPosition(v, sendChunk);
        var statusBody = { duration: sendChunk, lastPosition: lastPos };

        v.reqLog += '\n[Tur ' + roundNum + '] PUT /status/' + v.attendeeId + ' ' + JSON.stringify(statusBody);
        setLessonLog(v.index, lbl, v.id, 'p', '%' + Math.round(v.progress) + ' (+' + sendChunk + 'sn)', v.reqLog, v.resLog);

        var r2 = await apiPut(STATUS + '/' + v.attendeeId, statusBody, token, runId);
        if (r2.status === 401) throw new Error('AUTH_401');
        if (isSessionSupersededResponse(r2)) {
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] HTTP 409 COURSE_SESSION_SUPERSEDED — başka sekme/cihaz oturumu devraldı.';
            setLessonLog(v.index, lbl, v.id, 'e', 'Oturum Devralındı (409)', v.reqLog, v.resLog);
            throw new Error('SESSION_SUPERSEDED_409');
        }

        if (!r2.ok) {
            var putErr = r2.data ? (typeof r2.data === 'object' ? JSON.stringify(r2.data) : String(r2.data)).substring(0, 180) : ('HTTP ' + r2.status);
            v.resLog += (v.resLog ? '\n' : '') + '[Tur ' + roundNum + '] PUT HTTP ' + r2.status + ': ' + putErr;
            v.stallCount++;
            setLessonLog(v.index, lbl, v.id, 'e', 'PUT Hata (' + r2.status + ')', v.reqLog, v.resLog);
            return { action: 'error' };
        }

        // Başarılı HTTP 204/200 -> AMA tamamlandı sayma! Sonraki senkronizasyonu bekle.
        v.sentAnyPut = true;
        v.prevPutProgress = v.progress;
        v.prevPutAttDur = v.attendeeDuration;
        v.lastPutPerfMs = nowPerf();
        v.nextReadyPerfMs = v.lastPutPerfMs + computeNextReadyDelayMs(v, sendChunk);

        v.resLog += (v.resLog ? '\n' : '') +
            '[Tur ' + roundNum + '] HTTP ' + r2.status +
            ' | +' + sendChunk + 'sn gönderildi (önceki: %' + Math.round(v.progress) +
            ', izlenen=' + (v.attendeeDuration != null ? v.attendeeDuration + 's' : '?') +
            '/' + (v.duration || '?') + 's, kota≈' + available.toFixed(1) + 's)';
        setLessonLog(v.index, lbl, v.id, 'p', '%' + Math.round(v.progress) + ' (Tur ' + roundNum + ')', v.reqLog, v.resLog);

        return { action: 'progressed', sendChunk: sendChunk };
    }

    // ==========================================
    // 8. ANA ÇALIŞTIRMA DÖNGÜSÜ (ROUND-ROBIN)
    // ==========================================
    function recomputeCounts(videos) {
        var comp = 0, fail = 0, rem = 0;
        for (var i = 0; i < videos.length; i++) {
            if (videos[i].completed) comp++;
            else if (videos[i].failed) fail++;
            else rem++;
        }
        stats.total = videos.length;
        stats.completed = comp;
        stats.failed = fail;
        stats.remaining = rem;
        updateStatsUI();
    }

    document.getElementById('awGo').onclick = async function () {
        if (run) return;

        var tokenInputVal = document.getElementById('awTok').value.trim();
        var token = tokenInputVal.replace(/^Bearer\s+/i, '').trim();

        if (!token) {
            var autoTok = findToken();
            if (autoTok) {
                token = autoTok.token;
                document.getElementById('awTok').value = token;
            }
        }

        var cid = document.getElementById('awCid').value.trim();
        var delay = parseFloat(document.getElementById('awDel').value) || 0.6;
        var skipCompleted = document.getElementById('awSkipComp').checked;
        var retryLocked = document.getElementById('awMultiPass').checked;

        if (!token) {
            msg('Token bulunamadı! Lütfen BTK Akademi oturumu açın veya Bearer token yapıştırın.', 'err');
            return;
        }
        if (!cid || !/^\d+$/.test(cid)) {
            msg('Geçerli bir Kurs ID girin! (URL\'deki numara örn: 12565)', 'err');
            return;
        }

        run = true;
        activeRunId++;
        var myRunId = activeRunId;

        document.getElementById('awGo').disabled = true;
        document.getElementById('awStp').disabled = false;
        document.getElementById('awProg').style.display = 'block';
        document.getElementById('awLog').innerHTML = '';
        stats = { total: 0, completed: 0, failed: 0, remaining: 0, serverProgress: null, round: 0 };

        try {
            msg('Kurs yapısı ve sunucu ilerlemesi okunuyor...', 'info');
            document.getElementById('awCur').style.display = 'flex';
            document.getElementById('awCurT').textContent = 'Kurs yapısı ve gerçek durum taranıyor...';

            var courseInfo = await loadCourse(cid, token, myRunId);
            if (!run || activeRunId !== myRunId) {
                msg('İşlem durduruldu.', 'err');
                return;
            }

            var videos = courseInfo.videos;
            var programId = courseInfo.programId;
            var courseAttendeeId = courseInfo.courseAttendeeId;
            stats.serverProgress = courseInfo.courseProgress;

            if (!videos.length) {
                var plugNote = (courseInfo.unsupportedPlugins && courseInfo.unsupportedPlugins.length)
                    ? ' Desteklenmeyen içerik türü: ' + courseInfo.unsupportedPlugins.join(', ') + '.'
                    : '';
                msg('Kurs videoları bulunamadı! Kurs ID doğruluğunu ve oturumunuzu kontrol edin.' + plugNote, 'err');
                return;
            }

            // Tamamlanmış videoları listele / atla
            var activeQueue = [];
            for (var vi = 0; vi < videos.length; vi++) {
                var v0 = videos[vi];
                var lbl0 = '[' + v0.folder + '] ' + v0.title;
                if (v0.completed && skipCompleted) {
                    setLessonLog(v0.index, lbl0, v0.id, 'sk', 'Atlandı (%100)', 'Durum: ' + v0.status, 'Sunucuda zaten tamamlanmış.');
                } else {
                    if (!skipCompleted && v0.completed) {
                        // Kullanıcı tekrar işle dediyse en fazla 1 kez yokla
                        v0.completed = false;
                    }
                    activeQueue.push(v0);
                }
            }

            recomputeCounts(videos);

            var extraNote = '';
            if (courseInfo.extras.length > 0 || courseInfo.nonVideoCount > 0) {
                var extraParts = courseInfo.extras.slice();
                if (courseInfo.nonVideoCount > 0) {
                    var plugList = (courseInfo.unsupportedPlugins && courseInfo.unsupportedPlugins.length)
                        ? ' [' + courseInfo.unsupportedPlugins.join(', ') + ']'
                        : '';
                    extraParts.push(courseInfo.nonVideoCount + ' desteklenmeyen içerik' + plugList);
                }
                extraNote = ' (Not: ' + extraParts.join(', ') + ' otomatik izlenmez.)';
            }

            if (activeQueue.length === 0) {
                msg('Tüm videolar (' + videos.length + '/' + videos.length + ') sunucuda zaten tamamlanmış!' + extraNote, 'ok');
                return;
            }

            msg((courseInfo.title ? courseInfo.title + ' — ' : '') + activeQueue.length + '/' + videos.length + ' eksik video kota senkronu ile işleniyor...' + extraNote, 'info');

            var roundNum = 0;
            var MAX_ROUNDS_SAFETY = 200;

            while (run && activeRunId === myRunId && activeQueue.length > 0 && roundNum < MAX_ROUNDS_SAFETY) {
                roundNum++;
                stats.round = roundNum;
                updateStatsUI();

                var roundCompletedAny = false;
                var roundProgressedAny = false;
                var roundUnlockedRemaining = 0;

                for (var qi = 0; qi < activeQueue.length; qi++) {
                    if (!run || activeRunId !== myRunId) break;
                    var v = activeQueue[qi];
                    if (v.completed || v.failed) continue;

                    document.getElementById('awCurT').textContent =
                        '[Tur ' + roundNum + '] (' + (qi + 1) + '/' + activeQueue.length + ') ' + v.title + ' — %' + Math.round(v.progress);

                    var stepRes = await stepLesson(v, roundNum, programId, token, myRunId);
                    if (!run || activeRunId !== myRunId) break;

                    if (stepRes.action === 'completed') {
                        roundCompletedAny = true;
                    } else if (stepRes.action === 'progressed') {
                        roundProgressedAny = true;
                        roundUnlockedRemaining++;
                        // Kalan video sayısı çok azsa, anında doğrulamak için hemen kurs durumunu çek
                        if (activeQueue.length <= 3 && courseAttendeeId) {
                            await syncCourseFromServer(courseAttendeeId, videos, token, myRunId);
                            if (v.completed && !v.loggedComplete) {
                                roundCompletedAny = true;
                                v.loggedComplete = true;
                                var lblNow = '[' + v.folder + '] ' + v.title;
                                v.resLog += '\n[Tur ' + roundNum + '] ✓ Sunucu doğruladı: COMPLETED (%100)';
                                setLessonLog(v.index, lblNow, v.id, 's', 'Tamamlandı (%100)', v.reqLog, v.resLog);
                            }
                        }
                    } else if (stepRes.action === 'locked') {
                        if (!retryLocked) {
                            v.failed = true;
                        }
                    } else if (stepRes.action === 'error') {
                        if (v.stallCount >= SERVER_CONFIG.MAX_STALL_ROUNDS) {
                            v.failed = true;
                        } else {
                            roundUnlockedRemaining++;
                        }
                    }

                    recomputeCounts(videos);

                    if (qi < activeQueue.length - 1 && run && activeRunId === myRunId) {
                        await slInterruptible(delay, myRunId);
                    }
                }

                if (!run || activeRunId !== myRunId) break;

                // Tur sonunda tek GET ile tüm derslerin gerçek sunucu durumunu doğrula
                if (courseAttendeeId) {
                    document.getElementById('awCurT').textContent = '[Tur ' + roundNum + '] Sunucu ilerlemesi doğrulanıyor...';
                    await syncCourseFromServer(courseAttendeeId, videos, token, myRunId);
                }

                // Kuyruğu güncelle ve tamamlananları/takılanları ayıkla
                var nextQueue = [];
                for (var ni = 0; ni < activeQueue.length; ni++) {
                    var nv = activeQueue[ni];
                    var nLbl = '[' + nv.folder + '] ' + nv.title;
                    if (nv.completed) {
                        roundCompletedAny = true;
                        if (!nv.loggedComplete) {
                            nv.loggedComplete = true;
                            nv.resLog += '\n✓ Sunucu doğruladı: COMPLETED (%100)';
                            setLessonLog(nv.index, nLbl, nv.id, 's', 'Tamamlandı (%100)', nv.reqLog, nv.resLog);
                        }
                    } else if (nv.failed) {
                        // Zaten hatalı işaretlendi
                    } else {
                        if (nv.sentAnyPut && !nv.locked) {
                            setLessonLog(nv.index, nLbl, nv.id, 'p', '%' + Math.round(nv.progress) + ' (Tur ' + roundNum + ')', nv.reqLog, nv.resLog);
                        }
                        nextQueue.push(nv);
                    }
                }

                activeQueue = nextQueue;
                recomputeCounts(videos);

                // Sadece kilitli dersler kaldıysa ve bu turda hiçbir ders tamamlanmadıysa sonsuz döngüye girme
                if (activeQueue.length > 0 && !roundProgressedAny && !roundCompletedAny && roundUnlockedRemaining === 0) {
                    for (var li = 0; li < activeQueue.length; li++) {
                        activeQueue[li].failed = true;
                        var lLbl = '[' + activeQueue[li].folder + '] ' + activeQueue[li].title;
                        setLessonLog(activeQueue[li].index, lLbl, activeQueue[li].id, 'e', 'Kilitli (açılamadı)', activeQueue[li].reqLog, activeQueue[li].resLog);
                    }
                    activeQueue = [];
                    recomputeCounts(videos);
                    break;
                }
            }

            // Son sunucu doğrulaması
            if (courseAttendeeId && activeRunId === myRunId) {
                try {
                    await syncCourseFromServer(courseAttendeeId, videos, token, myRunId);
                    recomputeCounts(videos);
                } catch (e) { }
            }

            if (!run || activeRunId !== myRunId) {
                var stopPct = (typeof stats.serverProgress === 'number') ? ' (Sunucu ilerlemesi: %' + Math.round(stats.serverProgress) + ')' : '';
                msg('İşlem durduruldu. Sunucuda tamamlanan: ' + stats.completed + '/' + stats.total + ' video' + stopPct + '.', 'err');
            } else if (stats.failed === 0 && stats.remaining === 0) {
                var srvStr = (typeof stats.serverProgress === 'number') ? ' • Sunucu kurs ilerlemesi: %' + Math.round(stats.serverProgress) : '';
                msg('🎉 Tüm videolar sunucuda doğrulandı (' + stats.completed + '/' + stats.total + ')' + srvStr + '.' + extraNote, 'ok');
            } else {
                var srvPart = (typeof stats.serverProgress === 'number') ? ' • Sunucu: %' + Math.round(stats.serverProgress) : '';
                msg('Tamamlanan: ' + stats.completed + '/' + stats.total + ', Hatalı/Kilitli: ' + stats.failed + ', Kalan: ' + stats.remaining + srvPart + '.' + extraNote, 'err');
            }
        } catch (err) {
            if (err && err.message === 'AUTH_401') {
                msg('Oturum süresi doldu (HTTP 401). Sayfayı yenileyip yeniden giriş yapın.', 'err');
            } else if (err && err.message === 'SESSION_SUPERSEDED_409') {
                msg('Oturum başka bir sekme veya cihaz tarafından devralındı (HTTP 409). BTK Akademi aynı anda tek kurs oturumuna izin verir; diğer eğitim sekmelerini kapatıp tekrar Başlat\'a basın.', 'err');
            } else if (err && err.message === 'İşlem durduruldu') {
                msg('İşlem durduruldu.', 'err');
            } else {
                msg('Genel hata: ' + (err ? err.message : String(err)), 'err');
            }
        } finally {
            if (activeRunId === myRunId) {
                rst();
            }
        }
    };

    document.getElementById('awStp').onclick = function () {
        if (!run) return;
        run = false;
        document.getElementById('awStp').disabled = true;
        document.getElementById('awCurT').textContent = 'Durduruluyor, mevcut istek kapanıyor...';
        msg('Durduruluyor...', 'info');
    };

    function rst() {
        run = false;
        document.getElementById('awGo').disabled = false;
        document.getElementById('awStp').disabled = true;
        document.getElementById('awCur').style.display = 'none';
    }

    console.log('✅ BTK Auto Watcher v5.0 (Kota Senkronlu & Sunucu Doğrulamalı) yüklendi!');
    console.log('👉 Sağ alttaki 🎓 butonuna tıklayarak kontrol panelini açabilirsiniz.');
})();
