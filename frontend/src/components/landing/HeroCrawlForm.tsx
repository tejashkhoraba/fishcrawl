'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Globe, Laptop, Smartphone, Tablet } from 'lucide-react';

const DEVICES = [
  { id: 'desktop', label: 'Desktop', icon: Laptop },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
] as const;

export default function HeroCrawlForm() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [device, setDevice] = useState<(typeof DEVICES)[number]['id']>('desktop');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (url.trim()) params.set('url', url.trim());
    params.set('device', device);
    router.push(`/dashboard?${params.toString()}`);
  };

  return (
    <form
      onSubmit={submit}
      className="group relative w-full max-w-[560px] rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_40px_-12px_rgba(0,0,0,0.12)] transition-shadow focus-within:shadow-[0_1px_0_rgba(0,0,0,0.04),0_16px_48px_-12px_rgba(0,0,0,0.18)]"
    >
      <label htmlFor="hero-url" className="sr-only">
        Website URL
      </label>
      <div className="flex items-center gap-2 px-3 pt-2 pb-3">
        <Globe className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
        <input
          id="hero-url"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="https://your-product.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full bg-transparent text-[15px] text-zinc-900 placeholder:text-zinc-400 outline-none"
        />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-2">
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Viewport">
          {DEVICES.map(({ id, label, icon: Icon }) => {
            const active = device === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDevice(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-zinc-100 text-zinc-900 ring-1 ring-zinc-200'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
        >
          Crawl
          <ArrowRight className="h-4 w-4 transition-transform group-focus-within:translate-x-0.5" aria-hidden />
        </button>
      </div>
    </form>
  );
}
