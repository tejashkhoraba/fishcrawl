import { IQueueService } from './types';
import { CrawlerService } from './crawlerService';

export class LocalQueueService implements IQueueService {
  private crawlerService: CrawlerService;
  private queue: string[] = [];
  private processing = false;

  constructor(crawlerService: CrawlerService) {
    this.crawlerService = crawlerService;
  }

  async addCrawlJob(crawlJobId: string): Promise<void> {
    if (this.queue.includes(crawlJobId)) {
      console.log(`[QUEUE] Job ${crawlJobId} is already in the queue, skipping duplicate enqueue.`);
      return;
    }
    this.queue.push(crawlJobId);
    // Trigger async processing immediately without waiting for it to finish
    this.processQueue().catch((err) => {
      console.error('[QUEUE] Unhandled queue processing error:', err);
    });
  }

  private async processQueue() {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const jobId = this.queue.shift()!;
      try {
        console.log(`[QUEUE] Processing crawl job in background: ${jobId}`);
        await this.crawlerService.runCrawl(jobId);
        console.log(`[QUEUE] Finished crawl job in background: ${jobId}`);
      } catch (err) {
        console.error(`[QUEUE] Error processing crawl job ${jobId}:`, err);
      }
    }

    this.processing = false;
  }
}
