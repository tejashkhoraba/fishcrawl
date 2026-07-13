"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalQueueService = void 0;
class LocalQueueService {
    crawlerService;
    queue = [];
    processing = false;
    constructor(crawlerService) {
        this.crawlerService = crawlerService;
    }
    async addCrawlJob(crawlJobId) {
        this.queue.push(crawlJobId);
        // Trigger async processing immediately without waiting for it to finish
        this.processQueue().catch((err) => {
            console.error('[QUEUE] Unhandled queue processing error:', err);
        });
    }
    async processQueue() {
        if (this.processing)
            return;
        this.processing = true;
        while (this.queue.length > 0) {
            const jobId = this.queue.shift();
            try {
                console.log(`[QUEUE] Processing crawl job in background: ${jobId}`);
                await this.crawlerService.runCrawl(jobId);
                console.log(`[QUEUE] Finished crawl job in background: ${jobId}`);
            }
            catch (err) {
                console.error(`[QUEUE] Error processing crawl job ${jobId}:`, err);
            }
        }
        this.processing = false;
    }
}
exports.LocalQueueService = LocalQueueService;
