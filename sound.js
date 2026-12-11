// Empress sound: everything is synthesized live with the Web Audio API (no audio files).
// Layers: lo-fi love song, quiet ambience (no constant noise beds), and cartoon sound effects.
window.Sound = (() => {
  let ac = null, master, music, amb, sfx, verb, noiseBuf;
  let muted = false, happy = false, sad = false, raining = false, rainGain = null;
  try { muted = localStorage.getItem('empress-muted') === '1'; } catch (e) {}

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);

  function init(opts = {}) {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();

    const comp = ac.createDynamicsCompressor();
    comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(comp);
    music = ac.createGain(); music.gain.value = 0.32; music.connect(master);
    amb = ac.createGain(); amb.gain.value = 0.5; amb.connect(master);
    sfx = ac.createGain(); sfx.gain.value = 0.55; sfx.connect(master);

    // small generated reverb room
    verb = ac.createConvolver();
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb.buffer = ir;
    const verbOut = ac.createGain(); verbOut.gain.value = 0.35;
    verb.connect(verbOut); verbOut.connect(master);

    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    happy = opts.music === 'happy';
    if (happy) { CHORDS = HAPPY_CHORDS; BEAT = 60 / 112; }
    if (opts.music === 'sad') setMood('sad');
    if (opts.ambience === 'home') startHome(); else if (opts.ambience === 'rain') startRain(); else if (opts.ambience !== 'none') startAmbience();
    if (opts.music !== 'none') startMusic();
  }

  function noise(loop = false) {
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = loop; return n;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  // ---------- night city: an occasional far-off horn ----------
  function startAmbience() {
    const horn = () => {
      const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner();
      f.type = 'lowpass'; f.frequency.value = 900; p.pan.value = rand(-.8, .8);
      g.connect(f); f.connect(p); p.connect(amb); f.connect(verb);
      const twice = Math.random() < .5;
      [0, twice ? .35 : null].forEach(off => {
        if (off === null) return;
        [392, 494].forEach(fr => {
          const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr;
          const og = ac.createGain(); env(og, t + off, .02, .018, .25);
          o.connect(og); og.connect(g); o.start(t + off); o.stop(t + off + .35);
        });
      });
      setTimeout(horn, rand(18000, 35000));
    };
    setTimeout(horn, 9000);
  }

  // ---------- cozy room: a ticking clock ----------
  function startHome() {
    let tock = false;
    setInterval(() => {
      const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = tock ? 1900 : 2600; f.Q.value = 6;
      env(g, t, .001, .16, .03);
      n.connect(f); f.connect(g); g.connect(amb); n.start(t, rand(0, 1.5)); n.stop(t + .05);
      tock = !tock;
    }, 1000);
  }

  // ---------- rain: drips on the window (plus the ticking clock) ----------
  function startRain() {
    rainGain = ac.createGain(); rainGain.gain.value = 1; rainGain.connect(amb);
    raining = true;
    const drip = () => {
      if (raining) {
        const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(rand(1800, 3200), t); o.frequency.exponentialRampToValueAtTime(600, t + .05);
        env(g, t, .002, rand(.015, .05), .05);
        o.connect(g); g.connect(rainGain); o.start(t); o.stop(t + .08);
      }
      setTimeout(drip, rand(80, 400));
    };
    drip();
    startHome();
  }
  function rainStop() { if (!ac || !rainGain) return; raining = false; rainGain.gain.setTargetAtTime(0, ac.currentTime, 1.5); }
  function rainStart() { if (!ac || !rainGain) return; raining = true; rainGain.gain.setTargetAtTime(1, ac.currentTime, .5); }

  // ---------- lo-fi love song: Fmaj7, Em7, Dm7, Cmaj7 at 72 bpm ----------
  const LOVE_CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
  let CHORDS = LOVE_CHORDS;
  // sad piano: Am7, Fmaj7, C, Em at 60 bpm, no drums
  const SAD_CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 60], [52, 55, 59, 64]];
  const SAD_SCALE = [69, 72, 74, 76, 79];
  // happy pop: C, G, Am, F at 112 bpm
  const HAPPY_CHORDS = [[60, 64, 67, 72], [59, 62, 67, 71], [60, 64, 69, 72], [60, 65, 69, 72]];
  const HAPPY_BASS = [36, 43, 45, 41];
  const SCALE = [72, 74, 76, 79, 81, 84];   // C major pentatonic, up high
  let BEAT = 60 / 72;
  let nextBeat = 0, beat = 0;

  function keys(m, t, vel, dur = 2.8) {
    const f = mtof(m), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1800;
    env(g, t, .015, vel, dur);
    [[1, 'sine', 1], [2, 'triangle', .25], [3.01, 'sine', .08]].forEach(([mul, type, amt]) => {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * mul; o.detune.value = rand(-6, 6); og.gain.value = amt;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .1);
    });
    g.connect(lp); lp.connect(music); lp.connect(verb);
  }
  function bass(m, t, vel) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = mtof(m);
    env(g, t, .02, vel, 1.3);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + 1.5);
  }
  function bell(m, t, vel) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = mtof(m); o2.type = 'sine'; o2.frequency.value = mtof(m) * 2.76;
    const g2 = ac.createGain(); g2.gain.value = .15;
    env(g, t, .005, vel, 1.6);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(music); g.connect(verb);
    o.start(t); o2.start(t); o.stop(t + 1.8); o2.stop(t + 1.8);
  }
  function hat(t, vel) {
    const n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'highpass'; f.frequency.value = 7000;
    env(g, t, .002, vel, .05);
    n.connect(f); f.connect(g); g.connect(music); n.start(t); n.stop(t + .08);
  }
  function kick(t, vel) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + .15);
    env(g, t, .003, vel, .25);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + .3);
  }

  function clap(t, vel) {
    const n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = .8;
    env(g, t, .002, vel, .13);
    n.connect(f); f.connect(g); g.connect(music); g.connect(verb); n.start(t, rand(0, 1.5)); n.stop(t + .2);
  }
  function happyBeat(t, b, bar, ch) {
    kick(t, .3);
    if (b % 2 === 1) clap(t, .16);
    hat(t + BEAT / 2, .035); hat(t, .015);
    bass(HAPPY_BASS[bar], t, .2); bass(HAPPY_BASS[bar] + 12, t + BEAT / 2, .1);
    if (b === 0) ch.forEach((m, i) => keys(m, t + i * .02, .05, 1.4));
    ch.slice(1).forEach(m => keys(m + 12, t + BEAT / 2, .022, .35));   // bouncy off-beat stabs
    if (Math.random() < .6) bell(SCALE[(Math.random() * SCALE.length) | 0], t + (Math.random() < .5 ? 0 : BEAT / 2), .05);
  }

  function sadBeat(t, b, ch) {
    if (b === 0) { ch.forEach((m, i) => keys(m, t + i * .09, .06, 3.6)); bass(ch[0] - 12, t, .16); }
    if (b === 2) keys(ch[3] + 12, t, .03, 2.2);
    if (Math.random() < .25) bell(SAD_SCALE[(Math.random() * SAD_SCALE.length) | 0], t + BEAT / 2, .028);
  }
  function setMood(m) {
    sad = m === 'sad';
    CHORDS = sad ? SAD_CHORDS : LOVE_CHORDS;
    BEAT = sad ? 60 / 60 : 60 / 72;
  }

  function startMusic() {
    nextBeat = ac.currentTime + 0.3; beat = 0;
    setInterval(() => {
      while (nextBeat < ac.currentTime + 0.25) {
        const t = nextBeat, bar = Math.floor(beat / 4) % CHORDS.length, b = beat % 4, ch = CHORDS[bar];
        if (happy) { happyBeat(t, b, bar, ch); nextBeat += BEAT; beat++; continue; }
        if (sad) { sadBeat(t, b, ch); nextBeat += BEAT; beat++; continue; }
        if (b === 0) {
          ch.forEach((m, i) => keys(m, t + i * .035, .07));
          bass(ch[0] - 12, t, .22);
          kick(t, .25);
        }
        if (b === 2) {
          ch.slice(1).forEach((m, i) => keys(m + 12, t + i * .03, .03, 1.6));
          bass(ch[0] - 12, t + BEAT * .5, .14);
          kick(t, .16);
        }
        hat(t + BEAT * .5 + .04, .025);   // lazy swung hats
        if (b % 2 === 1) hat(t, .015);
        if (Math.random() < .35) bell(SCALE[(Math.random() * SCALE.length) | 0], t + (Math.random() < .5 ? 0 : BEAT / 2), .045);
        nextBeat += BEAT; beat++;
      }
    }, 60);
  }

  // ---------- cartoon effects ----------
  const VOICE = { him: [138, 155, 165, 185], her: [300, 330, 350, 392] };
  function blip(who) {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    const set = VOICE[who] || VOICE.him;
    o.type = who === 'her' ? 'triangle' : 'square';
    o.frequency.setValueAtTime(set[(Math.random() * set.length) | 0], t);
    o.frequency.linearRampToValueAtTime(o.frequency.value * rand(.94, 1.06), t + .05);
    f.type = 'lowpass'; f.frequency.value = who === 'her' ? 2400 : 1300;
    env(g, t, .005, who === 'her' ? .09 : .06, .06);
    o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + .09);
  }
  function laugh(who) {
    if (!ac) return;
    const base = who === 'her' ? 420 : 190, t0 = ac.currentTime;
    const n = (Math.random() * 2 | 0) + 3;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * .12, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth';
      const fr = base * (1 - i * .06) * rand(.97, 1.03);
      o.frequency.setValueAtTime(fr * 1.15, t); o.frequency.exponentialRampToValueAtTime(fr, t + .08);
      f.type = 'bandpass'; f.frequency.value = who === 'her' ? 1100 : 750; f.Q.value = 1.4;
      env(g, t, .01, .16, .08);
      o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + .12);
    }
  }
  function popIn() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(900, t + .06);
    env(g, t, .004, .08, .08);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .12);
  }
  function chime(big = false) {
    if (!ac) return;
    const notes = big ? [76, 79, 83, 84, 88, 91] : [79, 83, 86];
    notes.forEach((m, i) => {
      const t = ac.currentTime + i * (big ? .14 : .09), o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = mtof(m);
      env(g, t, .005, .11, big ? 1.8 : 1.1);
      o.connect(g); g.connect(sfx); g.connect(verb); o.start(t); o.stop(t + 2);
    });
  }
  function boing() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(720, t + .35);
    vib.frequency.value = 18; vg.gain.value = 40; vib.connect(vg); vg.connect(o.frequency);
    env(g, t, .01, .12, .45);
    o.connect(g); g.connect(sfx); o.start(t); vib.start(t); o.stop(t + .5); vib.stop(t + .5);
  }
  function waggle() {
    if (!ac) return;
    [0, .13, .26].forEach((off, i) => {
      const t = ac.currentTime + off, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(i % 2 ? 700 : 900, t);
      env(g, t, .005, .07, .07);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .1);
    });
  }
  function heartbeat() {
    if (!ac) return;
    [[0, .5], [.22, .32]].forEach(([off, vel]) => {
      const t = ac.currentTime + off, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(40, t + .12);
      env(g, t, .005, vel, .18);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .25);
    });
  }
  function click() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 3;
    env(g, t, .001, .25, .025);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .04);
  }
  function swell() {
    if (!ac) return;
    const t = ac.currentTime;
    music.gain.cancelScheduledValues(t);
    music.gain.setValueAtTime(music.gain.value, t);
    music.gain.linearRampToValueAtTime(.6, t + 1.2);
    music.gain.linearRampToValueAtTime(.32, t + 7);
    chime(true);
    // a warm held chord under the moment
    [60, 64, 67, 71].forEach((m, i) => keys(m, t + i * .12, .06, 4.5));
  }
  function shutter() {
    if (!ac) return;
    const t = ac.currentTime;
    [[0, 4200], [.07, 2400]].forEach(([off, fq]) => {
      const n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = 1.5;
      env(g, t + off, .001, .35, .04);
      n.connect(f); f.connect(g); g.connect(sfx); n.start(t + off, rand(0, 1.5)); n.stop(t + off + .06);
    });
  }
  function kiss() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2400, t + .07);
    env(g, t, .003, .3, .08);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .12);
    const n = noise(), f = ac.createBiquadFilter(), ng = ac.createGain();
    f.type = 'highpass'; f.frequency.value = 3000;
    env(ng, t + .03, .001, .25, .03);
    n.connect(f); f.connect(ng); ng.connect(sfx); n.start(t + .03, rand(0, 1.5)); n.stop(t + .08);
  }
  function poof() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(3500, t); f.frequency.exponentialRampToValueAtTime(250, t + .35);
    env(g, t, .005, .35, .35);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .45);
  }
  function boom() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(35, t + .4);
    env(g, t, .005, .3, .5);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .6);
    for (let i = 0; i < 10; i++) {
      const tt = t + .15 + Math.random() * .8, n = noise(), f = ac.createBiquadFilter(), ng = ac.createGain();
      f.type = 'highpass'; f.frequency.value = 4000;
      env(ng, tt, .001, rand(.03, .09), .02);
      n.connect(f); f.connect(ng); ng.connect(sfx); n.start(tt, rand(0, 1.5)); n.stop(tt + .04);
    }
  }
  function chop() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2;
    env(g, t, .001, .3, .05);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .08);
  }
  function thunder() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(true), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(110, t + 2.5);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, t + .04);
    g.gain.exponentialRampToValueAtTime(.3, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + 3);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t); n.stop(t + 3.1);
  }
  function slam() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(38, t + .25);
    env(g, t, .002, .8, .35);
    o.connect(g); g.connect(sfx); o.connect(verb); o.start(t); o.stop(t + .45);
    const n = noise(), f = ac.createBiquadFilter(), ng = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 1400;
    env(ng, t, .001, .5, .15);
    n.connect(f); f.connect(ng); ng.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .2);
  }
  function knock() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(90, t + .06);
    env(g, t, .001, .5, .08);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .12);
    const n = noise(), f = ac.createBiquadFilter(), ng = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.5;
    env(ng, t, .001, .35, .04);
    n.connect(f); f.connect(ng); ng.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .06);
  }
  function crack() {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(90, t + .18);
    env(g, t, .002, .12, .2);
    o.connect(g); g.connect(sfx); o.connect(verb); o.start(t); o.stop(t + .25);
    const n = noise(), f = ac.createBiquadFilter(), ng = ac.createGain();
    f.type = 'highpass'; f.frequency.value = 1500;
    env(ng, t, .001, .4, .1);
    n.connect(f); f.connect(ng); ng.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .14);
  }
  // pull the music right down for a big moment, then bring it back
  function hush(on) {
    if (!ac) return;
    music.gain.cancelScheduledValues(ac.currentTime);
    music.gain.setTargetAtTime(on ? .03 : .32, ac.currentTime, on ? .25 : 1.5);
  }
  function munch() {
    if (!ac) return;
    [0, .16, .32].forEach(off => {
      const t = ac.currentTime + off, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = rand(600, 1100); f.Q.value = 1.5;
      env(g, t, .004, .14, .07);
      n.connect(f); f.connect(g); g.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .1);
    });
  }
  function clink() {
    if (!ac) return;
    const t = ac.currentTime;
    [2400, 3170].forEach(fr => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = fr * rand(.98, 1.02);
      env(g, t, .002, .035, .25);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .3);
    });
  }
  function step() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = rand(500, 800);
    env(g, t, .003, .12, .06);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t, rand(0, 1.5)); n.stop(t + .1);
  }
  function whoosh() {
    if (!ac) return;
    const t = ac.currentTime, n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3000, t + .6);
    env(g, t, .3, .25, .4);
    n.connect(f); f.connect(g); g.connect(sfx); n.start(t); n.stop(t + .8);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('empress-muted', m ? '1' : '0'); } catch (e) {}
    if (ac) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.1);
  }

  return { init, step, munch, clink, heartbeat, click, swell, shutter, kiss, poof, boom, chop, thunder, slam, knock, setMood, rainStop, rainStart, crack, hush, blip, laugh, popIn, chime, boing, waggle, whoosh, setMuted, isMuted: () => muted };
})();
