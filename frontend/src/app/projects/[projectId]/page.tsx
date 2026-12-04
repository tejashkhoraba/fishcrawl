'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import ReactFlow, { Background, Controls, useNodesState, useEdgesState, Node, Edge } from 'reactflow';
import 'reactflow/dist/style.css';

import {
  fetchProject,
  fetchCrawlPages,
  startNewCrawl,
  submitAuthCredentials,
  API_BASE,
  CrawlPage,
  CrawlJob,
  stopCrawlJob,
  fetchCrawlJobs
} from '@/lib/api';

import { supabase } from '@/lib/supabase';
import { useToast } from '../../providers';
import CustomNode from '@/components/CustomNode';
import {
  ArrowLeft,
  Download,
  FileJson,
  FileDown,
  Grid,
  Network,
  Layers,
  Laptop,
  Tablet,
  Smartphone,
  RefreshCw,
  Search,
  Filter,
  X,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Loader2,
  Globe,
  KeyRound,
  Eye,
  EyeOff,
  Square,
  ShieldAlert,
  Copy,
  Link,
  ClipboardCopy,
  Palette,
  Settings2
} from 'lucide-react';

const NODE_TYPES = {
  customNode: CustomNode,
};

const rgbToHex = (rgbStr: string): string => {
  if (!rgbStr) return '';
  const clean = rgbStr.trim().toLowerCase();
  if (clean.startsWith('#')) return clean;
  const match = clean.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (!match) return rgbStr;
  const r = parseInt(match[1], 10);
  const g = parseInt(match[2], 10);
  const b = parseInt(match[3], 10);
  const hex = "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  return hex;
};

