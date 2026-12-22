export function toBuffer(channels: Float32Array[], sampleRate: number): AudioBuffer {
  const { length } = channels[0];
  const buffer = new AudioBuffer({ length, numberOfChannels: channels.length, sampleRate });
  channels.forEach((channel, i) => buffer.getChannelData(i).set(channel));
  return buffer;
}

// Copies the samples the first time they are played: all of them at once would freeze a frame.
export function lazyBuffer(channels: Float32Array[], sampleRate: number): () => AudioBuffer {
  let buffer: AudioBuffer | undefined;
  return () => (buffer ??= toBuffer(channels, sampleRate));
}
