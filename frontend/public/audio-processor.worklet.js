// AudioWorklet for PCM16 capture and resampling
// This runs on the audio rendering thread for low-latency processing

class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 4096;
    this.inputBuffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    this.targetSampleRate = 16000;
    this.sourceSampleRate = sampleRate; // Global from AudioWorkletGlobalScope
    this.resampleRatio = this.sourceSampleRate / this.targetSampleRate;
    this.resampleBuffer = new Float32Array(Math.ceil(this.bufferSize / this.resampleRatio) + 1);
    this.resampleIndex = 0;

    // Audio quality metrics
    this.rmsSum = 0;
    this.rmsCount = 0;
    this.peak = 0;
    this.clippingCount = 0;
    this.silenceFrames = 0;
    this.totalFrames = 0;

    this.port.onmessage = (event) => {
      if (event.data.type === 'getMetrics') {
        this.sendMetrics();
      } else if (event.data.type === 'resetMetrics') {
        this.resetMetrics();
      }
    };
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const channelData = input[0]; // Mono input
    if (!channelData) return true;

    // Process each sample
    for (let i = 0; i < channelData.length; i++) {
      const sample = channelData[i];

      // Update metrics
      const absSample = Math.abs(sample);
      this.rmsSum += sample * sample;
      this.rmsCount++;
      this.peak = Math.max(this.peak, absSample);

      if (absSample >= 0.99) {
        this.clippingCount++;
      }

      if (absSample < 0.001) {
        this.silenceFrames++;
      }
      this.totalFrames++;

      // Add to input buffer for resampling
      this.inputBuffer[this.bufferIndex++] = sample;

      // When buffer is full, resample and send
      if (this.bufferIndex >= this.bufferSize) {
        this.resampleAndSend();
        this.bufferIndex = 0;
      }
    }

    return true; // Keep processor alive
  }

  resampleAndSend() {
    const outputLength = Math.floor(this.bufferSize / this.resampleRatio);
    let inputIndex = 0;

    for (let i = 0; i < outputLength; i++) {
      const srcIndex = i * this.resampleRatio;
      const idx = Math.floor(srcIndex);
      const frac = srcIndex - idx;

      // Linear interpolation for resampling
      let sample;
      if (idx + 1 < this.bufferSize) {
        sample = this.inputBuffer[idx] * (1 - frac) + this.inputBuffer[idx + 1] * frac;
      } else {
        sample = this.inputBuffer[idx];
      }

      // Clamp to [-1, 1]
      sample = Math.max(-1, Math.min(1, sample));

      // Convert to PCM16
      const pcm16 = Math.round(sample * 32767);
      this.resampleBuffer[this.resampleIndex++] = pcm16 / 32768; // Store as normalized float for now
    }

    // Send resampled audio as Int16Array
    const pcm16Array = new Int16Array(outputLength);
    for (let i = 0; i < outputLength; i++) {
      const sample = Math.max(-1, Math.min(1, this.resampleBuffer[i]));
      pcm16Array[i] = Math.round(sample * 32767);
    }

    this.port.postMessage({
      type: 'audio',
      audio: pcm16Array.buffer,
      sampleRate: this.targetSampleRate
    }, [pcm16Array.buffer]); // Transfer ownership
  }

  sendMetrics() {
    const rms = this.rmsCount > 0 ? Math.sqrt(this.rmsSum / this.rmsCount) : 0;
    const clippingPercent = this.rmsCount > 0 ? (this.clippingCount / this.rmsCount) * 100 : 0;
    const silencePercent = this.totalFrames > 0 ? (this.silenceFrames / this.totalFrames) * 100 : 0;

    this.port.postMessage({
      type: 'metrics',
      rms: rms,
      peak: this.peak,
      clippingPercent: clippingPercent,
      silencePercent: silencePercent,
      level: rms // Normalized 0-1
    });
  }

  resetMetrics() {
    this.rmsSum = 0;
    this.rmsCount = 0;
    this.peak = 0;
    this.clippingCount = 0;
    this.silenceFrames = 0;
    this.totalFrames = 0;
  }
}

registerProcessor('audio-processor', AudioProcessor);