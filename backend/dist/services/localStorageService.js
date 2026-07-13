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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalStorageService = void 0;
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
const archiver_1 = __importDefault(require("archiver"));
class LocalStorageService {
    baseDir;
    constructor(baseDir) {
        // Resolve frontend public path relative to backend
        this.baseDir = baseDir || path.join(process.cwd(), '..', 'frontend', 'src', 'public', 'screenshots');
        // Wait, let's look at where we want to save screenshots. In Next.js, files under public/ are served from /.
        // Let's create the folder "frontend/public/screenshots" instead of "frontend/src/public/screenshots" because
        // in Next.js, public is a root-level directory, not under src!
        this.baseDir = baseDir || path.join(process.cwd(), '..', 'frontend', 'public', 'screenshots');
    }
    async saveScreenshot(crawlJobId, filename, buffer) {
        const jobDir = path.join(this.baseDir, crawlJobId);
        await fs.mkdir(jobDir, { recursive: true });
        const filePath = path.join(jobDir, filename);
        await fs.writeFile(filePath, buffer);
        // Return the web paths for the frontend (which maps frontend/public directly to /)
        const relativePath = `/screenshots/${crawlJobId}/${filename}`;
        return {
            screenshotUrl: relativePath,
            thumbnailUrl: relativePath,
        };
    }
    async getScreenshotZip(crawlJobId) {
        const jobDir = path.join(this.baseDir, crawlJobId);
        return new Promise((resolve, reject) => {
            const archive = (0, archiver_1.default)('zip', { zlib: { level: 9 } });
            const buffers = [];
            archive.on('data', (data) => buffers.push(data));
            archive.on('end', () => resolve(Buffer.concat(buffers)));
            archive.on('error', (err) => reject(err));
            // Directory may not exist if no screenshots were captured
            archive.directory(jobDir, false);
            archive.finalize();
        });
    }
}
exports.LocalStorageService = LocalStorageService;
