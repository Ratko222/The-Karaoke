/* Speech recognition on the separated vocal track, for lyric timing.
   Whisper base or small (OpenAI, MIT) as ONNX, run with Transformers.js (Apache-2.0) in this worker.
   Returns every recognised word with its start and end time. */
const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
// Two sizes: "base" (default, ~50 MB) and "small" (Accurate mode, ~250 MB, slower and more precise).
const MODELS = { base: 'onnx-community/whisper-base_timestamped', small: 'onnx-community/whisper-small_timestamped', turbo: 'onnx-community/whisper-large-v3-turbo_timestamped' };
const SIZE_MB = { base: 80, small: 250, turbo: 560 }; // downloads for the graphics-card versions differ a little; close enough for the progress text
// In the hosted version the files are stored as zip parts; each list is joined in order.
const ASSETS = {
  base: { cfg: ['/_blob/c132f9e5a1e8f6c53586f2f8eb0c5985'], enc: ['/_blob/ee851294c5c9050cd49d21ec604ca575'], dec: ['/_blob/e8825574e8ff19b4f56fe007bbd3a280', '/_blob/e5d0b735c6a860e361afadd04313ac62'], bytes: 50126713 },
  small: { cfg: ['/_blob/8cbe9cb304bd526d6889ad72b380622a'], enc: ['/_blob/17aa778a79a3af2c3b49d73122bf5cf7', '/_blob/90d0713b896427012c9882afdd8268f4', '/_blob/128d6fe87c1b67339f87c257652270ea'], dec: ['/_blob/29e5b3b8eef762e80f8c105201e341f2', '/_blob/3a189cc3b6345884494a0294816af932', '/_blob/9b6cfd1c17e2a5c3b9ad0e1f004d2e70', '/_blob/ec861259ba83ad6369d44f7eb2f2638c', '/_blob/14024d2a77eec208d42bd34976389e92'], bytes: 159872671 }
};
const ENC = 'onnx/encoder_model_quantized.onnx', DEC = 'onnx/decoder_model_merged_quantized.onnx';

let asr = null, asrModel = null, T = null, device = 'cpu', gpuBroken = false, gpuChecked;
// is there a graphics card the browser lets us use (WebGPU)? KM_NOGPU turns it off for testing
async function gpuInfo() {
  if (gpuBroken || self.KM_NOGPU) return null;
  if (gpuChecked !== undefined) return gpuChecked;
  try { const a = typeof navigator !== 'undefined' && navigator.gpu ? await navigator.gpu.requestAdapter() : null; gpuChecked = a ? { f16: a.features.has('shader-f16') } : null; }
  catch (e) { gpuChecked = null; }
  return gpuChecked;
}
// errors that mean the graphics card is gone or unusable (it can vanish mid-session, e.g. after a driver reset)
const GPU_ERR = /webgpu|gpu adapter|no available backend|device (was )?lost/i;
const filesBy = {};
const post = (m, tr) => self.postMessage(m, tr || []);

async function unzipAll(u8) {
  const out = {}, v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let p = 0;
  while (p + 30 <= u8.length && v.getUint32(p, true) === 0x04034b50) {
    const method = v.getUint16(p + 8, true), csize = v.getUint32(p + 18, true), nl = v.getUint16(p + 26, true), xl = v.getUint16(p + 28, true);
    const name = new TextDecoder().decode(u8.subarray(p + 30, p + 30 + nl)), start = p + 30 + nl + xl, data = u8.subarray(start, start + csize);
    out[name] = method === 0 ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    p = start + csize;
  }
  return out;
}
const join = (arrs) => { let n = 0; for (const x of arrs) n += x.length; const o = new Uint8Array(n); let k = 0; for (const x of arrs) { o.set(x, k); k += x.length; } return o; };

