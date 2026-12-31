import { roundLength, SOS, WHISTLE, type Pace } from "./morse";

/** How far ahead the notes are written down, in seconds. Enough for a browser that wakes the app only now and then. */
const AHEAD = 12;
/** A note that starts at full strength clicks. Five thousandths of a second are enough to prevent it. */
const EDGE = 0.005;

/** Not in the DOM types yet: tells an iPhone to play although its silent switch is on. */
type WithSession = Navigator & { audioSession?: { type: string } };

export type Whistle = { stop: () => void };

/**
 * One pure tone, opened and closed in the rhythm of SOS. The sound card keeps the time, so the rhythm stays exact
 * however busy the phone is. `elapsed` is how long the signal has been running, so that sound and light agree.
 */
export async function blow(pace: Pace, elapsed: () => number): Promise<Whistle> {
  const session = (navigator as WithSession).audioSession;
  if (session) session.type = "playback";
  const context = new AudioContext({ latencyHint: "interactive" });
  await context.resume();
  const tone = context.createOscillator();
  const valve = context.createGain();
  tone.type = "sine";
  tone.frequency.value = WHISTLE;
  valve.gain.value = 0;
  tone.connect(valve).connect(context.destination);
  tone.start();
  const zero = context.currentTime - elapsed();
  const whole = roundLength(pace);
  let round = Math.floor(elapsed() / whole);
  const write = () => {
    while (zero + round * whole < context.currentTime + AHEAD) {
      for (const { from, to } of SOS) {
        const [on, off] = [zero + round * whole + from, zero + round * whole + to];
        if (off <= context.currentTime + 0.02) continue;
        const start = Math.max(on, context.currentTime);
        valve.gain.setValueAtTime(0, start);
        valve.gain.linearRampToValueAtTime(1, start + EDGE);
        valve.gain.setValueAtTime(1, off - EDGE);
        valve.gain.linearRampToValueAtTime(0, off);
      }
      round++;
    }
  };
  write();
  const timer = setInterval(write, 1_000);
  return {
    stop() {
      clearInterval(timer);
      tone.stop();
      tone.disconnect();
      void context.close();
      if (session) session.type = "auto";
    },
  };
}
