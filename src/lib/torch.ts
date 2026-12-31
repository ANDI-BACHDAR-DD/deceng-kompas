/** The lamp beside the camera is reached through the camera. These names are not in the DOM types. */
type TorchTrack = Omit<MediaStreamTrack, "getCapabilities"> & { getCapabilities?: () => MediaTrackCapabilities & { torch?: boolean } };
export type Torch = { set: (on: boolean) => Promise<void>; stop: () => void };

/** Null when this phone or browser has no lamp to offer. Throws when somebody says no. */
export async function openTorch(): Promise<Torch | null> {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 320 } }, audio: false });
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") throw error;
    return null;
  }
  const track = stream.getVideoTracks()[0];
  const stop = () => stream.getTracks().forEach((each) => each.stop());
  if (!track || !(track as TorchTrack).getCapabilities?.().torch) {
    stop();
    return null;
  }
  return { set: (on) => track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }), stop };
}
