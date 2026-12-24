// Som e vibração do alarme. Os navegadores só liberam áudio depois que a pessoa toca na tela uma vez.
let context: AudioContext | null = null;
export function prepareSound() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // Aparelho sem suporte a áudio: a tela vermelha e a vibração continuam funcionando.
  }
}
/** Toca a sirene e devolve a função que a interrompe. */
export function playSiren(seconds = 30) {
  prepareSound();
  const vibrate = () => {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([500, 150, 500, 150, 900]);
  };
  vibrate();
  const pulse = setInterval(vibrate, 2600);
  let tone: OscillatorNode | null = null;
  if (context) {
    tone = context.createOscillator();
    const volume = context.createGain();
    volume.gain.value = 0.4;
    tone.type = 'sawtooth';
    const start = context.currentTime;
    for (let i = 0; i < seconds * 2; i++) tone.frequency.setValueAtTime(i % 2 ? 980 : 640, start + i * 0.5);
    tone.connect(volume).connect(context.destination);
    tone.start();
  }
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    clearInterval(pulse);
    clearTimeout(limit);
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0);
    tone?.stop();
    tone?.disconnect();
  };
  const limit = setTimeout(stop, seconds * 1000);
  return stop;
}
