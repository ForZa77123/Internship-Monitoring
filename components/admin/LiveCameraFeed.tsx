"use client";

import { useState, useEffect, useRef } from "react";
import {
  Video,
  VideoOff,
  Maximize2,
  RotateCcw,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  AlertCircle,
} from "lucide-react";

const STREAM_SERVER_URL =
  process.env.NEXT_PUBLIC_STREAM_SERVER_URL || "http://127.0.0.1:5001";

export function LiveCameraFeed() {
  // Default ringkas agar daftar status peserta langsung terlihat di layar pertama
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [streamOnline, setStreamOnline] = useState(true);
  const [streamRetryKey, setStreamRetryKey] = useState(0);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const videoContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-reconnect stream CCTV setiap 5 detik jika terputus saat panel kamera terbuka
  useEffect(() => {
    if (streamOnline || isCollapsed) return;
    const retryTimer = setInterval(() => {
      setStreamOnline(true);
      setStreamRetryKey((prev) => prev + 1);
    }, 5000);
    return () => clearInterval(retryTimer);
  }, [streamOnline, isCollapsed]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(4, +(prev + 0.25).toFixed(2)));
  };

  const handleZoomOut = () => {
    setZoom((prev) => {
      const next = Math.max(1, +(prev - 0.25).toFixed(2));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((prev) => {
      const next = Math.min(4, Math.max(1, +(prev + delta).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || zoom <= 1) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleDoubleClick = () => {
    if (zoom > 1) {
      handleResetZoom();
    } else {
      setZoom(2);
    }
  };

  const handleToggleFullscreen = () => {
    if (!videoContainerRef.current) return;
    if (!document.fullscreenElement) {
      videoContainerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleManualReconnectStream = () => {
    setStreamOnline(true);
    setStreamRetryKey((prev) => prev + 1);
  };

  return (
    <div className="bg-card border border-border/60 rounded-xl p-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {streamOnline ? (
            <Video className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
          ) : (
            <VideoOff className="w-4 h-4 text-rose-500 shrink-0" strokeWidth={1.5} />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-sm font-medium text-foreground">
                Kamera pemantauan AI
              </h2>
              {!isCollapsed && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs ${
                    streamOnline
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      streamOnline ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  {streamOnline ? "Terhubung" : "Terputus"}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isCollapsed
                ? "Pratinjau deteksi wajah dan area kerja secara langsung"
                : "Scroll atau klik ganda pada video untuk memperbesar tampilan"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCollapsed && (
            <div className="flex items-center gap-1 bg-secondary/60 border border-border/60 p-1 rounded-lg">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                title="Perkecil"
                className="h-7 px-2 rounded-md text-xs font-medium bg-card hover:bg-secondary disabled:opacity-40 text-foreground border border-border/50 transition-colors cursor-pointer"
              >
                −
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-muted-foreground min-w-[48px] text-center">
                {zoom.toFixed(2)}x
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 4}
                title="Perbesar"
                className="h-7 px-2 rounded-md text-xs font-medium bg-card hover:bg-secondary disabled:opacity-40 text-foreground border border-border/50 transition-colors cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                title="Reset posisi dan zoom"
                className="h-7 px-2 rounded-md text-xs bg-card hover:bg-secondary disabled:opacity-40 text-foreground border border-border/50 transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3 text-muted-foreground" strokeWidth={1.5} />
                Reset
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title="Layar penuh"
                className="h-7 px-2 rounded-md text-xs bg-card hover:bg-secondary text-foreground border border-border/50 transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3 h-3 text-muted-foreground" strokeWidth={1.5} />
                Layar penuh
              </button>
              <button
                type="button"
                onClick={handleManualReconnectStream}
                title="Muat ulang stream"
                className="h-7 px-2 rounded-md text-xs bg-card hover:bg-secondary text-foreground border border-border/50 transition-colors cursor-pointer inline-flex items-center"
              >
                <RefreshCw className="w-3 h-3 text-muted-foreground" strokeWidth={1.5} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border/70 bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
                Buka kamera
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
                Sembunyikan
              </>
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div
          ref={videoContainerRef}
          onWheel={handleWheelZoom}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onDoubleClick={handleDoubleClick}
          className={`relative mt-4 rounded-lg overflow-hidden border border-border/60 aspect-video max-h-[480px] w-full bg-black flex items-center justify-center select-none ${
            zoom > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
          }`}
        >
          {streamOnline ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={streamRetryKey}
                src={`${STREAM_SERVER_URL}/video_feed?t=${streamRetryKey}`}
                alt="CCTV AI Feed"
                draggable={false}
                onError={() => setStreamOnline(false)}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isDragging ? "none" : "transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="w-full h-full object-contain pointer-events-none"
              />

              {zoom > 1 && (
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                  <span className="px-2.5 py-1 rounded-md bg-black/75 border border-white/10 text-xs text-white/90">
                    Geser untuk mengarahkan tampilan · Klik ganda untuk reset
                  </span>
                  <span className="px-2 py-1 rounded-md bg-black/75 border border-white/10 text-xs font-mono tabular-nums text-white">
                    {zoom.toFixed(2)}x
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
              <AlertCircle className="w-6 h-6 text-rose-400" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-white">
                  Stream kamera belum aktif
                </p>
                <p className="text-xs text-white/70 mt-1">
                  Jalankan <code className="font-mono text-white/90">core_monitoring.py</code> di {STREAM_SERVER_URL}
                </p>
                <p className="text-xs text-white/50 mt-1.5 inline-flex items-center gap-1.5">
                  <RefreshCw className="w-3 h-3 animate-spin" strokeWidth={1.5} />
                  Menghubungkan ulang otomatis setiap 5 detik
                </p>
              </div>
              <button
                type="button"
                onClick={handleManualReconnectStream}
                className="h-8 px-3.5 rounded-lg bg-white text-neutral-900 hover:bg-white/90 text-xs font-medium transition-colors cursor-pointer"
              >
                Hubungkan sekarang
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