async function fetchAll(base, model) {
  const spec = ASSETS[model];
  let got = 0;
  const one = async (url) => {
    const r = await fetch(new URL(url, base));
    if (!r.ok) throw new Error('Could not download the speech model (' + r.status + ')');
    const rd = r.body.getReader(), parts = [];
    for (;;) { const s = await rd.read(); if (s.done) break; parts.push(s.value); got += s.value.length; post({ type: 'load', p: Math.min(1, got / spec.bytes), mb: Math.round(spec.bytes / 1e6) }); }
    return unzipAll(join(parts));
  };
  const all = async (list) => { const out = []; for (const u of list) { const z = await one(u); out.push(Object.values(z)[0]); } return join(out); };
  const cfg = await one(spec.cfg[0]);
  const files = Object.assign({}, cfg);
  files[ENC] = await all(spec.enc);
  files[DEC] = await all(spec.dec);
  return files;
}

// the letter-level aligner (wav2vec2, English letters): places every word precisely once the line is known
const CTC_ID = 'Xenova/wav2vec2-base-960h';
const CTC_VOCAB = { "'": 27, '|': 4, A: 7, B: 24, C: 19, D: 14, E: 5, F: 20, G: 21, H: 11, I: 10, J: 29, K: 26, L: 15, M: 17, N: 9, O: 8, P: 23, Q: 30, R: 13, S: 12, T: 6, U: 16, V: 25, W: 18, X: 28, Y: 22, Z: 31 };
const SPK_ID = 'onnx-community/wespeaker-voxceleb-resnet34-LM'; // voice fingerprints (WeSpeaker ResNet34, CC BY 4.0)
const IDS = Object.assign({}, MODELS, { ctc: CTC_ID, spk: SPK_ID });
let envReady = false, ctcModel = null, ctcDevice = 'cpu';
async function setupEnv(base) {
  if (!T) T = await import(TJS + 'transformers.min.js');
  if (envReady) return;
  const env = T.env, online = self.KM_ONLINE; // online edition: models come straight from Hugging Face
  env.allowLocalModels = false;
  env.allowRemoteModels = true;
  env.useBrowserCache = !!online;
  env.backends.onnx.wasm.numThreads = 1;
  if (online) {
    if (self.KM_HF) env.remoteHost = self.KM_HF;
    env.backends.onnx.wasm.wasmPaths = TJS;
  } else {
    if (self.KM_WASM) env.backends.onnx.wasm.wasmBinary = self.KM_WASM;
    env.remoteHost = new URL('./hf/', base).href; // anything not in the bundle 404s on this site instead of leaving it
    env.useCustomCache = true;
    env.customCache = {
      match: async (key) => {
        const k = String(key && key.url ? key.url : key);
        for (const m in IDS) {
          const i = k.indexOf(IDS[m] + '/');
          if (i < 0) continue;
          const name = k.slice(i + IDS[m].length + 1).replace(/^resolve\/main\//, ''), f = filesBy[m] && filesBy[m][name];
          return f ? new Response(f, { headers: { 'content-length': String(f.length) } }) : undefined;
        }
        return undefined;
      },
      put: async () => {}
    };
    env.backends.onnx.wasm.wasmPaths = { mjs: TJS + 'ort-wasm-simd-threaded.jsep.mjs', wasm: new URL('ort/ort-wasm-simd-threaded.jsep.wasm', base).href };
  }
  envReady = true;
}

async function init(base, model) {
  model = MODELS[model] ? model : 'base';
  if (asr && (asrModel === model || (model === 'turbo' && asrModel === 'small' && device === 'cpu'))) return;
  if (asr) { try { await asr.dispose(); } catch (e) {} asr = null; }
  await setupEnv(base);
  if (self.KM_ONLINE) {
    const gpu = await gpuInfo();
    if (model === 'turbo' && !gpu) model = 'small'; // the large model is only practical on a graphics card
    const mb = SIZE_MB[model], progress_callback = (p) => { if (p.status === 'progress' && p.total) post({ type: 'load', p: p.loaded / p.total, mb }); };
    post({ type: 'stage', text: 'Downloading the speech model (about ' + mb + ' MB, first time only)…' });
    if (gpu) {
      // on the graphics card: half-precision where the card supports it, 4-bit weights otherwise
      const dtype = gpu.f16 ? { encoder_model: model === 'turbo' ? 'q4f16' : 'fp16', decoder_model_merged: 'q4f16' } : { encoder_model: model === 'turbo' ? 'q4' : 'fp32', decoder_model_merged: 'q4' };
      try { asr = await T.pipeline('automatic-speech-recognition', MODELS[model], { device: 'webgpu', dtype, progress_callback }); asrModel = model; device = 'gpu'; post({ type: 'device', device, model }); return; }
      catch (e) { gpuBroken = true; if (model === 'turbo') model = 'small'; post({ type: 'stage', text: 'The graphics card could not run the model, so it runs on the processor (slower)…' }); }
    }
    asr = await T.pipeline('automatic-speech-recognition', MODELS[model], { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, progress_callback });
    asrModel = model; device = 'cpu'; post({ type: 'device', device, model });
    return;
  }
  if (model === 'turbo') model = 'small'; // not stored with the hosted version
  if (!filesBy[model]) filesBy[model] = await fetchAll(base, model);
  post({ type: 'stage', text: 'Starting the speech model…' });
  asr = await T.pipeline('automatic-speech-recognition', MODELS[model], { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } });
  asrModel = model;
}

