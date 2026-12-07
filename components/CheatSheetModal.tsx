"use client";

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Copy, Check, Printer, RotateCcw, BookOpen, Database } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

/**
 * Pre-processes markdown to fix any collapsed table rows or formatting artifacts
 */
function sanitizeCheatSheetMarkdown(raw: string): string {
    if (!raw) return '';
    let text = raw;

    // Normalize escaped newlines
    if (text.includes('\\n') && !text.includes('\n')) {
        text = text.replace(/\\n/g, '\n');
    }

    // Fix double-pipe table delimiters like "||" into "|\n|"
    text = text.replace(/\|\s*\|/g, '|\n|');

    // Ensure steps start on fresh lines
    text = text.replace(/([^\n])\s*(\*{0,2}Step\s+\d+:)/gi, '$1\n\n$2');

    return text;
}

export default function CheatSheetModal({
    isOpen,
    onClose,
    courseId,
    fileTitle,
    courseCode,
    pdfUrl
}: {
    isOpen: boolean;
    onClose: () => void;
    courseId?: string;
    fileTitle: string;
    courseCode: string;
    pdfUrl?: string;
}) {
    const [markdown, setMarkdown] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);
    const [isCached, setIsCached] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const generateCheatSheet = async (forceRefresh = false) => {
        setIsLoading(true);
        setError(null);
        setMarkdown('');
        setIsCached(false);

        try {
            const res = await fetch('/api/ai/cheatsheet', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    courseId,
                    title: fileTitle,
                    courseCode: courseCode,
                    pdfUrl,
                    forceRefresh
                })
            });

            const contentType = res.headers.get("content-type") || "";
            let data: any = null;
            if (contentType.includes("application/json")) {
                data = await res.json();
            } else {
                if (res.status === 504) {
                    throw new Error("Generation timed out on serverless execution. Please click 'Regenerate' to retry.");
                } else if (res.status === 502) {
                    throw new Error("Server configuration error (502). Please check Netlify environment variables.");
                } else {
                    throw new Error(`Server returned HTTP ${res.status}. Please try again.`);
                }
            }

            if (res.ok && data?.success && data?.markdown) {
                setMarkdown(data.markdown);
                setIsCached(true);
            } else {
                throw new Error(data?.error || "Failed to load cheat sheet.");
            }
        } catch (err: any) {
            console.error("Cheat sheet error:", err);
            setError(err.message || "Failed to load exam cheat sheet.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen && fileTitle) {
            generateCheatSheet(false);
        }
    }, [isOpen, fileTitle, courseId]);

    const handleCopy = () => {
        if (!markdown) return;
        navigator.clipboard.writeText(markdown);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handlePrint = () => {
        window.print();
    };

    const cleanedMarkdown = useMemo(() => sanitizeCheatSheetMarkdown(markdown), [markdown]);

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/50 dark:bg-black/80 backdrop-blur-sm">
                <motion.div
                    initial={{ opacity: 0, scale: 0.97, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 12 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full max-w-4xl lg:max-w-5xl glass-modal border border-[#c59b27]/25 dark:border-white/10 rounded-3xl flex flex-col max-h-[92vh] overflow-hidden relative transform-gpu"
                >
                    <div className="gold-hairline h-[1.5px] w-full shrink-0" />
                    {/* Header */}
                    <div className="flex items-start sm:items-center justify-between p-4 sm:p-5 border-b border-[#c59b27]/15 dark:border-white/10 bg-white/40 dark:bg-white/[0.02] gap-3 shrink-0">
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/40 dark:border-transparent flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-sm">
                                <BookOpen size={18} className="sm:w-[20px] sm:h-[20px]" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                                    {courseCode && (
                                        <span className="px-2 py-0.5 rounded-md bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-mono text-[10px] sm:text-xs font-semibold tracking-wide shrink-0">
                                            {courseCode}
                                        </span>
                                    )}
                                    {isCached && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 font-mono text-[10px] sm:text-[11px] font-medium whitespace-nowrap shrink-0">
                                            <Database size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" /> Saved
                                        </span>
                                    )}
                                    {pdfUrl && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 font-mono text-[10px] sm:text-[11px] font-medium whitespace-nowrap shrink-0">
                                            <Sparkles size={10} className="shrink-0" /> PDF Grounded
                                        </span>
                                    )}
                                </div>
                                <h3 className="text-sm sm:text-base md:text-lg font-semibold text-zinc-950 dark:text-white tracking-tight truncate">
                                    Exam Cheat Sheet
                                </h3>
                                <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-full font-sans">
                                    {fileTitle}
                                </p>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {markdown && (
                                <>
                                    <button
                                        onClick={handleCopy}
                                        className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/10 hover:text-zinc-950 dark:hover:text-white transition-colors flex items-center gap-1.5 text-xs font-mono"
                                        title="Copy Markdown"
                                    >
                                        {copied ? <Check size={14} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={14} />}
                                        <span className="hidden md:inline">{copied ? "Copied" : "Copy"}</span>
                                    </button>
                                    <button
                                        onClick={handlePrint}
                                        className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/10 hover:text-zinc-950 dark:hover:text-white transition-colors flex items-center gap-1.5 text-xs font-mono"
                                        title="Print / PDF"
                                    >
                                        <Printer size={14} />
                                        <span className="hidden md:inline">Print</span>
                                    </button>
                                    <button
                                        onClick={() => generateCheatSheet(true)}
                                        className="p-1.5 sm:p-2 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors text-xs font-mono"
                                        title="Regenerate & update database"
                                    >
                                        <RotateCcw size={14} />
                                    </button>
                                </>
                            )}
                            <button
                                onClick={onClose}
                                className="p-1.5 sm:p-2 rounded-xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors border border-zinc-200 dark:border-white/10"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Content Area */}
                    <div 
                        id="printable-cheatsheet" 
                        className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 custom-scrollbar overscroll-contain [scroll-behavior:auto!important] [transform:translateZ(0)] [will-change:scroll-position] [contain:content]"
                    >
                        {isLoading && (
                            <div className="py-24 flex flex-col items-center justify-center text-center space-y-4">
                                <div className="relative w-14 h-14 flex items-center justify-center">
                                    <div className="absolute inset-0 rounded-full border-2 border-zinc-200 dark:border-white/15 border-t-zinc-950 dark:border-t-white animate-spin" />
                                    <Sparkles size={20} className="text-zinc-950 dark:text-white" />
                                </div>
                                <h4 className="text-base font-semibold text-zinc-950 dark:text-white">Generating Exam Cheat Sheet...</h4>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs font-mono">
                                    Retrieving high-yield formulas, step-by-step calculations &amp; concepts.
                                </p>
                            </div>
                        )}

                        {!isLoading && error && (
                            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
                                <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-4 py-2.5 rounded-xl">
                                    {error}
                                </p>
                                <button
                                    onClick={() => generateCheatSheet(false)}
                                    className="px-4 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-mono flex items-center gap-2 hover:opacity-90 transition-all"
                                >
                                    <RotateCcw size={14} /> Try Again
                                </button>
                            </div>
                        )}

                        {!isLoading && !error && cleanedMarkdown && (
                            <div className="prose prose-zinc dark:prose-invert max-w-none text-sm leading-relaxed font-sans space-y-4">
                                <ReactMarkdown
                                    remarkPlugins={[remarkMath, remarkGfm, remarkBreaks]}
                                    rehypePlugins={[rehypeKatex]}
                                    components={{
                                        h1: ({ ...props }) => (
                                            <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white pb-3 border-b border-zinc-200 dark:border-white/10 mb-4 tracking-tight" {...props} />
                                        ),
                                        h2: ({ ...props }) => (
                                            <h2 className="text-base sm:text-lg font-semibold text-zinc-950 dark:text-white mt-6 mb-3 flex items-center gap-2 pb-1.5 border-b border-zinc-200 dark:border-white/10" {...props} />
                                        ),
                                        h3: ({ ...props }) => (
                                            <h3 className="text-sm sm:text-base font-semibold text-zinc-800 dark:text-zinc-200 mt-5 mb-2" {...props} />
                                        ),
                                        p: ({ ...props }) => (
                                            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed my-2 text-xs sm:text-sm" {...props} />
                                        ),
                                        ul: ({ ...props }) => (
                                            <ul className="list-disc list-inside space-y-1.5 my-2.5 text-zinc-700 dark:text-zinc-300 text-xs sm:text-sm pl-2" {...props} />
                                        ),
                                        ol: ({ ...props }) => (
                                            <ol className="list-decimal list-inside space-y-1.5 my-2.5 text-zinc-700 dark:text-zinc-300 text-xs sm:text-sm pl-2" {...props} />
                                        ),
                                        li: ({ ...props }) => (
                                            <li className="text-zinc-700 dark:text-zinc-300 text-xs sm:text-sm leading-relaxed" {...props} />
                                        ),
                                        strong: ({ ...props }) => (
                                            <strong className="font-semibold text-zinc-950 dark:text-white" {...props} />
                                        ),
                                        code: ({ ...props }) => (
                                            <code className="bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 px-1.5 py-0.5 rounded font-mono text-xs border border-zinc-200 dark:border-white/10" {...props} />
                                        ),
                                        blockquote: ({ ...props }) => (
                                            <blockquote className="border-l-2 border-zinc-950 dark:border-white bg-zinc-50 dark:bg-white/[0.04] p-3.5 rounded-r-xl italic text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 my-3" {...props} />
                                        ),
                                        table: ({ ...props }) => (
                                            <div className="my-5 overflow-x-auto rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#09090B] shadow-sm">
                                                <table className="min-w-full text-xs text-left divide-y divide-zinc-200 dark:divide-white/10 border-collapse" {...props} />
                                            </div>
                                        ),
                                        thead: ({ ...props }) => (
                                            <thead className="bg-zinc-100 dark:bg-white/[0.05] font-mono text-zinc-900 dark:text-zinc-100 uppercase tracking-wider text-[11px]" {...props} />
                                        ),
                                        tbody: ({ ...props }) => (
                                            <tbody className="divide-y divide-zinc-200 dark:divide-white/5 bg-white dark:bg-transparent" {...props} />
                                        ),
                                        tr: ({ ...props }) => (
                                            <tr className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors" {...props} />
                                        ),
                                        th: ({ ...props }) => (
                                            <th className="px-4 py-3 text-center font-semibold text-zinc-950 dark:text-white border-x border-zinc-200/70 dark:border-white/5 whitespace-nowrap" {...props} />
                                        ),
                                        td: ({ ...props }) => (
                                            <td className="px-4 py-2.5 text-center text-zinc-700 dark:text-zinc-300 border-x border-zinc-200/70 dark:border-white/5 font-mono text-xs whitespace-nowrap" {...props} />
                                        ),
                                    }}
                                >
                                    {cleanedMarkdown}
                                </ReactMarkdown>
                            </div>
                        )}
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
