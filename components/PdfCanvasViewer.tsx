"use client";

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, FileText, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PdfCanvasViewerProps {
    pdfUrl: string;
    title: string;
    onFallback: () => void;
    onLoaded?: () => void;
}

interface PdfPageCanvasProps {
    pdfDoc: any;
    pageNumber: number;
    containerWidth: number;
    zoom: number;
    onVisible: (pageNum: number) => void;
    registerRef: (pageNum: number, el: HTMLDivElement | null) => void;
}

function PdfPageCanvas({
    pdfDoc,
    pageNumber,
    containerWidth,
    zoom,
    onVisible,
    registerRef,
}: PdfPageCanvasProps) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const renderTaskRef = useRef<any>(null);
    const [shouldRender, setShouldRender] = useState(pageNumber <= 2);
    const [pageDims, setPageDims] = useState<{ width: number; height: number } | null>(null);

    const setRefs = useCallback(
        (el: HTMLDivElement | null) => {
            wrapperRef.current = el;
            registerRef(pageNumber, el);
        },
        [pageNumber, registerRef]
    );

    // Lazy visibility observer for rendering + active page tracking
    useEffect(() => {
        const el = wrapperRef.current;
        if (!el) return;

        const renderObserver = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setShouldRender(true);
                }
            },
            { rootMargin: '450px 0px' }
        );
        renderObserver.observe(el);

        const activeObserver = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.35) {
                    onVisible(pageNumber);
                }
            },
            { threshold: [0.35, 0.65] }
        );
        activeObserver.observe(el);

        return () => {
            renderObserver.disconnect();
            activeObserver.disconnect();
        };
    }, [pageNumber, onVisible]);

    useEffect(() => {
        if (!shouldRender || !pdfDoc || containerWidth <= 0) return;

        let cancelled = false;

        async function renderPage() {
            try {
                const page = await pdfDoc.getPage(pageNumber);
                if (cancelled) return;

                const baseViewport = page.getViewport({ scale: 1 });
                const availableWidth = Math.max(containerWidth - 32, 260);
                const fitScale = Math.min(availableWidth, 920) / baseViewport.width;
                const displayScale = fitScale * zoom;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);

                const displayViewport = page.getViewport({ scale: displayScale });
                const renderViewport = page.getViewport({ scale: displayScale * dpr });

                setPageDims({
                    width: Math.floor(displayViewport.width),
                    height: Math.floor(displayViewport.height),
                });

                const canvas = canvasRef.current;
                if (!canvas || cancelled) return;

                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                if (renderTaskRef.current) {
                    try {
                        renderTaskRef.current.cancel();
                    } catch {}
                }

                canvas.width = Math.floor(renderViewport.width);
                canvas.height = Math.floor(renderViewport.height);
                canvas.style.width = `${Math.floor(displayViewport.width)}px`;
                canvas.style.height = `${Math.floor(displayViewport.height)}px`;

                const renderTask = page.render({
                    canvasContext: ctx,
                    viewport: renderViewport,
                });
                renderTaskRef.current = renderTask;

                await renderTask.promise;
            } catch (err: any) {
                if (err?.name !== 'RenderingCancelledException') {
                    // Non-fatal single-page render error
                }
            }
        }

        renderPage();

        return () => {
            cancelled = true;
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel();
                } catch {}
            }
        };
    }, [shouldRender, pdfDoc, pageNumber, containerWidth, zoom]);

    const fallbackWidth = Math.max(Math.min(containerWidth - 32, 920), 260) * zoom;
    const fallbackHeight = fallbackWidth * 1.414;

    return (
        <div
            ref={setRefs}
            style={{
                width: pageDims ? `${pageDims.width}px` : `${Math.floor(fallbackWidth)}px`,
                minHeight: pageDims ? `${pageDims.height}px` : `${Math.floor(fallbackHeight)}px`,
            }}
            className="mx-auto bg-white shadow-[0_8px_30px_-10px_rgba(138,101,24,0.18)] dark:shadow-2xl border border-[#b8860b]/25 dark:border-white/15 rounded-md overflow-hidden flex items-center justify-center shrink-0"
        >
            <canvas ref={canvasRef} className="block bg-white" />
        </div>
    );
}