async function initCtc(base) {
  if (ctcModel) return;
  await setupEnv(base);
  const progress_callback = (p) => { if (p.status === 'progress' && p.total) post({ type: 'load', p: p.loaded / p.total, mb: 95 }); };
  if (!self.KM_ONLINE && !filesBy.ctc) throw new Error('the word aligner was not handed over');
  post({ type: 'stage', text: 'Loading the word aligner' + (self.KM_ONLINE ? ' (about 95 MB, first time only)' : '') + '…' });
  const gpu = self.KM_ONLINE ? await gpuInfo() : null;
  if (gpu) {
    try { ctcModel = await T.AutoModelForCTC.from_pretrained(CTC_ID, { device: 'webgpu', dtype: gpu.f16 ? 'fp16' : 'fp32', progress_callback }); ctcDevice = 'gpu'; return; }
    catch (e) { gpuBroken = true; }
  }
  ctcModel = await T.AutoModelForCTC.from_pretrained(CTC_ID, { device: 'wasm', dtype: 'q8', progress_callback }); ctcDevice = 'cpu';
}

let spkProc = null, spkModel = null;
async function initSpk(base) {
  if (spkModel) return;
  await setupEnv(base);
  if (!self.KM_ONLINE && !filesBy.spk) throw new Error('the voice model was not handed over');
  const progress_callback = (p) => { if (p.status === 'progress' && p.total) post({ type: 'load', p: p.loaded / p.total, mb: 7, what: 'voice' }); };
  spkProc = await T.AutoProcessor.from_pretrained(SPK_ID);
  spkModel = await T.AutoModel.from_pretrained(SPK_ID, { device: 'wasm', dtype: 'q8', progress_callback });
}
// one voice fingerprint (256 numbers) for each sung line; x is 16 kHz audio, segs are [start, end] in seconds
async function voicePrints(x, segs) {
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    post({ type: 'progress', phase: 'spk', p: i / segs.length });
    const a = Math.max(0, Math.floor(segs[i][0] * 16000)), b = Math.min(x.length, Math.floor(segs[i][1] * 16000));
    if (b - a < 8000) { out.push(null); continue; }
    const r = await spkModel(await spkProc(x.slice(a, b)));
    out.push(Array.from(r.last_hidden_state.data));
  }
  return out;
}

