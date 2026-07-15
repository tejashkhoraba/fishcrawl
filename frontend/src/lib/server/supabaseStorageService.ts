import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { IStorageService } from './types';
import * as archiverNamespace from 'archiver';

export class SupabaseStorageService implements IStorageService {
  private _supabase: SupabaseClient | null = null;
  private bucketName = 'screenshots';
  private bucketChecked = false;

  get supabase(): SupabaseClient {
    if (!this._supabase) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || '';
      if (!supabaseUrl || !supabaseServiceKey) {
        throw new Error('Supabase URL and Service Role Key are required but were not found in the environment variables.');
      }
      this._supabase = createClient(supabaseUrl, supabaseServiceKey);
    }
    return this._supabase;
  }

  private async ensureBucketExists() {
    if (this.bucketChecked) return;
    try {
      const { data: buckets, error: listError } = await this.supabase.storage.listBuckets();
      if (listError) {
        console.error('Error listing buckets:', listError);
        return;
      }
      const exists = buckets?.some(b => b.name === this.bucketName);
      if (!exists) {
        console.log(`[STORAGE] Creating bucket "${this.bucketName}"...`);
        const { error: createError } = await this.supabase.storage.createBucket(this.bucketName, {
          public: true,
        });
        if (createError) {
          console.error(`Failed to create bucket "${this.bucketName}":`, createError.message);
        } else {
          console.log(`[STORAGE] Bucket "${this.bucketName}" created successfully.`);
          this.bucketChecked = true;
        }
      } else {
        this.bucketChecked = true;
      }
    } catch (e) {
      console.error('Unexpected error checking/creating storage bucket:', e);
    }
  }

  async saveScreenshot(crawlJobId: string, filename: string, buffer: Buffer): Promise<{ screenshotUrl: string; thumbnailUrl: string }> {
    await this.ensureBucketExists();
    const filePath = `${crawlJobId}/${filename}`;

    // Upload screenshot to Supabase storage bucket
    const { error } = await this.supabase.storage
      .from(this.bucketName)
      .upload(filePath, buffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (error) throw new Error(`Supabase upload failed: ${error.message}`);

    // Get Public URL
    const { data: { publicUrl } } = this.supabase.storage
      .from(this.bucketName)
      .getPublicUrl(filePath);

    // For simplicity, we reuse the publicUrl for both screen and thumbnail.
    return {
      screenshotUrl: publicUrl,
      thumbnailUrl: publicUrl
    };
  }

  async getScreenshotZip(crawlJobId: string): Promise<Buffer> {
    await this.ensureBucketExists();
    // 1. List all screenshots in folder
    const { data: files, error } = await this.supabase.storage
      .from(this.bucketName)
      .list(crawlJobId);

    if (error || !files) throw new Error('Failed to list screenshots from storage');

    return new Promise(async (resolve, reject) => {
      const archiver = ((archiverNamespace as any).default || archiverNamespace) as any;
      const archive = archiver('zip', { zlib: { level: 9 } });
      const buffers: Buffer[] = [];

      archive.on('data', (data: any) => buffers.push(data));
      archive.on('end', () => resolve(Buffer.concat(buffers)));
      archive.on('error', (err: any) => reject(err));

      for (const file of files) {
        if (file.name === '.emptyFolderPlaceholder') continue;

        // Download file content
        const { data: blob, error: dlError } = await this.supabase.storage
          .from(this.bucketName)
          .download(`${crawlJobId}/${file.name}`);

        if (dlError || !blob) continue;

        const arrayBuffer = await blob.arrayBuffer();
        archive.append(Buffer.from(arrayBuffer), { name: file.name });
      }

      archive.finalize();
    });
  }
}
