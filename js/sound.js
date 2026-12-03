// Mechanical keyboard and mouse sounds, synthesized in the browser (no audio files).
// Browsers only allow sound after the visitor's first click or key press.
(function () {
  const MUTED_KEY = 'sound-muted';
  let audio = null;
  let noise = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTED_KEY) === '1'; } catch { /* storage blocked: start unmuted */ }

  function output() {
    if (!audio) {
      audio = new AudioContext();
      noise = audio.createBuffer(1, audio.sampleRate * 0.1, audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }

  function fadingGain(context, volume, seconds) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    gain.connect(context.destination);
    return gain;
  }

  // The sharp "click" of a switch: a short burst of noise around one pitch.
  function tick(pitch, volume, seconds) {
    const context = output();
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    filter.Q.value = 1.2;
    source.connect(filter).connect(fadingGain(context, volume, seconds));
    source.start();
    source.stop(context.currentTime + seconds);
  }

  // The low "thock" of a key bottoming out.
  function thock(volume, seconds) {
    const context = output();
    const tone = context.createOscillator();
    tone.frequency.setValueAtTime(150, context.currentTime);
    tone.frequency.exponentialRampToValueAtTime(55, context.currentTime + seconds);
    tone.connect(fadingGain(context, volume, seconds));
    tone.start();
    tone.stop(context.currentTime + seconds);
  }

  const audible = (play) => () => { if (!muted) play(); };

  // The server racks: a low looping rumble, panned to the right where they stand.
  let hum = null;
  function setHum(on) {
    if (on === Boolean(hum)) return;
    if (!on) { hum.source.stop(); hum = null; return; }
    const context = output();
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const rumble = context.createBiquadFilter();
    rumble.type = 'lowpass';
    rumble.frequency.value = 170;
    const volume = context.createGain();
    const side = context.createStereoPanner();
    side.pan.value = 0.6;
    source.connect(rumble).connect(volume).connect(side).connect(context.destination);
    source.start();
    hum = { source, volume };
    applyMuteToHum();
  }
  function applyMuteToHum() {
    if (hum) hum.volume.gain.value = muted ? 0 : 0.22;
  }
  // The mute switch lives on the monitor's desktop, which is a separate page: hear its change here too.
  window.addEventListener('storage', (event) => {
    if (event.key !== MUTED_KEY) return;
    muted = event.newValue === '1';
    applyMuteToHum();
  });

  window.ResumeSound = {
    keyDown: audible(() => { tick(1800 + Math.random() * 900, 0.5, 0.04); thock(0.35, 0.07); }),
    keyUp: audible(() => tick(3200 + Math.random() * 600, 0.15, 0.025)),
    click: audible(() => tick(4200, 0.35, 0.02)),
    setHum,
    isMuted: () => muted,
    toggleMuted() {
      muted = !muted;
      applyMuteToHum();
      try { localStorage.setItem(MUTED_KEY, muted ? '1' : '0'); } catch { /* choice lasts this visit only */ }
      return muted;
    },
  };
})();
