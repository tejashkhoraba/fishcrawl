'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { fetchProjects, createProject, Project, deleteProject } from '../../lib/api';
import { useToast } from '../providers';
import { supabase } from '../../lib/supabase';
import {
  Globe,
  Settings2,
  Laptop,
  Tablet,
  Smartphone,
  Network,
  Files,
  Layers,
  ShieldAlert,
  ArrowRight,
  Loader2,
  Clock,
  Trash,
  X,
  MoreVertical,
  ExternalLink,
  Copy
} from 'lucide-react';
import Link from 'next/link';
import { LogoMark } from '@/components/Logo';

export default function LandingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Auth state
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Form state
  const [url, setUrl] = useState('');
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [maxPages, setMaxPages] = useState<number>(5);
  const [maxDepth, setMaxDepth] = useState<number>(99);
  const [sameDomainOnly, setSameDomainOnly] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [crawlOptions, setCrawlOptions] = useState({
    links: true,
    screenshots: true,
    flowGraph: true,
    brandTheme: true,
    fullPageScreenshot: true,
    crawlModals: false
  });
  const [errorMsg, setErrorMsg] = useState('');

  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    show: false,
    title: '',
    message: '',
    onConfirm: () => { },
  });

  // Prefill the URL handed over from the landing page (/dashboard?url=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incoming = params.get('url');
    const incomingDevice = params.get('device');
    if (incoming) setUrl(incoming);
    if (incomingDevice === 'desktop' || incomingDevice === 'tablet' || incomingDevice === 'mobile') {
      setDevice(incomingDevice);
    }
  }, []);

  // Track active session
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  // Click outside to close menus
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveMenuId(null);
      setShowProfileMenu(false);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  const getInitials = (userObj: any): string => {
    if (!userObj) return '';
    const email = userObj.email || '';
    const username = email.split('@')[0];
    const parts = username.split(/[^a-zA-Z0-9]+/);
    if (parts.length >= 2) {
      const first = parts[0].charAt(0).toUpperCase();
      const last = parts[parts.length - 1].charAt(0).toUpperCase();
      return `${first}${last}`;
    }
    if (username.length >= 2) {
      return username.substring(0, 2).toUpperCase();
    }
    return username.charAt(0).toUpperCase() || 'U';
  };

  // Fetch recent projects (only if user is authenticated)
  const { data: projects } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: fetchProjects,
    enabled: !!user,
  });

  // Create project mutation
  const crawlMutation = useMutation({
    mutationFn: createProject,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      router.push(`/projects/${data.project.slug || data.project.id}`);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || 'Failed to initialize crawl');
    },
  });

  // Delete project mutation
  const deleteMutation = useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || 'Failed to delete project');
    },
  });

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setConfirmModal({
      show: true,
      title: 'Delete Project',
      message: 'Are you sure you want to delete this project? This will permanently remove all crawled screens, extracted links, and visual layout maps.',
      onConfirm: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => {
            showToast('Project deleted successfully.');
          }
        });
      }
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    showToast('Logged out successfully.');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      setErrorMsg('You must be signed in to crawl websites.');
      router.push('/signin');
      return;
    }

    if (!url) {
      setErrorMsg('Please paste a URL to start.');
      return;
    }

    let parsedUrl: URL;
    try {
      // Add protocol if not present
      let urlWithProto = url;
      if (!/^https?:\/\//i.test(url)) {
        urlWithProto = `https://${url}`;
      }
      parsedUrl = new URL(urlWithProto);
      setUrl(urlWithProto);
    } catch {
      setErrorMsg('Please enter a valid website URL (e.g. https://example.com).');
      return;
    }

    const targetUrl = parsedUrl.toString();

    if (projects) {
      const normalize = (u: string) => u.replace(/\/$/, '').toLowerCase();
      const existingProject = projects.find(p =>
        normalize(p.url) === normalize(targetUrl) &&
        p.settings?.device === device
      );

      if (existingProject) {
        setConfirmModal({
          show: true,
          title: 'Duplicate URL Detected',
          message: 'This URL has already been crawled. Do you want to view the existing project dashboard instead of starting a new crawl?',
          onConfirm: () => {
            router.push(`/projects/${existingProject.slug || existingProject.id}`);
          }
        });
        return;
      }
    }

    crawlMutation.mutate({
      url: targetUrl,
      device,
      maxPages,
      maxDepth,
      sameDomainOnly,
      crawlOptions,
    });
  };

  const getDeviceIcon = (dev: string) => {
    switch (dev) {
      case 'tablet':
        return <Tablet className="w-4 h-4" />;
      case 'mobile':
        return <Smartphone className="w-4 h-4" />;
      default:
        return <Laptop className="w-4 h-4" />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50">
      {/* Header */}
      <header className="py-4 px-6 md:px-12 flex justify-between items-center bg-transparent shrink-0">
        <Link href="/" className="flex items-center space-x-2">
          <LogoMark size={28} />
          <span className="font-bold text-base tracking-tight text-zinc-900">fishcrawl</span>
        </Link>

        {/* Auth Topbar Widget */}
        {user ? (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setActiveMenuId(null);
              }}
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-zinc-800 to-zinc-900 flex items-center justify-center text-white text-[10px] font-bold shadow-sm hover:ring-2 hover:ring-zinc-200 active:scale-95 transition-all select-none cursor-pointer"
              title="User profile"
            >
              {getInitials(user)}
            </button>
            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-52 bg-white border border-zinc-150 rounded-xl shadow-lg z-25 py-2.5 px-4 text-left">
                <div className="mb-2">
                  <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Account</p>
                  <p className="text-xs font-semibold text-zinc-800 truncate" title={user.email}>{user.email}</p>
                </div>
                <div className="mb-3 text-[10px] text-zinc-500 space-y-1">
                  <p><span className="font-semibold text-zinc-400">Created:</span> {new Date(user.created_at).toLocaleDateString()}</p>
                  <p><span className="font-semibold text-zinc-400">Status:</span> Authenticated</p>
                </div>
                <hr className="border-zinc-100 my-2" />
                <button
                  onClick={handleSignOut}
                  className="w-full text-center py-2 bg-zinc-950 hover:bg-zinc-850 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => router.push('/signin')}
            className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 bg-zinc-950 text-white rounded-lg hover:bg-zinc-800 transition-colors shadow-sm cursor-pointer"
          >
            Sign In
          </button>
        )}
      </header>

      {/* Hero & Prompt Section (ChatGPT style viewport) */}
      <main className="flex-grow max-w-[1440px] mx-auto w-full px-6 md:px-12 flex flex-col items-center">
        <div className="flex flex-col items-center justify-center h-[60vh] w-full max-w-[700px] text-center">
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900 leading-tight mb-3">
            Paste any website.<br />Get every screen.
          </h1>
          <p className="text-xs md:text-sm text-zinc-500 max-w-[420px] mx-auto leading-relaxed mb-8">
            Automatically discover pages, capture screenshots, and generate visual navigation maps.
          </p>

          {/* Action Prompt Panel */}
          <div className="w-full max-w-xl">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="w-full bg-white border border-zinc-200 focus-within:border-zinc-400 focus-within:ring-4 focus-within:ring-zinc-900/5 rounded-2xl p-1.5 shadow-sm transition-all flex items-center">
                <input
                  type="text"
                  id="url"
                  placeholder={user ? "Paste website URL to crawl..." : "Sign in to start website crawling..."}
                  className="flex-grow bg-transparent border-none outline-none focus:ring-0 text-sm py-2.5 px-3 text-zinc-900 placeholder-zinc-400"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={!user}
                />
                <button
                  type="button"
                  disabled={!user}
                  onClick={() => setShowSettings(true)}
                  className="shrink-0 p-2.5 hover:bg-zinc-50 disabled:opacity-50 rounded-xl text-zinc-400 hover:text-zinc-700 transition-colors mr-1"
                  title="Configure Crawl Settings"
                >
                  <Settings2 className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={crawlMutation.isPending || !user}
                  className="shrink-0 w-9 h-9 bg-zinc-900 hover:bg-zinc-800 active:scale-95 disabled:bg-zinc-200 disabled:text-zinc-400 text-white rounded-xl flex items-center justify-center transition-all shadow-sm cursor-pointer"
                >
                  {crawlMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                </button>
              </div>

              {errorMsg && (
                <div className="text-[10px] text-red-600 flex items-center justify-center space-x-1 font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>
          </div>

        </div>

        {/* Configuration Modal (Shadcn/HeroUI style) */}
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity" onClick={() => setShowSettings(false)} />
            <div className="relative bg-white w-full max-w-lg rounded-xl shadow-2xl border border-gray-200 overflow-hidden animate-slide-in-right md:animate-none">
              <div className="flex items-center justify-between p-5 border-b border-gray-100">
                <div className="flex items-center space-x-2 text-gray-900 font-semibold">
                  <Settings2 className="w-5 h-5 text-gray-500" />
                  <span>Crawl Configuration</span>
                </div>
                <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-700 p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
                {/* Device & Viewport */}
                <div className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500">Device Preference</label>
                  <div className="relative flex rounded-xl border border-zinc-200 p-1 bg-zinc-50 overflow-hidden">
                    <div
                      className="absolute top-1 bottom-1 bg-white shadow-sm border border-zinc-200 rounded-lg transition-all duration-300 ease-out"
                      style={{
                        left: device === 'desktop' ? '4px' : device === 'tablet' ? 'calc(33.333% + 2px)' : 'calc(66.666% + 1px)',
                        width: 'calc(33.333% - 6px)'
                      }}
                    />
                    {['desktop', 'tablet', 'mobile'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDevice(d as any)}
                        className={`flex-grow z-10 py-2 text-xs font-semibold rounded-lg flex items-center justify-center space-x-1.5 capitalize transition-colors duration-200 ${device === d ? 'text-zinc-950 font-bold' : 'text-zinc-500 hover:text-zinc-700'
                          }`}
                      >
                        {getDeviceIcon(d)}
                        <span>{d}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  {/* Max Pages */}
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500">Max Page Limit</label>
                    <div className="relative">
                      <select
                        className="w-full bg-white border border-gray-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-lg p-2.5 text-sm text-gray-800 appearance-none"
                        value={maxPages}
                        onChange={(e) => setMaxPages(Number(e.target.value))}
                      >
                        <option value={1}>1 Page (Single)</option>
                        <option value={5}>5 Pages</option>
                        <option value={10}>10 Pages</option>
                        <option value={25}>25 Pages</option>
                        <option value={50}>50 Pages</option>
                      </select>
                    </div>
                  </div>

                  {/* Max Depth */}
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500">Crawl Depth Limit</label>
                    <div className="relative">
                      <select
                        className="w-full bg-white border border-gray-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-lg p-2.5 text-sm text-gray-800 appearance-none"
                        value={maxDepth}
                        onChange={(e) => setMaxDepth(Number(e.target.value))}
                      >
                        <option value={1}>Depth 1 (Direct links)</option>
                        <option value={2}>Depth 2</option>
                        <option value={3}>Depth 3</option>
                        <option value={99}>Unlimited Depth</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* What to Crawl */}
                <div className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500">What to Extract</label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                      <input type="checkbox" checked={crawlOptions.links} onChange={e => setCrawlOptions({ ...crawlOptions, links: e.target.checked })} className="mt-0.5 rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">Links</div>
                        <div className="text-[10px] text-gray-500">Extract URLs</div>
                      </div>
                    </label>
                    <label className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                      <input type="checkbox" checked={crawlOptions.screenshots} onChange={e => setCrawlOptions({ ...crawlOptions, screenshots: e.target.checked })} className="mt-0.5 rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">Screenshots</div>
                        <div className="text-[10px] text-gray-500">Capture visual layout</div>
                      </div>
                    </label>
                    <label className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                      <input type="checkbox" checked={crawlOptions.flowGraph} onChange={e => setCrawlOptions({ ...crawlOptions, flowGraph: e.target.checked })} className="mt-0.5 rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">Flow Graph</div>
                        <div className="text-[10px] text-gray-500">Build visual map</div>
                      </div>
                    </label>
                    <label className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                      <input type="checkbox" checked={crawlOptions.brandTheme} onChange={e => setCrawlOptions({ ...crawlOptions, brandTheme: e.target.checked })} className="mt-0.5 rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">Brand Theme</div>
                        <div className="text-[10px] text-gray-500">Extract CSS styles</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Crawl Scope */}
                <div className="pt-2 space-y-2">
                  <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                    <div>
                      <div className="text-sm font-medium text-gray-900">Crawl Entire Domain</div>
                      <div className="text-[10px] text-gray-500">Keep the crawler restricted to this exact domain</div>
                    </div>
                    <div className={`w-9 h-5 rounded-full p-0.5 transition-colors ${sameDomainOnly ? 'bg-zinc-950' : 'bg-gray-300'}`}>
                      <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${sameDomainOnly ? 'translate-x-4' : 'translate-x-0'}`} />
                    </div>
                    <input type="checkbox" checked={sameDomainOnly} onChange={e => setSameDomainOnly(e.target.checked)} className="hidden" />
                  </label>

                  <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                    <div>
                      <div className="text-sm font-medium text-gray-900">Full Page Screenshots</div>
                      <div className="text-[10px] text-gray-500">Capture entire page length (slower) vs viewport size (fast)</div>
                    </div>
                    <div
                      onClick={() => setCrawlOptions(opts => ({ ...opts, fullPageScreenshot: !opts.fullPageScreenshot }))}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors ${crawlOptions.fullPageScreenshot ? 'bg-zinc-950' : 'bg-gray-300'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${crawlOptions.fullPageScreenshot ? 'translate-x-4' : 'translate-x-0'}`} />
                    </div>
                  </label>

                  <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                    <div>
                      <div className="text-sm font-medium text-gray-900">Crawl Modals</div>
                      <div className="text-[10px] text-gray-500">Interact with and capture popup dialog modals during crawling</div>
                    </div>
                    <div
                      onClick={() => setCrawlOptions(opts => ({ ...opts, crawlModals: !opts.crawlModals }))}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors ${crawlOptions.crawlModals ? 'bg-zinc-950' : 'bg-gray-300'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${crawlOptions.crawlModals ? 'translate-x-4' : 'translate-x-0'}`} />
                    </div>
                  </label>
                </div>

              </div>
              <div className="p-5 border-t border-gray-100 bg-gray-50">
                <button onClick={() => setShowSettings(false)} className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-sm py-2.5 rounded-lg transition-colors shadow-sm">
                  Save Configuration
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard/Recent Projects Section (Below the fold) */}
        {!user ? (
          <div className="w-full max-w-[960px] border-t border-zinc-200 pt-16 pb-12 text-center">
            <h2 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-4">
              Your Dashboard
            </h2>
            <div className="border border-dashed border-zinc-200 rounded-xl p-8 bg-zinc-50/50 max-w-md mx-auto">
              <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
                Connect your account to save projects, customize crawler behaviors, inspect layouts, and export screen screenshot packages.
              </p>
              <button
                onClick={() => {
                  setErrorMsg('');
                  router.push('/signin');
                }}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
              >
                Sign In to Start
              </button>
            </div>
          </div>
        ) : (
          projects && projects.length > 0 ? (
            <div className="w-full max-w-[960px] border-t border-zinc-200 pt-16 pb-12">
              <h2 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-6">
                Recent Projects
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.slice(0, 6).map((proj) => {
                  const date = new Date(proj.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const isRunning = proj.lastJob?.status === 'running' || proj.lastJob?.status === 'pending';

                  return (
                    <div
                      key={proj.id}
                      onClick={() => router.push(`/projects/${proj.slug || proj.id}`)}
                      className="group border border-zinc-200 shadow-sm rounded-xl p-4 bg-white hover:border-zinc-450 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between h-36 relative"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-1.5">
                          <span className="font-semibold text-xs text-zinc-800 group-hover:text-zinc-950 line-clamp-1">
                            {proj.name}
                          </span>

                          {/* More dropdown action menu */}
                          <div className="relative" onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}>
                            <button
                              onClick={() => {
                                setActiveMenuId(activeMenuId === proj.id ? null : proj.id);
                                setShowProfileMenu(false);
                              }}
                              className="p-1 hover:bg-zinc-100 rounded-lg text-zinc-400 hover:text-zinc-655 transition-all active:scale-95"
                              title="Actions"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {activeMenuId === proj.id && (
                              <div className="absolute right-0 mt-1 w-36 bg-white border border-zinc-150 rounded-xl shadow-lg z-10 py-1 text-left">
                                <button
                                  onClick={() => {
                                    router.push(`/projects/${proj.slug || proj.id}`);
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-2 text-[10px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition-colors flex items-center space-x-1.5"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                                  <span>View Dashboard</span>
                                </button>
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(proj.url);
                                    showToast('Crawl URL copied!');
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-2 text-[10px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition-colors flex items-center space-x-1.5"
                                >
                                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                                  <span>Copy URL</span>
                                </button>
                                <hr className="border-zinc-100 my-1" />
                                <button
                                  onClick={(e) => {
                                    handleDelete(e, proj.id);
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-2 text-[10px] font-semibold text-red-500 hover:bg-red-50 hover:text-red-650 transition-colors flex items-center space-x-1.5"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                  <span>Delete Project</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="text-[10px] text-zinc-400 line-clamp-1 mb-3">{proj.url}</p>
                      </div>

                      <div className="flex justify-between items-center border-t border-zinc-50 pt-2.5 text-[10px] text-zinc-400 font-medium">
                        <span className="flex items-center">
                          <Clock className="w-3 h-3 mr-1" />
                          {date}
                        </span>
                        {isRunning ? (
                          <span className="flex items-center space-x-1 text-zinc-900 font-semibold">
                            <Loader2 className="w-3 h-3 animate-spin text-zinc-450" />
                            <span>Crawl Live</span>
                          </span>
                        ) : proj.lastJob?.status === 'failed' ? (
                          <span className="text-red-500 font-semibold">Failed</span>
                        ) : (
                          <span className="text-zinc-650 font-bold flex items-center">
                            {getDeviceIcon(proj.settings?.device || 'desktop')}
                            <span>{proj.lastJob?.progress?.completed || 0} pages</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* See all projects button */}
              {projects.length > 6 && (
                <div className="flex justify-center mt-8">
                  <button
                    onClick={() => router.push('/projects')}
                    className="border border-zinc-200 hover:border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold px-6 py-2.5 rounded-xl transition-all shadow-sm flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                  >
                    <span>See all projects</span>
                    <span>→</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full max-w-[960px] border-t border-zinc-200 pt-16 pb-12 text-center">
              <h2 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-4">
                Recent Projects
              </h2>
              <div className="border border-dashed border-zinc-200 rounded-xl p-8 bg-zinc-50/50 max-w-md mx-auto">
                <p className="text-xs text-zinc-500 leading-relaxed">
                  No projects crawled yet. Enter a seed URL above to launch your first crawler run.
                </p>
              </div>
            </div>
          )
        )}

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-[960px] border-t border-zinc-200 pt-16 pb-20">
          <div className="space-y-2">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 shadow-sm">
              <Network className="w-3.5 h-3.5" />
            </div>
            <h3 className="font-semibold text-xs text-zinc-900">Autodiscovery</h3>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Crawl loops trace internal links recursively, building a structural map of the website directory.
            </p>
          </div>
          <div className="space-y-2">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 shadow-sm">
              <Files className="w-3.5 h-3.5" />
            </div>
            <h3 className="font-semibold text-xs text-zinc-900">High-Res Screenshots</h3>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Save original full-length PNG views and viewports, clean and ready for analysis or exports.
            </p>
          </div>
          <div className="space-y-2">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 shadow-sm">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <h3 className="font-semibold text-xs text-zinc-900">Visual User Flow</h3>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Generate interactive, zoomable, click-through mapping graphs using React Flow structures.
            </p>
          </div>
        </div>
      </main>

      {/* Custom Confirmation Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-zinc-900/20 backdrop-blur-sm" onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))} />
          <div className="relative bg-white w-full max-w-sm rounded-xl shadow-2xl border border-zinc-250 p-5 space-y-4 animate-slide-in-right md:animate-none">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">{confirmModal.title}</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">{confirmModal.message}</p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}
                className="px-3 py-1.5 border border-zinc-200 rounded-lg text-[10px] font-bold uppercase tracking-wider text-zinc-500 hover:bg-zinc-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(prev => ({ ...prev, show: false }));
                }}
                className="px-3 py-1.5 bg-zinc-900 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors shadow-sm"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-zinc-200 py-6 px-6 md:px-12 text-center text-[10px] text-zinc-400 font-semibold bg-white">
        © 2026 Fishcrawl V1. Built for Designers, Product Managers, and Developers.
      </footer>
    </div>
  );
}
