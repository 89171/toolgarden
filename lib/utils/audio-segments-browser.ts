import { loadFfmpeg } from './audio-browser';
import { getAudioFileExtension, type AudioProcessingProgress } from './audio';
type FFmpegInstance = import('@ffmpeg/ffmpeg').FFmpeg;

async function cleanupFiles(instance: FFmpegInstance, names: string[]) {
  await Promise.all(names.map(name => instance.deleteFile(name).catch(() => {})));
}

/** Write the source once and keep only one decoded WAV segment in memory. */
export async function* extractAudioSegments(
  file: File,
  ranges: ReadonlyArray<{ start: number; end: number }>,
  onProgress?: (progress: AudioProcessingProgress) => void,
): AsyncGenerator<{ ok: true; index: number; file: File } | { ok: false }> {
  let instance: FFmpegInstance | null = null;
  const prefix = `speech-${crypto.randomUUID()}`;
  const inputName = `${prefix}.${getAudioFileExtension(file.name) || 'media'}`;
  const outputName = `${prefix}.wav`;
  try {
    instance = await loadFfmpeg(onProgress);
    const { fetchFile } = await import('@ffmpeg/util');
    await instance.writeFile(inputName, await fetchFile(file));
    for (const [index, range] of ranges.entries()) {
      if (!Number.isFinite(range.start) || !Number.isFinite(range.end) || range.start < 0 || range.end <= range.start) {
        yield { ok: false }; return;
      }
      const exitCode = await instance.exec([
        '-ss', String(range.start), '-i', inputName, '-t', String(range.end - range.start),
        '-map', '0:a:0', '-vn', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', outputName,
      ], 10 * 60 * 1000);
      if (exitCode !== 0) { yield { ok: false }; return; }
      const bytes = await instance.readFile(outputName);
      if (typeof bytes === 'string') { yield { ok: false }; return; }
      const audio = new File([new Uint8Array(bytes).buffer], 'speech.wav', { type: 'audio/wav' });
      await cleanupFiles(instance, [outputName]);
      yield { ok: true, index, file: audio };
    }
  } catch { yield { ok: false }; }
  finally { if (instance) await cleanupFiles(instance, [inputName, outputName]); }
}