export default function PdfCanvasViewer({
    pdfUrl,
    title,
    onFallback,
    onLoaded,
}: PdfCanvasViewerProps) {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    const onFallbackRef = useRef(onFallback);
    const onLoadedRef = useRef(onLoaded);
    onFallbackRef.current = onFallback;
    onLoadedRef.current = onLoaded;

    const [pdfDoc, setPdfDoc] = useState<any>(null);
    const [numPages, setNumPages] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [zoom, setZoom] = useState(1);
    const [containerWidth, setContainerWidth] = useState(800);
    const [isLoading, setIsLoading] = useState(true);

    const registerRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
        if (el) {
            pageRefs.current.set(pageNum, el);
        } else {
            pageRefs.current.delete(pageNum);
        }
    }, []);

    // Measure scroll container width responsively
    useEffect(() => {
        const el = scrollContainerRef.current;
        if (!el) return;

        const updateWidth = () => {
            if (el.clientWidth > 0) {
                setContainerWidth(el.clientWidth);
            }
        };
        updateWidth();

        const observer = new ResizeObserver(updateWidth);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Load PDF via same-origin proxy & pdfjs-dist
    useEffect(() => {
        const abortController = new AbortController();
        let loadingTask: any = null;
        let loadedDoc: any = null;
        let cancelled = false;

        async function loadPdf() {
            setIsLoading(true);
            setPdfDoc(null);
            setNumPages(0);
            setCurrentPage(1);
            setZoom(1);

            try {
                const res = await fetch(`/api/pdf?url=${encodeURIComponent(pdfUrl)}`, {
                    signal: abortController.signal,
                });

                if (!res.ok) {
                    if (!cancelled) onFallbackRef.current();
                    return;
                }

                const arrayBuffer = await res.arrayBuffer();
                if (cancelled) return;

                const pdfjsLib = await import('pdfjs-dist');
                pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

                loadingTask = pdfjsLib.getDocument({
                    data: new Uint8Array(arrayBuffer),
                });

                const doc = await loadingTask.promise;
                if (cancelled) {
                    try {
                        await loadingTask.destroy();
                    } catch {}
                    return;
                }

                loadedDoc = doc;
                setPdfDoc(doc);
                setNumPages(doc.numPages);
                setIsLoading(false);
                onLoadedRef.current?.();
            } catch (err: any) {
                if (err?.name === 'AbortError' || cancelled) return;
                onFallbackRef.current();
            }
        }

        loadPdf();

        return () => {
            cancelled = true;
            abortController.abort();
            if (loadingTask) {
                try {
                    loadingTask.destroy();
                } catch {}
            } else if (loadedDoc) {
                try {
                    loadedDoc.cleanup?.();
                } catch {}
            }
        };
    }, [pdfUrl]);

    const scrollToPage = (targetPage: number) => {
        const clamped = Math.max(1, Math.min(numPages, targetPage));
        setCurrentPage(clamped);
        const el = pageRefs.current.get(clamped);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
    const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
    const handleResetZoom = () => setZoom(1);

    return (
        <div className="relative flex-1 w-full bg-[#f3efe6] dark:bg-[#09090B] overflow-hidden flex flex-col">
            <AnimatePresence>
                {isLoading && (
                    <motion.div
                        initial={{ opacity: 1 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/95 dark:bg-[#09090B]/95 backdrop-blur-md gap-5 select-none pointer-events-none"
                    >
                        <div className="relative w-16 h-16 flex items-center justify-center">
                            <motion.div
                                animate={{ rotate: [0, 360] }}
                                transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                                className="absolute inset-0 rounded-full border-2 border-zinc-200 border-t-zinc-950 dark:border-zinc-800 dark:border-t-white"
                            />
                            <motion.div
                                animate={{ rotate: [360, 0] }}
                                transition={{ duration: 1.8, repeat: Infinity, ease: 'linear', delay: 0.15 }}
                                className="absolute inset-1.5 rounded-full border border-dashed border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-300"
                            />
                            <motion.div
                                animate={{ y: [-2, 2, -2] }}
                                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 0.1 }}
                                className="relative z-10 flex items-center justify-center"
                            >
                                <FileText size={20} className="text-zinc-950 dark:text-white" />
                            </motion.div>
                        </div>

                        <div className="flex flex-col items-center gap-2 px-4 text-center">
                            <p className="text-xs font-mono font-bold tracking-widest uppercase text-zinc-950 dark:text-white">
                                INITIALIZING PREVIEW
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono max-w-sm truncate">
                                {title}
                            </p>
                            <div className="w-32 h-1 bg-zinc-200 dark:bg-white/10 rounded-full overflow-hidden relative mt-1">
                                <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-zinc-950 dark:via-white to-transparent animate-shimmer" />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Scrollable Page Canvas Stage */}
            <div
                ref={scrollContainerRef}
                className="flex-1 w-full overflow-auto custom-scrollbar py-4 px-3 sm:px-4 space-y-4"
            >
                {pdfDoc &&
                    Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
                        <PdfPageCanvas
                            key={`${pdfUrl}-page-${pageNum}`}
                            pdfDoc={pdfDoc}
                            pageNumber={pageNum}
                            containerWidth={containerWidth}
                            zoom={zoom}
                            onVisible={setCurrentPage}
                            registerRef={registerRef}
                        />
                    ))}
            </div>

            {/* Floating Frosted-Glass Page & Zoom Controls */}
            {!isLoading && numPages > 0 && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 glass-modal border border-[#b8860b]/30 dark:border-white/20 rounded-full px-2.5 py-1.5 shadow-xl flex items-center gap-1 sm:gap-1.5 text-zinc-800 dark:text-zinc-100 max-w-[94vw]">
                    <button
                        onClick={() => scrollToPage(currentPage - 1)}
                        disabled={currentPage <= 1}
                        className="p-1.5 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-35 transition"
                        title="Previous Page"
                        aria-label="Previous Page"
                    >
                        <ChevronLeft size={15} />
                    </button>

                    <span className="text-[11px] font-mono font-semibold px-1.5 whitespace-nowrap">
                        {currentPage} / {numPages}
                    </span>

                    <button
                        onClick={() => scrollToPage(currentPage + 1)}
                        disabled={currentPage >= numPages}
                        className="p-1.5 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-35 transition"
                        title="Next Page"
                        aria-label="Next Page"
                    >
                        <ChevronRight size={15} />
                    </button>

                    <div className="w-[1px] h-4 bg-[#b8860b]/25 dark:bg-white/15 mx-0.5" />

                    <button
                        onClick={handleZoomOut}
                        disabled={zoom <= 0.5}
                        className="p-1.5 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-35 transition"
                        title="Zoom Out"
                        aria-label="Zoom Out"
                    >
                        <ZoomOut size={14} />
                    </button>

                    <button
                        onClick={handleResetZoom}
                        className="px-2 py-0.5 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 text-[11px] font-mono font-semibold transition flex items-center gap-1 whitespace-nowrap"
                        title="Reset Zoom to Fit"
                    >
                        <span>{Math.round(zoom * 100)}%</span>
                        {zoom !== 1 && <RotateCcw size={11} className="opacity-70" />}
                    </button>

                    <button
                        onClick={handleZoomIn}
                        disabled={zoom >= 2.5}
                        className="p-1.5 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 disabled:opacity-35 transition"
                        title="Zoom In"
                        aria-label="Zoom In"
                    >
                        <ZoomIn size={14} />
                    </button>

                    <div className="hidden sm:block w-[1px] h-4 bg-[#b8860b]/25 dark:bg-white/15 mx-0.5" />

                    <button
                        onClick={onFallback}
                        className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-zinc-200/70 dark:hover:bg-white/10 text-[10px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-300 transition whitespace-nowrap"
                        title="Switch to Google Drive Preview"
                    >
                        <ExternalLink size={11} /> Drive View
                    </button>
                </div>
            )}
        </div>
    );
}
