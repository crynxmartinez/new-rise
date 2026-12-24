export const DEFAULT_MUSIC_VOLUME = 18;
export const musicVolume = (value) =>
  Number.isInteger(value)
    ? Math.min(100, Math.max(0, value))
    : DEFAULT_MUSIC_VOLUME;

// Called only after the gameplay UI loaded; fetch/decode only after an opted-in gesture.
export function innMusic(
  onUnavailable,
  load = async (context) => {
    const response = await fetch(
      new URL("./src/lanterns.flac", document.baseURI),
    );
    if (!response.ok) throw new Error("Theme request failed");
    return context.decodeAudioData(await response.arrayBuffer());
  },
) {
  let context,
    volume,
    source,
    stopping,
    buffer,
    loading,
    blocked = false;
  let foreground = true,
    enabled = false,
    percent = DEFAULT_MUSIC_VOLUME;
  let offset = 0,
    startedAt = 0;

  const shouldPlay = () =>
    !!context &&
    context.state === "running" &&
    foreground &&
    enabled &&
    percent > 0;
  function stop() {
    if (!source) return;
    offset =
      (offset + Math.max(0, context.currentTime - startedAt)) % buffer.duration;
    const old = source;
    source = undefined;
    stopping = old;
    old.stop(context.currentTime + 0.035);
  }
  function gain(value) {
    if (!volume) return;
    const now = context.currentTime;
    if (typeof volume.gain.cancelAndHoldAtTime === "function")
      volume.gain.cancelAndHoldAtTime(now);
    else volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(value, now, 0.008);
  }
  function failed(error) {
    blocked = true;
    onUnavailable?.(error);
  }
  function update() {
    if (!shouldPlay()) {
      gain(0);
      stop();
      return;
    }
    if (blocked || stopping) return;
    if (!buffer) {
      if (!loading) {
        loading = Promise.resolve()
          .then(() => load(context))
          .then((decoded) => {
            buffer = decoded;
            // A mute, zero-volume change, or hidden tab during decode wins.
            update();
          }, failed)
          .finally(() => {
            loading = undefined;
          });
      }
      return;
    }
    gain(percent / 100);
    if (source) return;
    try {
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(volume);
      startedAt = context.currentTime;
      source.start(startedAt, offset);
      const current = source;
      current.onended = () => {
        current.disconnect();
        if (stopping === current) {
          stopping = undefined;
          update();
        }
      };
    } catch (error) {
      source?.disconnect();
      source = undefined;
      failed(error);
    }
  }
  return {
    attach(next) {
      context = next;
      volume = context.createGain();
      volume.gain.value = 0;
      volume.connect(context.destination);
      update();
    },
    configure(settings) {
      enabled = settings.sound === true;
      percent = musicVolume(settings.musicVolume);
      update();
    },
    foreground(on) {
      foreground = on;
      update();
    },
    unlocked() {
      blocked = false;
      update();
    },
  };
}
