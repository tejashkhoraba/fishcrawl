import { SupabaseDatabaseService } from './supabaseDbService';
import { SupabaseStorageService } from './supabaseStorageService';
import { CrawlerService } from './crawlerService';
import { LocalQueueService } from './localQueueService';

const dbService = new SupabaseDatabaseService();
const storageService = new SupabaseStorageService();
const crawlerService = new CrawlerService(dbService, storageService);

const globalForQueue = globalThis as unknown as {
  queueService: LocalQueueService | undefined;
};

export const queueService =
  globalForQueue.queueService ?? new LocalQueueService(crawlerService);

if (process.env.NODE_ENV !== 'production') {
  globalForQueue.queueService = queueService;
}
