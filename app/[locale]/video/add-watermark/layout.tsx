import type { Metadata } from 'next';
import { ToolMessagesProvider } from '@/components/ToolMessagesProvider';
import { createToolMetadata } from '@/lib/tools/seo';

const TOOL_ID = 'video-add-watermark';

export async function generateMetadata({ params }: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return createToolMetadata(TOOL_ID, (await params).locale);
}

export default async function Layout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return <ToolMessagesProvider locale={(await params).locale} toolId={TOOL_ID}>{children}</ToolMessagesProvider>;
}
