// ChordLane — score-style chord chart that follows Ableton Live's Arrangement playback.
// Max for Live / jsui.  See README.md.
// License: MIT
autowatch = 1;
inlets = 1;
outlets = 1;
var IS_WIN = (jsarguments.length > 1 && jsarguments[1] == "win");
var DATA_FILE = "chordlane-data.json";
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

var SONGS = [];      // [{name,bpm,start,locator,sections:[{name,rep,pass,beat0,bars,lens}]}]
var SECS = [];
var LINES = [];
var PER = 8;         // bars per line
var STATUS = "";     // message shown when no data could be loaded

// ---------- data loading ----------
function utf8decode(bytes) {
  var out = "", i = 0;
  while (i < bytes.length) {
    var c = bytes[i++] & 255;
    if (c < 128) out += String.fromCharCode(c);
    else if (c < 224) out += String.fromCharCode(((c & 31) << 6) | (bytes[i++] & 63));
    else if (c < 240) { var c2 = bytes[i++] & 63, c3 = bytes[i++] & 63; out += String.fromCharCode(((c & 15) << 12) | (c2 << 6) | c3); }
    else {
      var d2 = bytes[i++] & 63, d3 = bytes[i++] & 63, d4 = bytes[i++] & 63;
      var cp = (((c & 7) << 18) | (d2 << 12) | (d3 << 6) | d4) - 0x10000;
      out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 1023));
    }
  }
  return out;
}
var lastResolved = "";
function readText(path) {
  lastResolved = "";
  var f;
  try { f = new File(path, "read"); } catch (e) { return null; }
  if (!f || !f.isopen) return null;
  try { if (f.foldername && f.filename) lastResolved = String(f.foldername).replace(/\/$/, "") + "/" + f.filename; } catch (er) {}
  var bytes = [];
  while (f.position < f.eof) {
    var chunk = f.readbytes(Math.min(4096, f.eof - f.position));
    if (!chunk || !chunk.length) break;
    for (var i = 0; i < chunk.length; i++) bytes.push(chunk[i]);
  }
  f.close();
  return utf8decode(bytes);
}
function deviceFolder() {
  try {
    var p = patcher; while (p && p.parentpatcher) p = p.parentpatcher;
    var fp = p ? p.filepath : "";
    if (fp) return fp.substring(0, fp.lastIndexOf("/") + 1);
  } catch (e) {}
  return "";
}
var dataPath = "";
// the device view and the Chords window share the path found by whichever instance can resolve it
var SHARED = null; try { SHARED = new Global("chordlane_shared"); } catch (eg) { SHARED = null; }
function sharedPath() { try { return (SHARED && SHARED.dataPath) ? String(SHARED.dataPath) : ""; } catch (e) { return ""; } }
function loadData(path) {
  var txt = null, tried = [];
  var df = deviceFolder();
  var cands = path ? [path] : [df ? df + DATA_FILE : "", sharedPath(), DATA_FILE];
  for (var i = 0; i < cands.length && txt === null; i++) { if (!cands[i]) continue; tried.push(cands[i]); txt = readText(cands[i]); if (txt !== null) dataPath = (cands[i].indexOf("/") < 0 && lastResolved) ? lastResolved : cands[i]; }
  if (txt === null) { STATUS = "chordlane-data.json not found"; SONGS = []; rebuild(); return; }
  var d;
  try { d = JSON.parse(txt); } catch (e) { STATUS = "JSON error: " + e; SONGS = []; rebuild(); return; }
  STATUS = "";
  if (SHARED && dataPath && dataPath.indexOf("/") >= 0) { try { SHARED.dataPath = dataPath; } catch (es) {} }
  SONGS = [];
  var songs = d.songs || [];
  for (var si = 0; si < songs.length; si++) {
    var s = songs[si], secs = [], beat = 0, bar = 0;
    for (var xi = 0; xi < (s.sections || []).length; xi++) {
      var x = s.sections[xi], rep = Math.max(1, x.repeat || 1);
      var bars = [], lens = [];
      for (var b = 0; b < x.bars.length; b++) {
        var B = x.bars[b];
        lens.push(B.len || 4);
        var ch = [];
        for (var c = 0; c < B.chords.length; c++) ch.push([Number(B.chords[c][0]), String(B.chords[c][1])]);
        bars.push(ch);
      }
      var tot = 0; for (var q = 0; q < lens.length; q++) tot += lens[q];
      for (var p = 0; p < rep; p++) {
        secs.push({ name: x.name || "", rep: rep, pass: p + 1, beat0: beat, bar0: bar, bars: bars, lens: lens });
        beat += tot; bar += bars.length;
      }
    }
    SONGS.push({ name: s.name || ("Song " + (si + 1)), bpm: s.bpm || "", locator: (s.locator === undefined ? s.name : s.locator),
                 start: Number(s.start_beat || 0), fixedStart: (s.start_beat !== undefined), sections: secs });
  }
  applyLocators();
  rebuild();
}

