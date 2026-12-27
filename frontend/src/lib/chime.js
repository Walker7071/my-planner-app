/** Two short notes, for a timer that has run out. */
export function chime() {
  const audio = new AudioContext();
  [660, 880].forEach((frequency, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + i * 0.25;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.6);
  });
  setTimeout(() => audio.close(), 1500);
}
