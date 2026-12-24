import { defineToolContent } from './define';
export const videoSubtitlesContent = defineToolContent({
  zh: {
    overview: ['视频自动字幕使用 Whisper 在浏览器本地识别视频中的语音，保留每段话的起止时间。视频文件无需上传服务器，也无需 API Key。首次使用需要联网下载模型。', '识别完成后可以播放视频检查字幕，修改每条字幕文字和时间，下载独立字幕文件，或者把字幕烧录到视频画面并导出 MP4。'],
    steps: [['选择视频', '选择带语音的视频，文件不超过 300 MB，无固定时长上限。'], ['识别并校对', '选择中文、英文或自动检测，等待模型加载和识别，对照预览校对文字和时间。'], ['选择输出', '下载 SRT 或 VTT 供播放器加载，或导出带永久字幕画面的 MP4。']],
    scenarios: [['教程字幕', '为录屏教学生成初稿，检查技术名词后输出字幕视频。'], ['访谈整理', '保留访谈语音的分段时间轴，校对人名和口头表达。'], ['静音观看', '为社交平台短视频添加永久字幕，方便观众静音阅读。']],
    notes: ['口音、多人重叠和背景噪声可能造成错字或遗漏，发布前请完整校对。', '模型下载依赖网络；语音逐段提取并识别，完成后释放当前片段的音频。整段视频仍需载入本地处理内存。', '烧录字幕会重编码整段视频，长视频可能耗时较久、占用大量内存甚至失败，字幕无法关闭；可选择 SRT 或 VTT 避免视频重编码。'],
    specs: [['识别模型', '量化版多语言 Xenova/whisper-base。'], ['视频限制', '最大 300 MB，无固定时长上限；按 60 秒分段识别，每段前后保留最多 5 秒上下文。需包含可解码的音轨。'], ['识别语言', '自动检测、中文、英文；识别原文，不翻译。'], ['字幕格式', 'UTF-8 SRT、WebVTT，时间单位为秒。'], ['视频输出', '复用本地 MP4 重编码管线并保留音轨，依赖浏览器编码支持。'], ['字幕样式', '底部居中白字配深色背景，自动按画面宽度换行。']],
    reference: [['时间轴字幕', '每条字幕包含开始、结束时间和文字。'], ['烧录字幕', '将字幕绘制到视频帧，使文字成为画面的一部分。']],
    faq: [{ question: '视频会上传吗？', answer: '不会。模型从网络下载，语音提取、识别和视频导出在浏览器本地执行。' }, { question: '为什么字幕有错误？', answer: '自动识别可能误判专有名词或在静音中产生文字。请修改字幕文字与时间，再导出结果。' }],
  },
  en: {
    overview: ['Auto Video Subtitles runs Whisper locally in your browser and keeps speech segment timestamps. No video upload or API key is required. The first run downloads model files over the network.', 'Review captions against video playback, edit text and timing, then download standalone captions or permanently burn the captions into an exported MP4.'],
    steps: [['Choose a video', 'Select a video with speech, up to 300 MB, with no fixed duration limit.'], ['Transcribe and review', 'Choose automatic language detection, Chinese or English. Wait for model loading and recognition, then check each caption.'], ['Export the result', 'Download SRT or VTT for a player, or export an MP4 with captions drawn into the picture.']],
    scenarios: [['Tutorial captions', 'Create a draft for a screen recording and correct technical terms before publishing.'], ['Interview review', 'Keep segment timestamps while checking names and spoken wording.'], ['Muted viewing', 'Burn captions into a short social video so viewers can read without sound.']],
    notes: ['Accents, overlapping speakers and noise can cause errors or omissions. Review the whole result before publishing.', 'Downloading the model requires network access. Audio is extracted and recognized one segment at a time, then released. The source video still needs to fit in local processing memory.', 'Burned captions reencode the entire video and cannot be switched off. Long exports take time and memory and may fail. Choose SRT or VTT to avoid video reencoding.'],
    specs: [['Model', 'Quantized multilingual Xenova/whisper-base.'], ['Video limits', 'Up to 300 MB with no fixed duration limit. Transcription uses 60-second segments with up to five seconds of context on each side; a decodable audio track is required.'], ['Languages', 'Auto detection, Chinese or English; transcription preserves the spoken language.'], ['Caption files', 'UTF-8 SRT and WebVTT with timing expressed in seconds.'], ['Video output', 'Uses the local MP4 reencoding pipeline with audio retention; browser encoding support is required.'], ['Caption styling', 'Centered bottom captions with white text, a dark background and automatic line wrapping.']],
    reference: [['Timed caption', 'Text associated with a start and end time.'], ['Burned caption', 'Caption text drawn into video frames as part of the picture.']],
    faq: [{ question: 'Is my video uploaded?', answer: 'No. Model files are downloaded; audio extraction, recognition and video export run locally in the browser.' }, { question: 'Why are some captions wrong?', answer: 'Recognition may mishear names or hallucinate during silence. Review and edit text and timing before exporting.' }],
  },
});