// song start = the Arrangement locator whose name begins with the song's "locator" text
function stripQ(v) { v = String(v); if (v.charAt(0) == '"' && v.charAt(v.length - 1) == '"') v = v.substring(1, v.length - 1); return v; }
function applyLocators() {
  if (!api) return;
  var ids;
  try { ids = api.get("cue_points"); } catch (e) { return; }
  if (!ids) return;
  var cues = [];
  for (var i = 0; i < ids.length; i++) {
    if (ids[i] === "id" && i + 1 < ids.length) {
      try {
        var c = new LiveAPI("id " + ids[i + 1]);
        cues.push({ name: stripQ(c.get("name")).toLowerCase(), time: Number(c.get("time")[0]) });
      } catch (e2) {}
    }
  }
  for (var s = 0; s < SONGS.length; s++) {
    var L = SONGS[s].locator;
    if (!L) continue;
    L = String(L).toLowerCase();
    for (var k = 0; k < cues.length; k++) {
      if (cues[k].name.indexOf(L) == 0) { SONGS[s].start = cues[k].time; break; }
    }
  }
}

function rebuild() {
  SECS = []; LINES = [];
  for (var si = 0; si < SONGS.length; si++) {
    var s = SONGS[si];
    for (var xi = 0; xi < s.sections.length; xi++) {
      var x = s.sections[xi];
      var lens = x.lens, bst = [], a = 0;
      for (var i = 0; i < lens.length; i++) { bst.push(a); a += lens[i]; }
      var t0 = s.start + x.beat0;
      SECS.push({ si: si, name: x.name, rep: x.rep, pass: x.pass, bars: x.bars, lens: lens, bst: bst, t0: t0, t1: t0 + a });
    }
  }
  for (var k = 0; k < SECS.length; k++) {
    var S = SECS[k];
    if (k == 0 || SECS[k - 1].si != S.si) LINES.push({ hdr: true, si: S.si, h: 0.5 });
    for (var b0 = 0; b0 < S.bars.length; b0 += PER) {
      LINES.push({ k: k, b0: b0, b1: Math.min(S.bars.length, b0 + PER), first: b0 == 0, h: 1 });
    }
  }
  scrollY = -1;
  mgraphics.redraw();
}
function read(path) { loadData(path ? String(path) : ""); }   // message: read [path]
function reload() { loadData(dataPath); }                     // message: reload

var scrollY = -1;
var SBW = 18;               // scrollbar width
var manualActive = false, manualUntil = 0, manualY = 0;
var lastTot = 1, lastH = 1, lastW = 1;
var dragging = false, dragOff = 0;

var api = null;
var pos = 0;
var lastDrawKey = "";

function acc(s) { return String(s).replace(/♭/g, "b").replace(/♯/g, "#"); }

function init() {
  try { api = new LiveAPI("live_set"); } catch (e) { api = null; }
  loadData("");
}

