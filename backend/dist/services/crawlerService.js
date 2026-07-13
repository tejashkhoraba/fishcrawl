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
exports.CrawlerService = void 0;
const playwright_1 = require("playwright");
const crypto = __importStar(require("crypto"));
class CrawlerService {
    db;
    storage;
    constructor(db, storage) {
        this.db = db;
        this.storage = storage;
    }
    canonicalizeUrl(rawUrl) {
        try {
            const url = new URL(rawUrl);
            url.hash = ''; // Remove hash
            let pathname = url.pathname;
            if (pathname.endsWith('/') && pathname.length > 1) {
                pathname = pathname.slice(0, -1);
            }
            url.pathname = pathname;
            return url.toString();
        }
        catch (_) {
            return rawUrl;
        }
    }
    getDomain(rawUrl) {
        try {
            return new URL(rawUrl).hostname;
        }
        catch (_) {
            return '';
        }
    }
    md5(data) {
        return crypto.createHash('md5').update(data).digest('hex');
    }
    // Check if a modal/dialog overlay is visible in the page DOM
    async checkModalVisible(page) {
        return page.evaluate(() => {
            // Common modal selectors and roles
            const selectors = [
                '[role="dialog"]',
                '[role="alertdialog"]',
                '.modal',
                '.dialog',
                '.drawer',
                '[class*="Modal"]',
                '[class*="Dialog"]',
                '[class*="Drawer"]',
                '[class*="popup"]',
                '[class*="Popup"]'
            ];
            for (const selector of selectors) {
                const els = document.querySelectorAll(selector);
                for (const el of Array.from(els)) {
                    const htmlEl = el;
                    // Verify element has width/height and is visible
                    if (htmlEl.offsetWidth > 0 && htmlEl.offsetHeight > 0) {
                        // Find modal header title if possible
                        let title = 'Popup Panel';
                        const header = htmlEl.querySelector('h1, h2, h3, h4, [class*="title"], [class*="Header"]');
                        if (header && header.textContent) {
                            title = header.textContent.trim();
                        }
                        return {
                            visible: true,
                            selector,
                            title
                        };
                    }
                }
            }
            // Fallback: Check high z-index overlays that occupy a large area
            const overlays = Array.from(document.querySelectorAll('*')).filter(el => {
                const style = window.getComputedStyle(el);
                const zIndex = parseInt(style.zIndex, 10);
                return zIndex >= 50 && el.clientWidth > 100 && el.clientHeight > 100;
            });
            if (overlays.length > 0) {
                const htmlEl = overlays[0];
                return {
                    visible: true,
                    selector: 'Overlay',
                    title: htmlEl.innerText?.slice(0, 30).trim() || 'Dynamic Overlay'
                };
            }
            return { visible: false, selector: '', title: '' };
        });
    }
    // Attempt to close an active modal to restore state
    async attemptCloseModal(page) {
        try {
            // 1. Press Escape key
            await page.keyboard.press('Escape');
            await page.waitForTimeout(300);
            // 2. Click visible close buttons
            const closeSelectors = [
                'button[aria-label*="close"]',
                'button[class*="close"]',
                'a[class*="close"]',
                '[class*="close-btn"]',
                '[class*="CloseButton"]',
                'button:has-text("Close")',
                'button:has-text("×")',
                '.close',
                '#close'
            ];
            for (const selector of closeSelectors) {
                const closeBtn = page.locator(selector).first();
                if (await closeBtn.isVisible()) {
                    await closeBtn.click({ timeout: 1000 });
                    await page.waitForTimeout(300);
                    return;
                }
            }
        }
        catch (_) {
            // Fail silently
        }
    }
    async runCrawl(crawlJobId) {
        const job = await this.db.getCrawlJob(crawlJobId);
        if (!job) {
            console.error(`Crawl job ${crawlJobId} not found`);
            return;
        }
        const project = await this.db.getProject(job.projectId);
        if (!project) {
            console.error(`Project ${job.projectId} not found`);
            await this.db.updateCrawlJob(crawlJobId, {
                status: 'failed',
                progress: { total: 0, completed: 0, currentUrl: '', error: 'Project not found' },
                completedAt: new Date().toISOString(),
            });
            return;
        }
        const settings = project.settings;
        await this.db.updateCrawlJob(crawlJobId, {
            status: 'running',
            startedAt: new Date().toISOString(),
        });
        let browser = null;
        try {
            browser = await playwright_1.chromium.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
            });
            // Get all existing pages in past jobs for this project (for incremental crawls)
            const pastJobs = await this.db.getCrawlJobsForProject(project.id);
            const completedJobs = pastJobs.filter(j => j.status === 'completed' && j.id !== crawlJobId);
            const lastCompletedJob = completedJobs.length > 0 ? completedJobs[completedJobs.length - 1] : null;
            const existingPages = [];
            if (lastCompletedJob) {
                const pages = await this.db.getCrawlPages(lastCompletedJob.id);
                existingPages.push(...pages);
            }
            const isSameDevice = lastCompletedJob && lastCompletedJob.device === job.device;
            // If the recrawl is run with the same device layout, copy previous pages to avoid overriding/clearing data
            if (isSameDevice && existingPages.length > 0) {
                console.log(`[CRAWLER] Same device layout (${job.device}) detected. Copying ${existingPages.length} pages from job ${lastCompletedJob.id} to new job ${crawlJobId} to preserve existing crawl data.`);
                for (const page of existingPages) {
                    await this.db.addCrawlPage({
                        crawlJobId,
                        url: page.url,
                        title: page.title,
                        screenshotUrl: page.screenshotUrl,
                        thumbnailUrl: page.thumbnailUrl,
                        depth: page.depth,
                        parentUrl: page.parentUrl,
                        discoveredLinks: page.discoveredLinks,
                        visualHash: page.visualHash,
                        interactionLabel: page.interactionLabel,
                        status: page.status,
                        errorMessage: page.errorMessage
                    });
                }
            }
            const crawledUrls = new Set();
            if (isSameDevice) {
                existingPages.forEach(p => {
                    crawledUrls.add(this.canonicalizeUrl(p.url));
                });
            }
            const seedUrl = this.canonicalizeUrl(project.url);
            const seedDomain = this.getDomain(seedUrl);
            const queue = [];
            const queuedUrls = new Set();
            // Always push the seed URL first to allow initial login/authentication & cookie creation
            queue.push({ url: seedUrl, depth: 0, interactionLabel: 'Initial Page Load' });
            queuedUrls.add(seedUrl);
            if (isSameDevice && existingPages.length > 0) {
                console.log(`[CRAWLER] Preparing incremental crawl. Seeding queue from ${existingPages.length} existing screens.`);
                // Sort existingPages so that the latest crawled/deepest pages are prioritized for queueing
                const sortedPages = [...existingPages].sort((a, b) => {
                    if (b.depth !== a.depth)
                        return b.depth - a.depth;
                    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
                });
                sortedPages.forEach(parentPage => {
                    if (parentPage.discoveredLinks) {
                        parentPage.discoveredLinks.forEach(link => {
                            const canonicalLink = this.canonicalizeUrl(link);
                            if (!crawledUrls.has(canonicalLink) && !queuedUrls.has(canonicalLink) && canonicalLink !== seedUrl) {
                                const nextDepth = parentPage.depth + 1;
                                if (nextDepth <= settings.maxDepth) {
                                    queue.push({
                                        url: canonicalLink,
                                        depth: nextDepth,
                                        parentUrl: parentPage.url,
                                        interactionLabel: `Incremental link from "${parentPage.title}"`,
                                    });
                                    queuedUrls.add(canonicalLink);
                                }
                            }
                        });
                    }
                });
            }
            const visitedStates = new Set(); // Combined "URL + DOM_HASH" to record states
            const processedPagesCount = { val: 0 };
            const screenshotHashes = new Set();
            let hasAuthenticated = false;
            const width = settings.viewport.width;
            const height = settings.viewport.height;
            while (queue.length > 0 && (existingPages.length + processedPagesCount.val) < settings.maxPages) {
                const currentItem = queue.shift();
                const canonical = this.canonicalizeUrl(currentItem.url);
                if (crawledUrls.has(canonical) && currentItem.depth !== 0) {
                    console.log(`[CRAWLER] URL already crawled in this run: ${canonical}. Skipping.`);
                    continue;
                }
                // Update progress
                await this.db.updateCrawlJob(crawlJobId, {
                    progress: {
                        total: queue.length + processedPagesCount.val + 1,
                        completed: processedPagesCount.val,
                        currentUrl: currentItem.url,
                    },
                });
                const currentJobState = await this.db.getCrawlJob(crawlJobId);
                if (currentJobState?.status === 'stopped' || currentJobState?.status === 'failed') {
                    console.log(`[CRAWLER] Job ${crawlJobId} was stopped. Exiting loop.`);
                    break;
                }
                console.log(`[NAVIGATION ENGINE] Navigating: depth=${currentItem.depth} URL=${currentItem.url}`);
                const pageInstance = await browser.newPage({
                    viewport: { width, height },
                    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 FlowLens/1.0',
                });
                // Block tracking and telemetry scripts to optimize execution speed
                await pageInstance.route('**/*', (route) => {
                    const url = route.request().url();
                    if (/google-analytics|analytics|doubleclick|gtm|facebook|pixel|hotjar|mixpanel|amplitude/i.test(url)) {
                        route.abort();
                    }
                    else {
                        route.continue();
                    }
                });
                try {
                    // Go to initial URL state - use 'load' to avoid socket hang delays
                    await pageInstance.goto(currentItem.url, {
                        waitUntil: 'load',
                        timeout: 15000,
                    });
                    await pageInstance.waitForTimeout(600);
                    // --- AUTHENTICATION INTERCEPTION ---
                    const passwordInput = pageInstance.locator('input[type="password"]').first();
                    const currentBrowserUrl = pageInstance.url();
                    const isLoginPage = currentItem.depth === 0 ||
                        /login|signin|sign-in|auth|session|accounts/i.test(currentItem.url) ||
                        /login|signin|sign-in|auth|session|accounts/i.test(currentBrowserUrl);
                    if (!hasAuthenticated && isLoginPage && await passwordInput.isVisible()) {
                        console.log(`[CRAWLER] Password field detected at ${currentBrowserUrl}. Pausing for auth.`);
                        // 1. Transition status to paused
                        await this.db.updateCrawlJob(crawlJobId, {
                            status: 'paused_for_auth',
                            authPrompt: {
                                message: `Authentication required at ${currentItem.url}. Please provide credentials to resume crawling.`,
                            },
                        });
                        // 2. Poll DB waiting for credentials (up to 5 mins)
                        let credentialsFound = false;
                        const startTime = Date.now();
                        while (Date.now() - startTime < 300000) {
                            const currentJobState = await this.db.getCrawlJob(crawlJobId);
                            if (!currentJobState || currentJobState.status === 'failed') {
                                break; // Job cancelled or failed
                            }
                            if (currentJobState.authCredentials?.username || currentJobState.authCredentials?.password) {
                                const creds = currentJobState.authCredentials;
                                console.log('[CRAWLER] Credentials received. Filling form.');
                                // Find username input (text or email next to password)
                                const usernameInput = pageInstance.locator('input[type="email"], input[type="text"], input[name*="user"], input[name*="email"], input[id*="user"]').first();
                                if (await usernameInput.isVisible() && creds.username) {
                                    await usernameInput.fill(creds.username);
                                }
                                if (creds.password) {
                                    await passwordInput.fill(creds.password);
                                }
                                // Submit form
                                await passwordInput.press('Enter');
                                // Wait for navigation / network idle
                                await pageInstance.waitForNavigation({ waitUntil: 'networkidle', timeout: 10000 }).catch(() => {
                                    console.log('[CRAWLER] Form submitted without explicit redirect event.');
                                });
                                await pageInstance.waitForTimeout(1500);
                                // Clear credentials in DB
                                await this.db.updateCrawlJob(crawlJobId, {
                                    status: 'running',
                                    authCredentials: undefined,
                                    authPrompt: undefined,
                                });
                                credentialsFound = true;
                                hasAuthenticated = true;
                                break;
                            }
                            // Sleep 1s
                            await new Promise(resolve => setTimeout(resolve, 1000));
                        }
                        if (!credentialsFound) {
                            throw new Error('Authentication prompt timed out.');
                        }
                    }
                    const currentUrl = this.canonicalizeUrl(pageInstance.url());
                    const title = await pageInstance.title() || 'Untitled Page';
                    const bodyHtml = await pageInstance.locator('body').innerHTML().catch(() => '');
                    const stateHash = this.md5(`${currentUrl}_${bodyHtml.length}`);
                    // For incremental crawls, skip if already visited in this run OR crawled in a previous run (except the depth 0 seedUrl we load first for auth)
                    const isSeedPage = currentItem.depth === 0;
                    if (visitedStates.has(stateHash) || (crawledUrls.has(currentUrl) && !isSeedPage)) {
                        console.log(`[CRAWLER] State already visited or crawled: ${currentUrl}`);
                        await pageInstance.close();
                        continue;
                    }
                    visitedStates.add(stateHash);
                    // Take Screenshots of initial state if enabled
                    let originalUploadUrl = '';
                    let thumbUploadUrl = '';
                    let screenshotHash = '';
                    if (settings.crawlOptions?.screenshots !== false) {
                        const pageIndexStr = String(processedPagesCount.val + 1).padStart(3, '0');
                        let safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                        if (!safeTitle)
                            safeTitle = 'page';
                        const filename = `${pageIndexStr}-${safeTitle}.png`;
                        const thumbFilename = `${pageIndexStr}-${safeTitle}-thumb.png`;
                        const isFullPage = settings.crawlOptions?.fullPageScreenshot !== false;
                        const fullPageBuffer = await pageInstance.screenshot({ fullPage: isFullPage, type: 'png' });
                        const thumbBuffer = await pageInstance.screenshot({ fullPage: false, type: 'png' });
                        screenshotHash = this.md5(fullPageBuffer);
                        screenshotHashes.add(screenshotHash);
                        const originalUpload = await this.storage.saveScreenshot(crawlJobId, filename, fullPageBuffer);
                        const thumbUpload = await this.storage.saveScreenshot(crawlJobId, thumbFilename, thumbBuffer);
                        originalUploadUrl = originalUpload.screenshotUrl;
                        thumbUploadUrl = thumbUpload.thumbnailUrl;
                    }
                    // Save page to DB
                    await this.db.addCrawlPage({
                        crawlJobId,
                        url: currentUrl,
                        title,
                        screenshotUrl: originalUploadUrl,
                        thumbnailUrl: thumbUploadUrl,
                        depth: currentItem.depth,
                        parentUrl: currentItem.parentUrl,
                        discoveredLinks: [], // Populated dynamically below
                        visualHash: screenshotHash,
                        interactionLabel: currentItem.interactionLabel,
                        status: 'success',
                    });
                    crawledUrls.add(currentUrl);
                    processedPagesCount.val++;
                    // --- BRAND THEME EXTRACTION (Seed Page Only) ---
                    if (processedPagesCount.val === 1 && settings.crawlOptions?.brandTheme !== false) {
                        try {
                            console.log('[CRAWLER] Extracting brand theme from seed page...');
                            const extractedTheme = await pageInstance.evaluate(() => {
                                const colorSet = new Set();
                                const fontSet = new Set();
                                // Sample elements to extract styling
                                const elements = document.querySelectorAll('h1, h2, h3, p, a, button, section, header, footer, div, span');
                                const maxEls = Math.min(elements.length, 500);
                                for (let i = 0; i < maxEls; i++) {
                                    const el = elements[i];
                                    const style = window.getComputedStyle(el);
                                    if (style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') {
                                        colorSet.add(style.backgroundColor);
                                    }
                                    if (style.color && style.color !== 'rgba(0, 0, 0, 0)' && style.color !== 'transparent') {
                                        colorSet.add(style.color);
                                    }
                                    if (style.fontFamily) {
                                        const primaryFont = style.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
                                        if (primaryFont && !primaryFont.toLowerCase().includes('system-ui')) {
                                            fontSet.add(primaryFont);
                                        }
                                    }
                                }
                                const rgbToHex = (rgbStr) => {
                                    if (!rgbStr)
                                        return '';
                                    const clean = rgbStr.trim().toLowerCase();
                                    if (clean.startsWith('#'))
                                        return clean;
                                    const match = clean.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
                                    if (!match)
                                        return rgbStr;
                                    const r = parseInt(match[1], 10);
                                    const g = parseInt(match[2], 10);
                                    const b = parseInt(match[3], 10);
                                    const hex = "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
                                    return hex;
                                };
                                const favicons = Array.from(document.querySelectorAll('link[rel*="icon"]'))
                                    .map((el) => el.href)
                                    .filter(Boolean);
                                const images = Array.from(document.images)
                                    .filter(img => img.width > 100 && img.height > 100)
                                    .map(img => img.src)
                                    .filter(Boolean)
                                    .slice(0, 8);
                                const hexColors = Array.from(colorSet)
                                    .map(c => rgbToHex(c))
                                    .filter(c => c && c.startsWith('#'));
                                return {
                                    colors: Array.from(new Set(hexColors)).slice(0, 10),
                                    fonts: Array.from(fontSet).slice(0, 5),
                                    favicons: Array.from(new Set(favicons)).slice(0, 3),
                                    images: Array.from(new Set(images)).slice(0, 8)
                                };
                            });
                            await this.db.updateCrawlJob(crawlJobId, { extractedTheme });
                            console.log('[CRAWLER] Brand theme successfully extracted.');
                        }
                        catch (err) {
                            console.error('[CRAWLER] Failed to extract brand theme:', err);
                        }
                    }
                    // --- INTERACTIVE LINK / ELEMENT EXPLORATION (NAVIGATION ENGINE) ---
                    // Extract elements to click: Visible links and buttons inside the main body
                    const elements = await pageInstance.evaluate(() => {
                        const list = Array.from(document.querySelectorAll('a, button, [role="button"], [class*="btn"], [class*="button"]'));
                        return list
                            .map((el, index) => {
                            const htmlEl = el;
                            const style = window.getComputedStyle(htmlEl);
                            // Get inner text / label
                            let text = htmlEl.innerText?.trim() || htmlEl.getAttribute('aria-label') || htmlEl.getAttribute('title') || 'Interactive Element';
                            if (text.length > 40)
                                text = text.slice(0, 37) + '...';
                            return {
                                index,
                                tagName: htmlEl.tagName.toLowerCase(),
                                text,
                                href: htmlEl.getAttribute('href'),
                                visible: htmlEl.offsetWidth > 0 && htmlEl.offsetHeight > 0 && style.display !== 'none' && style.visibility !== 'hidden',
                            };
                        })
                            .filter(item => item.visible && item.text.length > 0);
                    });
                    const discoveredLinksSet = new Set();
                    // 1. Extract all hyperlinks from the elements list (unbounded by configurations)
                    for (const item of elements) {
                        if (item.tagName === 'a' && item.href) {
                            try {
                                const absHref = new URL(item.href, currentUrl).toString();
                                const canonicalHref = this.canonicalizeUrl(absHref);
                                if (canonicalHref && !canonicalHref.startsWith('javascript:') && !canonicalHref.startsWith('mailto:') && !canonicalHref.startsWith('#')) {
                                    discoveredLinksSet.add(canonicalHref);
                                }
                                // 2. Queue for crawling only if within depth limits & match domain restrictions
                                const isPdf = canonicalHref.toLowerCase().endsWith('.pdf');
                                const isMedia = /\.(zip|tar|gz|mp3|mp4|wav|avi|png|jpg|jpeg|gif|svg)$/i.test(canonicalHref);
                                const isExternal = this.getDomain(canonicalHref) !== seedDomain;
                                const matchesDomainCheck = !settings.sameDomainOnly || !isExternal;
                                if (!isPdf && !isMedia && matchesDomainCheck) {
                                    const nextDepth = currentItem.depth + 1;
                                    if (nextDepth <= settings.maxDepth && !crawledUrls.has(canonicalHref) && !queuedUrls.has(canonicalHref)) {
                                        queue.push({
                                            url: canonicalHref,
                                            depth: nextDepth,
                                            parentUrl: currentUrl,
                                            interactionLabel: `Clicked link "${item.text}"`,
                                        });
                                        queuedUrls.add(canonicalHref);
                                    }
                                }
                            }
                            catch (_) { }
                        }
                    }
                    // Filter elements that are buttons or non-href links to click them (max 10 to keep crawl fast)
                    const clickElements = elements.filter(el => el.tagName !== 'a' || !el.href).slice(0, 10);
                    for (const item of clickElements) {
                        if ((existingPages.length + processedPagesCount.val) >= settings.maxPages)
                            break;
                        // Click interaction (buttons, tabs, modals triggers)
                        try {
                            // Re-locate element by index inside loop to avoid stale element references
                            const elementLocator = pageInstance.locator(`a, button, [role="button"], [class*="btn"], [class*="button"]`).nth(item.index);
                            if (await elementLocator.isVisible()) {
                                console.log(`[NAVIGATION ENGINE] Clicking element [${item.tagName}]: "${item.text}"`);
                                // Capture pre-click URL
                                const preClickUrl = pageInstance.url();
                                // Perform Click
                                await elementLocator.click({ timeout: 1500 }).catch(() => { });
                                await pageInstance.waitForTimeout(800);
                                const postClickUrl = pageInstance.url();
                                const canonicalPost = this.canonicalizeUrl(postClickUrl);
                                const postDomain = this.getDomain(canonicalPost);
                                // Check for external redirect loop (e.g. redirected to Youtube, Google login, etc)
                                if (settings.sameDomainOnly && postDomain !== seedDomain) {
                                    console.log(`[NAVIGATION ENGINE] Redirected to external domain: ${postDomain}. Rolling back.`);
                                    await pageInstance.goto(currentUrl, { waitUntil: 'networkidle' });
                                    continue;
                                }
                                // Check for dialog/modal popup visibility
                                const modalState = await this.checkModalVisible(pageInstance);
                                const isModalTarget = modalState.visible;
                                const allowCrawlModals = settings.crawlOptions?.crawlModals === true;
                                if (isModalTarget && !allowCrawlModals) {
                                    console.log('[NAVIGATION ENGINE] Modal visible but crawlModals is disabled. Closing modal without capturing.');
                                    await this.attemptCloseModal(pageInstance);
                                    await pageInstance.waitForTimeout(500);
                                    continue;
                                }
                                const hasRouteChanged = canonicalPost !== this.canonicalizeUrl(preClickUrl);
                                if (modalState.visible || hasRouteChanged) {
                                    const stateTitle = modalState.visible ? `[Modal] ${modalState.title}` : await pageInstance.title();
                                    const stateHtml = await pageInstance.locator('body').innerHTML().catch(() => '');
                                    const postStateHash = this.md5(`${canonicalPost}_${stateHtml.length}`);
                                    // If this state is unique, capture it as a hierarchy node!
                                    if (!visitedStates.has(postStateHash)) {
                                        visitedStates.add(postStateHash);
                                        const screenIdxStr = String(processedPagesCount.val + 1).padStart(3, '0');
                                        const cleanTitle = stateTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                                        const stateFilename = `${screenIdxStr}-${cleanTitle || 'state'}.png`;
                                        const stateThumbFilename = `${screenIdxStr}-${cleanTitle || 'state'}-thumb.png`;
                                        const stateFullBuffer = await pageInstance.screenshot({ fullPage: true, type: 'png' });
                                        const stateThumbBuffer = await pageInstance.screenshot({ fullPage: false, type: 'png' });
                                        const stateOriginalUpload = await this.storage.saveScreenshot(crawlJobId, stateFilename, stateFullBuffer);
                                        const stateThumbUpload = await this.storage.saveScreenshot(crawlJobId, stateThumbFilename, stateThumbBuffer);
                                        // Register modal / route transition node
                                        await this.db.addCrawlPage({
                                            crawlJobId,
                                            url: canonicalPost + (modalState.visible ? `#modal-${item.index}` : ''),
                                            title: stateTitle,
                                            screenshotUrl: stateOriginalUpload.screenshotUrl,
                                            thumbnailUrl: stateThumbUpload.thumbnailUrl,
                                            depth: currentItem.depth + 1,
                                            parentUrl: currentUrl,
                                            discoveredLinks: [],
                                            visualHash: this.md5(stateFullBuffer),
                                            interactionLabel: `Clicked "${item.text}" (${item.tagName})`,
                                            status: 'success',
                                        });
                                        crawledUrls.add(canonicalPost);
                                        processedPagesCount.val++;
                                        // Queue the new page for further exploration if route changed
                                        if (hasRouteChanged && currentItem.depth + 1 <= settings.maxDepth && !crawledUrls.has(canonicalPost) && !queuedUrls.has(canonicalPost)) {
                                            queue.push({
                                                url: canonicalPost,
                                                depth: currentItem.depth + 1,
                                                parentUrl: currentUrl,
                                                interactionLabel: `Clicked link "${item.text}"`,
                                            });
                                            queuedUrls.add(canonicalPost);
                                        }
                                    }
                                }
                                // --- ROLLBACK STATE ---
                                if (hasRouteChanged) {
                                    // Perform rollback to initial page URL
                                    console.log(`[NAVIGATION ENGINE] Reverting route back to: ${currentUrl}`);
                                    await pageInstance.goto(currentUrl, { waitUntil: 'networkidle' }).catch(() => { });
                                    await pageInstance.waitForTimeout(500);
                                }
                                else if (modalState.visible) {
                                    // Close modal overlay
                                    console.log('[NAVIGATION ENGINE] Closing active modal popup...');
                                    await this.attemptCloseModal(pageInstance);
                                    await pageInstance.waitForTimeout(500);
                                }
                            }
                        }
                        catch (clickError) {
                            console.log(`[NAVIGATION ENGINE] Click interaction failed: ${item.text}`, clickError);
                        }
                    }
                    // Update page with discovered links list in database
                    const pagesList = await this.db.getCrawlPages(crawlJobId);
                    const currentPageObj = pagesList.find(p => p.url === currentUrl);
                    if (currentPageObj) {
                        await this.db.updateCrawlPage(currentPageObj.id, {
                            discoveredLinks: Array.from(discoveredLinksSet),
                        });
                    }
                }
                catch (pageError) {
                    console.error(`Error crawling URL ${currentItem.url}:`, pageError);
                    await this.db.addCrawlPage({
                        crawlJobId,
                        url: currentItem.url,
                        title: 'Failed to load',
                        screenshotUrl: '',
                        thumbnailUrl: '',
                        depth: currentItem.depth,
                        parentUrl: currentItem.parentUrl,
                        discoveredLinks: [],
                        visualHash: '',
                        interactionLabel: currentItem.interactionLabel,
                        status: 'failed',
                        errorMessage: pageError.message || String(pageError),
                    });
                }
                finally {
                    await pageInstance.close();
                }
            }
            // Complete Crawl Job
            const finalPagesList = await this.db.getCrawlPages(crawlJobId);
            await this.db.updateCrawlJob(crawlJobId, {
                status: 'completed',
                progress: {
                    total: finalPagesList.length,
                    completed: finalPagesList.length,
                    currentUrl: '',
                },
                completedAt: new Date().toISOString(),
            });
        }
        catch (e) {
            console.error('[CRAWLER] Fatal error:', e);
            const finalPagesList = await this.db.getCrawlPages(crawlJobId).catch(() => []);
            await this.db.updateCrawlJob(crawlJobId, {
                status: 'failed',
                progress: {
                    total: finalPagesList.length,
                    completed: finalPagesList.length,
                    currentUrl: '',
                    error: e.message || String(e)
                },
                completedAt: new Date().toISOString(),
            });
        }
        finally {
            if (browser) {
                await browser.close();
            }
        }
    }
}
exports.CrawlerService = CrawlerService;
