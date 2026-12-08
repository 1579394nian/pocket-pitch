// Every sound in Pocket Pitch is synthesized with WebAudio: no audio files, no
// network, nothing to load. A kick is a low thump, a whistle is two tones, a goal
// is a swell of crowd noise. Sound starts only after a user gesture (the browser
// demands it) and M mutes everything.
export function createSound() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const len = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A boot hitting the ball. */
    kick(power) {
      tone(150 + power * 60, 0.09, 'sine', 0.5, 60);
      noise(0.06, 0.25, 900);
    },
    /** A pass is a softer kick. */
    pass() {
      tone(190, 0.07, 'sine', 0.3, 90);
    },
    /** The referee's whistle: one blast, or two for full time. */
    whistle(double) {
      tone(2350, 0.22, 'square', 0.12);
      if (double) setTimeout(() => tone(2350, 0.4, 'square', 0.12), 260);
    },
    /** The crowd rising as the ball crosses the line. */
    goalCheer() {
      noise(1.4, 0.5, 700);
      noise(1.1, 0.35, 1400);
      tone(523, 0.5, 'triangle', 0.12, 784);
    },
    /** A tackle landing. */
    tackle() {
      noise(0.08, 0.3, 500);
    },
  };
}
