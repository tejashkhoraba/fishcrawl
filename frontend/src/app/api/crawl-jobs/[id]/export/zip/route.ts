import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import * as archiverNamespace from 'archiver';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {}
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 1. Get crawl job
  const { data: job, error: jobErr } = await supabase
    .from('crawl_jobs')
    .select('*')
    .eq('id', id)
    .single();

  if (jobErr || !job) {
    return NextResponse.json({ error: 'Crawl job not found' }, { status: 404 });
  }

  // 2. Verify ownership via project
  const { data: ownerCheck, error: ownerErr } = await supabase
    .from('projects')
    .select('user_id')
    .eq('id', job.project_id)
    .eq('user_id', user.id)
    .single();

  if (ownerErr || !ownerCheck) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // 3. List all screenshots in storage bucket under the folder `id`
  const bucketName = 'screenshots';
  const { data: files, error: listError } = await supabase.storage
    .from(bucketName)
    .list(id);

  if (listError || !files) {
    return NextResponse.json({ error: 'Failed to list screenshots' }, { status: 500 });
  }

  // 4. Create an archive
  const archiver = ((archiverNamespace as any).default || archiverNamespace) as any;
  const archive = archiver('zip', { zlib: { level: 9 } });

  // Use a TransformStream to stream the zip data directly to the client response
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();

  // Pipe the archive output to our writable stream
  archive.on('data', (chunk: any) => {
    writer.write(chunk);
  });
  archive.on('end', () => {
    writer.close();
  });
  archive.on('error', (err: any) => {
    writer.abort(err);
  });

  // Fetch file contents asynchronously and write to archive
  (async () => {
    try {
      for (const file of files) {
        if (file.name === '.emptyFolderPlaceholder') continue;

        // Download file from Supabase storage
        const { data: blob, error: dlError } = await supabase.storage
          .from(bucketName)
          .download(`${id}/${file.name}`);

        if (dlError || !blob) continue;

        const arrayBuffer = await blob.arrayBuffer();
        archive.append(Buffer.from(arrayBuffer), { name: file.name });
      }
      await archive.finalize();
    } catch (err) {
      console.error('Error finalising archive:', err);
      archive.destroy();
    }
  })();

  return new NextResponse(readable, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="flowlens-screens-${id}.zip"`,
    },
  });
}