/* Letter probabilities for every 20 ms of the vocal track, in 30-second windows that overlap by a second. */
async function ctcEmissions(x) {
  const SR = 16000, W = 30 * SR, OV = SR, HOP = W - 2 * OV, Tn = Math.ceil(x.length / 320), V = 32;
  const E = new Float32Array(Tn * V);
  for (let pos = 0; pos < x.length; pos += HOP) {
    post({ type: 'progress', phase: 'ctc', p: pos / x.length });
    const a = Math.max(0, pos - OV), b = Math.min(x.length, a + W), seg = x.slice(a, b);
    let m = 0, v = 0; for (let i = 0; i < seg.length; i++) m += seg[i]; m /= seg.length;
    for (let i = 0; i < seg.length; i++) { seg[i] -= m; v += seg[i] * seg[i]; } v = Math.sqrt(v / seg.length + 1e-7);
    for (let i = 0; i < seg.length; i++) seg[i] /= v;
    const out = await ctcModel({ input_values: new T.Tensor('float32', seg, [1, seg.length]) });
    const lo = out.logits.data, nT = out.logits.dims[1], f0 = Math.floor(a / 320);
    if (!(lo.length && isFinite(lo[0]) && isFinite(lo[lo.length - 1]))) throw new Error('the word aligner gave no usable result');
    const k0 = pos > 0 ? Math.floor((pos - a) / 320) : 0, k1 = Math.min(nT, Math.floor((Math.min(x.length, pos + HOP) - a) / 320) + 1);
    for (let k = k0; k < k1 && f0 + k < Tn; k++) {
      let mx = -1e30; for (let c = 0; c < V; c++) if (lo[k * V + c] > mx) mx = lo[k * V + c];
      let sum = 0; for (let c = 0; c < V; c++) sum += Math.exp(lo[k * V + c] - mx);
      const ls = mx + Math.log(sum), o = (f0 + k) * V;
      for (let c = 0; c < V; c++) E[o + c] = lo[k * V + c] - ls;
    }
  }
  return { E, T: Tn, V };
}

/* split the vocal track into windows of up to ~15 s (short windows keep Whisper from looping), cutting in quiet spots, and skip windows with no singing */
function windows(x, sr, maxS) {
  const W = Math.round((maxS || 15) / 0.05), Wmin = Math.round(W * 0.6);
  const hop = Math.round(sr * 0.05), n = Math.floor(x.length / hop), db = new Float32Array(n);
  for (let f = 0; f < n; f++) { let s = 0; for (let i = f * hop; i < (f + 1) * hop; i++) s += x[i] * x[i]; db[f] = 10 * Math.log10(s / hop + 1e-10); }
  const sorted = Array.from(db).sort((a, b) => a - b), lo = sorted[Math.floor(n * 0.2)], hi = sorted[Math.floor(n * 0.98)], thr = lo + 0.35 * (hi - lo);
  const out = [];
  let p = 0;
  while (p < n) {
    let end = Math.min(n, p + W);
    if (end < n) { let best = Infinity, bi = end; for (let f = p + Wmin; f < p + W && f < n - 3; f++) { const v = db[f] + db[f + 1] + db[f + 2]; if (v < best) { best = v; bi = f + 1; } } end = bi; }
    let voiced = 0; for (let f = p; f < end; f++) if (db[f] > thr) voiced++;
    if (voiced * 0.05 >= 0.6) out.push([p * hop, end * hop]);
    p = end;
  }
  return out;
}

const LANG = { english: 'en', ukrainian: 'uk', russian: 'ru', croatian: 'hr', serbian: 'sr', bosnian: 'bs', polish: 'pl', german: 'de', french: 'fr', spanish: 'es', italian: 'it', portuguese: 'pt', dutch: 'nl' };