var lastVal = -1, lastMs = 0, playing = 0, tempo = 120, lastRetry = 0;
function bang() {
  if (IS_WIN) {
    try {
      var sz = patcher.wind.size;
      var r = box.rect;
      if (sz && sz[0] > 50 && sz[1] > 50 && (Math.abs(r[2] - r[0] - sz[0]) > 1 || Math.abs(r[3] - r[1] - sz[1]) > 1)) {
        try { box.setboxattr("presentation_rect", [0, 0, sz[0], sz[1]]); } catch (e1) {}
        try { box.setboxattr("patching_rect", [0, 0, sz[0], sz[1]]); } catch (e2) {}
      }
    } catch (e0) {}
  }
  if (!api) { try { api = new LiveAPI("live_set"); } catch (e) { api = null; } }
  if (!api || !api.id || api.id == 0) { api = null; return; }
  var now0 = new Date().getTime();
  if (!SONGS.length && (!STATUS || now0 - lastRetry > 1000)) { lastRetry = now0; loadData(""); }
  var t = api.get("current_song_time");
  var now = new Date().getTime();
  if (t && t.length) {
    var v = Number(t[0]);
    if (v != lastVal) { lastVal = v; lastMs = now; }
  }
  var pl = api.get("is_playing"); var wasPlaying = playing; playing = (pl && pl.length) ? Number(pl[0]) : 0;
  if (playing && !wasPlaying) { manualActive = false; loadData(dataPath || ""); }
  var tp = api.get("tempo"); if (tp && tp.length) tempo = Number(tp[0]);
  // Live updates song time in steps; extrapolate between updates while playing
  pos = lastVal + (playing ? Math.min((now - lastMs) / 1000 * tempo / 60, 0.5) : 0);
  mgraphics.redraw();
}

function findSec(p) {
  for (var k = 0; k < SECS.length; k++) if (p >= SECS[k].t0 - 1e-6 && p < SECS[k].t1 - 1e-6) return { k: k, pre: false };
  for (var k2 = 0; k2 < SECS.length; k2++) if (SECS[k2].t0 > p) return { k: k2, pre: true };
  return { k: SECS.length - 1, pre: false, end: true };
}

// list of chord events (absolute beat, name, section index, bar index) from section k onward
function eventsFrom(k, maxBeats, p) {
  var out = [];
  for (var j = k; j < SECS.length; j++) {
    var S = SECS[j];
    for (var b = 0; b < S.bars.length; b++) {
      var bar = S.bars[b];
      for (var e = 0; e < bar.length; e++) {
        var t = S.t0 + S.bst[b] + bar[e][0];
        if (t > p + maxBeats) return out;
        out.push({ t: t, c: bar[e][1], k: j, b: b });
      }
    }
  }
  return out;
}

function chordAt(p, k) {
  var cur = null;
  for (var j = Math.max(0, k - 1); j < SECS.length; j++) {
    var S = SECS[j];
    if (S.t0 > p + 1e-6) break;
    for (var b = 0; b < S.bars.length; b++) {
      var bar = S.bars[b];
      for (var e = 0; e < bar.length; e++) {
        var t = S.t0 + S.bst[b] + bar[e][0];
        if (t > p + 1e-6) return cur;
        cur = { t: t, c: bar[e][1], k: j, b: b };
      }
    }
  }
  return cur;
}

function font(sz, bold) {
  mgraphics.select_font_face(bold ? "Hiragino Sans W7" : "Hiragino Sans W4");
  mgraphics.set_font_size(sz);
}
function textW(s) { var m = mgraphics.text_measure(s); return m[0]; }
function fitSize(s, maxW, maxH) {
  font(100, true); var w = textW(s) || 1; return Math.min(maxH, 100 * maxW / w);
}
function drawText(s, x, y, sz, bold, r, g, b, a) {
  font(sz, bold); mgraphics.set_source_rgba(r, g, b, a === undefined ? 1 : a);
  mgraphics.move_to(x, y); mgraphics.show_text(s);
}
function rect(x, y, w, h, r, g, b, a) {
  mgraphics.set_source_rgba(r, g, b, a === undefined ? 1 : a);
  mgraphics.rectangle(x, y, w, h); mgraphics.fill();
}

