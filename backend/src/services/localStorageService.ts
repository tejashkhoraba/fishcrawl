import * as fs from 'fs/promises';
import * as path from 'path';
import archiver from 'archiver';
import { IStorageService } from './types.js';

export class LocalStorageService implements IStorageService {
  private baseDir: string;

  constructor(baseDir?: string) {
    // Resolve frontend public path relative to backend
    this.baseDir = baseDir || path.join(process.cwd(), '..', 'frontend', 'src', 'public', 'screenshots');
    // Wait, let's look at where we want to save screenshots. In Next.js, files under public/ are served from /.
    // Let's create the folder "frontend/public/screenshots" instead of "frontend/src/public/screenshots" because
    // in Next.js, public is a root-level directory, not under src!
    this.baseDir = baseDir || path.join(process.cwd(), '..', 'frontend', 'public', 'screenshots');
  }

  async saveScreenshot(crawlJobId: string, filename: string, buffer: Buffer): Promise<{ screenshotUrl: string; thumbnailUrl: string }> {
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

  async getScreenshotZip(crawlJobId: string): Promise<Buffer> {
    const jobDir = path.join(this.baseDir, crawlJobId);
    
    return new Promise((resolve, reject) => {
      const archive = archiver('zip', { zlib: { level: 9 } });
      const buffers: Buffer[] = [];
      
      archive.on('data', (data) => buffers.push(data));
      archive.on('end', () => resolve(Buffer.concat(buffers)));
      archive.on('error', (err) => reject(err));
      
      // Directory may not exist if no screenshots were captured
      archive.directory(jobDir, false);
      archive.finalize();
    });
  }
}
