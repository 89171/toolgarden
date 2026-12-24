import { defineToolContent } from './define';

export const videoAddWatermarkContent = defineToolContent({
  zh: {
    overview: [
      '给视频添加一行文字或一张图片水印。文字可调整颜色和描边，图片可使用带透明背景的 PNG，水印的大小、可见度和旋转角度都可调。',
      '固定水印可以停在九宫格位置或自定义位置。动态水印从指定位置出发，碰到画面边缘就反弹。播放源视频可查看同一条运动轨迹。',
    ],
    steps: [
      ['选择视频', '从设备中选择浏览器可播放的视频，载入后会显示画幅和时长。'],
      ['设置水印', '输入文字或选择图片，调整样式和位置。选择动态反弹后，可再调整速度并播放预览。'],
      ['导出 MP4', '选好画质，等待逐帧合成后播放或下载结果。'],
    ],
    scenarios: [
      ['品牌标识', '把透明背景的品牌 Logo 固定在画面角落，保持主体清晰可见。'],
      ['内部审阅', '为待审片段加上半透明的版本号，便于区分不同版本。'],
      ['移动署名', '在较长的视频中让署名缓慢移动，避免长时间挡住同一个区域。'],
    ],
    notes: [
      '水印会写进导出的每一帧，建议保留原始视频以便后续修改。',
      '源视频最大 300 MB，无固定时长上限。支持的输入编码取决于浏览器。',
      '会尽量保留原音轨。原视频静音或音轨处理失败时，结果页会标注无音轨。',
    ],
    specs: [['水印', '单行文字或图片'], ['样式', '大小、可见度、旋转，文字支持颜色及描边'], ['位置', '九宫格和横纵坐标'], ['运动', '固定或碰边反弹，速度可调'], ['输出', 'H.264 MP4，三档画质'], ['处理位置', '浏览器本地处理']],
    reference: [['起始位置', '动态水印在视频开始时所在的位置。'], ['碰边反弹', '水印的外接边界碰到画面边缘时，对应方向的运动速度反向。']],
    faq: [
      { question: '拖动进度条会影响水印轨迹吗？', answer: '轨迹由视频播放时间决定。同一个时间点的水印位置一致，拖动进度条可以直接查看该时刻的效果。' },
      { question: '视频和水印图片会上传吗？', answer: '文件在浏览器本地解码和合成，也从浏览器直接下载结果。' },
    ],
  },
  en: {
    overview: [
      'Add a line of text or an image watermark to a video. Pick a text color and outline, or use a transparent PNG for a logo. Size, opacity, and rotation can be adjusted for either type.',
      'Pin the watermark to a preset or custom position. In bounce mode, it moves from the chosen starting point and reflects off the edges of the picture. Play the source video to preview its path.',
    ],
    steps: [
      ['Choose a video', 'Select a video your browser can play. Its frame size and duration appear after it loads.'],
      ['Set up the watermark', 'Enter text or choose an image, then adjust the style and position. In bounce mode, set the speed and play the preview.'],
      ['Export an MP4', 'Choose a quality preset, wait for the frames to render, then preview or download the result.'],
    ],
    scenarios: [
      ['Branding', 'Pin a logo with a transparent background to a corner so the subject remains clear.'],
      ['Internal review', 'Add a translucent version number to review copies so different cuts are easy to distinguish.'],
      ['Moving credit', 'Set a credit in motion so it does not cover the same part of a long clip throughout playback.'],
    ],
    notes: [
      'The watermark is drawn into every exported frame. Keep the original if you plan to make changes later.',
      'The source size limit is 300 MB; there is no fixed duration limit. Supported input codecs depend on the browser.',
      'The tool keeps the original soundtrack when possible. The result is labeled as silent when there is no usable audio track.',
    ],
    specs: [['Watermark', 'Single line of text or an image'], ['Style', 'Size, opacity, rotation, text color and outline'], ['Placement', 'Nine presets plus custom coordinates'], ['Motion', 'Fixed or bouncing with adjustable speed'], ['Output', 'H.264 MP4 with three quality presets'], ['Processing', 'Local to your browser']],
    reference: [['Starting position', 'The position of a moving watermark at the start of the video.'], ['Bounce', 'The watermark reverses direction along an axis when its outer bounds reach that edge of the frame.']],
    faq: [
      { question: 'Does seeking change the watermark path?', answer: 'The path is calculated from video time. Seeking to any time shows the same position you would see by playing up to that point.' },
      { question: 'Are the source video and watermark image uploaded?', answer: 'The browser decodes and composites the files locally, then provides the result directly as a download.' },
    ],
  },
});
