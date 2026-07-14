"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupabaseDatabaseService = void 0;
const supabase_js_1 = require("@supabase/supabase-js");
function getWebsiteName(urlStr) {
    try {
        const parsed = new URL(urlStr);
        const hostname = parsed.hostname.replace(/^www\./i, '');
        const parts = hostname.split('.');
        let name = '';
        if (parts.length >= 2) {
            const tld2 = parts[parts.length - 2].toLowerCase();
            if (['co', 'com', 'org', 'net', 'gov', 'edu'].includes(tld2) && parts.length >= 3) {
                name = parts[parts.length - 3];
            }
            else {
                name = parts[parts.length - 2];
            }
        }
        else {
            name = hostname || 'Website';
        }
        return name.charAt(0).toUpperCase() + name.slice(1);
    }
    catch (_) {
        return 'Website';
    }
}
class SupabaseDatabaseService {
    supabase;
    constructor() {
        const supabaseUrl = process.env.SUPABASE_URL || '';
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
        this.supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseServiceKey);
    }
    async getProject(idOrSlug) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);
        if (isUuid) {
            const { data, error } = await this.supabase
                .from('projects')
                .select('*')
                .eq('id', idOrSlug)
                .single();
            if (error || !data)
                return null;
            return {
                id: data.id,
                url: data.url,
                name: data.name,
                slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
                createdAt: data.created_at,
                settings: data.settings,
            };
        }
        else {
            // Lookup by name case-insensitively, order by created_at desc to return the most recent project
            const { data, error } = await this.supabase
                .from('projects')
                .select('*')
                .ilike('name', idOrSlug)
                .order('created_at', { ascending: false })
                .limit(1);
            if (error || !data || data.length === 0)
                return null;
            const project = data[0];
            return {
                id: project.id,
                url: project.url,
                name: project.name,
                slug: project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
                createdAt: project.created_at,
                settings: project.settings,
            };
        }
    }
    async createProject(url, settings, userId) {
        const websiteName = getWebsiteName(url);
        const insertData = {
            url,
            name: websiteName,
            settings,
        };
        if (userId) {
            insertData.user_id = userId;
        }
        const { data, error } = await this.supabase
            .from('projects')
            .insert(insertData)
            .select()
            .single();
        if (error)
            throw new Error(`Failed to create project: ${error.message}`);
        return {
            id: data.id,
            url: data.url,
            name: data.name,
            slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            createdAt: data.created_at,
            settings: data.settings,
        };
    }
    async updateProjectSettings(id, settings) {
        const { data, error } = await this.supabase
            .from('projects')
            .update({ settings })
            .eq('id', id)
            .select()
            .single();
        if (error)
            throw new Error(`Failed to update project: ${error.message}`);
        return {
            id: data.id,
            url: data.url,
            name: data.name,
            slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            createdAt: data.created_at,
            settings: data.settings,
        };
    }
    async listProjects(userId) {
        let query = this.supabase.from('projects').select('*');
        if (userId) {
            query = query.eq('user_id', userId);
        }
        const { data, error } = await query.order('created_at', { ascending: false });
        if (error)
            throw error;
        return (data || []).map(p => ({
            id: p.id,
            url: p.url,
            name: p.name,
            slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            createdAt: p.created_at,
            settings: p.settings,
        }));
    }
    async deleteProject(id) {
        const { error } = await this.supabase.from('projects').delete().eq('id', id);
        if (error)
            throw error;
    }
    async createCrawlJob(projectId, device) {
        let resolvedDevice = device || 'desktop';
        if (!device) {
            const proj = await this.getProject(projectId);
            if (proj)
                resolvedDevice = proj.settings.device;
        }
        const { data, error } = await this.supabase
            .from('crawl_jobs')
            .insert({
            project_id: projectId,
            status: 'idle',
            device: resolvedDevice,
            progress: { total: 0, completed: 0, currentUrl: '' },
        })
            .select()
            .single();
        if (error)
            throw error;
        return this.mapJob(data);
    }
    async getCrawlJob(id) {
        const { data, error } = await this.supabase
            .from('crawl_jobs')
            .select('*')
            .eq('id', id)
            .single();
        if (error || !data)
            return null;
        return this.mapJob(data);
    }
    async getCrawlJobsForProject(projectId) {
        const { data, error } = await this.supabase
            .from('crawl_jobs')
            .select('*')
            .eq('project_id', projectId);
        if (error)
            throw error;
        return (data || []).map(j => this.mapJob(j));
    }
    async updateCrawlJob(id, updates) {
        const dbUpdates = {};
        if (updates.status)
            dbUpdates.status = updates.status;
        if (updates.progress)
            dbUpdates.progress = updates.progress;
        if (updates.authPrompt !== undefined)
            dbUpdates.auth_prompt = updates.authPrompt;
        if (updates.authCredentials !== undefined)
            dbUpdates.auth_credentials = updates.authCredentials;
        if (updates.startedAt)
            dbUpdates.started_at = updates.startedAt;
        if (updates.completedAt)
            dbUpdates.completed_at = updates.completedAt;
        if (updates.extractedTheme)
            dbUpdates.extracted_theme = updates.extractedTheme;
        const { data, error } = await this.supabase
            .from('crawl_jobs')
            .update(dbUpdates)
            .eq('id', id)
            .select()
            .single();
        if (error)
            throw error;
        return this.mapJob(data);
    }
    async addCrawlPage(page) {
        const { data, error } = await this.supabase
            .from('crawl_pages')
            .insert({
            crawl_job_id: page.crawlJobId,
            url: page.url,
            title: page.title,
            screenshot_url: page.screenshotUrl,
            thumbnail_url: page.thumbnailUrl,
            depth: page.depth,
            parent_url: page.parentUrl,
            discovered_links: page.discoveredLinks,
            visual_hash: page.visualHash,
            interaction_label: page.interactionLabel,
            status: page.status,
            error_message: page.errorMessage,
        })
            .select()
            .single();
        if (error)
            throw error;
        return this.mapPage(data);
    }
    async updateCrawlPage(id, updates) {
        const dbUpdates = {};
        if (updates.discoveredLinks)
            dbUpdates.discovered_links = updates.discoveredLinks;
        if (updates.interactionLabel)
            dbUpdates.interaction_label = updates.interactionLabel;
        const { data, error } = await this.supabase
            .from('crawl_pages')
            .update(dbUpdates)
            .eq('id', id)
            .select()
            .single();
        if (error)
            throw error;
        return this.mapPage(data);
    }
    async getCrawlPages(crawlJobId) {
        const { data, error } = await this.supabase
            .from('crawl_pages')
            .select('*')
            .eq('crawl_job_id', crawlJobId);
        if (error)
            throw error;
        return (data || []).map(p => this.mapPage(p));
    }
    mapJob(data) {
        return {
            id: data.id,
            projectId: data.project_id,
            status: data.status,
            device: data.device,
            progress: data.progress,
            authPrompt: data.auth_prompt,
            authCredentials: data.auth_credentials,
            createdAt: data.created_at,
            startedAt: data.started_at,
            completedAt: data.completed_at,
            extractedTheme: data.extracted_theme,
        };
    }
    mapPage(data) {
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
}
exports.SupabaseDatabaseService = SupabaseDatabaseService;
