import { NextRequest, NextResponse } from 'next/server';
import { queueService } from '../../../lib/server/queue';

// Handle CORS preflight options request
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const { crawlJobId } = await req.json();
    if (!crawlJobId) {
      return NextResponse.json(
        { error: 'Missing crawlJobId' }, 
        { 
          status: 400,
          headers: { 'Access-Control-Allow-Origin': '*' }
        }
      );
    }

    console.log(`[API] Received crawl request for job: ${crawlJobId}`);
    
    // Add job to the queue; executes in background asynchronously without blocking
    await queueService.addCrawlJob(crawlJobId);

    return NextResponse.json(
      { success: true, message: 'Crawl job queued successfully' },
      { headers: { 'Access-Control-Allow-Origin': '*' } }
    );
  } catch (error: any) {
    console.error('[API] Error queueing crawl job:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to queue crawl job' }, 
      { 
        status: 500,
        headers: { 'Access-Control-Allow-Origin': '*' }
      }
    );
  }
}
