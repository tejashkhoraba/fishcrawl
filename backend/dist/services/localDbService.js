"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalDatabaseService = void 0;
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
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
class LocalDatabaseService {
    filePath;
    db = { projects: [], crawlJobs: [], crawlPages: [] };
    initialized = false;
    constructor(filePath) {
        this.filePath = filePath || path.join(process.cwd(), 'data', 'db.json');
    }
    async init() {
        if (this.initialized)
            return;
        try {
            await fs.mkdir(path.dirname(this.filePath), { recursive: true });
            const data = await fs.readFile(this.filePath, 'utf-8');
            this.db = JSON.parse(data);
        }
        catch (e) {
            // File doesn't exist or is invalid, write initial state
            await this.save();
        }
        this.initialized = true;
    }
    async save() {
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        await fs.writeFile(this.filePath, JSON.stringify(this.db, null, 2), 'utf-8');
    }
    async getProject(idOrSlug) {
        await this.init();
        // Copy and reverse to search from the latest created project first
        const projects = [...this.db.projects].reverse();
        return projects.find(p => p.id === idOrSlug ||
            p.slug === idOrSlug ||
            (p.name && p.name.toLowerCase() === idOrSlug.toLowerCase())) || null;
    }
    async createProject(url, settings) {
        await this.init();
        const websiteName = getWebsiteName(url);
        const slug = websiteName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const project = {
            id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
            url,
            name: websiteName,
            slug,
            createdAt: new Date().toISOString(),
            settings,
        };
        this.db.projects.push(project);
        await this.save();
        return project;
    }
    async updateProjectSettings(id, settings) {
        await this.init();
        const proj = this.db.projects.find(p => p.id === id);
        if (!proj)
            throw new Error('Project not found');
        proj.settings = settings;
        await this.save();
        return proj;
    }
    async listProjects() {
        await this.init();
        return [...this.db.projects].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    async deleteProject(id) {
        await this.init();
        this.db.projects = this.db.projects.filter(p => p.id !== id);
        const jobIds = this.db.crawlJobs.filter(j => j.projectId === id).map(j => j.id);
        this.db.crawlJobs = this.db.crawlJobs.filter(j => j.projectId !== id);
        if (jobIds.length > 0) {
            this.db.crawlPages = this.db.crawlPages.filter(p => !jobIds.includes(p.crawlJobId));
        }
        await this.save();
    }
    async createCrawlJob(projectId, device) {
        await this.init();
        let resolvedDevice = device;
        if (!resolvedDevice) {
            const proj = this.db.projects.find(p => p.id === projectId);
            if (proj) {
                resolvedDevice = proj.settings.device;
            }
        }
        const job = {
            id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
            projectId,
            status: 'idle',
            device: resolvedDevice || 'desktop',
            progress: {
                total: 0,
                completed: 0,
                currentUrl: '',
            },
            createdAt: new Date().toISOString(),
        };
        this.db.crawlJobs.push(job);
        await this.save();
        return job;
    }
    async getCrawlJob(id) {
        await this.init();
        return this.db.crawlJobs.find(j => j.id === id) || null;
    }
    async getCrawlJobsForProject(projectId) {
        await this.init();
        return this.db.crawlJobs.filter(j => j.projectId === projectId);
    }
    async updateCrawlJob(id, updates) {
        await this.init();
        const jobIndex = this.db.crawlJobs.findIndex(j => j.id === id);
        if (jobIndex === -1) {
            throw new Error(`Crawl job ${id} not found`);
        }
        const currentJob = this.db.crawlJobs[jobIndex];
        const updatedJob = {
            ...currentJob,
            ...updates,
            progress: updates.progress ? { ...currentJob.progress, ...updates.progress } : currentJob.progress,
        };
        this.db.crawlJobs[jobIndex] = updatedJob;
        await this.save();
        return updatedJob;
    }
    async addCrawlPage(page) {
        await this.init();
        const newPage = {
            ...page,
            id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
            createdAt: new Date().toISOString(),
        };
        this.db.crawlPages.push(newPage);
        await this.save();
        return newPage;
    }
    async updateCrawlPage(id, updates) {
        await this.init();
        const pageIndex = this.db.crawlPages.findIndex(p => p.id === id);
        if (pageIndex === -1)
            throw new Error(`CrawlPage ${id} not found`);
        this.db.crawlPages[pageIndex] = { ...this.db.crawlPages[pageIndex], ...updates };
        await this.save();
        return this.db.crawlPages[pageIndex];
    }
    async getCrawlPages(crawlJobId) {
        await this.init();
        return this.db.crawlPages.filter(p => p.crawlJobId === crawlJobId);
    }
}
exports.LocalDatabaseService = LocalDatabaseService;
