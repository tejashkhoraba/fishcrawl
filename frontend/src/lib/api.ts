import { supabase } from './supabase';

export const API_BASE = process.env.NEXT_PUBLIC_CRAWLER_API_URL || ''; // Configurable base URL to support cross-origin API routing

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

function getWebsiteName(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.replace(/^www\./i, '');
    const parts = hostname.split('.');

    let name = '';
    if (parts.length >= 2) {
      const tld2 = parts[parts.length - 2].toLowerCase();
      if (['co', 'com', 'org', 'net', 'gov', 'edu'].includes(tld2) && parts.length >= 3) {
        name = parts[parts.length - 3];
      } else {
        name = parts[parts.length - 2];
      }
    } else {
      name = hostname || 'Website';
    }

    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch (_) {
    return 'Website';
  }
}

function mapProject(data: any): Project {
  return {
    id: data.id,
    url: data.url,
    name: data.name,
    slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    createdAt: data.created_at,
    settings: data.settings as CrawlSettings,
  };
}

function mapJob(data: any): CrawlJob {
  return {
    id: data.id,
    projectId: data.project_id,
    status: data.status,
    device: data.device,
    progress: data.progress,
    authPrompt: data.auth_prompt,
    createdAt: data.created_at,
    startedAt: data.started_at,
    completedAt: data.completed_at,
    extractedTheme: data.extracted_theme,
  };
}

function mapPage(data: any): CrawlPage {
  return {
    id: data.id,
    crawlJobId: data.crawl_job_id,
    url: data.url,
    title: data.title,
    screenshotUrl: data.screenshot_url,
    thumbnailUrl: data.thumbnail_url,
    depth: data.depth,
    parentUrl: data.parent_url,
    discoveredLinks: data.discovered_links,
    visualHash: data.visual_hash,
    interactionLabel: data.interaction_label,
    createdAt: data.created_at,
    status: data.status,
    errorMessage: data.error_message,
  };
}

export async function fetchProjects(): Promise<Project[]> {
  const { data: { user } } = await supabase.auth.getUser();
  let query = supabase.from('projects').select('*');
  if (user) {
    query = query.eq('user_id', user.id);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const projectsWithJobs = await Promise.all(
    (data || []).map(async (p) => {
      const mappedProj = mapProject(p);
      const { data: jobsData, error: jobsErr } = await supabase
        .from('crawl_jobs')
        .select('*')
        .eq('project_id', p.id);
      if (jobsErr) throw new Error(jobsErr.message);

      const jobs = (jobsData || []).map(mapJob);
      const lastJob = jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
      if (lastJob) {
        const pagesList = await fetchCrawlPages(lastJob.id);
        if (lastJob.progress) {
          lastJob.progress.completed = pagesList.length;
          lastJob.progress.total = Math.max(lastJob.progress.total || 0, pagesList.length);
        }
      }
      return {
        ...mappedProj,
        lastJob,
      };
    })
  );
  return projectsWithJobs;
}

async function resolveProjectUuid(idOrSlug: string): Promise<string> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);
  if (isUuid) {
    return idOrSlug;
  }

  const { data: { user } } = await supabase.auth.getUser();
  let query = supabase.from('projects').select('id, name');
  if (user) {
    query = query.eq('user_id', user.id);
  }
  const { data: projectsData, error: projErr } = await query;
  if (projErr) throw new Error(projErr.message);

  const matched = (projectsData || []).find(p => {
    const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return slug === idOrSlug.toLowerCase();
  });

  if (!matched) throw new Error(`Project not found for identifier: ${idOrSlug}`);
  return matched.id;
}

export async function deleteProject(id: string): Promise<void> {
  const resolvedId = await resolveProjectUuid(id);
  const { error } = await supabase.from('projects').delete().eq('id', resolvedId);
  if (error) throw new Error(error.message);
}

