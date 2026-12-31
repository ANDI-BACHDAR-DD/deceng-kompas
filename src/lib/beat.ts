/** The guideline asks for 100 to 120 presses a minute. The middle leaves room on both sides. */
export const PRESSES = 110;
/** After this many presses, two breaths, for those who have learned it. */
export const ROUND = 30;

/** A click for every press. The sound card keeps the time. `onPress` runs about when the click is heard. */
export async function beat(onPress: (count: number) => void): Promise<() => void> {
  const context = new AudioContext({ latencyHint: "interactive" });
  await context.resume();
  const zero = context.currentTime + 0.1;
  const step = 60 / PRESSES;
  let written = 0;
  let told = 0;
  const run = () => {
    while (zero + written * step < context.currentTime + 1) {
      const at = zero + written * step;
      const tone = context.createOscillator();
      const valve = context.createGain();
      // The last five of a round are higher, so that the hands know what comes without looking.
      tone.frequency.value = written % ROUND >= ROUND - 5 ? 1_320 : 880;
      valve.gain.setValueAtTime(0, at);
      valve.gain.linearRampToValueAtTime(0.9, at + 0.004);
      valve.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
      tone.connect(valve).connect(context.destination);
      tone.start(at);
      tone.stop(at + 0.1);
      written++;
    }
    while (zero + told * step <= context.currentTime) onPress(++told);
  };
  run();
  const timer = setInterval(run, 25);
  return () => {
    clearInterval(timer);
    void context.close();
  };
}