function lineAt(p) {
  for (var i = 0; i < LINES.length; i++) {
    var L = LINES[i]; if (L.hdr) continue;
    var S = SECS[L.k];
    var a = S.t0 + S.bst[L.b0], e = S.t0 + S.bst[L.b1 - 1] + S.lens[L.b1 - 1];
    if (p < a - 1e-6) return { i: i, pre: true };
    if (p < e - 1e-6) return { i: i, pre: false };
  }
  return { i: LINES.length - 1, pre: false };
}

function paint() {
  var W = box.rect[2] - box.rect[0], H = box.rect[3] - box.rect[1];
  var p = pos;
  rect(0, 0, W, H, 0.03, 0.03, 0.035);
  if (!LINES.length) { drawText("ChordLane: " + (STATUS || "no data"), 12, 28, 16, true, 1, 0.81, 0.23); drawText("Put chordlane-data.json next to ChordLane.amxd (see README).", 12, 54, 13, false, 0.7, 0.7, 0.7); return; }
  var la = lineAt(p);
  var NL = Math.max(3, Math.round(H / 95)), LH = H / NL, LBL = Math.min(240, Math.max(150, W * 0.15));
  var BW = (W - LBL - SBW - 6) / PER;
  // y offset of every line (headers are half height)
  var Y = [], acc0 = 0;
  for (var q = 0; q < LINES.length; q++) { Y.push(acc0); acc0 += LINES[q].h * LH; }
  // keep the current line one row below the top (previous line stays visible); scroll smoothly
  var prev = la.i - 1; while (prev > 0 && LINES[prev].hdr) prev--;
  var target = Math.max(0, Math.min(Y[Math.max(0, prev)], acc0 - H));
  if (la.i > 0 && LINES[la.i - 1].hdr) target = Math.max(0, Math.min(Y[la.i - 1], acc0 - H));
  var now = new Date().getTime();
  var useManual = manualActive && (!playing || now < manualUntil);
  if (!useManual) manualActive = false;
  if (useManual) {
    scrollY = Math.max(0, Math.min(manualY, Math.max(0, acc0 - H)));
  } else {
    if (scrollY < 0 || Math.abs(target - scrollY) > H * 3) scrollY = target;
    else scrollY += (target - scrollY) * 0.25;
    if (Math.abs(target - scrollY) < 0.5) scrollY = target;
  }
  lastTot = acc0; lastH = H; lastW = W;
  var cur = chordAt(p, LINES[la.i].k);
  for (var li = 0; li < LINES.length; li++) {
    var y = Y[li] - scrollY, L = LINES[li], lh = L.h * LH;
    if (y + lh <= 0.5) continue;
    if (y > H) break;
    if (L.hdr) {
      var sg0 = SONGS[L.si];
      rect(0, y + 1, W - SBW, lh - 2, 0.16, 0.13, 0.03);
      var hf = Math.min(lh * 0.62, fitSize(sg0.name + "   " + sg0.bpm + " BPM", W - 20, lh * 0.62));
      drawText((L.si + 1) + ". " + sg0.name + "   " + sg0.bpm + " BPM", 10, y + lh / 2 + hf * 0.36, hf, true, 1, 0.81, 0.23);
      continue;
    }
    var S = SECS[L.k];
    var isCur = (li == la.i && !la.pre);
    var nm = S.name + (S.rep > 1 ? "  " + S.pass + "/" + S.rep : "");
    rect(0, y + 1, LBL - 4, lh - 2, isCur ? 0.10 : 0.07, isCur ? 0.20 : 0.07, isCur ? 0.32 : 0.08);
    if (L.first) {
      var fs = Math.min(lh * 0.42, fitSize(nm, LBL - 14, lh * 0.42));
      drawText(nm, 8, y + lh / 2 + fs * 0.36, fs, true, 1, 1, 1);
    } else {
      rect(0, y + 1, 3, lh - 2, 0.5, 0.5, 0.52);
      var fs2 = Math.min(lh * 0.3, fitSize(nm, LBL - 20, lh * 0.3));
      drawText(nm, 10, y + lh / 2 + fs2 * 0.36, fs2, false, 0.62, 0.62, 0.65);
    }
    for (var b = L.b0; b < L.b1; b++) {
      var x = LBL + (b - L.b0) * BW, len = S.lens[b];
      var bs = S.t0 + S.bst[b], be = bs + len;
      var inBar = (p >= bs - 1e-6 && p < be - 1e-6);
      var past = (p >= be - 1e-6);
      rect(x + 1, y + 2, BW - 3, lh - 4, inBar ? 0.18 : 0.11, inBar ? 0.18 : 0.11, inBar ? 0.20 : 0.12);
      var segs = S.bars[b];
      for (var sg = 0; sg < segs.length; sg++) {
        var o = segs[sg][0], nxo = sg + 1 < segs.length ? segs[sg + 1][0] : len;
        var sx = x + 1 + (BW - 3) * o / len, sw = (BW - 3) * (nxo - o) / len;
        var sounding = (p >= bs + o - 1e-6 && p < bs + nxo - 1e-6);
        if (sounding) rect(sx, y + 2, sw, lh - 4, 1, 0.80, 0.15);
        var tx = acc(segs[sg][1]);
        var tfs = fitSize(tx, Math.max(8, sw - 10), lh * 0.62);
        var c = sounding ? [0, 0, 0] : (past ? [0.38, 0.38, 0.40] : [0.96, 0.96, 0.96]);
        drawText(tx, sx + 5, y + lh / 2 + tfs * 0.36, tfs, true, c[0], c[1], c[2]);
        if (sg > 0) rect(sx, y + 6, 1, lh - 12, 0.3, 0.3, 0.3);
      }
      if (inBar) rect(x + 1, y + lh - 6, (BW - 3) * Math.min(1, (p - bs) / len), 4, 0.25, 0.8, 1);
      if (len != 4) drawText(len + "/4", x + BW - 30, y + 13, 11, false, 0.75, 0.75, 0.75);
    }
  }
  // scrollbar
  var tr = thumb(acc0, H);
  rect(W - SBW, 0, SBW, H, 0.13, 0.13, 0.15);
  rect(W - SBW + 3, tr[0], SBW - 6, tr[1], useManual ? 1 : 0.62, useManual ? 0.81 : 0.62, useManual ? 0.23 : 0.66);
}

