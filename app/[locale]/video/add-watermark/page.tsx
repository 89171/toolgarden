import { ToolLayout } from '@/components/ToolLayout';
import { VideoWatermarker } from '@/components/VideoWatermarker';
import { videoAddWatermarkContent } from '@/lib/tools/content/video-add-watermark';

export default function VideoAddWatermarkPage() {
  return (
    <ToolLayout toolId="video-add-watermark" content={videoAddWatermarkContent}>
      <VideoWatermarker />
    </ToolLayout>
  );
}
