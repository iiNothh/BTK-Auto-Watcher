(function () {
    var fab = document.createElement('div'); fab.innerHTML = '🎓'; fab.style.cssText = 'position:fixed;bottom:24px;right:24px;width:56px;height:56px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;z-index:999999;box-shadow:0 8px 32px rgba(99,102,241,0.4);transition:transform 0.2s;user-select:none'; fab.onmouseenter = function () { fab.style.transform = 'scale(1.1)' }; fab.onmouseleave = function () { fab.style.transform = 'scale(1)' }; document.body.appendChild(fab);
    var panel = document.createElement('div'); panel.style.cssText = 'position:fixed;bottom:90px;right:24px;width:420px;max-height:80vh;background:#111827;border:1px solid rgba(255,255,255,0.1);border-radius:16px;z-index:999998;display:none;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.5);color:#f1f5f9;font-family:Segoe UI,system-ui,sans-serif'; document.body.appendChild(panel);
    fab.onclick = function () { panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex' };
    panel.innerHTML = '<div style="padding:16px 20px;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;gap:10px"><span style="font-size:20px">🎓</span><span style="font-size:16px;font-weight:700;color:#fff;flex:1">BTK Auto Watcher v3</span><span style="cursor:pointer;font-size:18px;color:rgba(255,255,255,0.7);padding:4px 8px" id="awClose">✕</span></div><div style="padding:16px 20px;overflow-y:auto;flex:1"><div style="background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.2);border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:11px;color:#10b981">✅ Token:btoa · programId body · PUT status/attendeeId tamamlama</div><div id="awMsg" style="display:none;padding:10px 12px;border-radius:8px;font-size:12px;font-weight:500;margin-bottom:12px"></div><label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">Kurs ID</label><input id="awCid" style="width:100%;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#f1f5f9;font-size:13px;outline:none;margin-bottom:12px" placeholder="Örn: 25318"><label style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:4px;display:block">Gecikme (video arası)</label><div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><input type="range" id="awDel" min="0.5" max="5" step="0.5" value="1" style="flex:1;accent-color:#6366f1"><span id="awDv" style="min-width:36px;text-align:center;font-size:13px;font-weight:600;color:#6366f1;background:rgba(99,102,241,0.1);padding:4px 8px;border-radius:6px">1s</span></div><button id="awGo" style="width:100%;padding:12px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;box-shadow:0 4px 16px rgba(99,102,241,0.3);margin-bottom:8px">▶ Başlat</button><button id="awStp" style="width:100%;padding:12px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3)" disabled>⏹ Durdur</button><div id="awProg" style="display:none;margin-top:16px"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px"><div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awST" style="display:block;font-size:20px;color:#3b82f6">0</b><span style="font-size:10px;color:#64748b">TOPLAM</span></div><div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSS" style="display:block;font-size:20px;color:#10b981">0</b><span style="font-size:10px;color:#64748b">BAŞARILI</span></div><div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSF" style="display:block;font-size:20px;color:#ef4444">0</b><span style="font-size:10px;color:#64748b">BAŞARISIZ</span></div><div style="text-align:center;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 4px"><b id="awSR" style="display:block;font-size:20px;color:#f59e0b">0</b><span style="font-size:10px;color:#64748b">KALAN</span></div></div><div style="background:rgba(255,255,255,0.06);border-radius:6px;height:6px;overflow:hidden;margin-bottom:6px"><div id="awPB" style="height:100%;background:linear-gradient(90deg,#6366f1,#8b5cf6);border-radius:6px;width:0%;transition:width 0.4s"></div></div><div id="awPT" style="font-size:11px;color:#64748b;text-align:right;margin-bottom:10px">0/0</div><div id="awCur" style="display:none;background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.2);border-radius:8px;padding:8px 12px;margin-bottom:10px;align-items:center;gap:8px;font-size:12px;color:#94a3b8"><div style="width:16px;height:16px;border:2px solid rgba(99,102,241,0.2);border-top-color:#6366f1;border-radius:50%;animation:awsp 0.8s linear infinite;flex-shrink:0"></div><span id="awCurT"></span></div><style>@keyframes awsp{to{transform:rotate(360deg)}}</style><div id="awLog" style="max-height:250px;overflow-y:auto"></div></div></div>';
    document.getElementById('awClose').onclick = function () { panel.style.display = 'none' };
    document.getElementById('awDel').oninput = function () { document.getElementById('awDv').textContent = this.value + 's' };
    var um = location.pathname.match(/(\d{4,6})\s*$/); if (um) document.getElementById('awCid').value = um[1];
    var run = false, s = { t: 0, s: 0, f: 0, r: 0 };
    function msg(t, c) { var e = document.getElementById('awMsg'); e.style.display = 'block'; e.style.background = c === 'ok' ? 'rgba(16,185,129,0.1)' : c === 'err' ? 'rgba(239,68,68,0.1)' : 'rgba(59,130,246,0.1)'; e.style.color = c === 'ok' ? '#10b981' : c === 'err' ? '#ef4444' : '#3b82f6'; e.textContent = t }
    function us() { document.getElementById('awST').textContent = s.t; document.getElementById('awSS').textContent = s.s; document.getElementById('awSF').textContent = s.f; document.getElementById('awSR').textContent = s.r; var d = s.s + s.f; document.getElementById('awPB').style.width = (s.t > 0 ? d / s.t * 100 : 0) + '%'; document.getElementById('awPT').textContent = d + '/' + s.t }
    function sl(sec) { return new Promise(function (r) { setTimeout(r, sec * 1000) }) }
    function tk() { var m = document.cookie.match(/access_token=([^;]+)/); if (!m) return null; return btoa(m[1]) }
    // POST isteği
    function apiPost(url, body, token) { return new Promise(function (resolve, reject) { var x = new XMLHttpRequest(); x.open('POST', url, true); x.setRequestHeader('Content-Type', 'application/json'); x.setRequestHeader('Accept', '*/*'); x.setRequestHeader('Authorization', 'Bearer ' + token); x.withCredentials = true; x.timeout = 30000; x.onload = function () { var d; try { d = JSON.parse(x.responseText) } catch (e) { d = x.responseText } resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, data: d }) }; x.onerror = function () { reject(new Error('Network hatası')) }; x.ontimeout = function () { reject(new Error('Zaman aşımı')) }; x.send(body != null ? JSON.stringify(body) : null) }) }
    // PUT isteği (status güncelleme için)
    function apiPut(url, body, token) { return new Promise(function (resolve, reject) { var x = new XMLHttpRequest(); x.open('PUT', url, true); x.setRequestHeader('Content-Type', 'application/json'); x.setRequestHeader('Accept', '*/*'); x.setRequestHeader('Authorization', 'Bearer ' + token); x.withCredentials = true; x.timeout = 30000; x.onload = function () { var d; try { d = JSON.parse(x.responseText) } catch (e) { d = x.responseText } resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, data: d }) }; x.onerror = function () { reject(new Error('Network hatası')) }; x.ontimeout = function () { reject(new Error('Zaman aşımı')) }; x.send(body != null ? JSON.stringify(body) : null) }) }
    function addL(i, t, vid, cls, rq, rs) { var log = document.getElementById('awLog'); var bd = { s: 'Başarılı', e: 'Başarısız', p: 'İşleniyor', sk: 'Atlandı' }; var bgc = { s: '#10b981', e: '#ef4444', p: '#f59e0b', sk: '#64748b' }; var el = document.createElement('div'); el.id = 'awe' + vid; el.style.cssText = 'background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:8px;margin-bottom:6px;overflow:hidden;border-left:3px solid ' + bgc[cls]; el.innerHTML = '<div style="display:flex;align-items:center;padding:8px 10px;cursor:pointer;gap:8px;font-size:12px" onclick="var d=this.nextElementSibling;d.style.display=d.style.display===\'block\'?\'none\':\'block\'"><span style="width:6px;height:6px;border-radius:50%;background:' + bgc[cls] + ';flex-shrink:0"></span><span style="font-size:10px;color:#64748b;background:rgba(255,255,255,0.05);padding:1px 6px;border-radius:4px">#' + (i + 1) + '</span><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e2e8f0">' + t + '</span><span style="font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.05);color:' + bgc[cls] + '">' + bd[cls] + '</span></div><div style="display:none;border-top:1px solid rgba(255,255,255,0.06);padding:10px"><div style="font-size:10px;font-weight:600;color:#64748b;margin-bottom:4px">📤 İSTEK</div><pre style="background:rgba(0,0,0,0.3);border-radius:6px;padding:8px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:120px;overflow-y:auto;margin-bottom:8px">' + (rq || '-') + '</pre><div style="font-size:10px;font-weight:600;color:#64748b;margin-bottom:4px">📥 CEVAP</div><pre style="background:rgba(0,0,0,0.3);border-radius:6px;padding:8px;font-size:10px;color:#94a3b8;white-space:pre-wrap;word-break:break-all;max-height:120px;overflow-y:auto">' + (rs || '-') + '</pre></div>'; log.insertBefore(el, log.firstChild) }
    function upL(vid, cls, rq, rs) { var el = document.getElementById('awe' + vid); if (!el) return; var bgc = { s: '#10b981', e: '#ef4444', p: '#f59e0b', sk: '#64748b' }; el.style.borderLeftColor = bgc[cls]; var bd = { s: 'Başarılı', e: 'Başarısız', p: 'İşleniyor', sk: 'Atlandı' }; var spans = el.querySelectorAll('span'); if (spans.length >= 4) { spans[3].style.color = bgc[cls]; spans[3].textContent = bd[cls] } var pres = el.querySelectorAll('pre'); if (rq) pres[0].textContent = rq; if (rs) pres[1].textContent = rs }
    document.getElementById('awGo').onclick = async function () {
        if (run) return;
        var token = tk();
        var cid = document.getElementById('awCid').value.trim();
        var delay = parseFloat(document.getElementById('awDel').value);
        if (!token) { msg('Token bulunamadı! Giriş yapın.', 'err'); return }
        if (!cid) { msg('Kurs ID girin!', 'err'); return }
        run = true;
        document.getElementById('awGo').disabled = true;
        document.getElementById('awStp').disabled = false;
        document.getElementById('awProg').style.display = 'block';
        document.getElementById('awLog').innerHTML = '';
        var BASE = 'https://www.btkakademi.gov.tr/api/service/v1';
        var START = BASE + '/course/deliver/start';
        var STATUS = BASE + '/course/status';
        try {
            msg('Kurs yükleniyor...', 'info');
            document.getElementById('awCur').style.display = 'flex';
            document.getElementById('awCurT').textContent = 'Kurs yapısı alınıyor...';
            // Adım 1: Kurs yapısını al
            var cr = await apiPost(START + '/' + cid, null, token);
            if (!cr.ok) { msg('Kurs hatası: HTTP ' + cr.status, 'err'); rst(); return }
            var videos = [];
            var programId = parseInt(cid);
            if (cr.data.folders) {
                for (var fi = 0; fi < cr.data.folders.length; fi++) {
                    var fo = cr.data.folders[fi];
                    if (fo.courses) {
                        for (var ci = 0; ci < fo.courses.length; ci++) {
                            var c = fo.courses[ci];
                            if (c.pluginId === 'C8Video') {
                                videos.push({
                                    id: c.id,
                                    title: c.title,
                                    folder: fo.title,
                                    status: c.attendeeStatus || 'NONE',
                                    hasAttendee: !!c.attendeeId,
                                    attendeeId: c.attendeeId || null,
                                    duration: c.duration || 0
                                })
                            }
                        }
                    }
                }
            }
            if (!videos.length) { msg('Video bulunamadı!', 'err'); rst(); return }
            msg((cr.data.title || 'Kurs') + ' — ' + videos.length + ' video', 'ok');
            s = { t: videos.length, s: 0, f: 0, r: videos.length }; us();
            for (var i = 0; i < videos.length; i++) {
                if (!run) { msg('Durduruldu.', 'err'); break }
                var v = videos[i];
                var lbl = '[' + v.folder + '] ' + v.title;
                document.getElementById('awCurT').textContent = '(' + (i + 1) + '/' + videos.length + ') ' + v.title;
                // Zaten tamamlanmış videoları atla
                if (v.status === 'COMPLETED') {
                    s.r--; s.s++; us();
                    addL(i, lbl, v.id, 'sk', 'Zaten tamamlanmış', 'Atlandı');
                    if (i < videos.length - 1) await sl(delay * 0.2);
                    continue;
                }
                var allReqs = '';
                var allRes = '';
                var ok = true;
                try {
                    // === ADIM 1: Video başlat (POST deliver/start) ===
                    var startBody;
                    if (v.hasAttendee) {
                        startBody = { lastPosition: 0 };
                    } else {
                        startBody = { programId: programId };
                    }
                    var startReq = '[1] POST ' + START + '/' + v.id + '\nBody: ' + JSON.stringify(startBody);
                    allReqs = startReq;
                    addL(i, lbl, v.id, 'p', startReq, 'Adım 1: Video başlatılıyor...');
                    var r1 = await apiPost(START + '/' + v.id, startBody, token);
                    allRes = '[1] HTTP ' + r1.status;
                    if (!r1.ok) {
                        allRes += '\n' + JSON.stringify(r1.data, null, 2).substring(0, 300);
                        upL(v.id, 'e', allReqs, allRes);
                        ok = false;
                    } else {
                        // attendeeId'yi response'dan al
                        var attendeeId = r1.data.attendeeId;
                        var videoDur = r1.data.duration || v.duration || 60;
                        allRes += ' ✓ attendeeId=' + attendeeId + ' duration=' + videoDur + 's';
                        if (!attendeeId) {
                            allRes += '\n⚠ attendeeId bulunamadı!';
                            upL(v.id, 'e', allReqs, allRes);
                            ok = false;
                        } else {
                            // === ADIM 2: Status güncelle — tamamlama bildirimi (PUT) ===
                            await sl(0.3); // Kısa bekleme
                            var statusBody = { duration: videoDur, lastPosition: videoDur };
                            var statusReq = '\n\n[2] PUT ' + STATUS + '/' + attendeeId + '\nBody: ' + JSON.stringify(statusBody);
                            allReqs += statusReq;
                            upL(v.id, 'p', allReqs, 'Adım 2: Tamamlama bildiriliyor...');
                            var r2 = await apiPut(STATUS + '/' + attendeeId, statusBody, token);
                            allRes += '\n\n[2] HTTP ' + r2.status;
                            if (!r2.ok) {
                                allRes += '\n' + JSON.stringify(r2.data, null, 2).substring(0, 300);
                                ok = false;
                            } else {
                                var st2 = r2.data.attendeeStatus || r2.data.status || '?';
                                var prog2 = r2.data.progress != null ? r2.data.progress : '?';
                                allRes += ' ✓ status=' + st2 + ' progress=' + prog2 + '%';
                                // Eğer hala COMPLETED değilse, kurs status'unu da güncelle
                                if (st2 !== 'COMPLETED') {
                                    await sl(0.3);
                                    // Kurs attendeeId ile de status güncelle
                                    var courseAttendeeId = cr.data.attendeeId;
                                    if (courseAttendeeId) {
                                        var csBody = { duration: 0, lastPosition: 0 };
                                        var csReq = '\n\n[3] PUT ' + STATUS + '/' + courseAttendeeId + '\nBody: ' + JSON.stringify(csBody);
                                        allReqs += csReq;
                                        var r3 = await apiPut(STATUS + '/' + courseAttendeeId, csBody, token);
                                        allRes += '\n\n[3] HTTP ' + r3.status + ' (kurs status)';
                                    }
                                }
                            }
                        }
                    }
                    if (ok) { s.s++; upL(v.id, 's', allReqs, allRes) }
                    else { s.f++; upL(v.id, 'e', allReqs, allRes) }
                } catch (err) {
                    s.f++;
                    upL(v.id, 'e', allReqs, 'Hata: ' + err.message);
                }
                s.r--; us();
                if (i < videos.length - 1 && run) await sl(delay);
            }
            document.getElementById('awCur').style.display = 'none';
            if (run) msg(s.f === 0 ? 'Tamamlandı! ' + s.s + ' video başarılı 🎉' : 'Bitti. ' + s.s + ' başarılı, ' + s.f + ' başarısız.', s.f === 0 ? 'ok' : 'err');
        } catch (err) { msg('Hata: ' + err.message, 'err') } finally { rst() }
    };
    document.getElementById('awStp').onclick = function () { run = false; document.getElementById('awCur').style.display = 'none'; msg('Durduruldu.', 'err'); rst() };
    function rst() { run = false; document.getElementById('awGo').disabled = false; document.getElementById('awStp').disabled = true; document.getElementById('awCur').style.display = 'none' }
    console.log('✅ BTK Auto Watcher v3 yüklendi! Sağ alttaki 🎓 butonuna tıklayın.');
})()