function thumb(tot, H) {
  var th = tot > H ? Math.max(24, H * H / tot) : H;
  var range = Math.max(1, tot - H);
  var ty = tot > H ? (Math.max(0, Math.min(scrollY, range)) / range) * (H - th) : 0;
  return [ty, th];
}
function setManualFromThumb(y) {
  var H = lastH, tot = lastTot, tr = thumb(tot, H);
  var range = Math.max(1, tot - H), free = Math.max(1, H - tr[1]);
  manualY = Math.max(0, Math.min(range, (y - dragOff) / free * range));
  manualActive = true; manualUntil = new Date().getTime() + 4000;
  mgraphics.redraw();
}
function onresize() { mgraphics.redraw(); }
function onclick(x, y, but) {
  if (x >= lastW - SBW) {
    var tr = thumb(lastTot, lastH);
    dragging = true;
    dragOff = (y >= tr[0] && y <= tr[0] + tr[1]) ? (y - tr[0]) : tr[1] / 2;
    setManualFromThumb(y);
    return;
  }
  dragging = false;
  if (!IS_WIN) outlet(0, "open");
}
function ondrag(x, y, but) {
  if (!dragging) return;
  if (!but) { dragging = false; return; }
  setManualFromThumb(y);
}
function onwheel(x, y, dx, dy) {
  var base = manualActive ? manualY : scrollY;
  manualY = Math.max(0, Math.min(Math.max(0, lastTot - lastH), base - dy * 60));
  manualActive = true; manualUntil = new Date().getTime() + 4000;
  mgraphics.redraw();
}

// the Chords window drives itself (no external metro needed)
var drv = null;
if (IS_WIN) { drv = new Task(bang, this); drv.interval = 25; drv.repeat(); }
