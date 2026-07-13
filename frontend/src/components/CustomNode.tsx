'use client';

import React from 'react';
import { Handle, Position } from 'reactflow';
import { Globe, AlertTriangle } from 'lucide-react';
import { API_BASE } from '../lib/api';

export default function CustomNode({ data }: { data: { status?: string; thumbnailUrl?: string; onNodeClick?: () => void; depth: number; title?: string; url?: string; hasChildren?: boolean; [key: string]: unknown } }) {
  const isFailed = data.status === 'failed';
  
  // Resolve image URL
  const imgUrl = data.thumbnailUrl 
    ? (data.thumbnailUrl.startsWith('http://') || data.thumbnailUrl.startsWith('https://') 
        ? data.thumbnailUrl 
        : `${API_BASE}${data.thumbnailUrl}`)
    : null;

  return (
    <div 
      onClick={data.onNodeClick}
      className={`w-60 bg-white border rounded-xl shadow-sm hover:shadow-md hover:border-zinc-400 transition-all cursor-pointer overflow-hidden ${
        isFailed ? 'border-red-200 bg-red-50/10' : 'border-zinc-200'
      }`}
    >
      {/* Top Handle */}
      {data.depth > 0 && (
        <Handle
          type="target"
          position={Position.Top}
          style={{ background: '#9ca3af', width: 6, height: 6 }}
        />
      )}

      {/* Node Preview Image */}
      <div className="h-32 bg-gray-50 border-b border-gray-100 relative flex items-center justify-center overflow-hidden">
        {isFailed ? (
          <div className="text-red-500 flex flex-col items-center p-4 text-center">
            <AlertTriangle className="w-6 h-6 mb-1" />
            <span className="text-[10px] font-medium">Failed to Crawl</span>
          </div>
        ) : imgUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imgUrl}
            alt={data.title}
            className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-200"
            loading="lazy"
          />
        ) : (
          <Globe className="w-8 h-8 text-gray-300" />
        )}
        <div className="absolute top-2 right-2 bg-gray-900/80 backdrop-blur-[2px] text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full select-none">
          Depth {data.depth}
        </div>
      </div>

      {/* Node Meta info */}
      <div className="p-3 text-left">
        <h4 className="text-[12px] font-semibold text-gray-800 line-clamp-1 mb-0.5">
          {data.title || 'Untitled Page'}
        </h4>
        <p className="text-[10px] text-gray-400 truncate select-all">
          {data.url}
        </p>
      </div>

      {/* Bottom Handle */}
      {data.hasChildren && (
        <Handle
          type="source"
          position={Position.Bottom}
          style={{ background: '#2563eb', width: 6, height: 6 }}
        />
      )}
    </div>
  );
}
