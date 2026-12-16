/* Automatic lyric timing from an isolated vocal track.
   1. Vocal activity: 10 ms frames of the vocal stem's loudness, split into singing / silence with Otsu's threshold.
   2. Candidate line starts: where singing resumes after a pause (strong) or jumps up sharply (weak).
   3. Dynamic programming picks one start per line so that each line gets an amount of singing
      proportional to its syllable count, preferring starts right after pauses.
   Works for any language; it needs the lyrics in the order they are sung, including repeats. */
(function (root) {
  var HOP = 0.01;
  var VOWELS = /[aeiouy\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f2\u00f3\u00f4\u00f5\u00f6\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00ff\u0153\u0430\u0435\u0451\u0438\u043e\u0443\u044b\u044d\u044e\u044f\u0456\u0457\u0454a\u0105\u0119\u00f3\u0131\u0259]+/gi;

  function syllables(text) {
    var t = String(text).replace(/[{}]/g, '').toLowerCase();
    var m = t.match(VOWELS);
    var n = m ? m.length : 0;
    if (!n) n = Math.max(1, Math.round(t.replace(/\s+/g, '').length / 3));
    return n;
  }

  function envelope(L, R, sr) {
    var hop = Math.round(sr * HOP), win = hop * 2, n = Math.max(1, Math.floor((L.length - win) / hop));
    var db = new Float32Array(n);
    for (var f = 0; f < n; f++) {
      var s = 0, o = f * hop;
      for (var i = 0; i < win; i += 2) { var v = (L[o + i] + (R ? R[o + i] : L[o + i])) * 0.5; s += v * v; }
      db[f] = 10 * Math.log10(s / (win / 2) + 1e-10);
    }
    var sm = new Float32Array(n), k = 3;
    for (f = 0; f < n; f++) { var a = 0, c = 0; for (var j = Math.max(0, f - k); j <= Math.min(n - 1, f + k); j++) { a += db[j]; c++; } sm[f] = a / c; }
    return sm;
  }

  function otsu(db) {
    var arr = Array.prototype.slice.call(db).sort(function (a, b) { return a - b; });
    var lo = arr[Math.floor(arr.length * 0.03)], hi = arr[Math.floor(arr.length * 0.995)];
    if (!(hi > lo)) return lo;
    var B = 120, hist = new Float64Array(B);
    for (var i = 0; i < db.length; i++) { var b = Math.floor((db[i] - lo) / (hi - lo) * (B - 1)); if (b >= 0 && b < B) hist[b]++; }
    var tot = 0, sum = 0; for (b = 0; b < B; b++) { tot += hist[b]; sum += b * hist[b]; }
    var wB = 0, sB = 0, best = 0, bi = 0;
    for (b = 0; b < B; b++) { wB += hist[b]; if (!wB) continue; var wF = tot - wB; if (!wF) break; sB += b * hist[b]; var mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; bi = b; } }
    return lo + (bi + 0.5) / (B - 1) * (hi - lo);
  }

  function voicing(db) {
    var thr = otsu(db), n = db.length, v = new Uint8Array(n);
    for (var i = 0; i < n; i++) v[i] = db[i] > thr ? 1 : 0;
    // close short gaps (< 120 ms), then drop short blips (< 120 ms)
    var run = function (val, maxLen, set) {
      var i = 0;
      while (i < n) { if (v[i] !== val) { i++; continue; } var j = i; while (j < n && v[j] === val) j++; if (j - i < maxLen && i > 0 && j < n) for (var k = i; k < j; k++) v[k] = set; i = j; }
    };
    run(0, 12, 1); run(1, 12, 0);
    return { v: v, thr: thr };
  }

  function align(L, R, sr, texts, locks, opts) {
    locks = (locks || []).slice(); var locks0 = locks.slice();
    var N = texts.length;
    if (!N) return [];
    var db = envelope(L, R, sr), n = db.length, vo = voicing(db), v = vo.v;
    var cum = new Float64Array(n + 1);
    for (var i = 0; i < n; i++) cum[i + 1] = cum[i] + v[i] * HOP;
    var V = cum[n];
    // segments of singing
    var segs = [];
    for (i = 0; i < n;) { if (!v[i]) { i++; continue; } var j = i; while (j < n && v[j]) j++; segs.push([i, j]); i = j; }
    if (!segs.length) throw new Error('No singing found in the vocal track');
    // candidates: segment starts (weighted by the pause before), plus sharp rises inside long segments
    var cand = [];
    for (var s = 0; s < segs.length; s++) {
      var gap = s ? (segs[s][0] - segs[s - 1][1]) * HOP : 3;
      cand.push({ f: segs[s][0], w: 0.25 + 0.75 * Math.min(1, gap / 1.5) });
      for (var f = segs[s][0] + 30; f < segs[s][1] - 20; f++) {
        var mn = Infinity; for (var q = f - 12; q < f; q++) if (db[q] < mn) mn = db[q];
        if (db[f] - mn > 6 && db[f] >= db[f - 1] && db[f] >= db[f + 1]) {
          var last = cand[cand.length - 1];
          if (f - last.f > 15) cand.push({ f: f - 6, w: 0.12 });
        }
      }
    }
    // make sure there are enough candidates
    // a weak grid every 0.25 s keeps the search feasible whatever the anchors say
    for (var g = 0; g < n; g += 25) { var vv = false; for (var h = g; h < Math.min(n, g + 25); h++) if (v[h]) { vv = true; break; } if (vv) cand.push({ f: g, w: -0.3 }); }
    cand.sort(function (a, b) { return a.f - b.f; });
    var lockF = texts.map(function (_, i) { return locks[i] != null ? Math.max(0, Math.min(n - 1, Math.round((locks[i] + 0.05) / HOP))) : -1; });
    if (opts && opts.snap) lockF = lockF.map(function (lf, i) {
      if (lf < 0 || (opts.hard && opts.hard[i])) return lf;
      var best = lf, bd = 1e9;
      for (var c = 0; c < cand.length; c++) { var dd = Math.abs(cand[c].f - lf); if (dd <= opts.snap && dd - cand[c].w * 10 < bd) { bd = dd - cand[c].w * 10; best = cand[c].f; } }
      if (best !== lf) locks[i] = Math.max(0, best * HOP - 0.05);
      return best;
    });
    var lastL = -1;
    var lastI = -1;
    lockF = lockF.map(function (lf, i) { if (lf < 0) return lf; if (lastI >= 0 && lf - lastL < (i - lastI) * 30) { locks[i] = null; return -1; } lastL = lf; lastI = i; return lf; });
    lockF.forEach(function (lf) { if (lf >= 0) cand.push({ f: lf, w: 0, lock: true }); });
    cand.sort(function (a, b) { return a.f - b.f; });
    var K = cand.length;
    // soft anchors from speech recognition: shift by their typical offset to the nearest vocal onset, then pull lines towards them
    var soft = (opts && opts.soft) || [], softF = texts.map(function () { return -1; });
    if (soft.length) {
      var offs = [];
      soft.forEach(function (s) { if (!s) return; var af = s.t / HOP, best = null; cand.forEach(function (c) { if (c.w >= 0.4 && Math.abs(c.f - af) <= 150 && (best === null || Math.abs(c.f - af) < Math.abs(best))) best = c.f - af; }); if (best !== null) offs.push(best); });
      offs.sort(function (x, y) { return x - y; });
      var shift = offs.length >= 4 ? offs[offs.length >> 1] : 0;
      softF = texts.map(function (_, i) { return soft[i] ? soft[i].t / HOP + shift : -1; });
    }
    var softCost = function (li, k) { if (softF[li] < 0) return 0; var d = (cand[k].f - softF[li]) * HOP, s = soft[li].sure ? 1.6 : 0.9; return s * Math.min(4, (d / 0.7) * (d / 0.7)); };
    var allowed = function (li, k) { return lockF[li] < 0 ? !cand[k].lock : (cand[k].lock && cand[k].f === lockF[li]); };
    var syl = texts.map(syllables), S = syl.reduce(function (a, b) { return a + b; }, 0);
    var rate = V / S; // seconds of singing per syllable
    var exp = syl.map(function (x) { return x * rate; });
    var lastEnd = segs[segs.length - 1][1];
    var dur = function (vs, e) { var r = Math.log((vs + 0.35) / (e + 0.35)); return r * r; };
    var BETA = 0.45, WINF = 9000;
    var D = [], P = [];
    var row = new Float64Array(K), pr;
    for (var k = 0; k < K; k++) row[k] = allowed(0, k) ? 0.12 * cum[cand[k].f] - BETA * cand[k].w + softCost(0, k) : Infinity; // singing skipped before line 1 is allowed but costs a little
    D.push(row); P.push(new Int32Array(K).fill(-1));
    for (var li = 1; li < N; li++) {
      var cur = new Float64Array(K).fill(Infinity); pr = new Int32Array(K).fill(-1);
      var prev = D[li - 1], e = exp[li - 1];
      for (k = li; k < K; k++) {
        if (!allowed(li, k)) continue;
        var best = Infinity, bk = -1, ck = cand[k].f;
        for (var kp = k - 1; kp >= 0 && ck - cand[kp].f <= WINF; kp--) {
          if (prev[kp] === Infinity || cand[kp].f >= ck) continue;
          var vs = cum[ck] - cum[cand[kp].f], wall = (ck - cand[kp].f) * HOP;
          var c = prev[kp] + dur(vs, e) + 0.04 * Math.max(0, wall - 3 * e - 3);
          if (c < best) { best = c; bk = kp; }
        }
        if (bk >= 0) { cur[k] = best - BETA * cand[k].w + softCost(li, k); pr[k] = bk; }
      }
      D.push(cur); P.push(pr);
    }
    for (var dl = 0; dl < N; dl++) { var alive = false; for (var qk = 0; qk < K; qk++) if (D[dl][qk] < Infinity) { alive = true; break; } if (alive) continue;
      // an anchor made the rest impossible: drop the nearest one at or before this line and try again
      var dropJ = -1; for (var jj = dl; jj >= 0; jj--) if (lockF[jj] >= 0 && !(opts && opts.hard && opts.hard[jj])) { dropJ = jj; break; }
      if (dropJ < 0) for (jj = dl + 1; jj < N; jj++) if (lockF[jj] >= 0 && !(opts && opts.hard && opts.hard[jj])) { dropJ = jj; break; }
      if (dropJ < 0) throw new Error('Could not fit the lines to the song');
      var nl = locks0.slice(); nl[dropJ] = null; return align(L, R, sr, texts, nl, opts);
    }
    var lastRow = D[N - 1], eN = exp[N - 1], bestK = -1, bestC = Infinity;
    for (k = N - 1; k < K; k++) {
      if (lastRow[k] === Infinity) continue;
      var rem = cum[lastEnd] - cum[cand[k].f], under = Math.log((eN + 0.35) / (rem + 0.35));
      var cc = lastRow[k] + (under > 0 ? under * under : 0.15 * under * under);
      if (cc < bestC) { bestC = cc; bestK = k; }
    }
    var picks = new Array(N);
    for (li = N - 1, k = bestK; li >= 0; li--) { picks[li] = k; k = P[li][k]; }
    // starts, and explicit ends where a long pause follows a line
    var out = [];
    for (li = 0; li < N; li++) {
      var sf = cand[picks[li]].f, nf = li + 1 < N ? cand[picks[li + 1]].f : lastEnd + 1;
      var endF = sf;
      for (s = 0; s < segs.length; s++) if (segs[s][0] < nf && segs[s][1] > sf) endF = Math.min(segs[s][1], nf);
      var end = null;
      if (li + 1 < N ? (nf - endF) * HOP > 1.5 : true) end = +(endF * HOP + 0.25).toFixed(2);
      out.push({ start: lockF[li] >= 0 ? locks[li] : +Math.max(0, sf * HOP - 0.05).toFixed(2), end: end });
    }
    return out;
  }


  /* ---- matching recognised words to the lyrics ---- */
  function normWord(w) { return String(w).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ''); }
  function lev(a, b) {
    if (a === b) return 0; var m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
    var prev = new Array(n + 1), cur = new Array(n + 1), i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) { cur[0] = i; for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); var t = prev; prev = cur; cur = t; }
    return prev[n];
  }
  function sim(a, b) { var L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 0; }
  // Global alignment of lyric words against recognised words; returns lyric-word index -> recognised word
  function matchWords(texts, words) {
    var T = [];
    texts.forEach(function (t, li) { String(t).replace(/[{}]/g, '').split(/\s+/).forEach(function (w, k) { var n = normWord(w); if (n) T.push({ w: n, line: li, k: k }); }); });
    var A = words.map(function (x) { return { w: normWord(x.w), t0: x.t0, t1: x.t1 }; }).filter(function (x) { return x.w; });
    var n = T.length, m = A.length, GAP = -0.45;
    if (!n || !m) return { T: T, map: [] };
    var S = new Float32Array((n + 1) * (m + 1)), B = new Uint8Array((n + 1) * (m + 1)), W = m + 1, i, j;
    for (i = 1; i <= n; i++) { S[i * W] = i * GAP; B[i * W] = 1; }
    for (j = 1; j <= m; j++) { S[j] = j * GAP * 0.6; B[j] = 2; } // extra recognised words (ad-libs, mishearings) are cheaper
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var s = sim(T[i - 1].w, A[j - 1].w), ms = s >= 0.5 ? 2 * s - 0.5 : -0.8;
      var d = S[(i - 1) * W + j - 1] + ms, u = S[(i - 1) * W + j] + GAP, l = S[i * W + j - 1] + GAP * 0.6;
      if (d >= u && d >= l) { S[i * W + j] = d; B[i * W + j] = 0; } else if (u >= l) { S[i * W + j] = u; B[i * W + j] = 1; } else { S[i * W + j] = l; B[i * W + j] = 2; }
    }
    var map = new Array(n);
    for (i = n, j = m; i > 0 || j > 0;) {
      var b = B[i * W + j];
      if (i > 0 && j > 0 && b === 0) { var sc = sim(T[i - 1].w, A[j - 1].w); if (sc >= 0.6) map[i - 1] = { t0: A[j - 1].t0, t1: A[j - 1].t1, s: sc }; i--; j--; }
      else if (i > 0 && (j === 0 || b === 1)) i--; else j--;
    }
    return { T: T, map: map };
  }
  // Line start estimates from matched words: first word matched = sure; a later word matched = estimate
  function lineAnchors(texts, words) {
    var r = matchWords(texts, words), T = r.T, map = r.map, out = texts.map(function () { return null; });
    var durs = []; map.forEach(function (x) { if (x) durs.push(Math.min(1.2, Math.max(0.12, x.t1 - x.t0))); });
    durs.sort(function (a, b) { return a - b; });
    var wd = durs.length ? durs[Math.floor(durs.length / 2)] + 0.05 : 0.35;
    var firstIdx = {};
    T.forEach(function (t, idx) { if (firstIdx[t.line] == null) firstIdx[t.line] = idx; });
    for (var li = 0; li < texts.length; li++) {
      var f = firstIdx[li]; if (f == null) continue;
      var matched = 0, total = 0, best = null;
      for (var idx = f; idx < T.length && T[idx].line === li; idx++) { total++; if (map[idx]) { matched++; if (!best) best = { t: map[idx].t0 - T[idx].k * wd, k: T[idx].k }; } }
      if (best && (best.k === 0 || matched / total >= 0.34)) out[li] = { t: Math.max(0, best.t), sure: best.k === 0 && matched / total >= 0.34 };
    }
    // drop anchors that go backwards in time
    var last = -1;
    for (li = 0; li < out.length; li++) { if (!out[li]) continue; if (out[li].t <= last + 0.2) out[li] = null; else last = out[li].t; }
    return out;
  }

  /* Line times from speech anchors: fixed lines are exact, recognised lines are shifted by Whisper's typical
     early bias, odd anchors are dropped, and lines in between are spread by syllable count. */
  function fill(texts, anchors, fixed, bias) {
    bias = bias == null ? 0.5 : bias;
    var syl = texts.map(syllables), N = texts.length;
    var out = texts.map(function (_, i) { return fixed[i] != null ? fixed[i] : (anchors[i] ? anchors[i].t + bias : null); });
    var isFixed = function (i) { return fixed[i] != null; };
    var sumSyl = function (a, b) { var s = 0; for (var i = a; i < b; i++) s += syl[i]; return s; };
    for (var pass = 0; pass < 3; pass++) {
      var idx = []; out.forEach(function (t, i) { if (t != null) idx.push(i); });
      for (var q = 0; q < idx.length; q++) {
        var b = idx[q]; if (isFixed(b)) continue;
        var a = q ? idx[q - 1] : -1, c = q + 1 < idx.length ? idx[q + 1] : -1;
        var bad = false;
        if (a >= 0 && out[b] - out[a] < sumSyl(a, b) * 0.09) bad = true;
        if (c >= 0 && out[c] - out[b] < sumSyl(b, c) * 0.09) bad = true;
        if (bad && a >= 0 && c >= 0 && (out[c] - out[a]) >= sumSyl(a, c) * 0.12) out[b] = null;
        else if (bad && (a < 0 || c < 0)) out[b] = null;
      }
    }
    var idx2 = []; out.forEach(function (t, i) { if (t != null) idx2.push(i); });
    if (!idx2.length) return null;
    for (var k = 0; k < idx2.length - 1; k++) {
      var p = idx2[k], r = idx2[k + 1], tot = sumSyl(p, r), acc = 0;
      for (var i = p + 1; i < r; i++) { acc += syl[i - 1]; out[i] = out[p] + (out[r] - out[p]) * acc / tot; }
    }
    var rate = 0.3;
    for (i = idx2[0] - 1; i >= 0; i--) out[i] = Math.max(0, out[i + 1] - syl[i] * rate - 0.5);
    for (i = idx2[idx2.length - 1] + 1; i < N; i++) out[i] = out[i - 1] + syl[i - 1] * rate + 0.5;
    return out.map(function (t) { return +Math.max(0, t).toFixed(2); });
  }
  var STOP = {
    english: 'the and you i to a me my it in of your is that we on love be im dont all',
    spanish: 'el la que de y en mi tu no me te es un una por con lo yo amor',
    french: 'le la les et je tu de que pas une des mon ma est dans qui ne moi toi',
    german: 'der die das und ich du nicht ist ein eine mich mir dich zu wir auf es so',
    italian: 'il la che e di un non mi ti per sono una io tu con ma',
    portuguese: 'o a que e de n\u00e3o eu voc\u00ea um uma meu com para se nao voce',
    croatian: 'i je da se u na ne sam ti mi me \u0161to kao ali sve smo jo\u0161 bez sa',
    polish: 'i nie si\u0119 w na \u017ce to jest mnie ty jak ale tak',
    dutch: 'de het een en ik je niet van is dat op mijn'
  };
  function guessLanguage(texts) {
    var s = texts.join(' ').toLowerCase();
    if (/[\u0452\u045b\u045f\u0459\u045a]/.test(s)) return 'serbian';
    var cyr = (s.match(/[\u0430-\u044f\u0451\u0456\u0457\u0454\u0491]/g) || []).length, lat = (s.match(/[a-z\u0161\u010d\u0107\u017e\u0111]/g) || []).length;
    if (cyr > lat) return /[\u0456\u0457\u0454\u0491]/.test(s) ? 'ukrainian' : 'russian';
    var words = s.replace(/[^\p{L}\s']/gu, ' ').split(/\s+/), best = 'english', bs = 0;
    for (var lang in STOP) { var set = STOP[lang].split(' '), c = 0; words.forEach(function (w) { if (set.indexOf(w) >= 0) c++; }); if (lang === 'croatian') c += (s.match(/[\u010d\u0107\u017e\u0161\u0111]/g) || []).length * 2; if (c > bs) { bs = c; best = lang; } }
    return best;
  }

  // Windows of consecutive lines (by estimated time) for forced alignment, each under ~28 s
  function forceGroups(texts, est, total) {
    var N = texts.length, syl = texts.map(syllables), out = [], i = 0;
    var lineEnd = function (j) { var own = est[j] + syl[j] * 0.45 + 2.5; return j + 1 < N ? Math.min(est[j + 1], own) : own; };
    while (i < N) {
      var s = Math.max(0, est[i] - 2.5), j = i;
      while (j + 1 < N && lineEnd(j + 1) + 0.8 - s <= 28) j++;
      var e = Math.min(total, s + 29.5, Math.max(s + 2, lineEnd(j) + 0.8));
      out.push({ a: s, b: e, from: i, to: j });
      i = j + 1;
    }
    return out;
  }

  /* Ready-made synced lyrics (LRC) from elsewhere: match its lines to the person's own lines and take the times. */
  function parseLRC(lrc) {
    var out = [];
    String(lrc).split(/\r?\n/).forEach(function (raw) {
      var re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, m, times = [];
      while ((m = re.exec(raw))) times.push(+m[1] * 60 + +m[2]);
      var body = raw.replace(re, ''), words = null;
      // enhanced LRC: <mm:ss.xx> before each word gives word timings
      var wre = /<(\d+):(\d+(?:\.\d+)?)>/g, wm, marks = [];
      while ((wm = wre.exec(body))) marks.push({ t: +wm[1] * 60 + +wm[2], at: wm.index, end: wre.lastIndex });
      if (marks.length) {
        words = [];
        marks.forEach(function (mk, k) {
          var seg = body.slice(mk.end, k + 1 < marks.length ? marks[k + 1].at : body.length).trim();
          seg.split(/\s+/).filter(Boolean).forEach(function (w, q) { words.push({ t: q ? null : mk.t, w: w }); });
        });
      }
      var text = body.replace(wre, ' ').replace(/\s+/g, ' ').trim();
      times.forEach(function (t) { out.push({ t: t, text: text, words: words }); });
    });
    return out.filter(function (x) { return x.text; }).sort(function (a, b) { return a.t - b.t; });
  }
  // times of the empty timed lines in an LRC: they mark where the singing before them stops
  function lrcBreaks(lrc) {
    var out = [];
    String(lrc).split(/\r?\n/).forEach(function (raw) {
      var re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, m, times = [];
      while ((m = re.exec(raw))) times.push(+m[1] * 60 + +m[2]);
      if (times.length && !raw.replace(re, '').replace(/<[^>]*>/g, '').trim()) out.push.apply(out, times);
    });
    return out.sort(function (x, y) { return x - y; });
  }
  function lineSim(a, b) {
    var A = String(a).split(/\s+/).map(normWord).filter(Boolean), B = String(b).split(/\s+/).map(normWord).filter(Boolean);
    if (!A.length || !B.length) return 0;
    var used = B.map(function () { return false; }), hit = 0;
    A.forEach(function (w) { for (var j = 0; j < B.length; j++) if (!used[j] && sim(w, B[j]) >= 0.75) { used[j] = true; hit++; break; } });
    return 2 * hit / (A.length + B.length);
  }
  // word times for the person's line, when the ready-made line times its words and has the same words
  function lrcWordTimes(text, l) {
    if (!l.words || !l.words.length) return null;
    var mine = String(text).replace(/[{}]/g, '').split(/\s+/).filter(Boolean);
    if (mine.length !== l.words.length) return null;
    var ok = 0; for (var k = 0; k < mine.length; k++) if (sim(normWord(mine[k]), normWord(l.words[k].w)) >= 0.6) ok++;
    if (ok < mine.length * 0.7) return null;
    var out = l.words.map(function (x) { return x.t; }), last = l.t;
    // words that share one tag get spread a little after it
    for (k = 0; k < out.length; k++) { if (out[k] == null) out[k] = last + 0.25; last = out[k]; }
    return out;
  }
  function matchLines(texts, lrc) {
    // Line-to-line alignment that also allows two of your lines to be one ready-made line (and the other way round),
    // since people split and join lines differently.
    var n = texts.length, m = lrc.length, W = m + 1, S = new Float32Array((n + 1) * W), B = new Uint8Array((n + 1) * W), i, j, GAP = -0.3;
    var wc = function (t) { return String(t).replace(/[{}]/g, '').split(/\s+/).filter(Boolean).length; };
    for (i = 1; i <= n; i++) { S[i * W] = i * GAP; B[i * W] = 1; }
    for (j = 1; j <= m; j++) { S[j] = j * GAP; B[j] = 2; }
    var simM = [], sim21 = [], sim12 = [];
    for (i = 1; i <= n; i++) { simM[i] = []; sim21[i] = []; sim12[i] = []; for (j = 1; j <= m; j++) {
      var s = lineSim(texts[i - 1], lrc[j - 1].text); simM[i][j] = s;
      var best = S[(i - 1) * W + j - 1] + (s >= 0.4 ? s - 0.2 : -1), code = 0, v;
      if ((v = S[(i - 1) * W + j] + GAP) > best) { best = v; code = 1; }
      if ((v = S[i * W + j - 1] + GAP) > best) { best = v; code = 2; }
      if (i >= 2) { // your lines i-1 and i together are ready-made line j
        var s21 = lineSim(texts[i - 2] + ' ' + texts[i - 1], lrc[j - 1].text); sim21[i][j] = s21;
        if (s21 >= 0.6 && (v = S[(i - 2) * W + j - 1] + 2 * (s21 - 0.2) + 0.05) > best) { best = v; code = 3; }
      }
      if (j >= 2) { // your line i is ready-made lines j-1 and j together
        var s12 = lineSim(texts[i - 1], lrc[j - 2].text + ' ' + lrc[j - 1].text); sim12[i][j] = s12;
        if (s12 >= 0.6 && (v = S[(i - 1) * W + j - 2] + (s12 - 0.2) + 0.05) > best) { best = v; code = 4; }
      }
      S[i * W + j] = best; B[i * W + j] = code;
    } }
    var out = texts.map(function () { return null; }), matched = 0, extra = [];
    for (i = n, j = m; i > 0 || j > 0;) {
      var b = i > 0 && j > 0 ? B[i * W + j] : (i > 0 ? 1 : 2);
      if (b === 0) { if (simM[i][j] >= 0.5) { out[i - 1] = { t: lrc[j - 1].t, sure: true, words: lrcWordTimes(texts[i - 1], lrc[j - 1]) }; matched++; } i--; j--; }
      else if (b === 3) {
        // split one ready-made line between your two: the second starts after the first's share of the words
        var L = lrc[j - 1], nx = j < m ? lrc[j].t : L.t + 6, a1 = wc(texts[i - 2]), a2 = wc(texts[i - 1]);
        var span = Math.min(nx - L.t, (a1 + a2) * 0.6 + 1.5), t2 = L.t + span * a1 / Math.max(1, a1 + a2);
        if (L.words && L.words.length === a1 + a2 && L.words[a1].t != null) t2 = L.words[a1].t;
        out[i - 2] = { t: L.t, sure: true, words: null }; out[i - 1] = { t: +t2.toFixed(2), sure: true, words: null }; matched += 2; i -= 2; j--;
      }
      else if (b === 4) {
        // start where most of your line is: a short ad-lib before it doesn't start it, one after it doesn't move it
        var A0 = lrc[j - 2], A1 = lrc[j - 1], t4 = lineSim(texts[i - 1], A1.text) > lineSim(texts[i - 1], A0.text) + 0.15 ? A1.t : A0.t;
        out[i - 1] = { t: t4, sure: true, words: null }; matched++; i--; j -= 2;
      }
      else if (b === 1) i--;
      else { var Lx = lrc[j - 1]; if (wc(Lx.text) >= 2) extra.unshift({ before: i, t: Lx.t, text: Lx.text }); j--; } // a ready-made line your lyrics don't have
    }
    return { anchors: out, matched: matched, extra: extra };
  }

  /* Chained forced alignment: walk through the song window by window, each starting where the previous
     confident line was found, so line placement no longer depends on recognising the words first. */
  function vocalEnvelope16(x) { // 50 ms frames, dB, plus singing/non-singing threshold
    var hop = 800, n = Math.floor(x.length / hop), db = new Float32Array(n);
    for (var f = 0; f < n; f++) { var s = 0; for (var i = f * hop; i < (f + 1) * hop; i++) s += x[i] * x[i]; db[f] = 10 * Math.log10(s / hop + 1e-10); }
    var so = Array.prototype.slice.call(db).sort(function (a, b) { return a - b; }), lo = so[Math.floor(n * 0.2)], hi = so[Math.floor(n * 0.98)];
    return { db: db, thr: lo + 0.35 * (hi - lo), soft: lo + 0.2 * (hi - lo), hop: 0.05 };
  }
  /* Lyrics written by the speech model: clean the word stream, then break it into lines at the pauses. */
  var JUNK = /(thank(s| you) for watching|please subscribe|subscribe to|like and subscribe|subtitles? (by|from)|amara\.org|transcribed by|untertitel|vielen dank f[\u00fcu]rs zuschauen|\u043f\u0440\u043e\u0434\u043e\u043b\u0436\u0435\u043d\u0438\u0435 \u0441\u043b\u0435\u0434\u0443\u0435\u0442|\u0441\u0443\u0431\u0442\u0438\u0442\u0440\u044b|\u0440\u0435\u0434\u0430\u043a\u0442\u043e\u0440 \u0441\u0443\u0431\u0442\u0438\u0442\u0440\u043e\u0432|www\.|\.com\b)/i;
  /* CTC forced alignment (for a wav2vec2-style model): find where every letter of the lyrics is sung.
     E: log-probabilities, T frames x V symbols (Float32Array, row-major); tok: symbol ids; blank: the "nothing" symbol.
     Returns the first frame of every token, or -1. */
  function ctcAlign(E, T, V, tok, blank) {
    var L = tok.length, S = 2 * L + 1, NEG = -1e30, s, t;
    if (!L || T < 1) return [];
    var lab = new Int32Array(S); for (s = 0; s < S; s++) lab[s] = s & 1 ? tok[s >> 1] : blank;
    var skip = new Uint8Array(S); for (s = 3; s < S; s += 2) skip[s] = tok[(s >> 1)] !== tok[(s >> 1) - 1] ? 1 : 0;
    var prev = new Float64Array(S).fill(NEG), cur = new Float64Array(S), bp = new Uint8Array(T * S);
    prev[0] = E[blank]; if (S > 1) prev[1] = E[lab[1]];
    for (t = 1; t < T; t++) {
      var row = t * V, o = t * S;
      // a state can only be reached in time if the rest still fits: prune states that are too far ahead or behind
      for (s = 0; s < S; s++) {
        var b = prev[s], k = 0;
        if (s > 0 && prev[s - 1] > b) { b = prev[s - 1]; k = 1; }
        if (skip[s] && prev[s - 2] > b) { b = prev[s - 2]; k = 2; }
        cur[s] = b + E[row + lab[s]]; bp[o + s] = k;
      }
      var sw = prev; prev = cur; cur = sw;
    }
    s = S > 1 && prev[S - 2] > prev[S - 1] ? S - 2 : S - 1;
    var first = new Int32Array(L).fill(-1);
    for (t = T - 1; t >= 0; t--) { if (s & 1) first[s >> 1] = t; s -= bp[t * S + s]; if (s < 0) s = 0; }
    return Array.prototype.slice.call(first);
  }
  /* Time every line and word of the lyrics with the letter aligner, over the whole song.
     Lines you fixed by hand split the song into stretches that are aligned on their own. */
  function ctcLines(texts, E, T, V, vocab, fixed, hop) {
    hop = hop || 0.02; fixed = fixed || [];
    var toLetters = function (w) { return String(w).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z']/g, ''); };
    var out = texts.map(function () { return null; });
    // stretches between fixed lines
    var cuts = [{ i: 0, t: 0 }];
    fixed.forEach(function (f, i) { if (f != null && i > 0) cuts.push({ i: i, t: f }); });
    cuts.push({ i: texts.length, t: T * hop });
    for (var c = 0; c + 1 < cuts.length; c++) {
      var i0 = cuts[c].i, i1 = cuts[c + 1].i, f0 = Math.max(0, Math.floor((c === 0 ? 0 : cuts[c].t - 0.3) / hop)), f1 = Math.min(T, Math.ceil(cuts[c + 1].t / hop));
      if (i1 <= i0 || f1 - f0 < 5) continue;
      var tok = [], own = []; // own: [line, word] for each letter, or null for the word gap
      for (var i = i0; i < i1; i++) {
        String(texts[i]).split(/\s+/).filter(Boolean).forEach(function (w, k) {
          var ids = toLetters(w).split('').map(function (ch) { return vocab[ch]; }).filter(function (x) { return x != null; });
          if (!ids.length) return;
          if (tok.length && vocab['|'] != null) { tok.push(vocab['|']); own.push(null); }
          ids.forEach(function (id) { tok.push(id); own.push([i, k]); });
        });
      }
      if (!tok.length) continue;
      var first = ctcAlign(E.subarray(f0 * V, f1 * V), f1 - f0, V, tok, 0);
      for (var q = 0; q < tok.length; q++) {
        if (!own[q] || first[q] < 0) continue;
        var li = own[q][0], wk = own[q][1], t = (f0 + first[q]) * hop;
        if (!out[li]) out[li] = { t: null, words: [] };
        if (out[li].words[wk] == null) out[li].words[wk] = t;
      }
    }
    return out.map(function (o, i) {
      if (!o) return null;
      var n = String(texts[i]).split(/\s+/).filter(Boolean).length, w = [];
      for (var k = 0; k < n; k++) w.push(o.words[k] != null ? o.words[k] : null);
      // a word with no letters the aligner knows (like a number) takes the time between its neighbours
      for (k = 0; k < n; k++) if (w[k] == null) { var a = k > 0 ? w[k - 1] : null, b = null; for (var m = k + 1; m < n; m++) if (w[m] != null) { b = w[m]; break; } w[k] = a != null && b != null ? (a + b) / 2 : a != null ? a + 0.2 : b != null ? Math.max(0, b - 0.2) : null; }
      if (w[0] == null) return null;
      if (fixed[i] != null) { var d = fixed[i] - w[0]; w = w.map(function (x) { return x + d; }); } // keep your time, place the words after it
      return { t: w[0], words: w };
    });
  }
  /* Lines in pasted or downloaded lyrics that aren't sung: section headings ([Verse 1: Inés], Chorus:), notes
     ((x2), Repeat chorus, [Instrumental]), credits and website leftovers (Embed, You might also like).
     Returns the sung lines, what was taken out and why, and who sings each line when the headings name singers. */
  var SECTION = '(?:intro|verse|pre[- ]?chorus|post[- ]?chorus|chorus|refrain|hook|bridge|breakdown|interlude|instrumental|solo|guitar solo|outro|coda|break|drop|spoken|spoken word|ad[- ]?libs?|skit|part|segment|tag|vamp|vers|strofa|strophe|ritornello|estribillo|coro|puente|refrão|refrain|couplet|pont|ponte|strofa|ritornell)';
  var HEAD = new RegExp('^' + SECTION + '(?:\\s*\\d+)?(?:\\s*[:\\-–]\\s*(.*))?$', 'i');
  function lyricNotes(text) {
    var keep = [], removed = [], who = [], names = [], cur = null, per = [];
    var nameIdx = function (n) { n = n.trim(); var k = names.findIndex(function (x) { return x.toLowerCase() === n.toLowerCase(); }); if (k < 0) { names.push(n); k = names.length - 1; } return k; };
    var singersOf = function (s) { // "Inés", "Inés & Mark", "Both", "All"
      if (!s) return null; s = s.replace(/[\])]+$/, '').trim(); if (!s) return null;
      if (/^(both|all|together|everyone|svi|oba|obje|todos|tous)$/i.test(s)) return 'both';
      var parts = s.split(/\s*(?:&|\+|,|\/|\band\b|\bi\b|\by\b|\bet\b|\bwith\b|\bfeat\.?\b|\bft\.?\b)\s*/i).filter(Boolean);
      if (parts.length > 1) { parts.forEach(nameIdx); return 'both'; }
      return nameIdx(parts[0]);
    };
    String(text).split(/\r?\n/).forEach(function (raw, idx) {
      var line = raw.trim(), why = null, t = line;
      if (!line) { keep.push(raw); who.push(cur); per.push({ drop: false, text: raw, who: null }); return; }
      var inner = null, m;
      if ((m = /^\[(.*)\]$/.exec(line))) inner = m[1].trim();               // [anything]: never sung
      else if ((m = /^\((.*)\)$/.exec(line)) && new RegExp('^(?:' + SECTION + '|repeat|x\\s*\\d|\\d\\s*x|×\\s*\\d)', 'i').test(m[1].trim())) inner = m[1].trim();
      else if ((m = /^\{(.*)\}$/.exec(line))) inner = m[1].trim();
      if (inner != null) {
        why = 'heading or note'; var h = HEAD.exec(inner);
        if (h) cur = h[1] ? singersOf(h[1]) : null; else if (/^[^:]{1,40}:\s*$/.test(inner)) cur = singersOf(inner.replace(/:\s*$/, '')); else if (!/\d/.test(inner) && inner.split(/\s+/).length <= 3 && /^\p{Lu}/u.test(inner)) cur = singersOf(inner);
      } else if ((m = HEAD.exec(line.replace(/[:.]+$/, ':').replace(/:$/, ''))) && line.split(/\s+/).length <= 6 && (/[:]$/.test(line) || /\d/.test(line) || !/[a-z]{3,}\s+[a-z]{3,}\s+[a-z]{3,}/i.test(line))) {
        why = 'heading'; cur = m[1] ? singersOf(m[1]) : null;
      } else if (/^(?:repeat(?:\s+(?:chorus|refrain|hook|x\s*\d|\d\s*x))?|\(?x\s*\d+\)?|\(?\d+\s*x\)?)$/i.test(line)) why = 'repeat note';
      else if (/^(?:(?:lyrics|music|words|song)\s+(?:and\s+music\s+)?(?:written|composed|by)|written by|composed by|produced by|arranged by|lyrics (?:provided|licensed) by|source:|translation:|transcribed by)\b/i.test(line)) why = 'credits';
      else if (/^(?:you might also like|see .* live|get tickets as low as|\d+\s*contributors?|translations?|embed|\d*\s*embed|lyrics|.+ lyrics)$/i.test(line) && (idx === 0 || !/[,.!?]/.test(line))) why = 'website leftover';
      else if (/^\d+\s*$/.test(line)) why = 'number';
      if (why) { removed.push({ line: line, why: why, at: idx }); per.push({ drop: true }); return; }
      // notes at the end of a sung line: "Hey Jude (x2)", "...Embed"
      t = raw.replace(/\s*[\[(](?:x\s*\d+|\d+\s*x|×\s*\d+|repeat)[\])]\s*$/i, '').replace(/(\S)\d*Embed$/, '$1');
      keep.push(t); who.push(cur); per.push({ drop: false, text: t, who: cur === 'both' ? 2 : cur });
    });
    // drop blank lines left at the start and end, and doubled blank lines
    var K = [], Wh = [];
    keep.forEach(function (l, i) { if (!l.trim() && (!K.length || !K[K.length - 1].trim())) return; K.push(l); Wh.push(who[i]); });
    while (K.length && !K[K.length - 1].trim()) { K.pop(); Wh.pop(); }
    return { text: K.join('\n'), removed: removed, who: names.length ? Wh.map(function (w) { return w === 'both' ? 2 : w; }) : null, names: names, per: per };
  }
  /* How much of each lyric line can be heard in a transcript of the song: the share of its words that turn up
     (same word, or one letter off for longer words) in a stretch of the transcript about the line's length.
     Lines that aren't sung at all (notes, headings, credits, another song's words) score near 0. */
  var HEARD_STOP = {}; ('the and you for are but not was all his her its our out who what when where why how this that with from have has had they them then than will would can could just like your yours yeah ooh ohh nah' +
    ' der die das und ich du ein eine nicht mit dem den des ist sie wir' + ' que los las una por con para del mas pero' + ' les des une est pas pour que qui dans sur avec mais').split(' ').forEach(function (w) { HEARD_STOP[w] = 1; });
  var ALLW = false;
  // allw: count every word; otherwise only the meaningful ones
  function lyricsHeard(texts, words, allw) { ALLW = !!allw;
    var norm = function (w) { return String(w).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}']+/gu, '').replace(/^'+|'+$/g, ''); };
    var T = (words || []).map(function (x) { return norm(x.w); }).filter(Boolean);
    var near = function (a, b) {
      if (a === b) return true;
      if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
      var i = 0, j = 0, d = 0;
      while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
      return d + (a.length - i) + (b.length - j) <= 1;
    };
    return texts.map(function (line) {
      var W0 = String(line).split(/\s+/).map(norm).filter(Boolean);
      if (!W0.length || !T.length) return null;
      // little words turn up everywhere, so only the others count (unless the line has nothing else)
      var W = W0.filter(function (w) { return w.length > 2 && !HEARD_STOP[w]; });
      if (W.length < 2 || ALLW) W = W0;
      var span = Math.max(4, W0.length * 2), best = 0;
      for (var s = 0; s < T.length; s += Math.max(1, W0.length >> 1)) {
        var seg = T.slice(Math.max(0, s - 2), s + span), hit = 0;
        for (var k = 0; k < W.length; k++) for (var m = 0; m < seg.length; m++) if (near(W[k], seg[m])) { hit++; break; }
        if (hit > best) best = hit;
        if (best === W.length) break;
      }
      return best / W.length;
    });
  }
  /* Choruses are sung several times but misheard differently each time: compare the repeats and let the
     most common word win at each place. Only same-length word swaps, so the word timings still fit. */
  function chorusVote(texts, minSim) {
    minSim = minSim || 0.5;
    var W = texts.map(function (t) { return String(t).split(/\s+/).filter(Boolean); });
    var N = W.map(function (ws) { return ws.map(normWord); });
    var n = W.length, out = texts.slice(), changed = 0;
    // align line a onto line b word by word (matches and swaps); returns for each word of a the word of b, or -1
    var pairUp = function (a, b) {
      var A = N[a], B = N[b], x, y, D = [], P = [];
      for (x = 0; x <= A.length; x++) { D[x] = []; P[x] = []; for (y = 0; y <= B.length; y++) {
        if (!x || !y) { D[x][y] = -(x + y) * 0.5; P[x][y] = x ? 1 : 2; continue; }
        var d = D[x - 1][y - 1] + (A[x - 1] === B[y - 1] ? 1 : -0.6), u = D[x - 1][y] - 0.5, l = D[x][y - 1] - 0.5;
        if (d >= u && d >= l) { D[x][y] = d; P[x][y] = 0; } else if (u >= l) { D[x][y] = u; P[x][y] = 1; } else { D[x][y] = l; P[x][y] = 2; }
      } }
      var map = A.map(function () { return -1; }), same = 0; x = A.length; y = B.length;
      while (x > 0 && y > 0) { var p = P[x][y]; if (p === 0) { map[x - 1] = y - 1; if (A[x - 1] === B[y - 1]) same++; x--; y--; } else if (p === 1) x--; else y--; }
      return { map: map, sim: 2 * same / (A.length + B.length) };
    };
    for (var i = 0; i < n; i++) {
      if (N[i].length < 3) continue;
      var partners = [];
      for (var j = 0; j < n; j++) if (j !== i && N[j].length >= 2) { var pu = pairUp(i, j); if (pu.sim >= minSim) partners.push({ j: j, map: pu.map }); }
      if (partners.length < 2) continue; // the line must be sung at least three times
      for (var p = 0; p < N[i].length; p++) {
        var votes = {}, total = 1; votes[N[i][p]] = 1;
        partners.forEach(function (q) {
          var k = q.map[p]; if (k < 0) return;
          // only count this repeat when its neighbours agree with ours: the same spot in the same line
          var lOk = p === 0 || (q.map[p - 1] === k - 1 && N[q.j][k - 1] === N[i][p - 1]);
          var rOk = p === N[i].length - 1 || (q.map[p + 1] === k + 1 && N[q.j][k + 1] === N[i][p + 1]);
          if (!(lOk || rOk)) return;
          votes[N[q.j][k]] = (votes[N[q.j][k]] || 0) + 1; total++;
        });
        var best = N[i][p], bc = votes[best];
        Object.keys(votes).forEach(function (w) { if (votes[w] > bc) { bc = votes[w]; best = w; } });
        if (best !== N[i][p] && total >= 3 && bc * 2 > total) {
          var model = null; partners.forEach(function (q) { var k = q.map[p]; if (!model && k >= 0 && N[q.j][k] === best) model = W[q.j][k]; });
          if (model) { W[i][p] = matchCase(model, W[i][p]); changed++; }
        }
      }
      out[i] = W[i].join(' ');
    }
    return { texts: out, changed: changed };
  }
  function matchCase(word, like) { // keep the line's own capital letter and trailing punctuation
    var core = word.replace(/[^\p{L}\p{N}']+$/u, ''), tail = (like.match(/[^\p{L}\p{N}']+$/u) || [''])[0];
    if (/^\p{Lu}/u.test(like)) core = core.charAt(0).toUpperCase() + core.slice(1); else if (/^\p{Lu}/u.test(core) && !/^I('|$)/.test(core)) core = core.charAt(0).toLowerCase() + core.slice(1);
    return core + tail;
  }
  function wordsToLines(words, env) {
    var w = (words || []).map(function (x) { return { w: String(x.w).trim(), t0: +x.t0, t1: +(x.t1 == null ? x.t0 + 0.3 : x.t1) }; })
      .filter(function (x) { return x.w && isFinite(x.t0) && !/^[\u266a\[(*]/.test(x.w); });
    // a word that seems to last for seconds really starts near its end (the timing often sticks to the start of the window)
    w.forEach(function (x) { if (x.t1 - x.t0 > 2.5) x.t0 = x.t1 - 0.4; });
    // a lone punctuation mark joins the word before it, so every timed word is a real word
    w = w.reduce(function (a, x) { if (!/[\p{L}\p{N}]/u.test(x.w)) { if (a.length) a[a.length - 1].w += x.w; } else a.push(x); return a; }, []);
    // keep the order the words were heard in; only make the times never go backwards
    for (var z = 1; z < w.length; z++) { if (w[z].t0 < w[z - 1].t0) w[z].t0 = w[z - 1].t0 + 0.05; if (w[z].t1 < w[z].t0) w[z].t1 = w[z].t0 + 0.2; }
    // the speech model's stock phrases from silence ("thanks for watching"): drop the sentence they sit in
    var out = [], i, k;
    for (i = 0; i < w.length; i++) {
      var span = w.slice(i, i + 6).map(function (x) { return x.w; }).join(' ');
      if (JUNK.test(span) && JUNK.test(w.slice(i, i + 3).map(function (x) { return x.w; }).join(' '))) {
        var e = i; while (e < w.length - 1 && !/[.!?]$/.test(w[e].w) && w[e + 1].t0 - w[e].t1 < 1 && e - i < 8) e++;
        i = e; continue;
      }
      out.push(w[i]);
    }
    w = out;
    // words where the voice track is quiet were heard in the instruments or made up: drop them
    if (env) w = w.filter(function (x) {
      var f0 = Math.max(0, Math.floor(x.t0 / env.hop)), f1 = Math.min(env.db.length - 1, Math.max(f0 + 1, Math.ceil(x.t1 / env.hop))), mx = -1e9;
      for (var f = f0; f <= f1; f++) if (env.db[f] > mx) mx = env.db[f];
      return mx > env.soft;
    });
    // a phrase looping many times in a row (a known speech-model glitch): keep it at most 4 times
    for (var n = 1; n <= 6; n++) {
      out = [];
      for (i = 0; i < w.length; i++) {
        var reps = 0, base = w.slice(i, i + n).map(function (x) { return normWord(x.w); }).join(' ');
        for (k = i + n; k + n <= w.length && w.slice(k, k + n).map(function (x) { return normWord(x.w); }).join(' ') === base; k += n) reps++;
        if (reps >= 4) { for (var q = i; q < i + n * 4; q++) out.push(w[q]); i = k - 1; continue; }
        out.push(w[i]);
      }
      w = out;
    }
    // lines: a pause, the end of a sentence, or a line that has grown long
    var lines = [], cur = [];
    var flush = function () { if (cur.length) lines.push(cur); cur = []; };
    for (i = 0; i < w.length; i++) {
      if (cur.length) {
        var gap = w[i].t0 - cur[cur.length - 1].t1, last = cur[cur.length - 1].w, len = cur.length;
        if (gap > 0.7 || (gap > 0.3 && len >= 6) || (/^[A-Z\u00c0-\u00d6\u00d8-\u00de\u0410-\u042f]/.test(w[i].w) && !/^(I|I'm|I'll|I've|I'd)$/.test(w[i].w) && len >= 3) || (/[.!?]$/.test(last) && len >= 3) || (/[,;:]$/.test(last) && len >= 6) || len >= 11) flush();
      }
      cur.push(w[i]);
    }
    flush();
    // a lone word left over joins its neighbour when it's close in time
    for (i = 0; i < lines.length; i++) if (lines[i].length === 1 && lines.length > 1) {
      var L = lines[i], prev = lines[i - 1], next = lines[i + 1];
      if (prev && L[0].t0 - prev[prev.length - 1].t1 < 1 && prev.length < 11) { prev.push(L[0]); lines.splice(i--, 1); }
      else if (next && next[0].t0 - L[0].t1 < 1 && next.length < 11) { next.unshift(L[0]); lines.splice(i--, 1); }
    }
    return lines.map(function (L) {
      var text = L.map(function (x) { return x.w; }).join(' ').replace(/\s+([,.!?;:])/g, '$1').replace(/[.,;:]+$/, '').trim();
      text = text.charAt(0).toUpperCase() + text.slice(1);
      return { text: text, t: L[0].t0, end: L[L.length - 1].t1, words: L.map(function (x) { return x.t0; }) };
    }).filter(function (l) { return l.text; });
  }
  function nextSinging(env, t) { // first time at or after t with singing that lasts at least 0.3 s
    var f0 = Math.max(0, Math.floor(t / env.hop)), run = 0;
    for (var f = f0; f < env.db.length; f++) { if (env.db[f] > env.thr) { run++; if (run >= 6) return (f - 5) * env.hop; } else run = 0; }
    return null;
  }
  async function chainAlign(texts, audio, force, onProgress, fixed, envAudio) {
    // envAudio: where the singing is (the separated vocals); audio: what the speech model listens to
    fixed = fixed || [];
    var N = texts.length, total = audio.length / 16000, env = vocalEnvelope16(envAudio || audio), syl = texts.map(syllables);
    var dur = function (i) { return syl[i] * 0.3 + 0.6; };
    var out = texts.map(function () { return null; }), i = 0, s = Math.max(0, (nextSinging(env, 0) || 0) - 1.5), guard = 0;
    while (i < N && guard++ < N * 3) {
      if (fixed[i] != null) s = Math.max(0, fixed[i] - 1); // a line timed by hand anchors its window
      var e = Math.min(total, s + 28), j = i, acc = dur(i);
      while (j + 1 < N && fixed[j + 1] == null && acc + dur(j + 1) <= (e - s) - 2) { j++; acc += dur(j); }
      var r = await force(s, e, texts.slice(i, j + 1));
      if (onProgress) onProgress(i / N);
      var last = -1, prevT = i ? out[i - 1].t : -1;
      for (var k = 0; k <= j - i; k++) {
        var x = r[k]; if (!x || x.t == null) break;
        var room = j === N - 1 && k === j - i ? 0.5 : 4; // keep lines that sit well inside the window; the next window re-checks the rest
        if (x.t <= prevT + 0.2 || x.t > e - room) break;
        if (fixed[i + k] != null) { var d = fixed[i + k] - x.t; x = { t: fixed[i + k], words: x.words ? x.words.map(function (w) { return w == null ? null : w + d; }) : null }; }
        out[i + k] = x; prevT = x.t; last = k;
      }
      if (last < 0) { // nothing usable: place the line at the next singing, but never far ahead of where it could be
        var g = nextSinging(env, s + 0.5), cap = Math.max(prevT + 0.5, s + 1.5) + dur(i) + 3;
        out[i] = { t: fixed[i] != null ? fixed[i] : Math.min(g == null ? s + 1.5 : g, cap), words: null }; last = 0;
      }
      i += last + 1;
      if (i >= N) break;
      var endPrev = out[i - 1].t + dur(i - 1);
      var hint = r[last + 1] && r[last + 1].t != null && r[last + 1].t > out[i - 1].t ? r[last + 1].t : endPrev;
      var sing = nextSinging(env, Math.min(hint, endPrev) - 0.3), target = sing == null ? hint : Math.min(sing, hint + 2);
      // never start the next window past singing that no line has been given yet (soft singing counts)
      var sung = 0; for (var f = Math.floor(endPrev / env.hop); f < Math.floor((target - 0.5) / env.hop) && f < env.db.length; f++) if (env.db[f] > env.soft) sung++;
      if (sung * env.hop > 1.5) target = Math.min(target, endPrev);
      s = Math.max(out[i - 1].t + 0.3, target - 1.5);
    }
    return out;
  }

  // Lines that start long after the previous one even though singing fills the gap: likely misplaced
  function suspiciousGaps(texts, starts, audio) {
    var env = vocalEnvelope16(audio), out = [];
    for (var i = 1; i < starts.length; i++) {
      var a = starts[i - 1], b = starts[i]; if (a == null || b == null) continue;
      var from = a + syllables(texts[i - 1]) * 0.45 + 2, n = 0;
      if (b - from < 6) continue;
      for (var f = Math.floor(from / env.hop); f < Math.floor((b - 0.5) / env.hop) && f < env.db.length; f++) if (env.db[f] > env.soft) n++;
      if (n * env.hop > 4) out.push(i);
    }
    return out;
  }

  var api = { ctcLines: ctcLines, ctcAlign: ctcAlign, chorusVote: chorusVote, vocalEnvelope16: vocalEnvelope16, suspiciousGaps: suspiciousGaps, chainAlign: chainAlign, parseLRC: parseLRC, wordsToLines: wordsToLines, lyricsHeard: lyricsHeard, lyricNotes: lyricNotes, lrcBreaks: lrcBreaks, matchLines: matchLines, forceGroups: forceGroups, fill: fill, guessLanguage: guessLanguage, align: align, syllables: syllables, lineAnchors: lineAnchors, matchWords: matchWords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KAlign = api;
})(this);
