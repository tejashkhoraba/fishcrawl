export interface CrawlSettings {
  device: 'desktop' | 'tablet' | 'mobile';
  viewport: { width: number; height: number };
  maxPages: number;
  maxDepth: number;
  sameDomainOnly: boolean;
  crawlOptions: {
    links: boolean;
    screenshots: boolean;
    flowGraph: boolean;
    brandTheme: boolean;
    fullPageScreenshot: boolean;
    crawlModals: boolean;
  };
}

export interface Project {
  id: string;
  url: string;
  name: string;
  slug?: string;
  createdAt: string;
  settings: CrawlSettings;
}

export interface CrawlJob {
  id: string;
  projectId: string;
  status: 'idle' | 'pending' | 'running' | 'completed' | 'failed' | 'paused_for_auth' | 'stopped';
  device?: 'desktop' | 'tablet' | 'mobile';
  progress: {
    total: number;
    completed: number;
    currentUrl: string;
    error?: string;
  };
  authPrompt?: {
    message: string;
    usernameSelector?: string;
    passwordSelector?: string;
  };
  authCredentials?: {
    username?: string;
    password?: string;
  };
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  extractedTheme?: {
    colors: string[];
    fonts: string[];
    favicons: string[];
    images: string[];
  };
}

export interface CrawlPage {
  id: string;
  crawlJobId: string;
  url: string;
  title: string;
  screenshotUrl: string;
  thumbnailUrl: string;
  depth: number;
  parentUrl?: string;
  discoveredLinks: string[];
  visualHash: string;
  interactionLabel?: string;
  createdAt: string;
  status: 'success' | 'failed';
  errorMessage?: string;
}

export interface IDatabaseService {
  getProject(id: string): Promise<Project | null>;
  createProject(url: string, settings: CrawlSettings): Promise<Project>;
  updateProjectSettings(id: string, settings: CrawlSettings): Promise<Project>;
  listProjects(): Promise<Project[]>;
  deleteProject(id: string): Promise<void>;
  createCrawlJob(projectId: string, device?: 'desktop' | 'tablet' | 'mobile'): Promise<CrawlJob>;
  getCrawlJob(id: string): Promise<CrawlJob | null>;
  getCrawlJobsForProject(projectId: string): Promise<CrawlJob[]>;
  updateCrawlJob(id: string, updates: Partial<CrawlJob>): Promise<CrawlJob>;
  addCrawlPage(page: Omit<CrawlPage, 'id' | 'createdAt'>): Promise<CrawlPage>;
  updateCrawlPage(id: string, updates: Partial<Pick<CrawlPage, 'discoveredLinks' | 'interactionLabel'>>): Promise<CrawlPage>;
  getCrawlPages(crawlJobId: string): Promise<CrawlPage[]>;
}

export interface IStorageService {
  saveScreenshot(crawlJobId: string, filename: string, buffer: Buffer): Promise<{ screenshotUrl: string; thumbnailUrl: string }>;
  getScreenshotZip(crawlJobId: string): Promise<Buffer>;
}

export interface IQueueService {
  addCrawlJob(crawlJobId: string): Promise<void>;
}
