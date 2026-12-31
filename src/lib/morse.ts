/** Length of a dot in seconds. With the dark after it that makes two flashes a second, below the three that can harm people with epilepsy. */
export const DOT = 0.24;
export const WHISTLE = 3_150;

export type Flash = { from: number; to: number };

/** SOS as the one sign it is: three dots, three dashes, three dots, with no longer pauses between the letters. */
export const SOS: readonly Flash[] = [..."...---..."].reduce<Flash[]>((all, sign) => {
  const from = all.length ? all[all.length - 1]!.to + DOT : 0;
  return [...all, { from, to: from + (sign === "." ? DOT : 3 * DOT) }];
}, []);
export const SOS_LENGTH = SOS[SOS.length - 1]!.to;

/** "steady" repeats after the pause between two words. "listen" is quiet for long enough to hear an answer, and saves battery. */
export type Pace = "steady" | "listen";
export const roundLength = (pace: Pace): number => (pace === "steady" ? SOS_LENGTH + 7 * DOT : 30);

/** Seconds from now until the signal changes, so that a clock can sleep in between. */
export function untilChange(seconds: number, pace: Pace): number {
  const whole = roundLength(pace);
  const t = seconds % whole;
  const next = SOS.flatMap(({ from, to }) => [from, to]).find((edge) => edge > t + 0.001) ?? whole;
  return next - t;
}

/** Whether the sound and the light are on, some seconds after the start. */
export function isOn(seconds: number, pace: Pace): boolean {
  if (seconds < 0) return false;
  const t = seconds % roundLength(pace);
  return SOS.some(({ from, to }) => t >= from && t < to);
}
