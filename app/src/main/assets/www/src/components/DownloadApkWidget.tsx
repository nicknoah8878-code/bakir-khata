import React, { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Smartphone } from 'lucide-react';

interface ApkStatusResponse {
  available: boolean;
  building?: boolean;
  fileName?: string;
  sizeBytes?: number;
  builtAtMillis?: number;
  versionName?: string;
  error?: string;
}

interface DownloadApkWidgetProps {
  variant?: 'card' | 'compact' | 'header';
}

function formatBytesMb(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadApkWidget({ variant = 'card' }: DownloadApkWidgetProps) {
  const [status, setStatus] = useState<ApkStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadError, setDownloadError] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/apk-status', { cache: 'no-store' });
      const data = (await res.json()) as ApkStatusResponse;
      setStatus(data);
      setDownloadError('');
    } catch (err) {
      setStatus({
        available: false,
        building: false,
        error: err instanceof Error ? err.message : 'APK স্ট্যাটাস যাচাই করা যায়নি।',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!status?.building) return;
    const timer = window.setInterval(() => {
      void fetchStatus();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [status?.building, fetchStatus]);

  const handleDownloadClick = async () => {
    setDownloadError('');
    setDownloading(true);
    try {
      const check = await fetch('/api/apk-status', { cache: 'no-store' });
      const data = (await check.json()) as ApkStatusResponse;
      setStatus(data);
      if (!data.available) {
        setDownloadError(data.error || 'Real Android APK তৈরি হয়নি।');
        setDownloading(false);
        return;
      }

      const link = document.createElement('a');
      link.href = '/api/download-apk';
      link.download = data.fileName || 'baki-khata.apk';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'APK ডাউনলোড ব্যর্থ হয়েছে।');
    } finally {
      setDownloading(false);
    }
  };

  if (loading || !status?.available) {
    return null;
  }

  const sizeLabel = formatBytesMb(status.sizeBytes);

  if (variant === 'header') {
    return (
      <button
        type="button"
        onClick={() => void handleDownloadClick()}
        disabled={downloading}
        title={`Download Android APK (${sizeLabel})`}
        className="h-9 sm:h-10 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap disabled:opacity-60"
      >
        {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        <span>Download APK</span>
      </button>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => void handleDownloadClick()}
          disabled={downloading}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-between gap-2 transition-colors shadow-xs disabled:opacity-60"
        >
          <span className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Download APK</span>
          </span>
          <span className="flex items-center gap-1 text-[11px] font-mono-num bg-white/15 px-2 py-0.5 rounded-md">
            {sizeLabel || '.apk'}
            <Download className="w-3.5 h-3.5" />
          </span>
        </button>
        {downloadError && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">{downloadError}</p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/30 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-100 truncate">
              Android অ্যাপ (.apk)
            </div>
            <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-mono-num">
              baki-khata.apk {sizeLabel ? `· ${sizeLabel}` : ''} {status.versionName ? `· v${status.versionName}` : ''}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleDownloadClick()}
          disabled={downloading}
          className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs transition-colors disabled:opacity-60"
        >
          {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          <span>Download APK</span>
        </button>
      </div>
      {downloadError && (
        <div className="text-xs text-rose-700 dark:text-rose-300 font-medium bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl px-3 py-2">
          {downloadError}
        </div>
      )}
    </div>
  );
}