export async function fetchProject(id: string): Promise<{ project: Project; jobs: CrawlJob[]; lastJob: CrawlJob | null }> {
  const resolvedId = await resolveProjectUuid(id);
  const { data: projData, error: projErr } = await supabase
    .from('projects')
    .select('*')
    .eq('id', resolvedId)
    .single();
  if (projErr || !projData) throw new Error('Failed to fetch project details');

  const project = mapProject(projData);

  const { data: jobsData, error: jobsErr } = await supabase
    .from('crawl_jobs')
    .select('*')
    .eq('project_id', resolvedId);
  if (jobsErr) throw new Error(jobsErr.message);

  const jobs = (jobsData || []).map(mapJob);
  const sortedJobs = jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  await Promise.all(sortedJobs.map(async (job) => {
    const pagesList = await fetchCrawlPages(job.id);
    if (job.progress) {
      job.progress.completed = pagesList.length;
      job.progress.total = Math.max(job.progress.total || 0, pagesList.length);
    }
  }));

  return {
    project,
    jobs: sortedJobs,
    lastJob: sortedJobs[0] || null,
  };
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
  const { data: { user } } = await supabase.auth.getUser();
  const websiteName = getWebsiteName(data.url);

  let viewport = { width: 1440, height: 900 };
  if (data.device === 'tablet') {
    viewport = { width: 768, height: 1024 };
  } else if (data.device === 'mobile') {
    viewport = { width: 390, height: 844 };
  }

  const settings: CrawlSettings = {
    device: data.device || 'desktop',
    viewport,
    maxPages: Number(data.maxPages) || 5,
    maxDepth: Number(data.maxDepth) || 3,
    sameDomainOnly: data.sameDomainOnly !== false,
    crawlOptions: {
      links: data.crawlOptions?.links !== false,
      screenshots: data.crawlOptions?.screenshots !== false,
      flowGraph: data.crawlOptions?.flowGraph !== false,
      brandTheme: data.crawlOptions?.brandTheme !== false,
      fullPageScreenshot: data.crawlOptions?.fullPageScreenshot !== false,
      crawlModals: false,
    },
  };

  const insertData: any = {
    url: data.url,
    name: websiteName,
    settings,
  };
  if (user) {
    insertData.user_id = user.id;
  }

  const { data: projData, error: projErr } = await supabase
    .from('projects')
    .insert(insertData)
    .select()
    .single();

  if (projErr) throw new Error(`Failed to create project: ${projErr.message}`);

  const project = mapProject(projData);

  const { data: jobData, error: jobErr } = await supabase
    .from('crawl_jobs')
    .insert({
      project_id: project.id,
      status: 'idle',
      device: settings.device,
      progress: { total: 0, completed: 0, currentUrl: '' },
    })
    .select()
    .single();

  if (jobErr) throw new Error(`Failed to create crawl job: ${jobErr.message}`);

  const crawlJob = mapJob(jobData);

  // Trigger the background Next.js API crawl runner
  try {
    await fetch(`${API_BASE}/api/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crawlJobId: crawlJob.id }),
    });
  } catch (err) {
    console.error('[API] Failed to trigger crawl:', err);
  }

  return {
    project,
    crawlJob,
  };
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
  const resolvedId = await resolveProjectUuid(projectId);
  let resolvedDevice = settings?.device;
  if (!resolvedDevice) {
    const { data: projData } = await supabase
      .from('projects')
      .select('*')
      .eq('id', resolvedId)
      .single();
    if (projData) {
      resolvedDevice = (projData.settings as CrawlSettings).device;
    }
  }

  const { data: jobData, error: jobErr } = await supabase
    .from('crawl_jobs')
    .insert({
      project_id: resolvedId,
      status: 'idle',
      device: resolvedDevice || 'desktop',
      progress: { total: 0, completed: 0, currentUrl: '' },
    })
    .select()
    .single();

  if (jobErr) throw new Error(`Failed to start crawl: ${jobErr.message}`);

  const crawlJob = mapJob(jobData);

  // Trigger the background Next.js API crawl runner
  try {
    await fetch(`${API_BASE}/api/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crawlJobId: crawlJob.id }),
    });
  } catch (err) {
    console.error('[API] Failed to trigger crawl:', err);
  }

  return crawlJob;
}

export async function stopCrawlJob(crawlJobId: string): Promise<CrawlJob> {
  const { data: jobData, error: jobErr } = await supabase
    .from('crawl_jobs')
    .update({ status: 'stopped' })
    .eq('id', crawlJobId)
    .select()
    .single();

  if (jobErr) throw new Error(`Failed to stop crawl job: ${jobErr.message}`);

  return mapJob(jobData);
}

export async function submitAuthCredentials(crawlJobId: string, username: string, password: string): Promise<CrawlJob> {
  const { data: jobData, error: jobErr } = await supabase
    .from('crawl_jobs')
    .update({
      auth_credentials: { username, password },
      status: 'pending'
    })
    .eq('id', crawlJobId)
    .select()
    .single();

  if (jobErr) throw new Error(`Failed to submit credentials: ${jobErr.message}`);

  const crawlJob = mapJob(jobData);

  // Trigger the background Next.js API crawl runner to resume
  try {
    await fetch(`${API_BASE}/api/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crawlJobId: crawlJob.id }),
    });
  } catch (err) {
    console.error('[API] Failed to trigger crawl after auth:', err);
  }

  return crawlJob;
}

export async function fetchCrawlPages(crawlJobId: string): Promise<CrawlPage[]> {
  const { data, error } = await supabase
    .from('crawl_pages')
    .select('*')
    .eq('crawl_job_id', crawlJobId);

  if (error) throw new Error(`Failed to fetch crawl pages: ${error.message}`);
  return (data || []).map(mapPage);
}

export async function fetchCrawlJob(crawlJobId: string): Promise<CrawlJob> {
  const { data, error } = await supabase
    .from('crawl_jobs')
    .select('*')
    .eq('id', crawlJobId)
    .single();

  if (error || !data) throw new Error(`Failed to fetch crawl job status: ${error?.message || 'Not found'}`);
  return mapJob(data);
}

export async function fetchCrawlJobs(projectId: string): Promise<CrawlJob[]> {
  const resolvedId = await resolveProjectUuid(projectId);
  const { data, error } = await supabase
    .from('crawl_jobs')
    .select('*')
    .eq('project_id', resolvedId);

  if (error) throw new Error(`Failed to fetch project crawl jobs: ${error.message}`);
  return (data || []).map(mapJob);
}
