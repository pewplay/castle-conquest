/* Castle Conquest — an original PewPlay real-time strategy game.
   Castles train troops; send them marching to capture rival fortresses.
   All code, graphics and sounds are generated here. No external assets. */
(function () {
  'use strict';

  var W = 1000, H = 620;
  var CAP = [0, 45, 75, 115];
  var RATE = [0, 0.85, 1.45, 2.2];
  var UPGRADE_COST = [0, 0, 18, 32]; // cost to reach level 2 / 3
  var SQUAD_SPEED = 155;

  var OWNERS = [
    { name: 'You', color: '#2f7fe0', dark: '#1b5cb0', shape: 'triangle' },
    { name: 'Ember', color: '#ff6b5e', dark: '#d6453a', shape: 'diamond' },
    { name: 'Amber', color: '#f2a81d', dark: '#c47f08', shape: 'square' },
    { name: 'Violet', color: '#9a6bff', dark: '#7447d6', shape: 'circle' }
  ];
  var NEUTRAL = { name: 'Neutral', color: '#9a93ad', dark: '#6f6885', shape: 'flag' };

  var DIFFS = {
    easy:   { label: 'Easy',   aiEvery: 3.4, aiRate: 0.82, margin: 7,  startBonus: 6 },
    normal: { label: 'Normal', aiEvery: 2.5, aiRate: 1.0,  margin: 2,  startBonus: 0 },
    hard:   { label: 'Hard',   aiEvery: 1.8, aiRate: 1.18, margin: -3, startBonus: -4 }
  };

  // Hand-built campaign realms: [x, y, owner, troops, level]
  var LEVELS = [
    { name: 'Emberford Vale', castles: [
      [120, 310, 0, 28, 1], [335, 175, -1, 8, 1], [335, 450, -1, 10, 1],
      [545, 310, -1, 14, 1], [700, 165, -1, 12, 1], [700, 455, -1, 12, 1],
      [885, 310, 1, 26, 1] ] },
    { name: 'Two Rivers', castles: [
      [115, 150, 0, 30, 1], [115, 475, -1, 9, 1], [320, 310, -1, 12, 1],
      [500, 140, -1, 13, 1], [500, 480, -1, 13, 1], [690, 310, -1, 16, 1],
      [890, 150, 1, 28, 1], [890, 475, 1, 20, 1] ] },
    { name: 'The Amber March', castles: [
      [120, 310, 0, 32, 1], [300, 140, -1, 10, 1], [300, 480, -1, 10, 1],
      [470, 310, -1, 18, 2], [640, 140, -1, 12, 1], [640, 480, -1, 12, 1],
      [875, 140, 1, 28, 1], [875, 480, 2, 28, 1], [875, 310, -1, 15, 1] ] },
    { name: 'Crossroads Crown', castles: [
      [110, 110, 0, 30, 1], [110, 510, -1, 11, 1], [330, 310, -1, 14, 1],
      [500, 110, -1, 12, 1], [500, 510, -1, 12, 1], [500, 310, -1, 22, 2],
      [700, 310, -1, 14, 1], [895, 110, 1, 30, 1], [895, 510, 2, 30, 1],
      [895, 310, -1, 13, 1] ] },
    { name: 'Three Banners', castles: [
      [115, 310, 0, 34, 1], [290, 120, -1, 10, 1], [290, 500, -1, 10, 1],
      [455, 310, -1, 18, 1], [610, 120, -1, 13, 1], [610, 500, -1, 13, 1],
      [770, 310, -1, 16, 1], [895, 105, 1, 28, 1], [895, 310, 2, 28, 1],
      [895, 515, 3, 28, 1] ] },
    { name: 'The Last Realm', castles: [
      [110, 150, 0, 34, 1], [110, 470, 0, 22, 1], [300, 310, -1, 14, 1],
      [440, 120, -1, 13, 1], [440, 500, -1, 13, 1], [590, 310, -1, 24, 2],
      [730, 120, -1, 14, 1], [730, 500, -1, 14, 1], [895, 120, 1, 32, 1],
      [895, 310, 2, 30, 1], [895, 500, 3, 32, 1], [730, 310, -1, 15, 1] ] }
  ];

  function $(id) { return document.getElementById(id); }
  var canvas = $('board'), ctx = canvas.getContext('2d');
  var els = {
    play: $('play'), start: $('start'), overlay: $('overlay'),
    castles: $('stat-castles'), troops: $('stat-troops'), time: $('stat-time'),
    hudMode: $('hud-mode'), hudName: $('hud-mode-name'), hudSub: $('hud-mode-sub'),
    scoreboard: $('scoreboard'), actionbar: $('actionbar'),
    hint: $('hint'), live: $('live'), record: $('record'),
    btnPlay: $('btn-play'), btnPause: $('btn-pause'), btnSound: $('btn-sound'), btnSpeed: $('btn-speed'), btnFs: $('btn-fullscreen'),
    btnUpgrade: $('btn-upgrade'),
    ovTitle: $('ov-title'), ovText: $('ov-text'),
    ovPrimary: $('ov-primary'), ovSecondary: $('ov-secondary'), ovTertiary: $('ov-tertiary')
  };

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem('castle-conquest:' + key);
      localStorage.setItem('castle-conquest:' + key, String(value));
    } catch (e) { return null; }
  }

  var settings = {
    mode: store('mode') === 'endless' ? 'endless' : 'campaign',
    diff: DIFFS[store('difficulty')] ? store('difficulty') : 'normal',
    muted: store('muted') === '1',
    unlocked: Math.min(LEVELS.length, Math.max(1, parseInt(store('unlocked') || '1', 10) || 1)),
    wins: parseInt(store('wins') || '0', 10) || 0
  };

  var game = null;       // current battle
  var state = 'menu';    // menu | playing | paused | over
  var view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1, portrait: false, dw: W, dh: H };
  var lastTs = 0, rafId = 0;

  /* ---------- small helpers ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function fmtTime(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function mulberry(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function announce(msg) { els.live.textContent = msg; }
  function setHint(msg) { if (els.hint.textContent !== msg) els.hint.textContent = msg; }

  /* ---------- sound (WebAudio, generated) ---------- */
  var audio = null;
  function ensureAudio() {
    if (audio || settings.muted) return;
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!audio || settings.muted) return;
    var t0 = audio.currentTime + (delay || 0);
    var osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  var sfx = {
    select: function () { tone(660, 0.07, 'triangle', 0.05); },
    march: function () { tone(196, 0.16, 'triangle', 0.07, 0, 147); tone(392, 0.1, 'sine', 0.04, 0.05); },
    capture: function () { tone(523, 0.12, 'triangle', 0.08); tone(659, 0.12, 'triangle', 0.08, 0.09); tone(784, 0.2, 'triangle', 0.09, 0.18); },
    hurt: function () { tone(220, 0.22, 'sawtooth', 0.05, 0, 130); },
    upgrade: function () { tone(440, 0.1, 'triangle', 0.07); tone(880, 0.18, 'triangle', 0.07, 0.08); },
    deny: function () { tone(160, 0.12, 'square', 0.035); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.09, i * 0.13); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.08, i * 0.15); }); }
  };

  /* ---------- battle setup ---------- */
  function makeCastle(id, x, y, owner, troops, level) {
    return { id: id, x: x, y: y, owner: owner, troops: troops, level: level || 1, flash: 0 };
  }

  function endlessRealm(seed) {
    var rnd = mulberry(seed);
    var kingdoms = 2 + Math.floor(rnd() * 3); // 1..3 rivals
    var total = 9 + Math.floor(rnd() * 5);
    var pts = [];
    function place(x0, x1, y0, y1) {
      for (var tries = 0; tries < 300; tries++) {
        var x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), ok = true;
        for (var i = 0; i < pts.length; i++) {
          var dx = pts[i][0] - x, dy = pts[i][1] - y;
          if (dx * dx + dy * dy < 150 * 150) { ok = false; break; }
        }
        if (ok) { pts.push([x, y]); return [x, y]; }
      }
      return null;
    }
    var castles = [], id = 0, p;
    p = place(90, 210, 180, 440); castles.push(makeCastle(id++, p[0], p[1], 0, 32, 1));
    var rivalSpots = [[790, 915, 90, 230], [790, 915, 390, 530], [720, 915, 240, 380]];
    for (var k = 1; k < kingdoms; k++) {
      var s = rivalSpots[k - 1];
      p = place(s[0], s[1], s[2], s[3]);
      if (p) castles.push(makeCastle(id++, p[0], p[1], k, 30, 1));
    }
    while (castles.length < total) {
      p = place(110, 900, 85, 535);
      if (!p) break;
      castles.push(makeCastle(id++, p[0], p[1], -1, 7 + Math.floor(rnd() * 11), rnd() < 0.14 ? 2 : 1));
    }
    return castles;
  }

  function decorate(seed, castles) {
    var rnd = mulberry(seed * 7919 + 13);
    var trees = [], hills = [], i, x, y;
    for (i = 0; i < 46; i++) {
      x = 30 + rnd() * (W - 60); y = 30 + rnd() * (H - 60);
      var near = castles.some(function (c) { var dx = c.x - x, dy = c.y - y; return dx * dx + dy * dy < 72 * 72; });
      if (!near) trees.push({ x: x, y: y, s: 0.7 + rnd() * 0.7 });
    }
    for (i = 0; i < 7; i++) hills.push({ x: rnd() * W, y: rnd() * H, r: 90 + rnd() * 170 });
    var fields = [];
    for (i = 0; i < 9; i++) fields.push({ x: rnd() * W, y: rnd() * H, w: 110 + rnd() * 190, h: 60 + rnd() * 110, a: rnd() * 0.9 - 0.45, tone: i % 3 });
    var river = [], rx = W * (0.34 + rnd() * 0.3);
    for (i = 0; i <= 6; i++) river.push({ x: rx + Math.sin(i * 1.7 + seed) * 70, y: -30 + i * (H + 60) / 6 });
    return { trees: trees, hills: hills, river: river, fields: fields };
  }

  function newBattle(mode, levelIndex, seed) {
    var castles, name, realmLabel;
    if (mode === 'campaign') {
      var lv = LEVELS[levelIndex];
      name = lv.name; realmLabel = (levelIndex + 1) + ' · ' + lv.name;
      castles = lv.castles.map(function (c, i) { return makeCastle(i, c[0], c[1], c[2], c[3], c[4]); });
    } else {
      name = 'Endless realm'; realmLabel = 'Endless';
      castles = endlessRealm(seed);
    }
    var diff = DIFFS[settings.diff];
    castles.forEach(function (c) {
      if (c.owner === 0) c.troops = Math.max(14, c.troops + diff.startBonus);
    });
    game = {
      mode: mode, level: levelIndex, seed: seed, name: name, realmLabel: realmLabel,
      castles: castles, squads: [], particles: [],
      selected: -1, cursor: 0, hover: -1, sendMode: 'half',
      time: 0, speed: 1, aiTimers: {}, decor: decorate(seed, castles),
      captures: 0, sent: 0, result: null
    };
    for (var k = 1; k <= 3; k++) game.aiTimers[k] = 1.2 + k * 0.7;
    state = 'playing';
    els.start.classList.add('hidden');
    els.play.classList.remove('hidden');
    els.overlay.classList.add('hidden');
    [els.hudMode, els.scoreboard, els.hint, els.actionbar, els.btnPause, els.btnSpeed]
      .forEach(function (el) { el.classList.remove('hidden'); });
    resize();
    syncSendSeg(); syncSpeed(); updateHud(true); updateUpgradeBtn();
    setHint('Select one of your blue castles, then pick a target');
    announce(name + '. Select one of your castles, then choose a target to send troops.');
  }

  function startFromMenu() {
    ensureAudio();
    if (settings.mode === 'campaign') {
      var idx = Math.min(settings.unlocked, LEVELS.length) - 1;
      newBattle('campaign', idx, 100 + idx);
    } else {
      newBattle('endless', 0, (Date.now() % 100000000) + 7);
    }
  }

  /* ---------- orders ---------- */
  function castleById(id) { return game.castles[id]; }

  function sendTroops(fromId, toId) {
    if (!game || state !== 'playing' || fromId === toId) return false;
    var from = castleById(fromId), to = castleById(toId);
    if (!from || !to || from.owner !== 0) return false;
    return dispatch(from, to, game.sendMode === 'all');
  }

  function dispatch(from, to, all) {
    var amount = all ? Math.floor(from.troops) : Math.floor(from.troops / 2);
    if (amount < 3) {
      if (from.owner === 0) { sfx.deny(); setHint('That castle needs at least ' + (all ? '3' : '6') + ' troops to march'); }
      return false;
    }
    from.troops -= amount;
    game.squads.push({
      owner: from.owner, count: amount, from: from.id, to: to.id,
      x: from.x, y: from.y, t: 0, total: Math.max(0.4, dist(from, to) / SQUAD_SPEED)
    });
    if (from.owner === 0) {
      game.sent += amount; sfx.march();
      setHint(amount + ' troops marching to ' + ownerName(to.owner) + ' castle');
      announce(amount + ' troops marching.');
    }
    updateUpgradeBtn();
    return true;
  }

  function ownerName(owner) { return owner < 0 ? 'a neutral' : (owner === 0 ? 'your' : 'the ' + OWNERS[owner].name); }

  function canUpgrade(c) {
    return c && c.owner === 0 && c.level < 3 && c.troops > UPGRADE_COST[c.level + 1] + 3;
  }
  function upgradeCastle(c) {
    if (!canUpgrade(c)) {
      if (c && c.owner === 0) {
        sfx.deny();
        setHint(c.level >= 3 ? 'That castle is already at its highest level'
          : 'Upgrading needs ' + (UPGRADE_COST[c.level + 1] + 4) + ' troops in the castle');
      }
      return false;
    }
    c.troops -= UPGRADE_COST[c.level + 1];
    c.level += 1; c.flash = 0.6;
    sfx.upgrade(); burst(c.x, c.y - 30, OWNERS[0].color, 14);
    setHint('Castle upgraded — it now trains ' + RATE[c.level].toFixed(2).replace(/0$/, '') + ' troops a second');
    announce('Castle upgraded to level ' + c.level + '.');
    updateUpgradeBtn();
    return true;
  }

  function burst(x, y, color, n) {
    if (reduced) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110;
      game.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.7, color: color });
    }
  }

  function arrive(squad) {
    var target = castleById(squad.to);
    if (!target) return;
    if (target.owner === squad.owner) {
      target.troops = Math.min(CAP[target.level], target.troops + squad.count);
      return;
    }
    target.troops -= squad.count;
    target.flash = 0.45;
    if (target.troops <= 0) {
      var wasPlayer = target.owner === 0, nowPlayer = squad.owner === 0;
      target.owner = squad.owner;
      target.troops = Math.max(2, -target.troops + 2);
      if (game.selected === target.id && !nowPlayer) game.selected = -1;
      burst(target.x, target.y - 26, (squad.owner < 0 ? NEUTRAL : OWNERS[squad.owner]).color, 18);
      if (nowPlayer) {
        game.captures++; sfx.capture();
        setHint('Castle captured! It now trains troops for you');
        announce('Castle captured.');
      } else if (wasPlayer) {
        sfx.hurt(); setHint('A rival captured one of your castles!');
        announce('You lost a castle.');
      }
      updateUpgradeBtn();
    } else if (target.owner === 0) {
      sfx.hurt(); setHint('Your castle held with ' + Math.floor(target.troops) + ' troops left');
    }
  }

  /* ---------- rival AI ---------- */
  function aiAct(kingdom) {
    var diff = DIFFS[settings.diff];
    var mine = game.castles.filter(function (c) { return c.owner === kingdom; });
    if (!mine.length) return;

    // Defend: a castle about to fall asks its nearest sister for help.
    for (var i = 0; i < mine.length; i++) {
      var threatened = game.squads.some(function (s) {
        return s.to === mine[i].id && s.owner !== kingdom && s.count > mine[i].troops;
      });
      if (threatened) {
        var helpers = mine.filter(function (c) { return c.id !== mine[i].id && c.troops >= 16; })
          .sort(function (a, b) { return dist(a, mine[i]) - dist(b, mine[i]); });
        if (helpers.length) { dispatch(helpers[0], mine[i], false); return; }
      }
    }

    // Upgrade a rich, safe castle now and then.
    var rich = mine.filter(function (c) { return c.level < 3 && c.troops > UPGRADE_COST[c.level + 1] + 26; });
    if (rich.length && Math.random() < 0.45) {
      var c0 = rich[Math.floor(Math.random() * rich.length)];
      c0.troops -= UPGRADE_COST[c0.level + 1]; c0.level += 1; c0.flash = 0.5;
      return;
    }

    // Attack / expand: best value target the garrison can plausibly take.
    var best = null;
    mine.forEach(function (from) {
      if (from.troops < 15) return;
      var send = Math.floor(from.troops / 2);
      game.castles.forEach(function (to) {
        if (to.owner === kingdom) return;
        var incoming = game.squads.filter(function (s) { return s.to === to.id && s.owner === kingdom; })
          .reduce(function (sum, s) { return sum + s.count; }, 0);
        var score = send + incoming - to.troops * 1.08 - dist(from, to) * 0.028
          + (to.owner < 0 ? 5 : 0) + to.level * 2.5 + Math.random() * 4;
        if (!best || score > best.score) best = { from: from, to: to, score: score };
      });
    });
    if (best && best.score > diff.margin) dispatch(best.from, best.to, false);
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    game.time += dt;
    var diff = DIFFS[settings.diff];
    game.castles.forEach(function (c) {
      if (c.owner >= 0 && c.troops < CAP[c.level]) {
        var rate = RATE[c.level] * (c.owner === 0 ? 1 : diff.aiRate);
        c.troops = Math.min(CAP[c.level], c.troops + rate * dt);
      }
      if (c.flash > 0) c.flash -= dt;
    });

    for (var k = 1; k <= 3; k++) {
      game.aiTimers[k] -= dt;
      if (game.aiTimers[k] <= 0) {
        game.aiTimers[k] = diff.aiEvery * (0.75 + Math.random() * 0.6);
        aiAct(k);
      }
    }

    for (var i = game.squads.length - 1; i >= 0; i--) {
      var s = game.squads[i];
      s.t += dt / s.total;
      var from = castleById(s.from), to = castleById(s.to);
      s.x = from.x + (to.x - from.x) * Math.min(1, s.t);
      s.y = from.y + (to.y - from.y) * Math.min(1, s.t);
      if (s.t >= 1) { game.squads.splice(i, 1); arrive(s); }
    }
    for (var j = game.particles.length - 1; j >= 0; j--) {
      var p = game.particles[j];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt;
      if (p.life <= 0) game.particles.splice(j, 1);
    }
    checkEnd();
  }

  function checkEnd() {
    if (state !== 'playing') return;
    var playerCastles = game.castles.filter(function (c) { return c.owner === 0; }).length;
    var rivalCastles = game.castles.filter(function (c) { return c.owner > 0; }).length;
    var playerSquads = game.squads.some(function (s) { return s.owner === 0; });
    var rivalSquads = game.squads.some(function (s) { return s.owner > 0; });
    if (rivalCastles === 0 && !rivalSquads) endBattle(true);
    else if (playerCastles === 0 && !playerSquads) endBattle(false);
  }

  function endBattle(won) {
    state = 'over'; game.result = won ? 'won' : 'lost';
    var primary, text;
    if (won) {
      sfx.win(); settings.wins++; store('wins', settings.wins);
      if (game.mode === 'campaign' && game.level + 1 < LEVELS.length) {
        settings.unlocked = Math.max(settings.unlocked, game.level + 2);
        store('unlocked', settings.unlocked);
        primary = 'Next realm';
        text = game.name + ' is yours in ' + fmtTime(game.time) + ', with ' + game.captures +
          ' castles captured. Realm ' + (game.level + 2) + ' — ' + LEVELS[game.level + 1].name + ' — is waiting.';
      } else if (game.mode === 'campaign') {
        settings.unlocked = LEVELS.length; store('unlocked', settings.unlocked);
        primary = 'Endless realms';
        text = 'The last banner falls in ' + fmtTime(game.time) + '. You have conquered all ' +
          LEVELS.length + ' realms — endless random realms are yours to keep taking.';
      } else {
        primary = 'New endless realm';
        text = 'Realm conquered in ' + fmtTime(game.time) + ' with ' + game.captures +
          ' castles captured. A fresh random realm is ready whenever you are.';
      }
      showOverlay('Victory', text, primary, 'Play again');
      announce('Victory. ' + text);
    } else {
      sfx.lose();
      primary = 'Try again';
      text = 'Your last banner falls after ' + fmtTime(game.time) + '. Grab the grey neutral castles early, ' +
        'upgrade your home castle, and strike rivals right after they march out.';
      showOverlay('Defeat', text, primary, 'Restart realm');
      announce('Defeat. ' + text);
    }
    syncRecord();
  }

  /* ---------- overlay / menu ---------- */
  function showOverlay(title, text, primary, secondary) {
    els.ovTitle.textContent = title;
    els.ovText.textContent = text;
    els.ovPrimary.textContent = primary;
    els.ovSecondary.textContent = secondary;
    els.overlay.classList.remove('hidden');
    els.ovPrimary.focus();
  }
  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    showOverlay('Paused', game.name + ' · ' + fmtTime(game.time) +
      '. Your castles keep their troops while you think.', 'Resume', 'Restart realm');
  }
  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing'; els.overlay.classList.add('hidden');
  }
  function restartBattle() {
    if (!game) return;
    newBattle(game.mode, game.level, game.mode === 'endless' ? (Date.now() % 100000000) + 11 : game.seed);
  }
  function toMenu() {
    state = 'menu'; game = null;
    els.overlay.classList.add('hidden');
    els.play.classList.add('hidden');
    els.start.classList.remove('hidden');
    [els.hudMode, els.scoreboard, els.hint, els.actionbar, els.btnPause, els.btnSpeed]
      .forEach(function (el) { el.classList.add('hidden'); });
    syncRecord();
  }
  function syncRecord() {
    var bits = [];
    if (settings.unlocked > 1 || settings.wins > 0) bits.push('Campaign: realm ' + settings.unlocked + ' of ' + LEVELS.length + ' reached');
    if (settings.wins > 0) bits.push(settings.wins + (settings.wins === 1 ? ' realm' : ' realms') + ' conquered');
    els.record.textContent = bits.join(' · ');
    els.btnPlay.textContent = settings.mode === 'campaign'
      ? (settings.unlocked > 1 ? 'Continue · realm ' + Math.min(settings.unlocked, LEVELS.length) : 'Start conquering')
      : 'Start endless realm';
  }

  /* ---------- HUD ---------- */
  var hudCache = {};
  function setText(el, key, value) { if (hudCache[key] !== value) { hudCache[key] = value; el.textContent = value; } }
  function updateHud(force) {
    if (!game) return;
    if (force) hudCache = {};
    var mine = game.castles.filter(function (c) { return c.owner === 0; });
    var troops = Math.floor(mine.reduce(function (s, c) { return s + c.troops; }, 0));
    setText(els.hudName, 'mode', (game.mode === 'campaign' ? 'Campaign' : 'Endless realms') + ' · ' + DIFFS[settings.diff].label);
    setText(els.hudSub, 'r', game.realmLabel);
    setText(els.castles, 'c', mine.length + ' / ' + game.castles.length);
    setText(els.troops, 't', String(troops));
    setText(els.time, 'time', fmtTime(game.time));
  }
  function updateUpgradeBtn() {
    if (!game || game.selected < 0) {
      els.btnUpgrade.disabled = true;
      els.btnUpgrade.textContent = 'Upgrade castle';
      return;
    }
    var c = castleById(game.selected);
    if (c.level >= 3) { els.btnUpgrade.disabled = true; els.btnUpgrade.textContent = 'Castle at max level'; }
    else {
      els.btnUpgrade.disabled = !canUpgrade(c);
      els.btnUpgrade.textContent = 'Upgrade · ' + UPGRADE_COST[c.level + 1] + ' troops';
    }
  }
  function syncSendSeg() {
    document.querySelectorAll('[data-send]').forEach(function (b) {
      var on = game && b.getAttribute('data-send') === game.sendMode;
      b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncSpeed() {
    var fast = game && game.speed === 2;
    els.btnSpeed.textContent = fast ? '2×' : '1×';
    els.btnSpeed.setAttribute('aria-pressed', fast ? 'true' : 'false');
    els.btnSpeed.setAttribute('aria-label', fast ? 'Game speed double. Activate for normal speed'
      : 'Game speed 1 times. Activate for double speed');
  }
  function syncSound() {
    els.btnSound.setAttribute('aria-pressed', settings.muted ? 'false' : 'true');
    els.btnSound.setAttribute('aria-label', settings.muted ? 'Sound off' : 'Sound on');
    els.btnSound.classList.toggle('off', settings.muted);
  }
  function syncMenuSegs() {
    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === settings.mode);
    });
    document.querySelectorAll('[data-diff]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-diff') === settings.diff);
    });
    syncRecord();
  }

  /* ---------- drawing ---------- */
  function palette() {
    var dark = document.documentElement.getAttribute('data-theme') !== 'light';
    return dark ? {
      land1: '#256b4e', land2: '#173f30', hill: 'rgba(255,255,255,0.06)',
      fields: ['rgba(242,182,50,0.07)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.07)'],
      river: 'rgba(63,182,201,0.6)', riverBank: 'rgba(255,233,184,0.18)', tree: '#123527', treeTop: '#1d5c40',
      road: 'rgba(255,233,184,0.22)', stone: '#fffaf0', stoneDark: '#d8cbb2', door: '#5b3a24',
      pill: 'rgba(20,46,36,0.85)'
    } : {
      land1: '#93d3a7', land2: '#67b984', hill: 'rgba(255,255,255,0.08)',
      fields: ['rgba(242,182,50,0.13)', 'rgba(255,255,255,0.09)', 'rgba(46,125,91,0.11)'],
      river: 'rgba(63,182,201,0.75)', riverBank: 'rgba(255,240,200,0.5)', tree: '#2e7d5b', treeTop: '#3f9e70',
      road: 'rgba(90,64,20,0.25)', stone: '#fffaf0', stoneDark: '#ddd0b8', door: '#5b3a24',
      pill: 'rgba(20,46,36,0.85)'
    };
  }

  function resize() {
    var rect = canvas.parentElement.getBoundingClientRect();
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = Math.max(50, rect.width); view.h = Math.max(50, rect.height);
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    // On a portrait phone the realm turns upright (you at the bottom,
    // rivals at the top) so castles stay big enough to tap.
    view.portrait = view.h > view.w * 1.05;
    view.dw = view.portrait ? H : W;
    view.dh = view.portrait ? W : H;
    var landscapePhone = !view.portrait && view.h <= 520;
    var topPad = view.portrait ? 140 : (landscapePhone ? 76 : 100);
    var botPad = view.portrait ? 182 : (landscapePhone ? 14 : 96);
    var sidePad = view.portrait ? 14 : 26;
    var rightPad = landscapePhone ? 196 : sidePad; // orders column on the right
    view.scale = Math.min((view.w - sidePad - rightPad) / view.dw, (view.h - topPad - botPad) / view.dh);
    view.ox = sidePad + (view.w - sidePad - rightPad - view.dw * view.scale) / 2;
    view.oy = topPad + (view.h - topPad - botPad - view.dh * view.scale) / 2;
  }
  function P(x, y) { // world -> display (realm turns upright in portrait)
    return view.portrait ? { x: y, y: W - x } : { x: x, y: y };
  }
  function toWorld(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    var dx = (clientX - r.left - view.ox) / view.scale;
    var dy = (clientY - r.top - view.oy) / view.scale;
    return view.portrait ? { x: W - dy, y: dx } : { x: dx, y: dy };
  }
  function toClient(x, y) {
    var r = canvas.getBoundingClientRect(), p = P(x, y);
    return { x: r.left + view.ox + p.x * view.scale, y: r.top + view.oy + p.y * view.scale };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawFlag(x, y, owner, t) {
    var info = owner < 0 ? NEUTRAL : OWNERS[owner];
    var wave = reduced ? 0 : Math.sin(t * 4 + x * 0.05) * 2;
    ctx.strokeStyle = 'rgba(20,16,48,0.75)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 34); ctx.stroke();
    ctx.fillStyle = info.color;
    ctx.beginPath();
    if (info.shape === 'triangle') { ctx.moveTo(x, y - 34); ctx.lineTo(x + 24, y - 27 + wave); ctx.lineTo(x, y - 20); }
    else if (info.shape === 'diamond') { ctx.moveTo(x + 2, y - 27); ctx.lineTo(x + 13, y - 35 + wave); ctx.lineTo(x + 24, y - 27); ctx.lineTo(x + 13, y - 19); }
    else if (info.shape === 'square') { ctx.rect(x + 1, y - 34 + wave * 0.4, 19, 14); }
    else if (info.shape === 'circle') { ctx.arc(x + 12, y - 27 + wave * 0.4, 9, 0, Math.PI * 2); }
    else { ctx.rect(x + 1, y - 32, 16, 11); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,48,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function drawCastle(c, t, pal) {
    var pos = P(c.x, c.y); c = Object.assign({}, c, pos);
    var info = c.owner < 0 ? NEUTRAL : OWNERS[c.owner];
    var s = 0.86 + c.level * 0.14;
    // selection / cursor / danger rings
    if (game.selected === c.id) {
      var pulse = reduced ? 0 : Math.sin(t * 5) * 3;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 46 + pulse, 15 + pulse * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = OWNERS[0].color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 51 + pulse, 17 + pulse * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (game.cursor === c.id && state === 'playing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y - 8, 44, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    var danger = c.owner === 0 && game.squads.some(function (sq) { return sq.to === c.id && sq.owner > 0; });
    if (danger) {
      ctx.strokeStyle = 'rgba(255,80,70,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 42, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // shadow + ground tint in owner colour
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 27, 40 * s, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = info.color; ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 25, 44 * s, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s);
    if (c.flash > 0) { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 30); }
    // side towers grow with level
    if (c.level >= 2) {
      [-30, 30].forEach(function (tx) {
        ctx.fillStyle = pal.stoneDark; roundRect(tx - 9, -16, 18, 42, 3); ctx.fill();
        ctx.fillStyle = info.dark;
        ctx.beginPath(); ctx.moveTo(tx - 12, -16); ctx.lineTo(tx, -30); ctx.lineTo(tx + 12, -16); ctx.closePath(); ctx.fill();
      });
    }
    // keep
    ctx.fillStyle = pal.stone; roundRect(-22, -26, 44, 52, 4); ctx.fill();
    ctx.fillStyle = pal.stoneDark; roundRect(-22, 12, 44, 14, 4); ctx.fill();
    // battlements
    ctx.fillStyle = pal.stone;
    for (var i = 0; i < 4; i++) ctx.fillRect(-22 + i * 12, -34, 8, 10);
    ctx.fillRect(-22, -26, 44, 5);
    // stone courses
    ctx.strokeStyle = 'rgba(120,100,70,0.28)'; ctx.lineWidth = 1.2;
    [-2, 8, 18].forEach(function (by) { ctx.beginPath(); ctx.moveTo(-22, by); ctx.lineTo(22, by); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-11, -14); ctx.lineTo(-11, -2); ctx.moveTo(11, -2); ctx.lineTo(11, 8); ctx.stroke();
    // owner band + door + windows
    ctx.fillStyle = info.color; ctx.fillRect(-22, -14, 44, 7);
    ctx.fillStyle = pal.door;
    ctx.beginPath(); ctx.moveTo(-7, 26); ctx.lineTo(-7, 12); ctx.arc(0, 12, 7, Math.PI, 0); ctx.lineTo(7, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(-15, -4, 5, 7); ctx.fillRect(10, -4, 5, 7);
    if (c.level >= 3) ctx.fillRect(-2.5, -8, 5, 7);
    ctx.restore(); ctx.globalAlpha = 1;

    drawFlag(c.x, c.y - 30 * s, c.owner, t);

    // upgrade-ready chevron
    if (canUpgrade(c)) {
      var bob = reduced ? 0 : Math.sin(t * 4) * 2.5;
      ctx.fillStyle = '#ffd97a'; ctx.strokeStyle = 'rgba(20,16,48,0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x + 30, c.y - 44 + bob); ctx.lineTo(c.x + 40, c.y - 32 + bob); ctx.lineTo(c.x + 20, c.y - 32 + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // troop pill + level pips
    var label = String(Math.floor(c.troops));
    ctx.font = '800 17px ' + getComputedStyle(document.body).fontFamily;
    var tw = ctx.measureText(label).width + 20;
    ctx.fillStyle = pal.pill; roundRect(c.x - tw / 2, c.y + 34, tw, 24, 7); ctx.fill();
    ctx.strokeStyle = info.color; ctx.lineWidth = 2; roundRect(c.x - tw / 2, c.y + 34, tw, 24, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, c.x, c.y + 47);
    for (var p = 0; p < c.level; p++) {
      ctx.fillStyle = info.color;
      ctx.beginPath(); ctx.arc(c.x + (p - (c.level - 1) / 2) * 11, c.y + 66, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw(t) {
    if (!game) return;
    var pal = palette();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    var grad = ctx.createLinearGradient(0, 0, view.w, view.h);
    grad.addColorStop(0, pal.land1); grad.addColorStop(1, pal.land2);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.ox, view.oy); ctx.scale(view.scale, view.scale);
    game.decor.hills.forEach(function (h) {
      var hp = P(h.x, h.y);
      ctx.fillStyle = pal.hill;
      ctx.beginPath(); ctx.ellipse(hp.x, hp.y, h.r, h.r * 0.55, 0.4, 0, Math.PI * 2); ctx.fill();
    });
    // meadow fields
    game.decor.fields.forEach(function (f) {
      var fp = P(f.x, f.y);
      ctx.save(); ctx.translate(fp.x, fp.y); ctx.rotate(view.portrait ? f.a + Math.PI / 2 : f.a);
      ctx.fillStyle = pal.fields[f.tone];
      roundRect(-f.w / 2, -f.h / 2, f.w, f.h, 18); ctx.fill();
      ctx.restore();
    });
    // river, sandy bank first
    ctx.strokeStyle = pal.riverBank; ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    game.decor.river.forEach(function (p, i) { var rp = P(p.x, p.y); if (i === 0) ctx.moveTo(rp.x, rp.y); else ctx.lineTo(rp.x, rp.y); });
    ctx.stroke();
    ctx.strokeStyle = pal.river; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    game.decor.river.forEach(function (p, i) { var rp = P(p.x, p.y); if (i === 0) ctx.moveTo(rp.x, rp.y); else ctx.lineTo(rp.x, rp.y); });
    ctx.stroke();
    // roads between near castles
    ctx.strokeStyle = pal.road; ctx.lineWidth = 3; ctx.setLineDash([2, 9]);
    for (var i = 0; i < game.castles.length; i++) for (var j = i + 1; j < game.castles.length; j++) {
      if (dist(game.castles[i], game.castles[j]) < 390) {
        var pa = P(game.castles[i].x, game.castles[i].y), pb = P(game.castles[j].x, game.castles[j].y);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // trees
    game.decor.trees.forEach(function (tr) {
      var tp = P(tr.x, tr.y);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath(); ctx.ellipse(tp.x, tp.y + 7 * tr.s, 9 * tr.s, 3 * tr.s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4423'; ctx.fillRect(tp.x - 1.6 * tr.s, tp.y + 2 * tr.s, 3.2 * tr.s, 6 * tr.s);
      ctx.fillStyle = pal.tree;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y - 16 * tr.s); ctx.lineTo(tp.x + 10 * tr.s, tp.y + 5 * tr.s);
      ctx.lineTo(tp.x - 10 * tr.s, tp.y + 5 * tr.s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.treeTop;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y - 16 * tr.s); ctx.lineTo(tp.x + 6.5 * tr.s, tp.y - 2 * tr.s);
      ctx.lineTo(tp.x - 6.5 * tr.s, tp.y - 2 * tr.s); ctx.closePath(); ctx.fill();
    });

    // marching order preview from the selected castle
    if (game.selected >= 0 && game.hover >= 0 && game.hover !== game.selected && state === 'playing') {
      var a = castleById(game.selected), b = castleById(game.hover);
      var ap = P(a.x, a.y), bp = P(b.x, b.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([9, 8]);
      ctx.beginPath(); ctx.moveTo(ap.x, ap.y); ctx.lineTo(bp.x, bp.y); ctx.stroke(); ctx.setLineDash([]);
      var amount = game.sendMode === 'all' ? Math.floor(a.troops) : Math.floor(a.troops / 2);
      ctx.font = '800 16px ' + getComputedStyle(document.body).fontFamily;
      var label = amount + ' troops';
      var tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = pal.pill; roundRect((ap.x + bp.x) / 2 - tw / 2, (ap.y + bp.y) / 2 - 14, tw, 26, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, (ap.x + bp.x) / 2, (ap.y + bp.y) / 2);
    }

    // squads: a banner dot trail
    game.squads.forEach(function (s) {
      var info = s.owner < 0 ? NEUTRAL : OWNERS[s.owner];
      var from = castleById(s.from), to = castleById(s.to);
      var fp = P(from.x, from.y), tp2 = P(to.x, to.y), sp = P(s.x, s.y);
      var dx = tp2.x - fp.x, dy = tp2.y - fp.y, len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      dx /= len; dy /= len;
      var dots = clamp(Math.ceil(s.count / 3), 2, 11);
      for (var d = dots - 1; d >= 0; d--) {
        var px = sp.x - dx * d * 13, py = sp.y - dy * d * 13 + (reduced ? 0 : Math.sin(t * 9 - d) * 1.6);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(px, py + 6, 6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = info.color;
        ctx.beginPath(); ctx.arc(px, py, d === 0 ? 7 : 5.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      if (s.count >= 8) {
        ctx.font = '800 13px ' + getComputedStyle(document.body).fontFamily;
        ctx.fillStyle = pal.pill; roundRect(sp.x - 15, sp.y - 30, 30, 19, 6); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(s.count), sp.x, sp.y - 20);
      }
    });

    game.castles.slice().sort(function (a, b) { return P(a.x, a.y).y - P(b.x, b.y).y; })
      .forEach(function (c) { drawCastle(c, t, pal); });

    game.particles.forEach(function (p) {
      ctx.globalAlpha = clamp(p.life / 0.7, 0, 1);
      ctx.fillStyle = p.color;
      var pp = P(p.x, p.y);
      ctx.beginPath(); ctx.arc(pp.x, pp.y, 3.4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (game && state === 'playing') {
      step(dt * game.speed);
      updateHud(false);
      if (game.selected >= 0) updateUpgradeBtn();
    }
    if (game && !els.play.classList.contains('hidden')) draw(ts / 1000);
  }

  /* ---------- input ---------- */
  function castleAt(world) {
    var best = -1, bestD = 62;
    game.castles.forEach(function (c) {
      var d = Math.sqrt((c.x - world.x) * (c.x - world.x) + (c.y - 6 - world.y) * (c.y - 6 - world.y));
      if (d < bestD) { bestD = d; best = c.id; }
    });
    return best;
  }

  function activateCastle(id) {
    if (!game || state !== 'playing' || id < 0) return;
    ensureAudio();
    var c = castleById(id);
    game.cursor = id;
    if (game.selected === id) { upgradeCastle(c); return; }
    if (game.selected >= 0) {
      var from = castleById(game.selected);
      if (dispatch(from, c, game.sendMode === 'all')) {
        if (c.owner === 0) game.selected = c.id; // chain reinforcements onward
        updateUpgradeBtn();
        return;
      }
      if (c.owner === 0) { game.selected = id; sfx.select(); updateUpgradeBtn(); }
      return;
    }
    if (c.owner === 0) {
      game.selected = id; sfx.select();
      setHint('Castle selected (' + Math.floor(c.troops) + ' troops) — pick a target, or tap it again to upgrade');
      announce('Castle selected with ' + Math.floor(c.troops) + ' troops.');
      updateUpgradeBtn();
    } else {
      sfx.deny();
      setHint('That is ' + ownerName(c.owner) + ' castle with ' + Math.floor(c.troops) + ' troops — select one of yours first');
    }
  }

  var pointerStart = null;
  canvas.addEventListener('pointerdown', function (e) {
    if (!game || state !== 'playing') return;
    ensureAudio();
    var world = toWorld(e.clientX, e.clientY);
    pointerStart = { id: castleAt(world), x: e.clientX, y: e.clientY };
    canvas.setPointerCapture && e.pointerId !== undefined && canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!game) return;
    game.hover = castleAt(toWorld(e.clientX, e.clientY));
  });
  canvas.addEventListener('pointerup', function (e) {
    if (!game || state !== 'playing' || !pointerStart) return;
    var world = toWorld(e.clientX, e.clientY);
    var endId = castleAt(world);
    var dragged = Math.abs(e.clientX - pointerStart.x) + Math.abs(e.clientY - pointerStart.y) > 14;
    if (dragged && pointerStart.id >= 0 && endId >= 0 && endId !== pointerStart.id) {
      var from = castleById(pointerStart.id);
      if (from.owner === 0) {
        game.selected = from.id; game.cursor = endId;
        dispatch(from, castleById(endId), game.sendMode === 'all');
        updateUpgradeBtn();
      } else activateCastle(endId);
    } else if (endId >= 0) {
      activateCastle(endId);
    } else {
      game.selected = -1; updateUpgradeBtn();
      setHint('Select one of your blue castles, then pick a target');
    }
    pointerStart = null;
  });
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    if (!game || state !== 'playing') return;
    var id = castleAt(toWorld(e.clientX, e.clientY));
    if (id >= 0 && castleById(id).owner === 0) {
      game.selected = id; game.cursor = id; upgradeCastle(castleById(id));
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && fsElement()) return; // Esc leaves fullscreen, no pause
    if (!game || els.play.classList.contains('hidden')) return;
    var key = e.key;
    if (key === 'Escape' || key.toLowerCase() === 'p') {
      e.preventDefault();
      if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame();
      return;
    }
    if (state === 'over' && key.toLowerCase() === 'r') { restartBattle(); return; }
    if (state !== 'playing') return;
    if (key === ' ' || key === 'Enter') { e.preventDefault(); activateCastle(game.cursor); }
    else if (key.toLowerCase() === 'u') { if (game.selected >= 0) upgradeCastle(castleById(game.selected)); }
    else if (key.toLowerCase() === 'm') toggleMute();
    else if (key.toLowerCase() === 'f') toggleSpeed();
    else if (key === '1') setSendMode('half');
    else if (key === '2') setSendMode('all');
    else if (key.indexOf('Arrow') === 0) {
      e.preventDefault();
      var cur = castleById(game.cursor), best = -1, bestScore = 1e9;
      game.castles.forEach(function (c) {
        if (c.id === cur.id) return;
        var dx = c.x - cur.x, dy = c.y - cur.y;
        var along = key === 'ArrowRight' ? dx : key === 'ArrowLeft' ? -dx : key === 'ArrowDown' ? dy : -dy;
        var side = (key === 'ArrowRight' || key === 'ArrowLeft') ? Math.abs(dy) : Math.abs(dx);
        if (along > 8 && along + side * 1.6 < bestScore) { bestScore = along + side * 1.6; best = c.id; }
      });
      if (best >= 0) {
        game.cursor = best;
        var c = castleById(best);
        announce((c.owner === 0 ? 'Your' : c.owner < 0 ? 'Neutral' : OWNERS[c.owner].name) +
          ' castle, ' + Math.floor(c.troops) + ' troops.');
      }
    }
  });

  function setSendMode(mode) {
    if (!game) return;
    game.sendMode = mode; syncSendSeg();
    setHint(mode === 'all' ? 'Send all: the whole garrison will march' : 'Send half: half the garrison will march');
  }
  function toggleSpeed() {
    if (!game) return;
    game.speed = game.speed === 1 ? 2 : 1; syncSpeed();
  }
  function toggleMute() {
    settings.muted = !settings.muted; store('muted', settings.muted ? '1' : '0');
    if (!settings.muted) ensureAudio();
    syncSound();
  }

  function blurAfter(btn, fn) {
    btn.addEventListener('click', function () { ensureAudio(); fn(); btn.blur(); });
  }
  blurAfter(els.btnPlay, startFromMenu);
  blurAfter(els.btnPause, pauseGame);
  blurAfter(els.btnSound, toggleMute);
  blurAfter(els.btnSpeed, toggleSpeed);
  blurAfter(els.btnUpgrade, function () { if (game && game.selected >= 0) upgradeCastle(castleById(game.selected)); });
  document.querySelectorAll('[data-send]').forEach(function (b) {
    blurAfter(b, function () { setSendMode(b.getAttribute('data-send')); });
  });
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    blurAfter(b, function () { settings.mode = b.getAttribute('data-mode'); store('mode', settings.mode); syncMenuSegs(); });
  });
  document.querySelectorAll('[data-diff]').forEach(function (b) {
    blurAfter(b, function () { settings.diff = b.getAttribute('data-diff'); store('difficulty', settings.diff); syncMenuSegs(); });
  });
  els.ovPrimary.addEventListener('click', function () {
    ensureAudio();
    if (state === 'paused') resumeGame();
    else if (state === 'over' && game.result === 'won' && game.mode === 'campaign' && game.level + 1 < LEVELS.length) {
      newBattle('campaign', game.level + 1, 100 + game.level + 1);
    } else if (state === 'over' && game.result === 'won' && game.mode === 'campaign') {
      settings.mode = 'endless'; store('mode', 'endless'); syncMenuSegs();
      newBattle('endless', 0, (Date.now() % 100000000) + 7);
    } else restartBattle();
  });
  els.ovSecondary.addEventListener('click', function () { ensureAudio(); restartBattle(); });
  els.ovTertiary.addEventListener('click', function () { toMenu(); });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') pauseGame();
  });
  window.addEventListener('resize', resize);
  window.addEventListener('pewplay-theme', function () { if (game) draw(performance.now() / 1000); });
  if ('ontouchstart' in window) document.body.classList.add('touch');

  /* ---------- fullscreen: red button inside the game, menu included ----------
     iPhone Safari has no element fullscreen: the button stays hidden.
     If the request is refused (iframe without allowfullscreen) it hides. */
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { els.btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) els.btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', function () { syncFs(); resize(); });
  document.addEventListener('webkitfullscreenchange', function () { syncFs(); resize(); });
  els.btnFs.addEventListener('click', function () {
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { els.btnFs.classList.add('hidden'); });
    } catch (err) { els.btnFs.classList.add('hidden'); }
    els.btnFs.blur();
  });

  /* ---------- public snapshot (tests / screenshots) ---------- */
  window.CastleConquest = {
    snapshot: function () {
      if (!game) return { state: state };
      return {
        state: state, mode: game.mode, difficulty: settings.diff, level: game.level,
        name: game.name, time: game.time, selected: game.selected, cursor: game.cursor,
        sendMode: game.sendMode, speed: game.speed, muted: settings.muted,
        unlocked: settings.unlocked, wins: settings.wins, captures: game.captures,
        result: game.result,
        castles: game.castles.map(function (c) {
          var p = toClient(c.x, c.y);
          return { id: c.id, x: c.x, y: c.y, owner: c.owner, troops: Math.floor(c.troops),
            level: c.level, clientX: p.x, clientY: p.y };
        }),
        squads: game.squads.map(function (s) {
          return { owner: s.owner, count: s.count, from: s.from, to: s.to, t: s.t };
        })
      };
    },
    start: function (mode, level) {
      if (mode) { settings.mode = mode; }
      if (mode === 'campaign') newBattle('campaign', clamp(level || 0, 0, LEVELS.length - 1), 100 + (level || 0));
      else newBattle('endless', 0, 424242);
    },
    select: function (id) { activateCastle(id); },
    send: function (from, to) { game.selected = from; return dispatch(castleById(from), castleById(to), game.sendMode === 'all'); },
    upgrade: function () { return game.selected >= 0 && upgradeCastle(castleById(game.selected)); },
    pause: pauseGame,
    resume: resumeGame
  };

  syncMenuSegs(); syncSound(); resize();
  rafId = requestAnimationFrame(frame);
})();
