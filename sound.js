// Synthesize an original quiet soundscape. No audio is loaded or started
// until a visitor uses the sound button. The same context is reused on toggle.
window.TuesdaySound = (() => {
  let context, master, air, breeze, room, music, muted = true, scene = "quay", step=0;
  let levels={volume:.65,music:.45,environment:.62,notifications:true};
  const outside=()=>scene==="quay"||scene==="roof";
  function create() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error("Audio unavailable");
    context = new Context();
    master = context.createGain(); master.gain.value = 0; master.connect(context.destination);
    const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + .035 * (Math.random() * 2 - 1)) / 1.027;
      samples[i] = last * 3.5;
    }
    const noise = context.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    air = context.createBiquadFilter(); air.type = "lowpass"; air.frequency.value = 1200;
    breeze=context.createGain();noise.connect(air); air.connect(breeze);breeze.connect(master);noise.start();
    const hum = context.createOscillator(); hum.type = "sine"; hum.frequency.value = 137.5;
    room = context.createGain(); room.gain.value = .012;
    hum.connect(room); room.connect(master); hum.start();
    music=context.createGain();music.connect(master);
    const pitches=[220,0,329.63,0,293.66,246.94,0,196,0,261.63,0,246.94];
    setInterval(()=>{
      if(muted||context.state!=="running"||document.hidden)return;
      const hz=pitches[step++%pitches.length];if(!hz)return;
      const t=context.currentTime,osc=context.createOscillator(),g=context.createGain();
      osc.type="sine";osc.frequency.value=outside()?hz:hz*.75;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.070,t+.16);
      g.gain.exponentialRampToValueAtTime(.0001,t+1.50);osc.connect(g);g.connect(music);
      osc.start();osc.stop(t+1.54);osc.onended=()=>{osc.disconnect();g.disconnect();};
    },840);
    tune();
  }
  function tune() {
    if (!context) return;
    const t = context.currentTime;
    air.frequency.setTargetAtTime(outside()?1550:480,t,.3);
    room.gain.setTargetAtTime((outside()?.009:.04)*levels.environment,t,.3);
    breeze.gain.setTargetAtTime(levels.environment,t,.15);music.gain.setTargetAtTime(levels.music,t,.15);
    master.gain.setTargetAtTime(muted?0:levels.volume*.40,t,.08);
  }
  return {
    async toggle() {
      if (!context) create();
      if (muted) await context.resume();
      muted = !muted;
      tune();
      return !muted;
    },
    setScene(value) { scene = value; tune(); },
    setLevels(value) { levels=value;tune(); },
    chime() {
      if (!context || muted || !levels.notifications) return;
      for (const [index, pitch] of [660, 990].entries()) {
        const tone = context.createOscillator(), gain = context.createGain();
        const t = context.currentTime + index * .09;
        tone.type = "sine"; tone.frequency.value = pitch; gain.gain.setValueAtTime(.001,t);
        gain.gain.exponentialRampToValueAtTime(.095,t+.012);
        gain.gain.exponentialRampToValueAtTime(.001,t+.66);
        tone.connect(gain); gain.connect(master); tone.start(t); tone.stop(t+.69);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      }
    }
  };
})();