async function transcribe(x, language, win) {
  const sr = 16000, wins = windows(x, sr, win), words = [];
  for (let w = 0; w < wins.length; w++) {
    post({ type: 'progress', phase: 'listen', p: w / wins.length });
    const [a, b] = wins[w], off = a / sr;
    const opts = { return_timestamps: 'word', task: 'transcribe' };
    if (language) opts.language = language;
    const r = await asr(x.subarray(a, b), opts);
    const got = [];
    for (const c of r.chunks || []) {
      const ts = c.timestamp || [];
      if (ts[0] == null) continue;
      const w2 = c.text.trim();
      if (!w2 || /^[♪\[(]/.test(w2)) continue;
      got.push({ w: w2, t0: off + ts[0], t1: off + (ts[1] == null ? ts[0] + 0.3 : ts[1]) });
    }
    // Whisper sometimes loops on one phrase with collapsed timestamps; keep a word only if time moves on
    let run = 0;
    for (let i = 0; i < got.length; i++) { run = i && got[i].t0 - got[i - 1].t0 < 0.04 ? run + 1 : 0; if (run < 3) words.push(got[i]); }
  }
  return words;
}

/* Forced alignment: feed the real lyric text to Whisper's decoder for each window and read where each line's
   first token attends in the audio. No recognition errors, because the words are given. */
async function force(x, language, groups) {
  const sr = 16000, tok = asr.tokenizer, id = (s) => tok.model.tokens_to_ids.get(s);
  const lang = LANG[language] || 'en';
  const init = [id('<|startoftranscript|>'), id('<|' + lang + '|>'), id('<|transcribe|>'), id('<|notimestamps|>')];
  const out = [];
  for (let g = 0; g < groups.length; g++) {
    post({ type: 'progress', phase: 'force', p: g / groups.length });
    const { a, b, lines } = groups[g], chunk = x.subarray(a, b);
    const { input_features } = await asr.processor(chunk);
    const ids = [], starts = [], wordStarts = [];
    for (const t of lines) {
      starts.push(init.length + ids.length);
      const ws = [];
      for (const w of t.trim().split(/\s+/).filter(Boolean)) { ws.push(init.length + ids.length); ids.push(...tok.encode(' ' + w, { add_special_tokens: false })); }
      wordStarts.push(ws);
    }
    const seq = init.concat(ids).slice(0, 440);
    const res = await asr.model.generate({ inputs: input_features, decoder_input_ids: [seq], max_new_tokens: 1, return_token_timestamps: true, num_frames: Math.floor(chunk.length / 160) });
    const ts = res.token_timestamps.data;
    // the timestamp one position after a word's first token marks where it starts (DTW offset)
    const at = (s) => (s + 1 < ts.length && s < 440 ? Math.max(0, a / sr + ts[s + 1] - 0.15) : null);
    out.push(starts.map((s, li) => ({ t: at(s), words: wordStarts[li].map(at) })));
  }
  return out;
}

self.onmessage = async (e) => {
  const d = e.data;
  if (d.type === 'files') { filesBy[d.model] = Object.assign(filesBy[d.model] || {}, d.files); if (d.wasm) self.KM_WASM = d.wasm; post({ type: 'filesok' }); return; }
  try {
    self.KM_NOGPU = !!d.nogpu;
    if (d.type === 'spk') { await initSpk(d.base); post({ type: 'spk', prints: await voicePrints(d.audio, d.segs) }); return; }
    if (d.type === 'ctc') {
      await initCtc(d.base);
      let r;
      try { r = await ctcEmissions(d.audio); }
      catch (e) { if (ctcDevice !== 'gpu' && !GPU_ERR.test(String(e && e.message || e))) throw e; // the graphics card failed: run it again on the processor
        gpuBroken = true; self.KM_NOGPU = true; try { await ctcModel.dispose(); } catch (_) {} ctcModel = null; post({ type: 'stage', text: 'The graphics card could not run the word aligner, so it runs on the processor (slower)…' });
        await initCtc(d.base); r = await ctcEmissions(d.audio); }
      post({ type: 'ctc', E: r.E, T: r.T, V: r.V, vocab: CTC_VOCAB, device: ctcDevice }, [r.E.buffer]); return;
    }
    const run = async () => { await init(d.base, d.model); return d.type === 'force' ? { type: 'forced', results: await force(d.audio, d.language, d.groups) } : { type: 'done', words: await transcribe(d.audio, d.language, d.win) }; };
    let res;
    try { res = await run(); }
    catch (e) { if (device !== 'gpu' && !GPU_ERR.test(String(e && e.message || e))) throw e;
      gpuBroken = true; self.KM_NOGPU = true; try { await asr.dispose(); } catch (_) {} asr = null; post({ type: 'stage', text: 'The graphics card could not run the speech model, so it runs on the processor (slower)…' });
      res = await run(); }
    post(res);
  } catch (err) {
    post({ type: 'error', text: String(err && err.message || err) });
  }
};
