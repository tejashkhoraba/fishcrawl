import { NextRequest, NextResponse } from 'next/server';
import { queueService } from '../../../lib/server/queue';

export async function POST(req: NextRequest) {
  try {
    const { crawlJobId } = await req.json();
    if (!crawlJobId) {
      return NextResponse.json({ error: 'Missing crawlJobId' }, { status: 400 });
    }

    console.log(`[API] Received crawl request for job: ${crawlJobId}`);
    
    // Add job to the queue; executes in background asynchronously without blocking
    await queueService.addCrawlJob(crawlJobId);

    return NextResponse.json({ success: true, message: 'Crawl job queued successfully' });
  } catch (error: any) {
    console.error('[API] Error queueing crawl job:', error);
    return NextResponse.json({ error: error.message || 'Failed to queue crawl job' }, { status: 500 });
  }
}
