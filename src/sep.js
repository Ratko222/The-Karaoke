/* Vocal / instrumental separation worker.
   Spleeter 2-stems (Deezer, MIT) as ONNX via onnxruntime-web (MIT).
   STFT 4096 / hop 1024, Hann window, 1024 bins into a U-Net per 512-frame chunk,
   ratio masks applied to the mixture, inverse STFT by overlap-add. */
var NFFT = 4096, HOP = 1024, F = 1024, T = 512, NB = NFFT / 2 + 1;

function makeFFT(n) {
  var levels = Math.log2(n) | 0, rev = new Uint32Array(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (var i = 0; i < n; i++) { var r = 0, x = i; for (var b = 0; b < levels; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  for (var k = 0; k < n / 2; k++) { cos[k] = Math.cos(2 * Math.PI * k / n); sin[k] = Math.sin(2 * Math.PI * k / n); }
  return function (re, im) { // in-place forward transform
    for (var i = 0; i < n; i++) { var j = rev[i]; if (j > i) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var size = 2; size <= n; size <<= 1) {
      var half = size >> 1, step = n / size;
      for (var s = 0; s < n; s += size) {
        for (var q = 0, kk = 0; q < half; q++, kk += step) {
          var a = s + q, b2 = a + half, c = cos[kk], d = -sin[kk];
          var tr = re[b2] * c - im[b2] * d, ti = re[b2] * d + im[b2] * c;
          re[b2] = re[a] - tr; im[b2] = im[a] - ti; re[a] += tr; im[a] += ti;
        }
      }
    }
  };
}

async function separate(L, R, run, progress) {
  var fft = makeFFT(NFFT), P = NFFT, N = L.length, M = N + 2 * P;
  var nF = Math.floor((M - NFFT) / HOP) + 1, nChunks = Math.ceil(nF / T);
  var win = new Float32Array(NFFT);
  for (var n = 0; n < NFFT; n++) win[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / NFFT);
  var chans = [L, R];
  var out = [new Float32Array(M), new Float32Array(M), new Float32Array(M), new Float32Array(M)]; // accL accR vocL vocR
  var wsum = new Float32Array(M);
  var SR = new Float32Array(2 * T * NB), SI = new Float32Array(2 * T * NB), X = new Float32Array(2 * T * F);
  var re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (var k = 0; k < nChunks; k++) {
    var f0 = k * T, f1 = Math.min(nF, f0 + T);
    X.fill(0);
    for (var c = 0; c < 2; c++) {
      var x = chans[c];
      for (var f = f0; f < f1; f++) {
        var base = f * HOP - P;
        for (n = 0; n < NFFT; n++) { var si = base + n; re[n] = (si >= 0 && si < N ? x[si] : 0) * win[n]; im[n] = 0; }
        fft(re, im);
        var j = f - f0, o = (c * T + j) * NB, ox = (c * T + j) * F;
        for (var b = 0; b < NB; b++) { SR[o + b] = re[b]; SI[o + b] = im[b]; }
        for (b = 0; b < F; b++) X[ox + b] = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
      }
    }
    var Yv = await run('vocals', X), Ya = await run('accompaniment', X);
    for (c = 0; c < 2; c++) {
      for (f = f0; f < f1; f++) {
        j = f - f0; o = (c * T + j) * NB; ox = (c * T + j) * F;
        for (var stem = 0; stem < 2; stem++) {
          for (b = 0; b < NB; b++) {
            var bb = b < F ? b : F - 1, v = Yv[ox + bb], a = Ya[ox + bb];
            v *= v; a *= a;
            var m = ((stem === 0 ? a : v) + 5e-11) / (v + a + 1e-10);
            re[b] = SR[o + b] * m; im[b] = -SI[o + b] * m; // conjugate for inverse-by-forward
          }
          for (b = 1; b < NB - 1; b++) { re[NFFT - b] = re[b]; im[NFFT - b] = -im[b]; }
          fft(re, im);
          var dst = out[stem * 2 + c], start = f * HOP;
          for (n = 0; n < NFFT; n++) dst[start + n] += (re[n] / NFFT) * win[n];
        }
        if (c === 0) { start = f * HOP; for (n = 0; n < NFFT; n++) wsum[start + n] += win[n] * win[n]; }
      }
    }
    if (progress) progress((k + 1) / nChunks);
  }
  var res = out.map(function (o) {
    var r = new Float32Array(N);
    for (var i = 0; i < N; i++) { var w = wsum[i + P]; r[i] = w > 1e-6 ? o[i + P] / w : 0; }
    return r;
  });
  return { acc: [res[0], res[1]], voc: [res[2], res[3]] };
}


/* ---------- MDX-Net (UVR "Kim Vocal 2"): cleaner vocals and instrumentals, much heavier; used on a graphics card ----------
   STFT 7680 / hop 1024 (centred, Hann), 3072 bins x 256 frames per chunk, real+imag of both channels in, vocals out. */
var MX = { NFFT: 7680, HOP: 1024, F: 3072, T: 256, COMP: 1.009 };
// an FFT of any size via Bluestein's method on a power-of-two FFT (7680 is not a power of two)
function makeAnyFFT(n) {
  var m = 1; while (m < 2 * n - 1) m <<= 1;
  var fft = makeFFT(m), wr = new Float64Array(n), wi = new Float64Array(n);
  for (var k = 0; k < n; k++) { var a = Math.PI * ((k * k) % (2 * n)) / n; wr[k] = Math.cos(a); wi[k] = -Math.sin(a); }
  var br = new Float64Array(m), bi = new Float64Array(m);
  br[0] = wr[0]; bi[0] = -wi[0];
  for (k = 1; k < n; k++) { br[k] = br[m - k] = wr[k]; bi[k] = bi[m - k] = -wi[k]; }
  fft(br, bi);
  var ar = new Float64Array(m), ai = new Float64Array(m);
  return function (re, im) { // in-place forward DFT of length n
    ar.fill(0); ai.fill(0);
    for (var k = 0; k < n; k++) { ar[k] = re[k] * wr[k] - im[k] * wi[k]; ai[k] = re[k] * wi[k] + im[k] * wr[k]; }
    fft(ar, ai);
    for (k = 0; k < m; k++) { var x = ar[k] * br[k] - ai[k] * bi[k], y = ar[k] * bi[k] + ai[k] * br[k]; ar[k] = x; ai[k] = -y; }
    fft(ar, ai); // inverse by conjugation
    for (k = 0; k < n; k++) { var r = ar[k] / m, i = -ai[k] / m; re[k] = r * wr[k] - i * wi[k]; im[k] = r * wi[k] + i * wr[k]; }
  };
}
async function separateMdx(L, R, run, progress) {
  var N = MX.NFFT, H = MX.HOP, F = MX.F, T = MX.T, NB = N / 2 + 1, half = N / 2;
  var fft = makeAnyFFT(N), win = new Float64Array(N);
  for (var n = 0; n < N; n++) win[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / N); // periodic Hann
  var chunk = H * (T - 1), trim = half, gen = chunk - 2 * trim, len = L.length, pad = gen - (len % gen);
  var total = trim + len + pad + trim, chans = [L, R];
  var get = function (c, i) { i -= trim; return i >= 0 && i < len ? chans[c][i] : 0; };
  var vocOut = [new Float32Array(len), new Float32Array(len)];
  var X = new Float32Array(4 * F * T), re = new Float64Array(N), im = new Float64Array(N);
  var nChunks = (len + pad) / gen;
  for (var ci = 0; ci < nChunks; ci++) {
    var start = ci * gen;
    X.fill(0);
    for (var c = 0; c < 2; c++) {
      for (var t = 0; t < T; t++) {
        // centred frame: sample index (t*H - N/2 .. ) inside this chunk, reflected at the chunk edges
        for (n = 0; n < N; n++) {
          var j = t * H - half + n;
          if (j < 0) j = -j; else if (j >= chunk) j = 2 * (chunk - 1) - j;
          re[n] = get(c, start + j) * win[n]; im[n] = 0;
        }
        fft(re, im);
        for (var f = 0; f < F; f++) { X[((2 * c) * F + f) * T + t] = re[f]; X[((2 * c + 1) * F + f) * T + t] = im[f]; }
      }
    }
    var Y = await run(X);
    // inverse STFT of the vocals for this chunk, then keep the middle part
    for (c = 0; c < 2; c++) {
      var acc = new Float64Array(chunk + N), ws = new Float64Array(chunk + N);
      for (t = 0; t < T; t++) {
        for (f = 0; f < NB; f++) { var inF = f < F; re[f] = inF ? Y[((2 * c) * F + f) * T + t] : 0; im[f] = inF ? -Y[((2 * c + 1) * F + f) * T + t] : 0; }
        for (f = 1; f < NB - 1; f++) { re[N - f] = re[f]; im[N - f] = -im[f]; }
        fft(re, im); // conjugate in, forward FFT = inverse (up to 1/N)
        for (n = 0; n < N; n++) { acc[t * H + n] += (re[n] / N) * win[n]; ws[t * H + n] += win[n] * win[n]; }
      }
      for (var k = trim; k < chunk - trim; k++) {
        var o = start + k - trim; if (o >= len) break;
        var w = ws[k + half];
        vocOut[c][o] = (w > 1e-8 ? acc[k + half] / w : 0) * MX.COMP;
      }
    }
    if (progress) progress((ci + 1) / nChunks);
  }
  var accOut = [new Float32Array(len), new Float32Array(len)];
  for (c = 0; c < 2; c++) for (n = 0; n < len; n++) accOut[c][n] = chans[c][n] - vocOut[c][n];
  return { acc: accOut, voc: vocOut };
}

/* ---------- beats and bars (Beat This!, JKU Linz, MIT): 22.05 kHz mono, log-mel 128, 50 frames a second ---------- */
/* Demucs v4 (htdemucs, Meta, MIT): drums / bass / other / vocals.
   The model takes the waveform and its spectrogram (4096 / hop 1024, both channels as real+imag),
   and returns a spectrogram and a waveform for each instrument; the two are added.
   Segments of 7.8 s, overlapped by a quarter with triangular weights, as in the original. */
var DM = { N: 343980, NF: 4096, HL: 1024, LE: 336 };
async function separateDemucs(L, R, run, progress, keep) {
  keep = keep || [0, 1, 2]; // drums, bass, other
  var N = DM.N, NF = DM.NF, HL = DM.HL, LE = DM.LE, n = L.length, fft = makeFFT(NF);
  var win = new Float64Array(NF); for (var i = 0; i < NF; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NF);
  var tri = new Float32Array(N), h = N >> 1; for (i = 0; i < N; i++) tri[i] = (i < h ? i + 1 : N - i) / h;
  var out = keep.map(function () { return [new Float32Array(n), new Float32Array(n)]; }), wsum = new Float32Array(n);
  var reflect = function (a, l, r) { var m = a.length, o = new Float64Array(m + l + r); for (var j = 0; j < o.length; j++) { var k = j - l; while (k < 0 || k >= m) { if (k < 0) k = -k; if (k >= m) k = 2 * (m - 1) - k; } o[j] = a[k]; } return o; };
  var re = new Float64Array(NF), im = new Float64Array(NF), sc = 1 / Math.sqrt(NF);
  var stride = Math.floor(0.75 * N), starts = []; for (var s0 = 0; s0 < n; s0 += stride) { starts.push(s0); if (s0 + N >= n) break; }
  var frames = LE + 4, wss = new Float64Array(NF + HL * (frames - 1));
  for (var f = 0; f < frames; f++) for (i = 0; i < NF; i++) wss[f * HL + i] += win[i] * win[i];
  for (var si = 0; si < starts.length; si++) {
    var st = starts[si], len = Math.min(N, n - st), wave = new Float32Array(2 * N), X = new Float32Array(4 * 2048 * LE);
    for (var c = 0; c < 2; c++) {
      var src = c ? R : L, seg = new Float64Array(N);
      for (i = 0; i < len; i++) { seg[i] = src[st + i]; wave[c * N + i] = src[st + i]; }
      var padR = 1536 + LE * HL - N, xp = reflect(reflect(seg, 1536, padR), NF / 2, NF / 2);
      for (f = 0; f < LE; f++) {
        var o0 = (f + 2) * HL;
        for (i = 0; i < NF; i++) { re[i] = xp[o0 + i] * win[i]; im[i] = 0; }
        fft(re, im);
        for (var b = 0; b < 2048; b++) { X[((c * 2) * 2048 + b) * LE + f] = re[b] * sc; X[((c * 2 + 1) * 2048 + b) * LE + f] = im[b] * sc; }
      }
    }
    var y = await run(wave, X), spec = y.spec, tw = y.wave;
    for (var ki = 0; ki < keep.length; ki++) {
      var sIdx = keep[ki];
      for (c = 0; c < 2; c++) {
        var acc = new Float64Array(NF + HL * (frames - 1));
        for (f = 0; f < frames; f++) {
          var ff = f - 2; re.fill(0); im.fill(0);
          if (ff >= 0 && ff < LE) for (b = 0; b < 2048; b++) {
            var base = ((sIdx * 4 + c * 2) * 2048 + b) * LE + ff;
            var r0 = spec[base], i0 = spec[base + 2048 * LE];
            re[b] = r0; im[b] = -i0; if (b > 0) { re[NF - b] = r0; im[NF - b] = i0; } // conjugate trick for the inverse
          }
          fft(re, im);
          for (i = 0; i < NF; i++) acc[f * HL + i] += re[i] / NF * Math.sqrt(NF) * win[i];
        }
        var dst = out[ki][c], tbase = (sIdx * 2 + c) * N;
        for (i = 0; i < len; i++) {
          var p = NF / 2 + 1536 + i, v = acc[p] / Math.max(wss[p], 1e-10) + tw[tbase + i];
          dst[st + i] += v * tri[i];
        }
      }
    }
    for (i = 0; i < len; i++) wsum[st + i] += tri[i];
    progress((si + 1) / starts.length);
  }
  out.forEach(function (o) { for (var c2 = 0; c2 < 2; c2++) for (var j = 0; j < n; j++) o[c2][j] /= wsum[j] || 1; });
  return out;
}

function beatFeatures(L, R, mel) { // 44.1 kHz stereo in; log-mel frames out (Float32Array, frames x 128)
  // to mono at 22.05 kHz: average the channels, low-pass (windowed sinc) and keep every other sample
  var n44 = L.length, taps = 63, hfir = new Float64Array(taps), c, k, i;
  for (k = 0; k < taps; k++) { var m = k - (taps - 1) / 2, x = m === 0 ? 0.5 : Math.sin(Math.PI * 0.5 * m) / (Math.PI * m); hfir[k] = x * (0.54 - 0.46 * Math.cos(2 * Math.PI * k / (taps - 1))); }
  var sum = 0; for (k = 0; k < taps; k++) sum += hfir[k]; for (k = 0; k < taps; k++) hfir[k] /= sum;
  var n = Math.floor(n44 / 2), x22 = new Float32Array(n), half = (taps - 1) / 2;
  for (i = 0; i < n; i++) { var acc = 0, s = 2 * i; for (k = 0; k < taps; k++) { var j = s + k - half; if (j >= 0 && j < n44) acc += hfir[k] * 0.5 * (L[j] + R[j]); } x22[i] = acc; }
  var N = 1024, H = 441, NB = 513, fft = makeFFT(N), win = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N);
  for (k = 0; k < N; k++) win[k] = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / N);
  var frames = 1 + Math.floor(n / H), out = new Float32Array(frames * 128), mag = new Float64Array(NB), sq = Math.sqrt(N);
  var lo = new Int32Array(128), hi = new Int32Array(128); // each mel band only covers a few FFT bins
  for (c = 0; c < 128; c++) { lo[c] = NB; hi[c] = -1; for (k = 0; k < NB; k++) if (mel[k * 128 + c] !== 0) { if (k < lo[c]) lo[c] = k; hi[c] = k; } }
  for (var f = 0; f < frames; f++) {
    for (k = 0; k < N; k++) { var t = f * H - N / 2 + k; if (t < 0) t = -t; else if (t >= n) t = 2 * (n - 1) - t; re[k] = (t >= 0 && t < n ? x22[t] : 0) * win[k]; im[k] = 0; }
    fft(re, im);
    for (k = 0; k < NB; k++) mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / sq;
    for (c = 0; c < 128; c++) { var v = 0; for (k = lo[c]; k <= hi[c]; k++) v += mag[k] * mel[k * 128 + c]; out[f * 128 + c] = Math.log1p(1000 * v); }
  }
  return { F: out, frames: frames };
}
async function beatTrack(L, R, mel, runBeat) {
  var ft = beatFeatures(L, R, mel), T = ft.frames, C = 1500, border = 6, B = new Float32Array(T).fill(-1e9), D = new Float32Array(T).fill(-1e9);
  for (var s = 0; s < T; s += C - 2 * border) {
    var len = Math.min(C, T - s), w = new Float32Array(C * 128); w.set(ft.F.subarray(s * 128, (s + len) * 128));
    var y = await runBeat(w), a = s === 0 ? 0 : border;
    for (var i = a; i < len; i++) { B[s + i] = y.beat[i]; D[s + i] = y.downbeat[i]; }
    if (s + len >= T) break;
  }
  var peaks = function (l) { var o = []; for (var i = 0; i < l.length; i++) { if (l[i] <= 0) continue; var ok = true; for (var j = Math.max(0, i - 3); j <= Math.min(l.length - 1, i + 3); j++) if (l[j] > l[i]) { ok = false; break; } if (ok && (!o.length || i - o[o.length - 1] > 1)) o.push(i); } return o.map(function (f) { return +(f * 0.02).toFixed(2); }); };
  return { beats: peaks(B), downbeats: peaks(D) };
}

/* ---------- the singer's pitch, from the separated vocals (YIN, de Cheveigne & Kawahara 2002) ----------
   On test songs this matched a 360 MB pitch model once quiet parts are left out. 100 frames a second. */
/* Duets: describe each sung line by its pitch (median, in semitones) and its voice colour (average MFCCs),
   then split the lines into two groups. Pitch separates a man and a woman well; colour helps with two voices of similar range. */
function voiceFeatures(x44, segs) {
  var pt = pitchTrack(x44), f0 = pt.f0, hop = pt.hop, SR = 44100, N = 2048, HOPM = 1024, fft = makeFFT(N), NM = 30, NC = 14;
  var win = new Float64Array(N); for (var i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  var mel = function (f) { return 2595 * Math.log10(1 + f / 700); }, imel = function (m) { return 700 * (Math.pow(10, m / 2595) - 1); };
  var lo = mel(60), hi = mel(8000), edges = []; for (i = 0; i < NM + 2; i++) edges.push(imel(lo + (hi - lo) * i / (NM + 1)) * N / SR);
  var re = new Float64Array(N), im = new Float64Array(N), bands = new Float64Array(NM);
  return segs.map(function (sg) {
    var a = Math.max(0, Math.floor(sg[0] / hop)), b = Math.min(f0.length, Math.ceil(sg[1] / hop)), ps = [];
    for (var f = a; f < b; f++) if (f0[f] > 0) ps.push(12 * Math.log2(f0[f] / 440) + 69);
    ps.sort(function (p, q) { return p - q; });
    var frames = [], s0 = Math.floor(sg[0] * SR), s1 = Math.min(x44.length - N, Math.floor(sg[1] * SR));
    for (var s = s0; s < s1; s += HOPM) {
      var e = 0; for (i = 0; i < N; i++) { re[i] = x44[s + i] * win[i]; im[i] = 0; e += re[i] * re[i]; }
      fft(re, im); bands.fill(0);
      for (var m = 0; m < NM; m++) for (var k = Math.ceil(edges[m]); k < edges[m + 2] && k < N / 2; k++) {
        var w = k < edges[m + 1] ? (k - edges[m]) / (edges[m + 1] - edges[m]) : (edges[m + 2] - k) / (edges[m + 2] - edges[m + 1]);
        if (w > 0) bands[m] += w * (re[k] * re[k] + im[k] * im[k]);
      }
      var c = []; for (var q = 1; q < NC; q++) { var acc = 0; for (m = 0; m < NM; m++) acc += Math.log(bands[m] + 1e-10) * Math.cos(Math.PI * q * (m + 0.5) / NM); c.push(acc); }
      frames.push({ e: e, c: c });
    }
    var es = frames.map(function (x) { return x.e; }).sort(function (p, q) { return p - q; }), gate = es[Math.floor(es.length * 0.45)] || 0, mc = null, n = 0;
    frames.forEach(function (x) { if (x.e < gate || x.e <= 0) return; if (!mc) mc = x.c.map(function () { return 0; }); x.c.forEach(function (v, j) { mc[j] += v; }); n++; });
    return { p: ps.length >= 5 ? ps[ps.length >> 1] : null, m: mc ? mc.map(function (v) { return v / n; }) : null };
  });
}
// two groups by k-means on pitch plus voice colour (each standardised, pitch weighted like all colour values together)
function guessSingers(feats, seeds) { // seeds: lines the user already marked (0 or 1), kept as they are and used as examples
  var ok = []; feats.forEach(function (f, i) { if (f && f.p != null && f.m) ok.push(i); });
  if (ok.length < 4) return null;
  var X = ok.map(function (i) { return [feats[i].p].concat(feats[i].m); }), D = X[0].length;
  for (var d = 0; d < D; d++) {
    var mu = 0, sd = 0; X.forEach(function (r) { mu += r[d]; }); mu /= X.length; X.forEach(function (r) { sd += (r[d] - mu) * (r[d] - mu); }); sd = Math.sqrt(sd / X.length) || 1;
    X.forEach(function (r) { r[d] = (r[d] - mu) / sd * (d === 0 ? 2 : 1); });
  }
  var sd2 = ok.map(function (i) { return seeds && (seeds[i] === 0 || seeds[i] === 1) ? seeds[i] : null; });
  var lo = 0, hi = 0; X.forEach(function (r, i) { if (r[0] < X[lo][0]) lo = i; if (r[0] > X[hi][0]) hi = i; });
  var c = [X[lo].slice(), X[hi].slice()], lab = new Array(X.length).fill(0), seeded = [0, 1].every(function (g) { return sd2.indexOf(g) >= 0; });
  if (seeded) for (var g0 = 0; g0 < 2; g0++) { var s0 = new Array(D).fill(0), n0 = 0; X.forEach(function (r, i) { if (sd2[i] === g0) { n0++; r.forEach(function (v, j) { s0[j] += v; }); } }); c[g0] = s0.map(function (v) { return v / n0; }); }
  for (var it = 0; it < 60; it++) {
    lab = X.map(function (r, i) { if (seeded && sd2[i] != null) return sd2[i]; var d0 = 0, d1 = 0; for (var j = 0; j < D; j++) { d0 += (r[j] - c[0][j]) * (r[j] - c[0][j]); d1 += (r[j] - c[1][j]) * (r[j] - c[1][j]); } return d1 < d0 ? 1 : 0; });
    for (var g = 0; g < 2; g++) { var cnt = 0, s = new Array(D).fill(0); X.forEach(function (r, i) { if (lab[i] === g) { cnt++; r.forEach(function (v, j) { s[j] += v; }); } }); if (cnt) c[g] = s.map(function (v) { return v / cnt; }); }
  }
  // how far apart the groups are, in raw semitones, and how clearly the lines split
  var pm = [[], []]; ok.forEach(function (i, k) { pm[lab[k]].push(feats[i].p); });
  var med = function (a) { a = a.slice().sort(function (p, q) { return p - q; }); return a.length ? a[a.length >> 1] : 0; };
  var gap = Math.abs(med(pm[0]) - med(pm[1])), small = Math.min(pm[0].length, pm[1].length);
  var who = feats.map(function () { return null; }); ok.forEach(function (i, k) { who[i] = lab[k]; });
  var agree = 0, dis = 0; ok.forEach(function (i, k) { if (sd2[k] != null) { if (lab[k] === sd2[k]) agree++; else dis++; } });
  var first = who.find(function (w) { return w != null; });
  if (!seeded && (agree + dis ? dis > agree : first === 1)) who = who.map(function (w) { return w == null ? null : 1 - w; }); // singer 1 sings first
  ok.forEach(function (i, k) { if (sd2[k] != null) who[i] = sd2[k]; });
  return { who: who, gap: gap, small: small, n: ok.length };
}

// Duets with voice fingerprints from a speaker-recognition model: much better for two voices of similar range.
function guessSingersPrints(prints, seeds) {
  var ok = []; prints.forEach(function (v, i) { if (v) ok.push(i); });
  if (ok.length < 4) return null;
  var X = ok.map(function (i) { var v = prints[i], s = 0; v.forEach(function (q) { s += q * q; }); s = Math.sqrt(s) || 1; return v.map(function (q) { return q / s; }); });
  var D = X[0].length, n = X.length, dist = function (a, b) { var s = 0; for (var j = 0; j < D; j++) s += (a[j] - b[j]) * (a[j] - b[j]); return s; };
  var mean = function (rows) { var m = new Array(D).fill(0); rows.forEach(function (r) { for (var j = 0; j < D; j++) m[j] += r[j] / rows.length; }); return m; };
  var sd = ok.map(function (i) { return seeds && (seeds[i] === 0 || seeds[i] === 1) ? seeds[i] : null; });
  var both = sd.indexOf(0) >= 0 && sd.indexOf(1) >= 0, c;
  if (both) c = [0, 1].map(function (g) { return mean(X.filter(function (_, k) { return sd[k] === g; })); });
  else { var bi = 0, bj = 1, bd = -1; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) { var d = dist(X[i], X[j]); if (d > bd) { bd = d; bi = i; bj = j; } } c = [X[bi].slice(), X[bj].slice()]; }
  var lab = [];
  for (var it = 0; it < 60; it++) {
    lab = X.map(function (r, k) { return both && sd[k] != null ? sd[k] : dist(r, c[1]) < dist(r, c[0]) ? 1 : 0; });
    for (var g = 0; g < 2; g++) { var R = X.filter(function (_, k) { return lab[k] === g; }); if (R.length) c[g] = mean(R); }
  }
  var who = prints.map(function () { return null; }); ok.forEach(function (i, k) { who[i] = lab[k]; });
  var agree = 0, dis = 0; ok.forEach(function (i, k) { if (sd[k] != null) { if (lab[k] === sd[k]) agree++; else dis++; } });
  var first = who.find(function (w) { return w != null; });
  if (!both && (agree + dis ? dis > agree : first === 1)) who = who.map(function (w) { return w == null ? null : 1 - w; });
  ok.forEach(function (i, k) { if (sd[k] != null) who[i] = sd[k]; });
  return { who: who, n: ok.length };
}

function pitchTrack(x44) {
  // to 11.025 kHz: low-pass (windowed sinc) and keep every 4th sample; voices stay well below 1 kHz
  var taps = 63, h = new Float64Array(taps), k, i, sum = 0, half = (taps - 1) / 2;
  for (k = 0; k < taps; k++) { var m = k - half, x = m === 0 ? 0.25 : Math.sin(Math.PI * 0.25 * m) / (Math.PI * m); h[k] = x * (0.54 - 0.46 * Math.cos(2 * Math.PI * k / (taps - 1))); sum += h[k]; }
  for (k = 0; k < taps; k++) h[k] /= sum;
  var n = Math.floor(x44.length / 4), y = new Float32Array(n);
  for (i = 0; i < n; i++) { var acc = 0, c = 4 * i; for (k = 0; k < taps; k++) { var j = c + k - half; if (j >= 0 && j < x44.length) acc += h[k] * x44[j]; } y[i] = acc; }
  var SR = 11025, W = 512, HOP = 110.25, tmin = Math.floor(SR / 1000), tmax = Math.ceil(SR / 70), frames = Math.floor((n - W - tmax) / HOP);
  var f0 = new Float32Array(Math.max(0, frames)), db = new Float32Array(Math.max(0, frames)), d = new Float64Array(tmax + 2), cm = new Float64Array(tmax + 2);
  for (var f = 0; f < frames; f++) {
    var s = Math.round(f * HOP), e = 0;
    for (i = 0; i < W; i++) e += y[s + i] * y[s + i];
    db[f] = 10 * Math.log10(e / W + 1e-12);
    for (var tau = 1; tau <= tmax; tau++) { var dd = 0; for (i = 0; i < W; i++) { var df = y[s + i] - y[s + i + tau]; dd += df * df; } d[tau] = dd; }
    var run = 0; cm[0] = 1;
    for (tau = 1; tau <= tmax; tau++) { run += d[tau]; cm[tau] = run > 0 ? d[tau] * tau / run : 1; }
    var best = -1, lo = 1e9, lt = -1;
    for (tau = tmin; tau < tmax; tau++) { if (cm[tau] < lo) { lo = cm[tau]; lt = tau; } if (cm[tau] < 0.15) { while (tau + 1 < tmax && cm[tau + 1] < cm[tau]) tau++; best = tau; break; } }
    if (best < 0 && lo < 0.35) best = lt; // no clear dip: take the deepest one if it is still fairly clear
    if (best < 0 || best < 1) { f0[f] = 0; continue; }
    var a = cm[best - 1], b = cm[best], c2 = cm[best + 1], den = a - 2 * b + c2, sh = den !== 0 ? 0.5 * (a - c2) / den : 0;
    f0[f] = SR / (best + sh);
  }
  // leave out the quiet frames (no singing, just bleed from the instruments), then smooth out single-frame jumps
  var sorted = Array.prototype.slice.call(db).sort(function (p, q) { return p - q; }), gate = sorted[Math.floor(sorted.length * 0.45)] || -200;
  var out = new Float32Array(frames);
  for (f = 0; f < frames; f++) {
    if (db[f] <= gate) { out[f] = 0; continue; }
    var win = []; for (k = -2; k <= 2; k++) { var v = f0[f + k]; if (v > 0 && db[f + k] > gate) win.push(v); }
    win.sort(function (p, q) { return p - q; }); out[f] = win.length >= 3 ? win[win.length >> 1] : 0;
  }
  var lead = Math.round(W / 2 / HOP), cen = new Float32Array(frames + lead); cen.set(out, lead); // times are frame centres
  return { f0: cen, hop: HOP / SR };
}

var MODEL_URLS = { vocals: '/_blob/c0c7992d87d8599ee87a0127c1bddaac', accompaniment: '/_blob/8b2733347f5b1e740c0a37020c6574d7' };
var MODEL_BYTES = 18236842 + 18241169;
async function unzipFirst(u8) { // the model ships as a one-file .zip; read its single entry
  var v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (v.getUint32(0, true) !== 0x04034b50) throw new Error('Model archive is damaged');
  var method = v.getUint16(8, true), csize = v.getUint32(18, true), start = 30 + v.getUint16(26, true) + v.getUint16(28, true);
  var data = u8.subarray(start, start + csize);
  if (method === 0) return data;
  var ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(ds).arrayBuffer());
}

