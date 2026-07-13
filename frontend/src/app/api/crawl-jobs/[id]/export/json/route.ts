import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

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

  // 3. Fetch project
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', job.project_id)
    .single();

  // 4. Fetch pages
  const { data: pages } = await supabase
    .from('crawl_pages')
    .select('*')
    .eq('crawl_job_id', id);

  const exportData = {
    exportedAt: new Date().toISOString(),
    project: project ? {
      id: project.id,
      url: project.url,
      name: project.name,
      createdAt: project.created_at,
      settings: project.settings,
    } : null,
    crawlJob: {
      id: job.id,
      projectId: job.project_id,
      status: job.status,
      device: job.device,
      progress: job.progress,
      createdAt: job.created_at,
      startedAt: job.started_at,
      completedAt: job.completed_at,
      extractedTheme: job.extracted_theme,
    },
    pages: (pages || []).map(p => ({
      url: p.url,
      title: p.title,
      depth: p.depth,
      parentUrl: p.parent_url || null,
      screenshotUrl: p.screenshot_url,
      thumbnailUrl: p.thumbnail_url,
      discoveredLinks: p.discovered_links,
      status: p.status,
    })),
  };

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="flowlens-meta-${id}.json"`,
    },
  });
}
