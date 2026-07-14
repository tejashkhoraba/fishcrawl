"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_server_1 = require("@hono/node-server");
const serve_static_1 = require("@hono/node-server/serve-static");
const hono_1 = require("hono");
const cors_1 = require("hono/cors");
const supabaseDbService_js_1 = require("./services/supabaseDbService.js");
const supabaseStorageService_js_1 = require("./services/supabaseStorageService.js");
const crawlerService_js_1 = require("./services/crawlerService.js");
const localQueueService_js_1 = require("./services/localQueueService.js");
const auth_js_1 = require("./middleware/auth.js");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app = new hono_1.Hono();
// Enable CORS globally for all routes
app.use('*', (0, cors_1.cors)({
    origin: '*', // For local dev, allow any origin
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['Content-Disposition'],
}));
// Serve screenshots statically from the frontend public folder (fallback support)
app.use('/screenshots/*', (0, serve_static_1.serveStatic)({
    root: '../frontend/public',
}));
// Initialize Services (using Supabase Mode adapters)
const dbService = new supabaseDbService_js_1.SupabaseDatabaseService();
const storageService = new supabaseStorageService_js_1.SupabaseStorageService();
const crawlerService = new crawlerService_js_1.CrawlerService(dbService, storageService);
const queueService = new localQueueService_js_1.LocalQueueService(crawlerService);
// Health check
app.get('/api/health', (c) => {
    return c.json({ status: 'ok', time: new Date().toISOString() });
});
// Protect all project and crawl job routes
app.use('/api/projects/*', auth_js_1.requireAuth);
app.use('/api/projects', auth_js_1.requireAuth);
app.use('/api/crawl-jobs/*', auth_js_1.requireAuth);
// Create a Project and start Crawl
app.post('/api/projects', async (c) => {
    try {
        const userId = c.get('userId');
        const body = await c.req.json();
        const { url, device, maxPages, maxDepth, sameDomainOnly, crawlOptions } = body;
        if (!url) {
            return c.json({ error: 'URL is required' }, 400);
        }
        // Validate URL syntax
        try {
            new URL(url);
        }
        catch (_) {
            return c.json({ error: 'Invalid URL format' }, 400);
        }
        // Map device sizes based on user rules:
        // Desktop: 1440px, Tablet: 768px, Mobile: 390px
        let viewport = { width: 1440, height: 900 };
        if (device === 'tablet') {
            viewport = { width: 768, height: 1024 };
        }
        else if (device === 'mobile') {
            viewport = { width: 390, height: 844 };
        }
        const settings = {
            device: device || 'desktop',
            viewport,
            maxPages: Number(maxPages) || 5,
            maxDepth: Number(maxDepth) || 3,
            sameDomainOnly: sameDomainOnly !== false,
            crawlOptions: {
                links: crawlOptions?.links !== false,
                screenshots: crawlOptions?.screenshots !== false,
                flowGraph: crawlOptions?.flowGraph !== false,
                brandTheme: crawlOptions?.brandTheme !== false,
                fullPageScreenshot: crawlOptions?.fullPageScreenshot !== false,
                crawlModals: crawlOptions?.crawlModals === true,
            },
        };
        // 1. Create project associated with the user
        const project = await dbService.createProject(url, settings, userId);
        // 2. Create crawl job
        const crawlJob = await dbService.createCrawlJob(project.id, settings.device);
        // 3. Queue crawl job in background
        await queueService.addCrawlJob(crawlJob.id);
        return c.json({
            project,
            crawlJob,
        });
    }
    catch (err) {
        console.error('Error creating project:', err);
        return c.json({ error: err.message || String(err) }, 500);
    }
});
// List all projects for authenticated user
app.get('/api/projects', async (c) => {
    try {
        const userId = c.get('userId');
        const projects = await dbService.listProjects(userId);
        // Attach last crawl job state to each project
        const projectsWithJobs = await Promise.all(projects.map(async (project) => {
            const jobs = await dbService.getCrawlJobsForProject(project.id);
            const lastJob = jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
            if (lastJob) {
                const pagesList = await dbService.getCrawlPages(lastJob.id);
                if (lastJob.progress) {
                    lastJob.progress.completed = pagesList.length;
                    lastJob.progress.total = Math.max(lastJob.progress.total || 0, pagesList.length);
                }
            }
            return {
                ...project,
                lastJob,
            };
        }));
        return c.json(projectsWithJobs);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Get single project (secured)
app.get('/api/projects/:id', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const project = await dbService.getProject(id);
        if (!project) {
            return c.json({ error: 'Project not found' }, 404);
        }
        // Verify ownership
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', project.id)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Project not found or forbidden' }, 403);
        }
        const jobs = await dbService.getCrawlJobsForProject(project.id);
        const sortedJobs = jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        // Patch completion count from DB page rows
        await Promise.all(sortedJobs.map(async (job) => {
            const pagesList = await dbService.getCrawlPages(job.id);
            if (job.progress) {
                job.progress.completed = pagesList.length;
                job.progress.total = Math.max(job.progress.total || 0, pagesList.length);
            }
        }));
        return c.json({
            project,
            jobs: sortedJobs,
            lastJob: sortedJobs[0] || null,
        });
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Delete a project (secured)
app.delete('/api/projects/:id', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const project = await dbService.getProject(id);
        if (!project) {
            return c.json({ error: 'Project not found' }, 404);
        }
        // Verify ownership
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', project.id)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Project not found or forbidden' }, 403);
        }
        await dbService.deleteProject(project.id);
        return c.json({ success: true });
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Get crawl job status & progress (secured)
app.get('/api/crawl-jobs/:id', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        return c.json(job);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Submit credentials for a paused crawl job (secured)
app.post('/api/crawl-jobs/:id/submit-auth', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const body = await c.req.json();
        const { username, password } = body;
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        const updatedJob = await dbService.updateCrawlJob(id, {
            status: 'running',
            authCredentials: { username: String(username), password: String(password) },
            authPrompt: undefined,
        });
        console.log(`[SERVER] Auth credentials submitted for job ${id}. Resuming crawl.`);
        return c.json(updatedJob);
    }
    catch (err) {
        console.error('Error submitting credentials:', err);
        return c.json({ error: err.message || String(err) }, 500);
    }
});
// Stop a crawl job (secured)
app.post('/api/crawl-jobs/:id/stop', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        if (job.status === 'idle' || job.status === 'pending' || job.status === 'running' || job.status === 'paused_for_auth') {
            const updatedJob = await dbService.updateCrawlJob(id, { status: 'stopped' });
            return c.json(updatedJob);
        }
        return c.json(job);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Trigger a new crawl job for an existing project (secured)
app.post('/api/projects/:id/crawl', async (c) => {
    const projectId = c.req.param('id');
    const userId = c.get('userId');
    try {
        const project = await dbService.getProject(projectId);
        if (!project) {
            return c.json({ error: 'Project not found' }, 404);
        }
        // Verify ownership using the resolved project UUID
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', project.id)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Project not found or forbidden' }, 403);
        }
        // Support incremental configuration update on recrawls (only maxPages allowed)
        const body = await c.req.json().catch(() => null);
        if (body) {
            const { maxPages } = body;
            if (maxPages !== undefined) {
                const updatedSettings = {
                    ...project.settings,
                    maxPages: Number(maxPages),
                };
                await dbService.updateProjectSettings(project.id, updatedSettings);
            }
        }
        const crawlJob = await dbService.createCrawlJob(project.id, project.settings.device);
        await queueService.addCrawlJob(crawlJob.id);
        return c.json(crawlJob);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Get pages/screens for a crawl job (secured)
app.get('/api/crawl-jobs/:id/pages', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        const pages = await dbService.getCrawlPages(id);
        return c.json(pages);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Export zip file of screenshots (secured)
app.get('/api/crawl-jobs/:id/export/zip', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        const zipBuffer = await storageService.getScreenshotZip(id);
        c.header('Content-Type', 'application/zip');
        c.header('Content-Disposition', `attachment; filename="flowlens-screens-${id}.zip"`);
        return c.body(zipBuffer);
    }
    catch (err) {
        console.error('Error generating zip export:', err);
        return c.json({ error: err.message || 'Failed to generate ZIP file' }, 500);
    }
});
// Export JSON of crawler results (secured)
app.get('/api/crawl-jobs/:id/export/json', async (c) => {
    const id = c.req.param('id');
    const userId = c.get('userId');
    try {
        const job = await dbService.getCrawlJob(id);
        if (!job) {
            return c.json({ error: 'Crawl job not found' }, 404);
        }
        // Verify ownership via project
        const { data: ownerCheck } = await dbService.supabase
            .from('projects')
            .select('user_id')
            .eq('id', job.projectId)
            .eq('user_id', userId)
            .single();
        if (!ownerCheck) {
            return c.json({ error: 'Crawl job not found or forbidden' }, 403);
        }
        const project = await dbService.getProject(job.projectId);
        const pages = await dbService.getCrawlPages(id);
        const exportData = {
            exportedAt: new Date().toISOString(),
            project,
            crawlJob: job,
            pages: pages.map(p => ({
                url: p.url,
                title: p.title,
                depth: p.depth,
                parentUrl: p.parentUrl || null,
                screenshotUrl: p.screenshotUrl,
                thumbnailUrl: p.thumbnailUrl,
                discoveredLinks: p.discoveredLinks,
                status: p.status,
            })),
        };
        c.header('Content-Type', 'application/json');
        c.header('Content-Disposition', `attachment; filename="flowlens-meta-${id}.json"`);
        return c.json(exportData);
    }
    catch (err) {
        return c.json({ error: err.message }, 500);
    }
});
// Keep track of active job IDs in memory to prevent duplicate queueing
const activeJobs = new Set();
// Polling database for pending/idle crawl jobs every 5 seconds
setInterval(async () => {
    try {
        const { data: pendingJobs, error } = await dbService.supabase
            .from('crawl_jobs')
            .select('id, status')
            .in('status', ['idle', 'pending']);
        if (error) {
            console.error('[POLLER] Error checking for pending jobs:', error.message);
            return;
        }
        // 1. Sync activeJobs Set with current database pending/idle jobs
        const currentPendingIds = new Set((pendingJobs || []).map(j => j.id));
        for (const activeId of activeJobs) {
            if (!currentPendingIds.has(activeId)) {
                activeJobs.delete(activeId);
            }
        }
        // 2. Add and queue any new pending/idle jobs
        if (pendingJobs && pendingJobs.length > 0) {
            for (const job of pendingJobs) {
                if (!activeJobs.has(job.id)) {
                    activeJobs.add(job.id);
                    console.log(`[POLLER] Found pending job ${job.id}, adding to crawler queue...`);
                    // Set status to pending in Supabase so the frontend shows it's queued
                    await dbService.updateCrawlJob(job.id, { status: 'pending' });
                    // Queue the job
                    await queueService.addCrawlJob(job.id);
                }
            }
        }
    }
    catch (err) {
        console.error('[POLLER] Unexpected error during polling check:', err);
    }
}, 5000);
// Start Node server on port 3001
const port = 3001;
console.log(`[SERVER] FlowLens Backend starting on http://localhost:${port}`);
(0, node_server_1.serve)({
    fetch: app.fetch,
    port,
});