if (typeof module !== 'undefined') module.exports = { pitchTrack: pitchTrack, beatTrack: beatTrack, separate: separate, separateMdx: separateMdx, makeAnyFFT: makeAnyFFT, makeFFT: makeFFT, separateDemucs: separateDemucs, voiceFeatures: voiceFeatures, guessSingers: guessSingers, guessSingersPrints: guessSingersPrints };

if (typeof self !== 'undefined' && typeof importScripts === 'function') {
  var sessions = null;
  // models are kept in the browser's storage, so they download once (and can be fetched ahead of time)
  async function modelCache() { try { return typeof caches !== 'undefined' ? await caches.open('km-models') : null; } catch (e) { return null; } }
  async function fetchWithProgress(url, onBytes) {
    var C = /^https?:/.test(url) ? await modelCache() : null;
    if (C) { try { var hit = await C.match(url); if (hit) { var b = new Uint8Array(await hit.arrayBuffer()); onBytes(b.length); return b; } } catch (e) {} }
    var r = await fetch(url);
    if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')');
    var reader = r.body.getReader(), parts = [], got = 0;
    for (;;) { var s = await reader.read(); if (s.done) break; parts.push(s.value); got += s.value.length; onBytes(s.value.length); }
    var all = new Uint8Array(got), p = 0; parts.forEach(function (u) { all.set(u, p); p += u.length; });
    if (C) C.put(url, new Response(all.slice(0), { headers: { 'content-length': String(got) } })).catch(function () {});
    return all;
  }
  async function init(base, pack) {
    if (sessions) return;
    var online = self.KM_ONLINE; // online edition: everything comes from public CDNs
    if (typeof ort === 'undefined') { // (after a failed graphics-card attempt the runtime is already here and also runs on the processor)
      importScripts('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.wasm.min.js');
      ort.env.wasm.wasmPaths = online ? 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/' : { mjs: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs', wasm: base + 'ort/ort-wasm-simd-threaded.wasm' };
      if (pack && pack.wasm) ort.env.wasm.wasmBinary = pack.wasm; // handed over by the page, so this worker needs no downloads of its own
    }
    ort.env.wasm.numThreads = 1;
    var total = online ? 2 * 19681024 : MODEL_BYTES, got = 0;
    var tick = function (nb) { got += nb; self.postMessage({ type: 'load', p: Math.min(1, got / total) }); };
    var names = ['vocals', 'accompaniment'], bufs = [];
    for (var i = 0; i < 2; i++) bufs.push(pack && pack[names[i]] ? pack[names[i]] : online
      ? await fetchWithProgress((self.KM_HF || 'https://huggingface.co/') + 'csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/main/' + names[i] + '.fp16.onnx', tick)
      : await unzipFirst(await fetchWithProgress(new URL(MODEL_URLS[names[i]], base).href, tick)));
    sessions = {};
    for (i = 0; i < 2; i++) sessions[names[i]] = await ort.InferenceSession.create(bufs[i], { executionProviders: ['wasm'] });
    self.postMessage({ type: 'load', p: 1 });
  }
  async function run(name, X) {
    var t = new ort.Tensor('float32', X, [2, 1, T, F]);
    var y = await sessions[name].run({ x: t });
    return y.y.data;
  }
  // the better model, on the graphics card only (on the processor it would take far too long)
  // gpu: model and runtime handed over by the page (hosted version, which can only load its own files)
  var ORT_GPU = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0-dev.20250409-89f8206ba4/dist/';
  function loadGpuOrt(gpu) {
    if (typeof ort !== 'undefined') return;
    if (gpu) { importScripts(ORT_GPU + 'ort.webgpu.min.js'); ort.env.wasm.wasmPaths = ORT_GPU; ort.env.wasm.wasmBinary = gpu.jsep; }
    else { importScripts('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.webgpu.min.js'); ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/'; }
  }
  var mdxSession = null;
  async function initMdx(gpu) {
    if (mdxSession) return;
    loadGpuOrt(gpu);
    var buf = gpu ? gpu.model : await fetchWithProgress((self.KM_HF || 'https://huggingface.co/') + 'Acapellas/Kim_Vocal_2.onnx/resolve/main/Kim_Vocal_2.onnx',
      (function () { var got = 0; return function (nb) { got += nb; self.postMessage({ type: 'load', p: Math.min(1, got / 66759214), mb: 67 }); }; })());
    mdxSession = await ort.InferenceSession.create(buf, { executionProviders: ['webgpu'] });
  }
  async function runMdx(X) {
    var y = await mdxSession.run({ input: new ort.Tensor('float32', X, [1, 4, MX.F, MX.T]) });
    var o = y.output.data; if (!(isFinite(o[0]) && isFinite(o[o.length - 1]))) throw new Error('no usable result');
    return o;
  }
  // beats: a small model (10 MB), fine on the processor
  var beatSession = null, melBank = null;
  async function initBeat(base, pack) {
    if (beatSession) return;
    if (typeof ort === 'undefined') importScripts('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.wasm.min.js');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = self.KM_ONLINE ? 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/' : { mjs: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs', wasm: base + 'ort/ort-wasm-simd-threaded.wasm' };
    if (pack && pack.wasm) ort.env.wasm.wasmBinary = pack.wasm;
    var hf = self.KM_HF || 'https://huggingface.co/', none = function () {};
    var model = pack && pack.beatModel ? pack.beatModel : await fetchWithProgress(hf + 'jenila-ai/beat-this-small0-onnx/resolve/main/beat_this_small0.onnx', none);
    var mel = pack && pack.beatMel ? pack.beatMel : await fetchWithProgress(hf + 'musetric/beat-this-onnx/resolve/main/mel-filterbank.bin', none);
    melBank = new Float32Array(mel.buffer.slice(mel.byteOffset, mel.byteOffset + mel.byteLength));
    beatSession = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  }
  async function runBeat(w) {
    var y = await beatSession.run({ input_spectrogram: new ort.Tensor('float32', w, [1, 1500, 128]) });
    return { beat: y.beat.data, downbeat: y.downbeat.data };
  }
  // instruments: Demucs v4 (Meta, MIT), community ONNX conversion; graphics card only
  var dmSession = null;
  async function initDemucs(gpu) {
    if (dmSession) return;
    loadGpuOrt(gpu);
    var buf = gpu ? gpu.model : await fetchWithProgress((self.KM_HF || 'https://huggingface.co/') + 'timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx',
      (function () { var got = 0; return function (nb) { got += nb; self.postMessage({ type: 'load', p: Math.min(1, got / 180534758), mb: 181 }); }; })());
    dmSession = await ort.InferenceSession.create(buf, { executionProviders: ['webgpu'] });
  }
  async function runDemucs(w, X) {
    var y = await dmSession.run({ input: new ort.Tensor('float32', w, [1, 2, DM.N]), x: new ort.Tensor('float32', X, [1, 4, 2048, DM.LE]) });
    var sp = y.output.data, wv = y.add_67.data;
    if (!(isFinite(sp[0]) && isFinite(wv[wv.length - 1]))) throw new Error('no usable result');
    return { spec: sp, wave: wv };
  }
  var packWait = null;
  self.onmessage = async function (e) {
    var d = e.data;
    if (d.type === 'pack') { if (packWait) { packWait(d.pack); packWait = null; } return; }
    if (d.type === 'demucs') {
      try {
        if (!self.KM_ONLINE && !d.gpu) throw new Error('the model files are missing');
        await initDemucs(d.gpu);
        self.postMessage({ type: 'progress', p: 0 });
        var st = await separateDemucs(d.L, d.R, runDemucs, function (p) { self.postMessage({ type: 'progress', p: p }); });
        var tr = []; st.forEach(function (s) { tr.push(s[0].buffer, s[1].buffer); });
        self.postMessage({ type: 'demucs', stems: st }, tr);
      } catch (err) { self.postMessage({ type: 'error', text: String(err && err.message || err) }); }
      return;
    }
    if (d.type === 'voices') { var gp = d.prints ? guessSingersPrints(d.prints, d.seeds) : null; if (!gp) { var vf = voiceFeatures(d.x, d.segs); gp = guessSingers(vf, d.seeds); } self.postMessage({ type: 'voices', guess: gp, prints: !!(d.prints && gp) }); return; }
    if (d.type === 'pitch') { var pr = pitchTrack(d.x); self.postMessage({ type: 'pitch', f0: pr.f0, hop: pr.hop }, [pr.f0.buffer]); return; }
    if (d.type === 'beats') {
      try { await initBeat(d.base, d.pack); self.postMessage(Object.assign({ type: 'beats' }, await beatTrack(d.L, d.R, melBank, runBeat))); }
      catch (err) { self.postMessage({ type: 'error', text: String(err && err.message || err) }); }
      return;
    }
    try {
      var prog = function (p) { self.postMessage({ type: 'progress', p: p }); }, r = null;
      if (d.mdx && (self.KM_ONLINE || d.gpu)) {
        try { await initMdx(d.gpu); self.postMessage({ type: 'stage', text: 'Separating', model: 'mdx' }); r = await separateMdx(d.L, d.R, runMdx, prog); }
        catch (err) { r = null; self.postMessage({ type: 'stage', text: 'fallback', why: String(err && err.message || err) }); }
      }
      if (!r) {
        var pk = d.pack;
        if (!pk && !self.KM_ONLINE) pk = await new Promise(function (ok) { packWait = ok; self.postMessage({ type: 'needpack' }); }); // only now fetch the processor model
        await init(d.base, pk);
        self.postMessage({ type: 'stage', text: 'Separating', model: 'spleeter' });
        r = await separate(d.L, d.R, run, prog);
      }
      self.postMessage({ type: 'done', acc: r.acc, voc: r.voc }, [r.acc[0].buffer, r.acc[1].buffer, r.voc[0].buffer, r.voc[1].buffer]);
    } catch (err) {
      self.postMessage({ type: 'error', text: String(err && err.message || err) });
    }
  };
}
