/* ==========================================================================
   GEW INTRO AUDIO ENGINE
   --------------------------------------------------------------------------
   Everything here is synthesised in real time with the Web Audio API —
   there are no music/sound files to load, so there's nothing to be
   copyrighted, nothing to download, and nothing to slow the intro down.

   Exposes window.GEWAudio with a small set of methods that cinema.js calls
   at the right moments in the timeline:
     .armAutoResume()   — unlocks audio on the first tap/click/key, in case
                           the browser blocked autoplay (all browsers require
                           a user gesture before audio can play with sound)
     .startPad()        — begins the soft ambient background bed, fading in
     .swellPad()         — gentle rise in the pad as the house comes alive
     .stopPad()          — fades the pad out completely
     .whoosh()           — soft transition swoosh
     .spark()             — quick electric hum/crackle (inverter/battery/stabilizer)
     .shimmer()           — bright, airy chime run for the solar panel moment
     .chime()             — clean uplifting chime (logo reveal / site load)
     .muteAll()/.unmuteAll()/.toggleMute() — instant mute for the sound button
   ========================================================================== */
(function(){

    const AudioEngine = {
        ctx: null,
        master: null,
        padGain: null,
        padNodes: [],
        padStarted: false,
        muted: false,
        _noiseBuffer: null,
        _resumeArmed: false,

        ensureContext(){
            if(this.ctx) return this.ctx;
            const AC = window.AudioContext || window.webkitAudioContext;
            if(!AC) return null;
            this.ctx = new AC();
            this.master = this.ctx.createGain();
            this.master.gain.value = 1;
            this.master.connect(this.ctx.destination);
            return this.ctx;
        },

        resume(){
            const ctx = this.ensureContext();
            if(ctx && ctx.state === "suspended"){
                ctx.resume().catch(() => {});
            }
        },

        // Browsers require a user gesture before audio can play with sound.
        // We try to start immediately, and if that's blocked, the very
        // first tap/click/key *anywhere* on the page quietly unlocks it for
        // whatever's left — capture phase + a broad event list so it fires
        // no matter what element is tapped first.
        armAutoResume(){
            if(this._resumeArmed) return;
            this._resumeArmed = true;
            const tryResume = () => this.resume();
            ["pointerdown", "touchstart", "mousedown", "click", "keydown"].forEach(evt => {
                window.addEventListener(evt, tryResume, { passive: true, capture: true });
                document.addEventListener(evt, tryResume, { passive: true, capture: true });
            });
        },

        noiseBuffer(){
            const ctx = this.ensureContext();
            if(!ctx) return null;
            if(this._noiseBuffer) return this._noiseBuffer;
            const len = ctx.sampleRate * 2;
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for(let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            this._noiseBuffer = buf;
            return buf;
        },

        /* ---------------- one-shot sound effects ---------------- */

        // soft whoosh — camera / scene transitions
        whoosh(peak = 0.11, duration = 0.9){
            const ctx = this.ensureContext(); if(!ctx) return;
            const t0 = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer();
            const bp = ctx.createBiquadFilter();
            bp.type = "bandpass";
            bp.Q.value = 0.7;
            bp.frequency.setValueAtTime(220, t0);
            bp.frequency.exponentialRampToValueAtTime(1800, t0 + duration * 0.55);
            bp.frequency.exponentialRampToValueAtTime(400, t0 + duration);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(peak, t0 + duration * 0.35);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            src.connect(bp); bp.connect(g); g.connect(this.master);
            src.start(t0);
            src.stop(t0 + duration + 0.05);
        },

        // quick electric hum/spark — an equipment node powering up
        spark(pitch = 1){
            const ctx = this.ensureContext(); if(!ctx) return;
            const t0 = ctx.currentTime;
            const dur = 0.24;

            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer();
            const hp = ctx.createBiquadFilter();
            hp.type = "highpass"; hp.frequency.value = 1600 * pitch;
            const bp = ctx.createBiquadFilter();
            bp.type = "bandpass"; bp.frequency.value = 2800 * pitch; bp.Q.value = 5;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(this.master);
            src.start(t0); src.stop(t0 + dur + 0.05);

            // a small tonal "tick" underneath gives it body/electric character
            const osc = ctx.createOscillator();
            osc.type = "square";
            osc.frequency.setValueAtTime(170 * pitch, t0);
            osc.frequency.exponentialRampToValueAtTime(55 * pitch, t0 + 0.1);
            const og = ctx.createGain();
            og.gain.setValueAtTime(0.045, t0);
            og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
            osc.connect(og); og.connect(this.master);
            osc.start(t0); osc.stop(t0 + 0.15);
        },

        // bright, airy shimmer — sunlight reaching the solar panel
        shimmer(duration = 1.6){
            const ctx = this.ensureContext(); if(!ctx) return;
            const t0 = ctx.currentTime;
            const notes = [1046.5, 1318.5, 1568.0, 2093.0]; // C6 E6 G6 C7
            notes.forEach((freq, i) => {
                const start = t0 + (i * duration) / notes.length * 0.85;
                const osc = ctx.createOscillator();
                osc.type = "sine";
                osc.frequency.value = freq;
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.0001, start);
                g.gain.exponentialRampToValueAtTime(0.045, start + 0.06);
                g.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);
                const lfo = ctx.createOscillator();
                lfo.frequency.value = 5;
                const lfoGain = ctx.createGain();
                lfoGain.gain.value = 4;
                lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
                osc.connect(g); g.connect(this.master);
                osc.start(start); lfo.start(start);
                osc.stop(start + 1.0); lfo.stop(start + 1.0);
            });
        },

        // clean, uplifting chime — logo reveal + final "site is ready" beat
        chime(peak = 0.09){
            const ctx = this.ensureContext(); if(!ctx) return;
            const t0 = ctx.currentTime;
            const chord = [523.25, 659.25, 784.0, 1046.5]; // C5 E5 G5 C6
            chord.forEach((freq, i) => {
                const start = t0 + i * 0.045;
                const osc = ctx.createOscillator();
                osc.type = "sine";
                osc.frequency.value = freq;
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.0001, start);
                g.gain.exponentialRampToValueAtTime(peak, start + 0.04);
                g.gain.exponentialRampToValueAtTime(0.0001, start + 1.7);
                osc.connect(g); g.connect(this.master);
                osc.start(start); osc.stop(start + 1.8);
            });
        },

        /* ---------------- ambient background pad ---------------- */

        startPad(fadeInDuration = 2.8){
            const ctx = this.ensureContext(); if(!ctx) return;
            if(this.padStarted) return;
            this.padStarted = true;
            const t0 = ctx.currentTime;

            this.padGain = ctx.createGain();
            this.padGain.gain.setValueAtTime(0.0001, t0);
            this.padGain.gain.exponentialRampToValueAtTime(0.045, t0 + fadeInDuration);
            this.padGain.connect(this.master);

            const freqs = [130.81, 164.81, 196.0, 261.63]; // soft C major pad, low
            this.padNodes = freqs.map((f, i) => {
                const osc = ctx.createOscillator();
                osc.type = i % 2 === 0 ? "sine" : "triangle";
                osc.frequency.value = f;
                const g = ctx.createGain();
                g.gain.value = 0.5;
                const lfo = ctx.createOscillator();
                lfo.frequency.value = 0.07 + i * 0.015;
                const lfoGain = ctx.createGain();
                lfoGain.gain.value = 1.1;
                lfo.connect(lfoGain); lfoGain.connect(osc.detune);
                osc.connect(g); g.connect(this.padGain);
                osc.start(t0); lfo.start(t0);
                return { osc, lfo };
            });
        },

        // a gentle rise as the house comes alive with power
        swellPad(targetLevel = 0.07, duration = 1.6){
            if(!this.padGain || !this.ctx) return;
            const t0 = this.ctx.currentTime;
            this.padGain.gain.cancelScheduledValues(t0);
            this.padGain.gain.setValueAtTime(this.padGain.gain.value, t0);
            this.padGain.gain.linearRampToValueAtTime(targetLevel, t0 + duration);
        },

        stopPad(fadeOutDuration = 1.1){
            if(!this.padGain || !this.ctx || !this.padStarted){ return; }
            const ctx = this.ctx;
            const t0 = ctx.currentTime;
            this.padGain.gain.cancelScheduledValues(t0);
            this.padGain.gain.setValueAtTime(this.padGain.gain.value, t0);
            this.padGain.gain.linearRampToValueAtTime(0.0001, t0 + fadeOutDuration);
            const nodesToStop = this.padNodes;
            this.padStarted = false;
            setTimeout(() => {
                nodesToStop.forEach(n => {
                    try { n.osc.stop(); n.lfo.stop(); } catch(e) { /* already stopped */ }
                });
            }, (fadeOutDuration + 0.2) * 1000);
        },

        /* ---------------- mute control ---------------- */

        muteAll(fade = 0.25){
            const ctx = this.ensureContext(); if(!ctx) return;
            this.muted = true;
            const t0 = ctx.currentTime;
            this.master.gain.cancelScheduledValues(t0);
            this.master.gain.setValueAtTime(this.master.gain.value, t0);
            this.master.gain.linearRampToValueAtTime(0.0001, t0 + fade);
        },

        unmuteAll(fade = 0.25){
            const ctx = this.ensureContext(); if(!ctx) return;
            this.muted = false;
            this.resume();
            const t0 = ctx.currentTime;
            this.master.gain.cancelScheduledValues(t0);
            this.master.gain.setValueAtTime(this.master.gain.value, t0);
            this.master.gain.linearRampToValueAtTime(1, t0 + fade);
        },

        toggleMute(){
            if(this.muted){ this.unmuteAll(); } else { this.muteAll(); }
            return this.muted;
        }
    };

    window.GEWAudio = AudioEngine;
})();
