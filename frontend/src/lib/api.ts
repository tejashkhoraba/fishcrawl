import { supabase } from './supabase';

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  let token: string | null = null;
  try {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token || null;
  } catch (err) {
    console.error('Error getting supabase session:', err);
  }

  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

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
  lastJob?: CrawlJob | null;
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

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects`);
  if (!res.ok) throw new Error('Failed to fetch projects');
  return res.json();
}

export async function deleteProject(id: string): Promise<void> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error occurred' }));
    throw new Error(err.error || 'Failed to delete project');
  }
}

export async function fetchProject(id: string): Promise<{ project: Project; jobs: CrawlJob[]; lastJob: CrawlJob | null }> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects/${id}`);
  if (!res.ok) throw new Error('Failed to fetch project details');
  return res.json();
}

export async function createProject(data: {
  url: string;
  device: 'desktop' | 'tablet' | 'mobile';
  maxPages: number;
  maxDepth: number;
  sameDomainOnly: boolean;
  crawlOptions: {
    links: boolean;
    screenshots: boolean;
    flowGraph: boolean;
    brandTheme: boolean;
    fullPageScreenshot: boolean;
  };
}): Promise<{ project: Project; crawlJob: CrawlJob }> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error occurred' }));
    throw new Error(err.error || 'Failed to create project');
  }
  return res.json();
}

export async function startNewCrawl(
  projectId: string, 
  settings?: {
    device: 'desktop' | 'tablet' | 'mobile';
    maxPages: number;
    maxDepth: number;
    sameDomainOnly: boolean;
    crawlOptions: {
      links: boolean;
      screenshots: boolean;
      flowGraph: boolean;
      brandTheme: boolean;
      fullPageScreenshot: boolean;
    };
  }
): Promise<CrawlJob> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects/${projectId}/crawl`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: settings ? JSON.stringify(settings) : undefined,
  });
  if (!res.ok) throw new Error('Failed to start new crawl');
  return res.json();
}

export async function stopCrawlJob(crawlJobId: string): Promise<CrawlJob> {
  const res = await fetchWithAuth(`${API_BASE}/api/crawl-jobs/${crawlJobId}/stop`, {
    method: 'POST',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error occurred' }));
    throw new Error(err.error || 'Failed to stop crawl job');
  }
  return res.json();
}

export async function submitAuthCredentials(crawlJobId: string, username: string, password: string): Promise<CrawlJob> {
  const res = await fetchWithAuth(`${API_BASE}/api/crawl-jobs/${crawlJobId}/submit-auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || 'Failed to submit credentials');
  }
  return res.json();
}

export async function fetchCrawlPages(crawlJobId: string): Promise<CrawlPage[]> {
  const res = await fetchWithAuth(`${API_BASE}/api/crawl-jobs/${crawlJobId}/pages`);
  if (!res.ok) throw new Error('Failed to fetch crawl pages');
  return res.json();
}

export async function fetchCrawlJob(crawlJobId: string): Promise<CrawlJob> {
  const res = await fetchWithAuth(`${API_BASE}/api/crawl-jobs/${crawlJobId}`);
  if (!res.ok) throw new Error('Failed to fetch crawl job status');
  return res.json();
}

export async function fetchCrawlJobs(projectId: string): Promise<CrawlJob[]> {
  const res = await fetchWithAuth(`${API_BASE}/api/projects/${projectId}/crawl-jobs`);
  if (!res.ok) throw new Error('Failed to fetch project crawl jobs');
  return res.json();
}