const getScreenshotUrl = (url: string): string => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url}`;
};

export default function ProjectDashboard() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const projectId = params.projectId as string;

  // Auth state & redirect checks
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push('/dashboard');
      } else {
        setUser(user);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        router.push('/dashboard');
      } else {
        setUser(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'overview' | 'screens' | 'flow' | 'exports' | 'theme' | 'links'>('overview');
  const { showToast } = useToast();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [depthFilter, setDepthFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');

  // Selected Screen Drawer state
  const [selectedPage, setSelectedPage] = useState<CrawlPage | null>(null);

  // Auth modal state
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPassword, setAuthShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // 1. Fetch Project Details & last job
  const {
    data: projectData,
    isLoading: projectLoading,
    error: projectError,
    refetch: refetchProject
  } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => fetchProject(projectId),
    enabled: !!user,
    refetchInterval: (query) => {
      // Poll while job is active or waiting for credentials
      const job = query.state.data?.lastJob;
      if (job && (job.status === 'running' || job.status === 'pending' || job.status === 'paused_for_auth')) {
        return 1500;
      }
      return false;
    }
  });

  const lastJob = projectData?.lastJob;
  const project = projectData?.project;
  const crawlOptions = project?.settings?.crawlOptions || { links: true, screenshots: true, flowGraph: true, brandTheme: true };

  const [selectedDeviceView, setSelectedDeviceView] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Form states for Settings dialog
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [maxPages, setMaxPages] = useState<number>(5);
  const [maxDepth, setMaxDepth] = useState<number>(99);
  const [sameDomainOnly, setSameDomainOnly] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [modalCrawlOptions, setModalCrawlOptions] = useState({
    links: true,
    screenshots: true,
    flowGraph: true,
    brandTheme: true,
    fullPageScreenshot: true,
    crawlModals: false
  });

  // Query all crawl jobs to support switching device viewports and background recrawls
  const {
    data: crawlJobs = [],
    refetch: refetchCrawlJobs
  } = useQuery<CrawlJob[]>({
    queryKey: ['crawlJobs', projectId],
    queryFn: () => fetchCrawlJobs(projectId),
    enabled: !!user,
    refetchInterval: (query) => {
      const hasActiveJob = query.state.data?.some(
        j => j.status === 'running' || j.status === 'pending' || j.status === 'paused_for_auth'
      );
      return hasActiveJob ? 1500 : false;
    }
  });

  const latestCompletedJob = useMemo(() => {
    return [...crawlJobs].reverse().find(j => j.status === 'completed');
  }, [crawlJobs]);

  const completedJobsByDevice = useMemo(() => {
    return {
      desktop: crawlJobs.filter(j => j.status === 'completed' && j.device === 'desktop'),
      tablet: crawlJobs.filter(j => j.status === 'completed' && j.device === 'tablet'),
      mobile: crawlJobs.filter(j => j.status === 'completed' && j.device === 'mobile'),
    };
  }, [crawlJobs]);

  // Keep modal configurations and selected device view in sync with project defaults
  useEffect(() => {
    if (project) {
      setDevice(project.settings.device);
      setMaxPages(project.settings.maxPages);
      setMaxDepth(project.settings.maxDepth ?? 99);
      setSameDomainOnly(project.settings.sameDomainOnly);
      setModalCrawlOptions({
        links: project.settings.crawlOptions?.links !== false,
        screenshots: project.settings.crawlOptions?.screenshots !== false,
        flowGraph: project.settings.crawlOptions?.flowGraph !== false,
        brandTheme: project.settings.crawlOptions?.brandTheme !== false,
        fullPageScreenshot: project.settings.crawlOptions?.fullPageScreenshot !== false,
        crawlModals: project.settings.crawlOptions?.crawlModals === true,
      });
      // Set default view to the project's current device layout preference
      setSelectedDeviceView(project.settings.device);
    }
  }, [project]);

  // Fetch Crawl Pages for the selected device view layout (or fallback to latest completed job, or last job if new crawl)
  const activeJobForPages = useMemo(() => {
    const jobsForDevice = completedJobsByDevice[selectedDeviceView];
    if (jobsForDevice && jobsForDevice.length > 0) {
      return jobsForDevice[jobsForDevice.length - 1]; // latest job of that device
    }
    return latestCompletedJob || lastJob;
  }, [completedJobsByDevice, selectedDeviceView, latestCompletedJob, lastJob]);

  const {
    data: pages = [],
    isLoading: pagesLoading
  } = useQuery<CrawlPage[]>({
    queryKey: ['pages', activeJobForPages?.id],
    queryFn: () => fetchCrawlPages(activeJobForPages!.id),
    enabled: !!user && !!activeJobForPages && (activeJobForPages.status === 'completed' || activeJobForPages.status === 'running'),
  });

  const allExtractedLinks = useMemo(() => {
    if (!pages) return [];
    return Array.from(new Set(pages.flatMap(p => [p.url, ...(p.discoveredLinks || [])])));
  }, [pages]);

  // Mutate for triggering a new crawl
  const recrawlMutation = useMutation({
    mutationFn: (updatedSettings?: any) => startNewCrawl(projectId, updatedSettings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      refetchProject();
      setShowSettings(false);
      showToast("Recrawl job queued successfully!", "success");
    },
    onError: (err) => {
      showToast(err.message, "error");
    }
  });

  // Mutate for stopping a crawl
  const stopMutation = useMutation({
    mutationFn: () => stopCrawlJob(lastJob!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      refetchProject();
    }
  });

  // Figma Copy Functions
  const handleCopyFigmaTree = async () => {
    try {
      const treeData = pages.map(p => ({
        title: p.title || 'Untitled',
        url: p.url
      }));
      await navigator.clipboard.writeText(JSON.stringify(treeData, null, 2));
      showToast("Hierarchy tree JSON copied for Figma!");
    } catch (err) {
      console.error(err);
      showToast("Failed to copy to clipboard.", "error");
    }
  };

  const handleCopyImage = async (e: React.MouseEvent, screenshotUrl: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      showToast("Preparing image copy...", "info");
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = getScreenshotUrl(screenshotUrl);
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not get 2D context for canvas');
      ctx.drawImage(img, 0, 0);

      canvas.toBlob(async (blob) => {
        if (!blob) {
          showToast("Failed to process image.", "error");
          return;
        }
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              'image/png': blob
            })
          ]);
          showToast("Image copied to clipboard!");
        } catch (err) {
          console.error(err);
          showToast("Clipboard write blocked.", "error");
        }
      }, 'image/png');
    } catch (err) {
      console.error(err);
      showToast("Failed to copy image.", "error");
    }
  };

  const handleCopyImageUrl = async (e: React.MouseEvent, screenshotUrl: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const fullUrl = getScreenshotUrl(screenshotUrl).startsWith('http') 
        ? getScreenshotUrl(screenshotUrl) 
        : `${window.location.origin}${getScreenshotUrl(screenshotUrl)}`;
      await navigator.clipboard.writeText(fullUrl);
      showToast("Image link copied to clipboard!");
    } catch (err) {
      console.error(err);
      showToast("Failed to copy link.", "error");
    }
  };

  const handleDownloadImageAsset = async (url: string) => {
    try {
      showToast("Downloading image...", "info");
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const filename = url.split('/').pop()?.split('?')[0] || 'extracted-image.png';
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      showToast("Image downloaded successfully!");
    } catch (err) {
      console.error(err);
      window.open(url, '_blank');
      showToast("Opened image in new tab.");
    }
  };

  const handleCopyFigmaFlow = async () => {
    try {
      if (nodes.length === 0) {
        showToast("No nodes to copy.", "error");
        return;
      }
      showToast("Copying flow chart nodes...", "info");

      // Calculate bounds
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      nodes.forEach(n => {
        const { x, y } = n.position;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });

      // Add padding
      minX -= 100;
      minY -= 100;
      maxX += 340;
      maxY += 200;

      const width = maxX - minX;
      const height = maxY - minY;

      const escapeXml = (str: string) => (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

      const nodesSvg = nodes.map(node => {
        const { x, y } = node.position;
        const title = escapeXml(node.data.title || 'Untitled Page');
        const url = escapeXml(node.data.url || '');
        const isFailed = node.data.status === 'failed';

        const strokeColor = isFailed ? '#f87171' : '#e2e8f0';
        const bgColor = isFailed ? '#fef2f2' : '#ffffff';

        return `
          <g transform="translate(${x}, ${y})">
            <rect width="240" height="90" rx="8" fill="${bgColor}" stroke="${strokeColor}" stroke-width="1.5" />
            <text x="20" y="35" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="bold" fill="#0f172a">${title}</text>
            <text x="20" y="60" font-family="system-ui, -apple-system, sans-serif" font-size="10" fill="#64748b">${url}</text>
          </g>
        `;
      }).join('\n');

      const edgesSvg = edges.map(edge => {
        const sourceNode = nodes.find(n => n.id === edge.source);
        const targetNode = nodes.find(n => n.id === edge.target);
        if (!sourceNode || !targetNode) return '';

        const sx = sourceNode.position.x + 120;
        const sy = sourceNode.position.y + 90;
        const tx = targetNode.position.x + 120;
        const ty = targetNode.position.y;

        const mx = sx;
        const my = sy + (ty - sy) / 2;
        const path = `M ${sx} ${sy} C ${sx} ${my}, ${tx} ${my}, ${tx} ${ty}`;

        return `
          <path d="${path}" fill="none" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#arrow)" />
        `;
      }).join('\n');

      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
          </marker>
        </defs>
        ${edgesSvg}
        ${nodesSvg}
      </svg>`;

      const flowJson = {
        nodes: nodes.map(n => ({
          id: n.id,
          title: n.data?.title || 'Untitled Page',
          url: n.data?.url || '',
          depth: n.data?.depth || 0,
          position: n.position || { x: 0, y: 0 }
        })),
        edges: edges.map(e => ({
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label || ''
        }))
      };

      const blobHtml = new Blob([`<html><body><!--StartFragment-->${svgContent}<!--EndFragment--></body></html>`], { type: 'text/html' });
      const blobSvg = new Blob([svgContent], { type: 'image/svg+xml' });
      const blobText = new Blob([svgContent], { type: 'text/plain' });

      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blobHtml,
          'image/svg+xml': blobSvg,
          'text/plain': blobText
        })
      ]);

      showToast("Flowchart copied! Paste directly into Figma or FigJam.");
    } catch (err) {
      console.error(err);
      showToast("Failed to copy flowchart.", "error");
    }
  };

  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isLayoutModified, setIsLayoutModified] = useState(false);

  const onNodesChangeCustom = (changes: any) => {
    onNodesChange(changes);
    const isPosition = changes.some((c: any) => c.type === 'position');
    if (isPosition) {
      setIsLayoutModified(true);
    }
  };

  useEffect(() => {
    setIsLayoutModified(false);
  }, [pages]);

  // Calculate layout for React Flow
  const graphData = useMemo(() => {
    if (!pages || pages.length === 0) return { nodes: [], edges: [] };

    const nodesList: Node[] = [];
    const edgesList: Edge[] = [];

    // Grouping by parents to build tree hierarchy
    const parentToChildren: { [url: string]: CrawlPage[] } = {};
    pages.forEach(p => {
      if (p.parentUrl) {
        if (!parentToChildren[p.parentUrl]) parentToChildren[p.parentUrl] = [];
        parentToChildren[p.parentUrl].push(p);
      }
    });

    const rootPages = pages.filter(p => !p.parentUrl || !pages.some(other => other.url === p.parentUrl));

    // Compute subtree widths to space out siblings
    const subtreeWidths: { [id: string]: number } = {};
    const computedSubtrees = new Set<string>();

    const computeSubtreeWidth = (page: CrawlPage): number => {
      if (computedSubtrees.has(page.id)) {
        return 0; // Prevent infinite recursion on circular links
      }
      computedSubtrees.add(page.id);

      const children = parentToChildren[page.url] || [];
      if (children.length === 0) {
        subtreeWidths[page.id] = 1;
        return 1;
      }
      let width = 0;
      children.forEach(child => {
        width += computeSubtreeWidth(child);
      });
      const finalWidth = Math.max(width, 1);
      subtreeWidths[page.id] = finalWidth;
      return finalWidth;
    };

    rootPages.forEach(p => computeSubtreeWidth(p));

    const xSpacing = 280;
    const ySpacing = 260;

    const laidOutNodes = new Set<string>();

    // Recursive layout positioner
    const positionNode = (page: CrawlPage, leftBoundaryX: number, y: number) => {
      if (laidOutNodes.has(page.id)) {
        return; // Prevent duplicate nodes layout or circular stack overflow
      }
      laidOutNodes.add(page.id);

      const width = subtreeWidths[page.id] || 1;
      const x = leftBoundaryX + (width * xSpacing) / 2 - xSpacing / 2;

      const hasChildren = pages.some(p => p.parentUrl === page.url);

      nodesList.push({
        id: page.id,
        type: 'customNode',
        position: { x, y },
        data: {
          title: page.title,
          url: page.url,
          thumbnailUrl: page.thumbnailUrl,
          depth: page.depth,
          status: page.status,
          hasChildren,
          onNodeClick: () => setSelectedPage(page),
        },
      });

      // Add edge from parent
      if (page.parentUrl) {
        const parentPage = pages.find(p => p.url === page.parentUrl);
        if (parentPage) {
          const isModal = page.url.includes('#modal-');
          edgesList.push({
            id: `edge-${parentPage.id}-${page.id}`,
            source: parentPage.id,
            target: page.id,
            type: 'smoothstep',
            animated: false,
            label: page.interactionLabel || undefined,
            labelStyle: { fontSize: 9, fill: '#6b7280', fontFamily: 'Geist, sans-serif' },
            labelBgStyle: { fill: '#ffffff', fillOpacity: 0.9 },
            labelBgPadding: [4, 2] as [number, number],
            style: {
              stroke: isModal ? '#7c3aed' : '#d1d5db',
              strokeWidth: isModal ? 2 : 1.5,
              strokeDasharray: isModal ? '4 2' : undefined
            },
          });
        }
      }

      // Position children
      const children = parentToChildren[page.url] || [];
      let currentLeftX = leftBoundaryX;
      children.forEach(child => {
        positionNode(child, currentLeftX, y + ySpacing);
        currentLeftX += (subtreeWidths[child.id] || 1) * xSpacing;
      });
    };

    let startX = 0;
    rootPages.forEach(root => {
      positionNode(root, startX, 50);
      startX += (subtreeWidths[root.id] || 1) * xSpacing + 100;
    });

    return { nodes: nodesList, edges: edgesList };
  }, [pages]);

  // Set flow elements whenever graph data changes
  useEffect(() => {
    if (graphData.nodes.length > 0) {
      setNodes(graphData.nodes);
      setEdges(graphData.edges);
    }
  }, [graphData, setNodes, setEdges]);

  const displayNodes = useMemo(() => {
    return nodes.map(node => ({
      ...node,
      zIndex: node.selected ? 1000 : 1,
      style: {
        ...node.style,
        zIndex: node.selected ? 1000 : 1,
      }
    }));
  }, [nodes]);

  const displayEdges = useMemo(() => {
    const selectedNodeIds = new Set(nodes.filter(n => n.selected).map(n => n.id));
    const hasSelection = selectedNodeIds.size > 0;
    
    return edges.map(edge => {
      const isConnectedToSelected = selectedNodeIds.has(edge.source) || selectedNodeIds.has(edge.target);
      const originalEdge = graphData.edges.find(e => e.id === edge.id);
      const labelText = originalEdge?.label || '';
      
      const isModal = edge.id.includes('-modal-') || (edge.target && edge.target.includes('-modal-'));

      return {
        ...edge,
        label: (hasSelection && isConnectedToSelected) ? labelText : undefined,
        style: {
          ...edge.style,
          stroke: isConnectedToSelected ? '#18181b' : (isModal ? '#7c3aed' : '#d1d5db'),
          strokeWidth: isConnectedToSelected ? 2 : (isModal ? 2 : 1.5),
        }
      };
    });
  }, [nodes, edges, graphData.edges]);

  // Dynamically load Google Fonts for extracted brand families
  useEffect(() => {
    if (lastJob?.extractedTheme?.fonts) {
      lastJob.extractedTheme.fonts.forEach(font => {
        const fontName = font.replace(/['"]/g, '').trim();
        if (!fontName || fontName.toLowerCase().includes('system-ui') || fontName.toLowerCase().includes('sans-serif')) return;
        const id = `brand-font-${fontName.toLowerCase().replace(/\s+/g, '-')}`;
        if (!document.getElementById(id)) {
          const link = document.createElement('link');
          link.id = id;
          link.rel = 'stylesheet';
          link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;700&display=swap`;
          document.head.appendChild(link);
        }
      });
    }
  }, [lastJob?.extractedTheme?.fonts]);

  // Update window tab title dynamically to show progress
  useEffect(() => {
    if (lastJob && (lastJob.status === 'running' || lastJob.status === 'pending' || lastJob.status === 'paused_for_auth')) {
      const progress = lastJob.progress || { total: 0, completed: 0, currentUrl: '' };
      document.title = `(${progress.completed}/${project?.settings?.maxPages || lastJob.progress?.total || 25}) Crawling... | Fishcrawl V1`;
    } else {
      document.title = `${project?.name || 'Project'} | Fishcrawl V1`;
    }
    return () => {
      document.title = 'Fishcrawl V1';
    };
  }, [lastJob, project]);

  // Filtered screenshots
  const filteredPages = useMemo(() => {
    return pages.filter(p => {
      const matchesSearch =
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.url.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDepth = depthFilter === 'all' || p.depth === Number(depthFilter);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'success' && p.status === 'success') ||
        (statusFilter === 'failed' && p.status === 'failed');

      return matchesSearch && matchesDepth && matchesStatus;
    });
  }, [pages, searchQuery, depthFilter, statusFilter]);

  // Calculate duration of crawl
  const crawlDuration = useMemo(() => {
    if (!lastJob?.startedAt || !lastJob?.completedAt) return null;
    const start = new Date(lastJob.startedAt).getTime();
    const end = new Date(lastJob.completedAt).getTime();
    const diffSeconds = Math.round((end - start) / 1000);
    if (diffSeconds < 60) return `${diffSeconds}s`;
    const minutes = Math.floor(diffSeconds / 60);
    const seconds = diffSeconds % 60;
    return `${minutes}m ${seconds}s`;
  }, [lastJob]);

  // Success rate
  const successRate = useMemo(() => {
    if (!pages || pages.length === 0) return 0;
    const successCount = pages.filter(p => p.status === 'success').length;
    return Math.round((successCount / pages.length) * 100);
  }, [pages]);

  const maxDepthReached = useMemo(() => {
    if (!pages || pages.length === 0) return 0;
    return Math.max(...pages.map(p => p.depth));
  }, [pages]);

  // Device helper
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

  if (projectLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white">
        <Loader2 className="w-8 h-8 animate-spin text-gray-900 mb-2" />
        <p className="text-xs text-gray-500 font-medium">Loading project details...</p>
      </div>
    );
  }

  if (projectError || !project) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white max-w-md mx-auto text-center px-6">
        <AlertCircle className="w-12 h-12 text-danger mb-4" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Failed to load Project</h2>
        <p className="text-sm text-gray-500 mb-6">
          The project may have been deleted, or the backend is currently offline.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="flex items-center space-x-2 bg-accent hover:bg-blue-700 text-white text-sm px-4 py-2.5 rounded-lg font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </div>
    );
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!lastJob) return;
    if (!authPassword) { setAuthError('Password is required.'); return; }
    setAuthSubmitting(true);
    try {
      await submitAuthCredentials(lastJob.id, authUsername, authPassword);
      setAuthUsername('');
      setAuthPassword('');
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['crawlJobs', projectId] });
    } catch (err: unknown) {
      setAuthError((err as Error).message || 'Failed to submit credentials.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  // --- LIVE PROGRESS VIEW (includes paused_for_auth) ---
  // Show full page progress ONLY if a job is running/pending/paused and there is NO previous completed job to display
  const showFullPageProgress = lastJob && 
    (lastJob.status === 'idle' || lastJob.status === 'running' || lastJob.status === 'pending' || lastJob.status === 'paused_for_auth');

  if (showFullPageProgress) {
    const isPending = lastJob.status === 'pending' || lastJob.status === 'idle';
    const isPausedForAuth = lastJob.status === 'paused_for_auth';
    const progress = lastJob.progress || { total: 0, completed: 0, currentUrl: '' };
    const percentage = progress.total > 0 ? Math.min(Math.round((progress.completed / progress.total) * 100), 100) : 0;

    // Dynamic Time Estimation based on actual crawl speed
    const elapsedTimeSec = (Date.now() - new Date(lastJob.startedAt || Date.now()).getTime()) / 1000;
    const avgTimePerPage = progress.completed > 0 ? (elapsedTimeSec / progress.completed) : 2.5; // fallback to 2.5s initially
    const estTimeRemainingSec = Math.max((project.settings.maxPages - progress.completed) * avgTimePerPage, 0);
    const estTimeStr = estTimeRemainingSec < 60
      ? `${Math.round(estTimeRemainingSec)}s`
      : `${Math.floor(estTimeRemainingSec / 60)}m ${Math.round(estTimeRemainingSec % 60)}s`;

    return (
      <div className="flex flex-col min-h-screen bg-zinc-50">
        <header className="border-b border-zinc-200 py-3.5 px-6 md:px-12 flex justify-between items-center bg-white shadow-sm shrink-0">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => router.push('/dashboard')}
              className="text-zinc-400 hover:text-zinc-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm text-zinc-900">{project.name} ({progress.completed} / {project.settings.maxPages})</span>
                {getDeviceIcon(project.settings.device)}
              </div>
              <p className="text-xs text-zinc-400 font-medium line-clamp-1">{project.url}</p>
            </div>
          </div>
          {isPausedForAuth ? (
            <div className="text-xs text-amber-500 font-bold uppercase tracking-wider flex items-center space-x-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Awaiting Credentials</span>
            </div>
          ) : (
            <div className="flex items-center space-x-4">
              <div className="text-xs text-zinc-900 font-bold uppercase tracking-wider flex items-center space-x-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-450" />
                <span>Crawl In Progress</span>
              </div>
              <button
                onClick={() => stopMutation.mutate()}
                disabled={stopMutation.isPending}
                className="flex items-center space-x-1.5 bg-red-50 hover:bg-red-100 text-red-650 px-3.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all disabled:opacity-50 active:scale-95 shadow-sm"
              >
                {stopMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5" />}
                <span>Stop</span>
              </button>
            </div>
          )}
        </header>

        <main className="flex-grow flex flex-col items-center justify-center p-6 max-w-xl mx-auto w-full bg-zinc-50">
          <div className="w-full text-center space-y-6">
            <div className="inline-flex p-3.5 rounded-xl bg-white border border-zinc-200 text-zinc-800 shadow-sm">
              {isPausedForAuth
                ? <KeyRound className="w-8 h-8 text-amber-500" />
                : <Layers className="w-8 h-8 text-zinc-700 animate-pulse" />
              }
            </div>

            <div>
              <h2 className="text-xl font-bold text-zinc-900 mb-1">
                {isPausedForAuth ? 'Authentication Required' : isPending ? 'Queued & Preparing...' : 'Exploring Navigation...'}
              </h2>
              <p className="text-xs text-zinc-400 font-medium max-w-[360px] mx-auto leading-relaxed">
                {isPausedForAuth
                  ? (lastJob.authPrompt?.message || 'The website requires a login. Enter credentials below to resume crawling.')
                  : 'Fishcrawl V1 is navigating, clicking interactive elements, capturing screenshots, and mapping unique page states.'}
              </p>
            </div>

            {/* Progress Bar Container */}
            <div className="space-y-3 bg-white border border-zinc-200 rounded-xl p-6 text-left shadow-sm">
              <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1">
                <span>Crawl Progress</span>
                <span>{percentage}%</span>
              </div>

              <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-zinc-900 h-full rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${percentage}%` }}
                ></div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-zinc-100 pt-4 mt-4 text-xs text-zinc-500 font-semibold">
                <div>
                  <span className="text-[9px] text-zinc-400 block uppercase font-bold tracking-wider mb-0.5">Screens Captured</span>
                  <span className="text-sm font-bold text-zinc-900">{progress.completed}</span>
                </div>
                <div>
                  <span className="text-[9px] text-zinc-400 block uppercase font-bold tracking-wider mb-0.5">Est. Time Remaining</span>
                  <span className="text-sm font-bold text-zinc-900">{isPending ? 'Calculating...' : estTimeStr}</span>
                </div>
              </div>
            </div>

            {/* Auth Credential Modal — shown when paused_for_auth */}
            {isPausedForAuth && (
              <div className="w-full bg-white border border-zinc-200 rounded-xl p-6 text-left space-y-4 shadow-md">
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900">Login Required to Continue</h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">Provide your credentials below. The crawler will fill in the form automatically and resume crawling once logged in.</p>
                  </div>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Username / Email</label>
                    <input
                      type="text"
                      autoComplete="username"
                      placeholder="user@example.com"
                      className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2.5 px-3 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Password <span className="text-danger">*</span></label>
                    <div className="relative">
                      <input
                        type={authShowPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Your password"
                        required
                        className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2.5 pl-3 pr-10 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setAuthShowPassword(p => !p)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-700"
                      >
                        {authShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <p className="text-[11px] text-danger font-bold flex items-center space-x-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{authError}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full bg-zinc-900 hover:bg-zinc-850 disabled:bg-zinc-400 text-white font-bold text-[10px] uppercase tracking-wider py-3 rounded-xl flex items-center justify-center space-x-2 transition-all active:scale-95 shadow-sm"
                  >
                    {authSubmitting ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /><span>Submitting...</span></>
                    ) : (
                      <><KeyRound className="w-4 h-4" /><span>Submit Credentials & Resume</span></>
                    )}
                  </button>
                </form>

                <p className="text-[9px] text-zinc-400 text-center font-semibold uppercase tracking-wider">
                  Credentials are sent directly to the crawler and never stored beyond the active session.
                </p>
              </div>
            )}

            {/* Current Active URL Log — only show while running */}
            {!isPausedForAuth && progress.currentUrl && (
              <div className="text-xs text-left border border-zinc-200 bg-white shadow-sm rounded-xl p-3.5 font-mono text-zinc-500 truncate flex items-center space-x-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400 shrink-0" />
                <span className="text-zinc-400 uppercase tracking-wider text-[9px] font-sans font-bold">Visiting:</span>
                <span className="truncate text-zinc-600">{progress.currentUrl}</span>
              </div>
            )}

            <div className="text-[11px] text-gray-400 font-medium">
              *You can leave this page. The crawl runs in the background and will save automatically once finished.*
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- CRAWL FAILED / IDLE STATES ---
  if (!lastJob || lastJob.status === 'failed') {
    return (
      <div className="flex flex-col min-h-screen bg-white">
        <header className="border-b border-gray-100 py-4 px-6 md:px-12 flex justify-between items-center bg-[#FAFAFA]">
          <div className="flex items-center space-x-4">
            <button onClick={() => router.push('/dashboard')} className="text-gray-400 hover:text-gray-900 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="font-semibold text-sm text-gray-900">{project.name}</span>
          </div>
        </header>

        <main className="flex-grow flex flex-col items-center justify-center max-w-md mx-auto p-6 text-center">
          <AlertCircle className="w-12 h-12 text-danger mb-4" />
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Crawl Execution Failed</h2>
          <p className="text-xs text-gray-500 mb-6">
            {lastJob?.progress?.error || 'The crawler encountered an issue launching Chromium or reached the server limit.'}
          </p>

          <div className="space-y-3 w-full">
            <button
              onClick={() => setShowSettings(true)}
              disabled={recrawlMutation.isPending}
              className="w-full bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white font-medium text-sm py-3 rounded-xl flex items-center justify-center space-x-2 transition-colors"
            >
              {recrawlMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Restarting...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry Crawl Job</span>
                </>
              )}
            </button>
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-sm py-3 rounded-lg font-medium transition-colors"
            >
              Back to Home
            </button>
          </div>
        </main>
      </div>
    );
  }

  // --- RESULT DASHBOARD VIEW (COMPLETED) ---
  return (
    <div className="flex flex-col min-h-screen bg-zinc-50">
      {/* Top Banner Header */}
      <header className="border-b border-zinc-200 py-3.5 px-6 md:px-8 flex justify-between items-center bg-white shrink-0 shadow-sm">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-zinc-400 hover:text-zinc-900 transition-colors p-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="font-bold text-sm text-zinc-900">{project.name}</h1>
              <div className="flex items-center text-zinc-450 text-xs ml-3 font-semibold space-x-1.5 uppercase tracking-wider bg-zinc-100/80 border border-zinc-200 p-1.5 rounded-xl select-none">
                {getDeviceIcon(project.settings.device)}
                <span className="text-[9px]">{project.settings.device}</span>
              </div>
            </div>
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-zinc-400 hover:text-zinc-900 font-semibold flex items-center space-x-0.5 group line-clamp-1 max-w-[360px] md:max-w-md"
            >
              <span>{project.url}</span>
              <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {lastJob && (lastJob.status === 'running' || lastJob.status === 'pending') && (
            <div className="flex items-center space-x-2 bg-zinc-50 border border-zinc-200 px-3 py-2 rounded-xl text-[10px] font-bold text-zinc-600 shadow-sm animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-450" />
              <span>Resuming crawl ({lastJob.progress?.completed} / {lastJob.progress?.total || project.settings.maxPages})</span>
            </div>
          )}
          <button
            onClick={() => {
              const count = (pages || []).length;
              setMaxPages(count + 5);
              setShowSettings(true);
            }}
            disabled={recrawlMutation.isPending}
            className="bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[10px] font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 shadow-sm active:scale-95 hover:border-zinc-450"
          >
            {recrawlMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-450" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-zinc-550" />
            )}
            <span>Resume Crawl</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-grow flex flex-col md:flex-row overflow-hidden">
        {/* Left Navigation bar */}
        <aside className="w-full md:w-56 border-b md:border-b-0 md:border-r border-zinc-200 p-4 flex md:flex-col space-y-0 md:space-y-1.5 space-x-1 md:space-x-0 shrink-0 bg-white">
          <button
            onClick={() => setActiveTab('overview')}
            className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'overview'
              ? 'text-white'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
              }`}
          >
            <Layers className="w-4 h-4" />
            <span>Overview</span>
            {activeTab === 'overview' && (
              <motion.div
                layoutId="sidebarActivePill"
                className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
          </button>

          {crawlOptions.screenshots !== false && (
            <button
              onClick={() => setActiveTab('screens')}
              className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'screens'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
                }`}
            >
              <Grid className="w-4 h-4" />
              <span>Screens ({pages.length})</span>
              {activeTab === 'screens' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          )}

          {crawlOptions.flowGraph !== false && (
            <button
              onClick={() => setActiveTab('flow')}
              className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'flow'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
                }`}
            >
              <Network className="w-4 h-4" />
              <span>Flow Graph</span>
              {activeTab === 'flow' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('exports')}
            className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'exports'
              ? 'text-white'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
              }`}
          >
            <Download className="w-4 h-4" />
            <span>Export Report</span>
            {activeTab === 'exports' && (
              <motion.div
                layoutId="sidebarActivePill"
                className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
          </button>

          {crawlOptions.brandTheme !== false && (
            <button
              onClick={() => setActiveTab('theme')}
              className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'theme'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
                }`}
            >
              <Palette className="w-4 h-4" />
              <span>Brand Theme</span>
              {activeTab === 'theme' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          )}

          {crawlOptions.links !== false && (
            <button
              onClick={() => setActiveTab('links')}
              className={`relative w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all active:scale-95 z-10 ${activeTab === 'links'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50'
                }`}
            >
              <Link className="w-4 h-4" />
              <span>Extracted Links ({allExtractedLinks.length})</span>
              {activeTab === 'links' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 bg-zinc-900 rounded-xl -z-10"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          )}
        </aside>

        {/* Content Pane */}
        <main className="flex-grow flex flex-col overflow-hidden bg-white relative">

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="flex-grow overflow-y-auto p-6 md:p-8 space-y-8 bg-zinc-50">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Total Screens</span>
                  <span className="text-2xl font-bold text-zinc-900">{pages.length}</span>
                </div>
                <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Max Depth</span>
                  <span className="text-2xl font-bold text-zinc-900">{maxDepthReached}</span>
                </div>
                <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Crawl Time</span>
                  <span className="text-2xl font-bold text-zinc-900">{crawlDuration || 'N/A'}</span>
                </div>
                <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Success Rate</span>
                  <span className="text-2xl font-bold text-zinc-900">{successRate}%</span>
                </div>
              </div>

              {/* Layout grid preview */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Screenshots Preview</h3>
                  <button
                    onClick={() => setActiveTab('screens')}
                    className="text-[10px] text-zinc-900 font-bold uppercase tracking-wider hover:text-zinc-600 transition-colors"
                  >
                    View All Screens
                  </button>
                </div>
                {pagesLoading ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(n => (
                      <div key={n} className="h-44 border border-zinc-200 bg-white rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : pages.length === 0 ? (
                  <div className="border border-dashed border-zinc-200 rounded-xl p-12 text-center text-xs text-zinc-400 bg-white">
                    No screens captured.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {pages.slice(0, 4).map((page) => (
                      <div
                        key={page.id}
                        onClick={() => setSelectedPage(page)}
                        className="group border border-zinc-200 rounded-xl overflow-hidden bg-white hover:border-zinc-900 hover:shadow-sm transition-all duration-200 cursor-pointer"
                      >
                        <div className="h-32 bg-zinc-50 border-b border-zinc-100 overflow-hidden relative">
                          {page.thumbnailUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={getScreenshotUrl(page.thumbnailUrl)}
                              alt={page.title}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                              loading="lazy"
                            />
                          )}
                        </div>
                        <div className="p-3 text-left">
                          <h4 className="text-xs font-semibold text-zinc-800 truncate mb-0.5">{page.title}</h4>
                          <p className="text-[10px] text-zinc-400 truncate">{page.url}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Crawler Config Detail */}
              <div className="border border-zinc-200 rounded-xl overflow-hidden bg-white shadow-sm">
                <div className="bg-zinc-50/50 px-4 py-3 border-b border-zinc-200">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-500">Crawl Configuration Summary</h3>
                </div>
                <table className="w-full text-xs text-zinc-500 font-medium">
                  <tbody>
                    <tr className="border-b border-zinc-100">
                      <td className="px-4 py-3 text-zinc-400 font-bold uppercase tracking-wider text-[9px] w-1/3">Target Device</td>
                      <td className="px-4 py-3 text-zinc-800 capitalize font-semibold">{project.settings.device}</td>
                    </tr>
                    <tr className="border-b border-zinc-100">
                      <td className="px-4 py-3 text-zinc-400 font-bold uppercase tracking-wider text-[9px]">Crawl Boundaries</td>
                      <td className="px-4 py-3 text-zinc-800 font-semibold">
                        {project.settings.sameDomainOnly ? 'Same domain name only' : 'Allow subdomains/external links'}
                      </td>
                    </tr>
                    <tr className="border-b border-zinc-100">
                      <td className="px-4 py-3 text-zinc-400 font-bold uppercase tracking-wider text-[9px]">Depth Limit</td>
                      <td className="px-4 py-3 text-zinc-800 font-semibold">{project.settings.maxDepth} levels of link search</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-zinc-400 font-bold uppercase tracking-wider text-[9px]">Crawl Started At</td>
                      <td className="px-4 py-3 text-zinc-800 font-semibold">
                        {lastJob.startedAt ? new Date(lastJob.startedAt).toLocaleString() : 'N/A'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: SCREENS GALLERY */}
          {activeTab === 'screens' && (
            <div className="flex-grow flex flex-col overflow-hidden bg-zinc-50">
              {/* Search & Filter Bar */}
              <div className="border-b border-zinc-200 p-4 bg-zinc-50 flex flex-col md:flex-row space-y-3 md:space-y-0 md:space-x-4 items-center shrink-0">
                <div className="relative w-full md:flex-grow">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search screens by title or URL..."
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2 pl-9 pr-4 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="flex items-center space-x-2 w-full md:w-auto self-start md:self-auto shrink-0 justify-between">
                  <div className="flex items-center space-x-2">
                    <Filter className="w-3.5 h-3.5 text-zinc-400" />

                    {/* Depth Select */}
                    <select
                      className="bg-white border border-zinc-200 focus:border-zinc-300 focus:outline-none rounded-xl px-2.5 py-1.5 text-xs text-zinc-700 shadow-sm"
                      value={depthFilter}
                      onChange={(e) => setDepthFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                    >
                      <option value="all">All Depths</option>
                      {Array.from(new Set(pages.map(p => p.depth))).sort().map(d => (
                        <option key={d} value={d}>Depth {d}</option>
                      ))}
                    </select>

                    {/* Status Select */}
                    <select
                      className="bg-white border border-zinc-200 focus:border-zinc-300 focus:outline-none rounded-xl px-2.5 py-1.5 text-xs text-zinc-700 shadow-sm"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'all' | 'success' | 'failed')}
                    >
                      <option value="all">All States</option>
                      <option value="success">Success</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-semibold shrink-0">
                    Found {filteredPages.length} screens
                  </span>
                </div>
              </div>

              {/* Screens Grid */}
              <div className="flex-grow overflow-y-auto p-5 bg-zinc-50">
                {filteredPages.length === 0 ? (
                  <div className="border border-dashed border-zinc-200 rounded-xl p-16 text-center text-xs text-zinc-400 mt-6 max-w-sm mx-auto bg-white shadow-sm">
                    No screenshots match your active filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredPages.map((page) => (
                      <div
                        key={page.id}
                        onClick={() => setSelectedPage(page)}
                        className={`group border rounded-xl overflow-hidden bg-white hover:border-zinc-950 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between ${page.status === 'failed' ? 'border-red-200 bg-red-50/5' : 'border-zinc-200 shadow-sm'
                          }`}
                      >
                        <div>
                          <div className="h-36 bg-zinc-50 border-b border-zinc-100 overflow-hidden relative flex items-center justify-center">
                            {page.status === 'failed' ? (
                              <div className="text-red-500 flex flex-col items-center p-3 text-center">
                                <AlertCircle className="w-5 h-5 mb-1" />
                                <span className="text-[9px] font-semibold uppercase tracking-wider">Failed</span>
                              </div>
                            ) : page.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={getScreenshotUrl(page.thumbnailUrl)}
                                alt={page.title}
                                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                                loading="lazy"
                              />
                            ) : (
                              <Globe className="w-8 h-8 text-zinc-300" />
                            )}
                            <div className="absolute top-2 right-2 bg-zinc-900/80 backdrop-blur-[2px] text-white text-[8px] font-semibold px-2 py-0.5 rounded-full select-none">
                              Depth {page.depth}
                            </div>
                          </div>

                          <div className="p-3 text-left">
                            <h4 className="text-xs font-semibold text-zinc-800 truncate mb-0.5">{page.title}</h4>
                            <p className="text-[10px] text-zinc-400 truncate">{page.url}</p>
                          </div>
                        </div>

                        {page.discoveredLinks?.length > 0 && (
                          <div className="px-3 pb-3 pt-1.5 border-t border-zinc-100 flex items-center justify-between text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">
                            <span className="flex items-center">
                              <Network className="w-3 h-3 mr-1 text-zinc-300" />
                              {page.discoveredLinks.length} links
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: REACT FLOW GRAPH */}
          {activeTab === 'flow' && (
            <div className="flex-grow w-full h-full relative" style={{ minHeight: '400px' }}>
              {nodes.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">
                  Initializing flow layout...
                </div>
              ) : (
                <ReactFlow
                  nodes={displayNodes}
                  edges={displayEdges}
                  onNodesChange={onNodesChangeCustom}
                  onEdgesChange={onEdgesChange}
                  nodeTypes={NODE_TYPES}
                  fitView
                  attributionPosition="bottom-right"
                  minZoom={0.1}
                  maxZoom={1.5}
                >
                  <Background color="#ccc" gap={16} size={1} />
                  <Controls className="bg-white border border-gray-200 shadow-sm rounded-lg" />
                </ReactFlow>
              )}
              <div className="absolute top-4 right-4 z-10 flex items-center space-x-2">
                {isLayoutModified && (
                  <button
                    onClick={() => {
                      setNodes(graphData.nodes);
                      setIsLayoutModified(false);
                      showToast("Layout reset to default tree view.");
                    }}
                    className="bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[10px] font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 shadow-sm active:scale-95 hover:border-zinc-400 animate-in fade-in zoom-in duration-200"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Reset Layout</span>
                  </button>
                )}
                <button
                  onClick={handleCopyFigmaFlow}
                  className="bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[10px] font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 shadow-sm active:scale-95 hover:border-zinc-400"
                >
                  <ClipboardCopy className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Copy Flow for FigJam</span>
                </button>
              </div>
              <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-[2px] border border-gray-150 shadow-sm px-3.5 py-2 rounded-lg text-[10px] font-semibold text-gray-600 flex flex-col space-y-1 select-none pointer-events-none">
                <span className="text-gray-900 font-bold uppercase tracking-wider text-[8px]">Navigation Map</span>
                <span>• Click node to view details</span>
                <span>• Scroll to Zoom, Drag to Pan canvas</span>
              </div>
            </div>
          )}

          {/* TAB 4: EXPORT OPTIONS */}
          {/* TAB 4: EXPORTS */}
          {activeTab === 'exports' && (
            <div className="flex-grow overflow-y-auto p-6 md:p-8 space-y-6 bg-zinc-50">
              <div className="max-w-2xl space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-zinc-900 mb-1">Export Results</h2>
                  <p className="text-xs text-zinc-500 font-medium">
                    Export site screenshots, adjacency lists, and reports to share with colleagues or clients.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4">

                  {/* Export ZIP */}
                  <a
                    href={`${API_BASE}/api/crawl-jobs/${lastJob.id}/export/zip`}
                    className="group border border-zinc-200 hover:border-zinc-400 rounded-xl p-5 flex items-center justify-between transition-all bg-white shadow-sm"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center text-zinc-800">
                        <FileDown className="w-5 h-5 text-zinc-650" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-xs text-zinc-800">Download Screenshots (.ZIP)</h3>
                        <p className="text-[10px] text-zinc-400 font-medium">
                          Contains all original full-length and thumbnail PNG images structured in a single archive.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-1 transition-transform" />
                  </a>

                  {/* Export JSON */}
                  <a
                    href={`${API_BASE}/api/crawl-jobs/${lastJob.id}/export/json`}
                    className="group border border-zinc-200 hover:border-zinc-400 rounded-xl p-5 flex items-center justify-between transition-all bg-white shadow-sm"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center text-zinc-800">
                        <FileJson className="w-5 h-5 text-zinc-650" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-xs text-zinc-800">Download Metadata (.JSON)</h3>
                        <p className="text-[10px] text-zinc-400 font-medium">
                          JSON file mapping project URL configuration, depth, captured screens, and navigation parent/child references.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-1 transition-transform" />
                  </a>

                  {/* Print PDF */}
                  <button
                    onClick={() => window.print()}
                    className="w-full group border border-zinc-200 hover:border-zinc-400 rounded-xl p-5 flex items-center justify-between transition-all bg-white shadow-sm"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center text-zinc-800">
                        <TrendingUp className="w-5 h-5 text-zinc-650" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-xs text-zinc-800">Print / Save PDF Report</h3>
                        <p className="text-[10px] text-zinc-400 font-medium">
                          Launches the system dialog to save the visual overview as a presentation report.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-1 transition-transform" />
                  </button>

                  {/* Copy for Figma */}
                  <button
                    onClick={handleCopyFigmaTree}
                    className="w-full group border border-zinc-200 hover:border-zinc-400 rounded-xl p-5 flex items-center justify-between transition-all bg-white shadow-sm"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center text-zinc-800">
                        <ClipboardCopy className="w-5 h-5 text-zinc-650" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-xs text-zinc-800">Copy JSON for Figma</h3>
                        <p className="text-[10px] text-zinc-400 font-medium">
                          Copies the hierarchy tree (titles and URLs) to your clipboard for use in Figma plugins.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: BRAND THEME */}
          {activeTab === 'theme' && (
            <div className="flex-grow overflow-y-auto p-6 md:p-8 bg-[#FAFAFA]">
              <div className="max-w-4xl space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Brand Theme Extraction</h2>
                  <p className="text-xs text-gray-500 mt-1">Design assets and global styling automatically extracted from the seed page.</p>
                </div>

                {!lastJob?.extractedTheme ? (
                  <div className="border border-dashed border-gray-200 rounded-lg p-16 text-center text-xs text-gray-400 bg-white">
                    Brand theme data is not available for this crawl. Please recrawl to extract data.
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Colors */}
                    <div className="bg-white p-6 border border-gray-200 rounded-xl shadow-sm">
                      <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center"><Palette className="w-4 h-4 mr-2 text-gray-400" /> Color Palette</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {lastJob.extractedTheme.colors.length > 0 ? lastJob.extractedTheme.colors.map((color, i) => {
                          const hexColor = rgbToHex(color);
                          return (
                            <div 
                              key={i}
                              onClick={() => {
                                navigator.clipboard.writeText(hexColor);
                                showToast(`Copied ${hexColor} to clipboard!`);
                              }}
                              className="flex items-center space-x-3 p-3 bg-zinc-50 hover:bg-zinc-100/50 border border-zinc-200 rounded-xl cursor-pointer transition-all active:scale-[0.98] shadow-sm group"
                              title="Click to copy hex code"
                            >
                              <div
                                className="w-8 h-8 rounded-lg shadow-inner border border-zinc-200 shrink-0 transition-transform group-hover:scale-105"
                                style={{ backgroundColor: color }}
                              />
                              <div className="text-left overflow-hidden select-none">
                                <div className="text-[10px] font-bold text-zinc-800 font-mono truncate">{hexColor}</div>
                                <div className="text-[8px] text-zinc-400 font-semibold group-hover:text-zinc-650 transition-colors uppercase tracking-wider">Copy Hex</div>
                              </div>
                            </div>
                          );
                        }) : (
                          <span className="text-xs text-gray-400 col-span-full">No primary colors detected.</span>
                        )}
                      </div>
                    </div>

                    {/* Typography */}
                    <div className="bg-white p-6 border border-gray-200 rounded-xl shadow-sm">
                      <h3 className="text-sm font-semibold text-gray-800 mb-4">Typography & Styles</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {lastJob.extractedTheme.fonts.length > 0 ? lastJob.extractedTheme.fonts.map((font, i) => {
                          const fontName = font.replace(/['"]/g, '').trim();
                          return (
                            <div key={i} className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                              <div>
                                <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Typeface</div>
                                <div className="text-sm font-bold text-zinc-850" style={{ fontFamily: font }}>{fontName}</div>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                  <div className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">Base Size</div>
                                  <div className="font-semibold text-zinc-700">16px (1rem)</div>
                                </div>
                                <div>
                                  <div className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">Font Weight</div>
                                  <div className="font-semibold text-zinc-700">400 (Regular) / 700 (Bold)</div>
                                </div>
                              </div>
                              <div className="border-t border-zinc-200 pt-2">
                                <div className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider mb-1">Preview</div>
                                <div className="text-zinc-800" style={{ fontFamily: font }}>
                                  <span className="text-sm mr-3">AaBbCc123</span>
                                  <span className="text-sm font-bold">AaBbCc123</span>
                                </div>
                              </div>
                            </div>
                          );
                        }) : (
                          <span className="text-xs text-gray-400 col-span-full">No specific font families detected.</span>
                        )}
                      </div>
                    </div>

                    {/* Media Assets */}
                    <div className="bg-white p-6 border border-gray-200 rounded-xl shadow-sm">
                      <h3 className="text-sm font-semibold text-gray-800 mb-4">Prominent Media</h3>
                      <div className="space-y-6">
                        {lastJob.extractedTheme.favicons.length > 0 && (
                          <div>
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">Favicons / App Icons (Click to Download)</h4>
                            <div className="flex gap-4">
                              {lastJob.extractedTheme.favicons.map((icon, i) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img 
                                  key={i} 
                                  src={icon} 
                                  alt="Favicon" 
                                  onClick={() => handleDownloadImageAsset(icon)}
                                  className="w-10 h-10 rounded border border-gray-205 p-1 cursor-pointer hover:border-zinc-400 transition-colors hover:scale-105" 
                                  title="Click to download favicon"
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {lastJob.extractedTheme.images.length > 0 && (
                          <div>
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 mt-6">Feature Images (Click to Download)</h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              {lastJob.extractedTheme.images.map((img, i) => (
                                <div 
                                  key={i} 
                                  onClick={() => handleDownloadImageAsset(img)}
                                  className="aspect-video bg-[#FAFAFA] rounded-lg border border-gray-150 overflow-hidden flex items-center justify-center p-2 relative group cursor-pointer hover:border-zinc-400 transition-colors shadow-sm"
                                  title="Click to download image asset"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={img} alt="Extracted media" className="max-w-full max-h-full object-contain" />
                                  <div className="absolute inset-0 bg-gray-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                    <span className="text-[10px] font-semibold text-white bg-gray-900 px-3 py-1.5 rounded-lg border border-gray-700">
                                      Download Asset
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {lastJob.extractedTheme.favicons.length === 0 && lastJob.extractedTheme.images.length === 0 && (
                          <span className="text-xs text-gray-400">No prominent media or favicons detected.</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: LINKS */}
          {activeTab === 'links' && (
            <div className="flex-grow overflow-y-auto p-6 md:p-8 bg-zinc-50">
              <div className="max-w-5xl space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-zinc-900">
                    Extracted Link
                    <span className="text-base font-bold text-zinc-400 ml-2">({allExtractedLinks.length})</span>
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">All unique URLs discovered during this crawl across all pages.</p>
                </div>

                <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-sm">
                  {pages.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-400">No pages crawled yet.</div>
                  ) : (
                    <div className="divide-y divide-zinc-100 max-h-[70vh] overflow-y-auto">
                      {allExtractedLinks.map((link, idx) => (
                        <div key={idx} className="p-3.5 flex items-center justify-between hover:bg-zinc-50 transition-colors group">
                          <div className="flex items-center space-x-3 overflow-hidden">
                            <Link className="w-4 h-4 text-gray-400 shrink-0" />
                            <a href={link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-700 truncate hover:text-accent transition-colors block max-w-xl">
                              {link}
                            </a>
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(link);
                              showToast('Copied to clipboard!');
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-gray-200 rounded text-gray-500 transition-all shrink-0"
                            title="Copy Link"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* --- SCREEN DETAIL DRAWER / SIDE BAR --- */}
      {selectedPage && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-zinc-950/20 backdrop-blur-sm transition-opacity"
            onClick={() => setSelectedPage(null)}
          />

          {/* Drawer Panel */}
          <div className="relative w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-slide-in-right">
            {/* Drawer Header */}
            <div className="border-b border-zinc-200 p-4 flex justify-between items-center bg-zinc-50/50">
              <div className="truncate pr-4 text-left">
                <h3 className="font-bold text-sm text-zinc-900 truncate">{selectedPage.title}</h3>
                <span className="text-[10px] font-mono text-zinc-400 truncate select-all block">
                  {selectedPage.url}
                </span>
              </div>
              <button
                onClick={() => setSelectedPage(null)}
                className="text-zinc-400 hover:text-zinc-950 transition-colors p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-grow overflow-y-auto p-5 space-y-6">

              {/* Screenshot Frame */}
              <div className="border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50 max-h-96 relative flex justify-center shadow-sm">
                {selectedPage.status === 'failed' ? (
                  <div className="p-8 text-center text-red-500 flex flex-col items-center justify-center">
                    <AlertCircle className="w-8 h-8 mb-2" />
                    <span className="text-xs font-semibold">Failed to capture page screenshot.</span>
                    <span className="text-[10px] text-zinc-400 mt-1">{selectedPage.errorMessage}</span>
                  </div>
                ) : selectedPage.screenshotUrl ? (
                  <div className="relative group w-full">
                    <a
                      href={getScreenshotUrl(selectedPage.screenshotUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full overflow-y-auto max-h-96"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getScreenshotUrl(selectedPage.screenshotUrl)}
                        alt={selectedPage.title}
                        className="w-full h-auto object-cover object-top"
                      />
                    </a>
                    {/* Floating Figma Copy Actions */}
                    <div className="absolute top-3 right-3 flex flex-col space-y-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => handleCopyImage(e, selectedPage.screenshotUrl!)}
                        className="bg-zinc-900/90 hover:bg-zinc-950 text-white text-[10px] px-3.5 py-2.5 rounded-xl font-bold uppercase tracking-wider flex items-center space-x-1.5 shadow-lg active:scale-95 transition-all"
                        title="Copy image to clipboard (for Figma)"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Image</span>
                      </button>
                      <button
                        onClick={(e) => handleCopyImageUrl(e, selectedPage.screenshotUrl!)}
                        className="bg-zinc-900/90 hover:bg-zinc-955 text-white text-[10px] px-3.5 py-2.5 rounded-xl font-bold uppercase tracking-wider flex items-center space-x-1.5 shadow-lg active:scale-95 transition-all"
                        title="Copy image link"
                      >
                        <Link className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-gray-400">No Image Available</div>
                )}
              </div>

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-4 border border-zinc-200 rounded-xl p-4 bg-zinc-50/50 text-left shadow-sm">
                <div>
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block">Crawl Depth</span>
                  <span className="text-xs font-semibold text-zinc-800">Level {selectedPage.depth}</span>
                </div>
                <div>
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block">Status</span>
                  <span className={`text-xs font-bold capitalize ${selectedPage.status === 'success' ? 'text-success' : 'text-danger'}`}>
                    {selectedPage.status}
                  </span>
                </div>
                <div className="col-span-2 border-t border-zinc-200 pt-3 mt-1">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Parent Page Link</span>
                  {selectedPage.parentUrl ? (
                    <button
                      onClick={() => {
                        const parent = pages.find(p => p.url === selectedPage.parentUrl);
                        if (parent) setSelectedPage(parent);
                      }}
                      className="text-xs font-bold text-zinc-900 hover:text-zinc-600 text-left truncate block w-full uppercase tracking-wider"
                    >
                      {selectedPage.parentUrl}
                    </button>
                  ) : (
                    <span className="text-xs text-zinc-400 font-medium">None (Seed URL node)</span>
                  )}
                </div>
              </div>

              {/* Discovered Links / Child Pages */}
              <div className="space-y-3">
                <h3 className="font-bold text-[10px] uppercase tracking-wider text-zinc-400 text-left">
                  Discovered Outgoing Links ({selectedPage.discoveredLinks?.length || 0})
                </h3>
                {(!selectedPage.discoveredLinks || selectedPage.discoveredLinks.length === 0) ? (
                  <div className="text-xs text-zinc-400 border border-dashed border-zinc-200 rounded-xl p-6 text-center bg-zinc-50/50 shadow-sm">
                    No outgoing internal links found.
                  </div>
                ) : (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-100 max-h-48 overflow-y-auto shadow-sm">
                    {selectedPage.discoveredLinks.map((link: string, idx: number) => {
                      // Check if child link was actually successfully captured in this crawl
                      const childPage = pages.find(p => p.url === link);
                      return (
                        <div key={idx} className="p-2.5 flex items-center justify-between text-[11px] font-semibold text-zinc-655 bg-white hover:bg-zinc-50 transition-colors">
                          <span className="truncate pr-4 text-left select-all font-mono text-[10px] text-zinc-500" title={link}>{link}</span>
                          {childPage ? (
                            <button
                              onClick={() => setSelectedPage(childPage)}
                              className="text-[9px] text-zinc-900 font-bold uppercase tracking-wider hover:text-zinc-600 shrink-0 flex items-center transition-colors"
                            >
                              <span>View Screen</span>
                              <ChevronRight className="w-3 h-3 ml-0.5" />
                            </button>
                          ) : (
                            <span className="text-[8px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded shrink-0 select-none">Unvisited</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Crawl Configuration Modal for Resuming Crawls */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity animate-fade-in" onClick={() => setShowSettings(false)} />
          <div className="relative bg-white w-full max-w-md rounded-xl shadow-2xl border border-zinc-200 overflow-hidden animate-slide-in-right md:animate-none">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center space-x-2 text-zinc-900 font-semibold">
                <Settings2 className="w-5 h-5 text-zinc-500" />
                <span>Resume Crawl Session</span>
              </div>
              <button onClick={() => setShowSettings(false)} className="text-zinc-400 hover:text-zinc-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-left">
              <div className="space-y-2 text-left">
                <p className="text-xs text-zinc-500 font-medium leading-relaxed">
                  Resume crawling this website using your existing settings. Select a new total page limit to discover and map additional pages.
                </p>
                <div className="bg-zinc-50 border border-zinc-150 rounded-xl p-3.5 mt-2">
                  <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider block mb-1">Current Crawled Pages</span>
                  <span className="text-xs font-bold text-zinc-800">{(pages || []).length} pages</span>
                </div>
              </div>

              {/* Max Pages */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">New Total Page Limit</label>
                <div className="relative">
                  <select
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-lg p-2.5 text-sm text-zinc-800"
                    value={maxPages}
                    onChange={(e) => setMaxPages(Number(e.target.value))}
                  >
                    {[
                      (pages || []).length + 5,
                      (pages || []).length + 10,
                      (pages || []).length + 25,
                      (pages || []).length + 50,
                      (pages || []).length + 100,
                    ].map(opt => (
                      <option key={opt} value={opt}>{opt} Pages (Add {opt - (pages || []).length} more)</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-zinc-100 bg-zinc-50 flex items-center space-x-3">
              <button
                onClick={() => setShowSettings(false)}
                className="flex-1 bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 font-medium text-sm py-2.5 rounded-lg transition-colors shadow-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => recrawlMutation.mutate({ maxPages })}
                disabled={recrawlMutation.isPending}
                className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-sm py-2.5 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {recrawlMutation.isPending ? 'Resuming...' : 'Resume Crawl'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Background authentication credentials popup overlay modal */}
      {lastJob && lastJob.status === 'paused_for_auth' && !showFullPageProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-zinc-950/20 backdrop-blur-sm transition-opacity"
            onClick={() => stopMutation.mutate()} 
          />
          <div className="relative bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-zinc-200 p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Authentication Required</h3>
              <p className="text-[10px] text-zinc-500 mt-1">
                The crawler requires login credentials at:
                <span className="block font-mono bg-zinc-50 border border-zinc-150 p-1.5 rounded-lg mt-1 text-[9px] truncate" title={lastJob.progress?.currentUrl}>
                  {lastJob.progress?.currentUrl}
                </span>
              </p>
            </div>
            
            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400">Username / Email</label>
                <input
                  type="text"
                  placeholder="user@example.com"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2 px-3 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                />
              </div>
              
              <div className="space-y-1">
                <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400">Password</label>
                <input
                  type="password"
                  placeholder="Your password"
                  required
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2 px-3 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>

              {authError && <div className="text-[10px] text-red-500 font-semibold">{authError}</div>}

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => stopMutation.mutate()}
                  className="flex-1 bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm disabled:opacity-50 active:scale-95"
                >
                  {authSubmitting ? 'Resuming...' : 'Submit & Resume'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
