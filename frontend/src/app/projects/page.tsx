'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { fetchProjects, deleteProject, Project } from '../../lib/api';
import {
  Laptop,
  Smartphone,
  Tablet,
  Clock,
  Trash,
  Search,
  ArrowLeft,
  Loader2,
  AlertCircle,
  MoreVertical,
  ExternalLink,
  Copy,
  FolderOpen
} from 'lucide-react';
import Link from 'next/link';

export default function AllProjectsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Per-card menu visibility state
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    // Read session
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setAuthLoading(false);
      if (!user && !authLoading) {
        router.push('/signin');
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        router.push('/signin');
      }
    });

    return () => subscription.unsubscribe();
  }, [router, authLoading]);

  // Fetch projects list
  const { data: projects, isLoading: isLoadingProjects } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: fetchProjects,
    enabled: !!user,
  });

  // Delete project mutation
  const deleteMutation = useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      triggerToast('Project deleted successfully.');
    },
    onError: (err: any) => {
      triggerToast(err.message || 'Failed to delete project.');
    }
  });

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this project and all its crawl history?')) {
      deleteMutation.mutate(id);
    }
  };

  const getDeviceIcon = (device?: 'desktop' | 'tablet' | 'mobile') => {
    switch (device) {
      case 'tablet':
        return <Tablet className="w-3.5 h-3.5 text-zinc-500 mr-1" />;
      case 'mobile':
        return <Smartphone className="w-3.5 h-3.5 text-zinc-500 mr-1" />;
      default:
        return <Laptop className="w-3.5 h-3.5 text-zinc-500 mr-1" />;
    }
  };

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

  const filteredProjects = useMemo(() => {
    if (!projects) return [];
    if (!searchQuery.trim()) return projects;
    const q = searchQuery.toLowerCase();
    return projects.filter(
      p => p.name.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  // Click outside to close menus
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveMenuId(null);
      setShowProfileMenu(false);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  if (authLoading || isLoadingProjects) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-50 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-450" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Loading your crawls...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50 font-sans">
      {/* Toast Alert */}
      {showToast && (
        <div className="fixed top-5 right-5 bg-zinc-900 text-white text-[10px] font-bold uppercase tracking-wider py-3 px-4 rounded-xl shadow-lg border border-zinc-800 z-50 animate-slide-in-right">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <header className="py-4 px-6 md:px-12 flex justify-between items-center bg-white border-b border-zinc-200 shadow-sm shrink-0">
        <div className="flex items-center space-x-3">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 flex items-center justify-center shadow-sm">
              <span className="text-white font-bold text-xs tracking-tight">FC</span>
            </div>
            <span className="font-bold text-base tracking-tight text-zinc-900">Fishcrawl V1</span>
          </Link>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-100 text-zinc-550 font-bold select-none border border-zinc-200 uppercase tracking-wider">ALL PROJECTS</span>
        </div>

        {/* Profile Avatar & Dropdown */}
        {user && (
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
              <div className="absolute right-0 mt-2 w-52 bg-white border border-zinc-150 rounded-xl shadow-lg z-20 py-2.5 px-4 text-left">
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
                  onClick={async () => {
                    await supabase.auth.signOut();
                    router.push('/signin');
                  }}
                  className="w-full text-center py-2 bg-zinc-950 hover:bg-zinc-850 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-[1000px] mx-auto w-full px-6 py-10 flex flex-col space-y-8">
        
        {/* Navigation & Search Bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center space-x-1.5 text-zinc-500 hover:text-zinc-900 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search by project name or URL..."
              className="w-full bg-white border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2 pl-9 pr-4 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          </div>
        </div>

        {/* Projects List Grid */}
        {filteredProjects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((proj) => {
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
                  onClick={() => router.push(`/project/${proj.slug || proj.id}`)}
                  className="group border border-zinc-200 shadow-sm rounded-xl p-4 bg-white hover:border-zinc-450 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between h-36 relative"
                >
                  <div>
                    <div className="flex justify-between items-start mb-1.5">
                      <span className="font-semibold text-xs text-zinc-800 group-hover:text-zinc-950 line-clamp-1">
                        {proj.name}
                      </span>
                      
                      {/* Three-dots menu dropdown */}
                      <div className="relative" onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}>
                        <button
                          onClick={() => setActiveMenuId(activeMenuId === proj.id ? null : proj.id)}
                          className="p-1 hover:bg-zinc-100 rounded-lg text-zinc-400 hover:text-zinc-650 transition-all active:scale-95"
                          title="Actions"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {activeMenuId === proj.id && (
                          <div className="absolute right-0 mt-1 w-36 bg-white border border-zinc-150 rounded-xl shadow-lg z-10 py-1 text-left">
                            <button
                              onClick={() => {
                                router.push(`/project/${proj.slug || proj.id}`);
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
                                triggerToast('Crawl URL copied!');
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
                    <span className="flex items-center text-zinc-400">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      {date}
                    </span>
                    {isRunning ? (
                      <span className="flex items-center space-x-1 text-zinc-900 font-semibold">
                        <Loader2 className="w-3 h-3 animate-spin text-zinc-450" />
                        <span>Crawl Live</span>
                      </span>
                    ) : proj.lastJob?.status === 'failed' ? (
                      <span className="text-red-550 font-semibold">Failed</span>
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
        ) : (
          <div className="text-center border border-dashed border-zinc-200 rounded-2xl p-16 bg-white max-w-md mx-auto w-full shadow-sm">
            <div className="inline-flex p-3 bg-zinc-50 border border-zinc-150 rounded-xl text-zinc-400 mb-4">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-zinc-900 mb-1">No Projects Found</h3>
            <p className="text-xs text-zinc-400 max-w-[280px] mx-auto leading-relaxed">
              {searchQuery ? "We couldn't find any projects matching your search." : "You haven't crawled any websites yet. Go back to home to get started!"}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
