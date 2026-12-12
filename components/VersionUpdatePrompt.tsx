"use client";

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { APP_VERSION } from '@/lib/appVersion';

const SEEN_KEY = 'statnotes_seen_version';
const LEGACY_KEYS = [
    'statnotes_user',
    'statnotes_recent_files',
    'statnotes_bookmarks',
    'statnotes_saved_id',
];

export default function VersionUpdatePrompt() {
    const [visible, setVisible] = useState(false);
    const [targetVersion, setTargetVersion] = useState(APP_VERSION);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        try {
            const seenVersion = localStorage.getItem(SEEN_KEY);
            const hasLegacyState = LEGACY_KEYS.some((key) => localStorage.getItem(key) !== null);

            if (seenVersion && seenVersion !== APP_VERSION) {
                setTargetVersion(APP_VERSION);
                setVisible(true);
            } else if (!seenVersion && hasLegacyState) {
                setTargetVersion(APP_VERSION);
                setVisible(true);
            } else if (!seenVersion) {
                localStorage.setItem(SEEN_KEY, APP_VERSION);
            }
        } catch {}

        const checkRemoteVersion = async () => {
            try {
                const res = await fetch('/api/version', { cache: 'no-store' });
                if (!res.ok) return;
                const data = await res.json();
                const remoteVersion = typeof data?.version === 'string' ? data.version : null;
                if (remoteVersion && remoteVersion !== APP_VERSION) {
                    let seen: string | null = null;
                    try {
                        seen = localStorage.getItem(SEEN_KEY);
                    } catch {}
                    if (seen !== remoteVersion) {
                        setTargetVersion(remoteVersion);
                        setVisible(true);
                    }
                }
            } catch {}
        };

        checkRemoteVersion();

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                checkRemoteVersion();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, []);

    const markSeen = (version: string) => {
        try {
            localStorage.setItem(SEEN_KEY, version);
        } catch {}
    };

    const handleRefresh = async () => {
        setIsRefreshing(true);
        markSeen(targetVersion);
        try {
            if (typeof window !== 'undefined' && 'caches' in window) {
                const keys = await window.caches.keys();
                await Promise.all(keys.map((k) => window.caches.delete(k)));
            }
        } catch {}
        window.location.reload();
    };

    const handleDismiss = () => {
        markSeen(targetVersion);
        setVisible(false);
    };

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    initial={{ opacity: 0, y: 24, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 18, scale: 0.96 }}
                    transition={{ type: 'spring', damping: 24, stiffness: 300 }}
                    role="dialog"
                    aria-label="New Version Available"
                    className="fixed bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-[90] glass-modal border border-[#b8860b]/35 dark:border-white/20 rounded-2xl p-4 shadow-2xl overflow-hidden"
                >
                    <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />

                    <button
                        onClick={handleDismiss}
                        aria-label="Dismiss update notification"
                        className="absolute top-3 right-3 p-1 rounded-lg text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-white dark:hover:bg-white/10 transition"
                    >
                        <X size={15} />
                    </button>

                    <div className="flex items-start gap-3 pr-5">
                        <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/45 dark:border-transparent flex items-center justify-center shrink-0 shadow-sm">
                            <Sparkles size={17} className="text-[#e5be5c] dark:text-zinc-950" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-zinc-950 dark:text-white tracking-tight">
                                    New Version Available
                                </h4>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#fdf8ec] dark:bg-white/10 border border-[#c59b27]/35 dark:border-white/15 text-[#8a6518] dark:text-zinc-300 font-semibold">
                                    v{targetVersion}
                                </span>
                            </div>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                                Refresh once to load the new frosted UI, white PDF reader, and smooth scrolling experience.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 mt-4">
                        <button
                            onClick={handleDismiss}
                            className="px-3 py-1.5 rounded-xl text-xs font-mono uppercase tracking-wider text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/10 transition"
                        >
                            Later
                        </button>
                        <button
                            onClick={handleRefresh}
                            disabled={isRefreshing}
                            className="px-4 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 text-xs font-semibold tracking-wide transition flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                        >
                            <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
                            <span>{isRefreshing ? 'Refreshing...' : 'Refresh Now'}</span>
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
