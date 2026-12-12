"use client";

import { useState, useEffect, useRef, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from "framer-motion";
import {
    Trash2, Plus, Upload, Lock, Unlock, FileText, Send, X,
    ChevronRight, ChevronDown, Folder, Sparkles, MessageSquare,
    Minimize2, Loader2, GraduationCap, Menu, Search, FolderPlus,
    File, User, Lightbulb, Grid, Home as HomeIcon, MoreVertical, ExternalLink,
    Download, ArrowLeft, BarChart2, Users, Activity, Eye, Clock, RefreshCw,
    LogIn, Github,
    Star, Share2, Calculator, BookOpen, Check, ShieldCheck,
    Layers, Pencil, Sun, Moon
} from 'lucide-react';

import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

import GpaCalculatorModal from '@/components/GpaCalculatorModal';
import QuizModal from '@/components/QuizModal';
import CheatSheetModal from '@/components/CheatSheetModal';
import FlashcardsModal from '@/components/FlashcardsModal';
import PdfCanvasViewer from '@/components/PdfCanvasViewer';
import { useTheme } from '@/components/ThemeProvider';
import BrandLogo from '@/components/BrandLogo';
import ScrollReactiveBackground from '@/components/ScrollReactiveBackground';
import { useSmoothWheelScroll } from '@/lib/useSmoothWheelScroll';

const GUEST_PREVIEW_FILE_LIMIT = 5;

// --- CONFIGURATION ---
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);


function getFileIdFromUrl(url: string) {
    if (!url) return null;
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) return match[1];
    const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    return idMatch ? idMatch[1] : null;
}

function getDriveThumbnail(url: string) {
    if (!url) return null;
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w400`;
    }
    const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idMatch && idMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w400`;
    }
    return null;
}

function getCleanPreviewUrl(url: string) {
    if (!url) return "";
    let clean = url;
    if (clean.includes("drive.google.com") && !clean.includes("/preview")) {
        clean = clean.replace(/\/view.*|\/edit.*/, '/preview');
    }
    return clean;
}

function getDirectDownloadUrl(url: string) {
    if (!url) return '';
    const fileId = getFileIdFromUrl(url);
    if (fileId) {
        return `https://drive.google.com/uc?export=download&id=${fileId}`;
    }
    return url;
}

// ⏳ Check if file was uploaded recently (within 72 hours / 3 days)
function isNewUpload(createdAt: string, hours = 72): boolean {
    if (!createdAt) return false;
    const createdTime = new Date(createdAt).getTime();
    if (isNaN(createdTime)) return false;
    const diffHours = (Date.now() - createdTime) / (1000 * 60 * 60);
    return diffHours >= 0 && diffHours <= hours;
}

// 🔍 Search Term Text Highlighter
function HighlightText({ text, highlight }: { text: string; highlight: string }) {
    if (!highlight || !highlight.trim()) return <>{text}</>;
    const query = highlight.trim().toLowerCase();
    const lowerText = text.toLowerCase();
    const parts: { text: string; match: boolean }[] = [];
    let start = 0;

    while (start < text.length) {
        const index = lowerText.indexOf(query, start);
        if (index === -1) {
            parts.push({ text: text.slice(start), match: false });
            break;
        }
        if (index > start) {
            parts.push({ text: text.slice(start, index), match: false });
        }
        parts.push({ text: text.slice(index, index + query.length), match: true });
        start = index + query.length;
    }

    return (
        <>
            {parts.map((part, i) =>
                part.match ? (
                    <mark
                        key={i}
                        className="bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 px-1 py-0.5 rounded font-semibold not-italic"
                    >
                        {part.text}
                    </mark>
                ) : (
                    <span key={i}>{part.text}</span>
                )
            )}
        </>
    );
}

// 🖼️ Ultra-Fast Document Thumbnail Component with Multi-Tier Acceleration
const FileThumbnail = ({ url, fileTitle }: { url: string, fileTitle: string }) => {
    const fileId = useMemo(() => getFileIdFromUrl(url), [url]);

    // Primary: Google Drive's native CDN thumbnail endpoint (extremely fast, low-latency)
    const directThumb = fileId ? `https://drive.google.com/thumbnail?id=${fileId}&sz=w400` : null;
    // Secondary: Server-side high-speed RAM-cached proxy (<1ms on warm cache)
    const proxyThumb = fileId ? `/api/thumbnail?id=${fileId}` : null;

    const [imgSrc, setImgSrc] = useState<string | null>(directThumb || proxyThumb);
    const [isLoaded, setIsLoaded] = useState(false);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setImgSrc(directThumb || proxyThumb);
        setIsLoaded(false);
        setHasError(false);
    }, [url, directThumb, proxyThumb]);

    const handleImgError = () => {
        // If direct Google Drive CDN failed, instantly fall back to our server memory-cached proxy
        if (imgSrc === directThumb && proxyThumb) {
            setImgSrc(proxyThumb);
        } else {
            setHasError(true);
        }
    };

    const getDocGradient = () => {
        return 'from-zinc-100 via-zinc-50 to-white dark:from-zinc-900 dark:via-[#111114] dark:to-[#09090B]';
    };

    // If both Google Drive CDN and proxy fail (e.g. oversize >50MB files where Google provides no thumbnail)
    if (hasError || !imgSrc) {
        return (
            <div className={`w-full h-full flex flex-col justify-between p-4 bg-gradient-to-br ${getDocGradient()} border border-zinc-200 dark:border-white/5 relative overflow-hidden group-hover:scale-[1.02] transition-transform duration-300`}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,0,0,0.05)_1px,transparent_1px)] dark:bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.06)_1px,transparent_1px)] bg-[size:10px_10px] opacity-70"></div>
                <div className="relative z-10 flex items-center justify-between">
                    <span className="text-[9px] font-mono tracking-wider uppercase text-zinc-900 dark:text-zinc-100 font-semibold bg-zinc-200/80 dark:bg-white/10 border border-zinc-300 dark:border-white/15 px-2 py-0.5 rounded">
                        PDF DOCUMENT
                    </span>
                    <FileText size={16} className="text-zinc-500 dark:text-zinc-400" />
                </div>
                <div className="relative z-10 flex flex-col gap-1.5 my-auto">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-3 leading-snug">
                        {fileTitle}
                    </p>
                </div>
                <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 dark:bg-white"></span>
                    <span>ONLINE DOCUMENT</span>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-full relative overflow-hidden bg-zinc-100 dark:bg-[#0d0e12]">
            {/* Shimmer skeleton while image streams in */}
            {!isLoaded && (
                <div className="absolute inset-0 bg-zinc-100 dark:bg-white/[0.03] animate-pulse flex items-center justify-center">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-white/15 border-t-zinc-950 dark:border-t-white"></motion.div>
                </div>
            )}
            <img
                src={imgSrc}
                alt={fileTitle}
                className={`w-full h-full object-cover transition-all duration-300 ${
                    isLoaded ? 'opacity-90 group-hover:opacity-100 group-hover:scale-105' : 'opacity-0 scale-95'
                }`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => setIsLoaded(true)}
                onError={handleImgError}
            />
        </div>
    );
};

const STAT_QUOTES = [
    "90% of the world's data was generated in the last two years. Let's make sense of it.",
    "Statistics: The grammar of science. — Karl Pearson",
    "In God we trust, all others must bring data. — W. Edwards Deming",
    "Without data, you're just another person with an opinion.",
    "Errors using inadequate data are much less than those using no data at all."
];

export default function Home() {
    const [quoteIndex, setQuoteIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setQuoteIndex((prev) => (prev + 1) % STAT_QUOTES.length);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    const [folders, setFolders] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [totalFileCount, setTotalFileCount] = useState(0);
    const [selectedFile, setSelectedFile] = useState<any>(null);
    const [iframeLoading, setIframeLoading] = useState(true);
    const [useDriveFallback, setUseDriveFallback] = useState(false);

    // Expand States
    const [expandedYears, setExpandedYears] = useState<string[]>([]);
    const [expandedSemesters, setExpandedSemesters] = useState<string[]>([]);
    const [expandedCourses, setExpandedCourses] = useState<string[]>([]);
    const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

    // UI States
    const [isAiOpen, setIsAiOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);

    // 🌓 Theme & OS-Independent Smooth Wheel Scrolling
    const { theme, toggleTheme, mounted: themeMounted } = useTheme();
    const mainScrollRef = useRef<HTMLDivElement>(null);
    useSmoothWheelScroll(mainScrollRef, !selectedFile);

    // Chat States
    const [chatInput, setChatInput] = useState("");
    const [chatHistory, setChatHistory] = useState<{ role: string, text: string, modelUsed?: string, pdfAnalyzed?: boolean }[]>([]);
    const [selectedAiModel, setSelectedAiModel] = useState<'auto' | 'claude' | 'llama' | 'gemini'>('auto');
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
    const chatScrollRef = useRef<HTMLDivElement>(null);

    // 🛡️ Super Admin Protection States
    const [allowFileDeletion, setAllowFileDeletion] = useState(false);
    const [allowFileEditing, setAllowFileEditing] = useState(false);

    // Auth & Admin States
    const [currentUser, setCurrentUser] = useState<{
        id: string;
        name: string;
        role?: string;
        traffic_count?: number;
        login_count?: number;
        last_login_at?: string | null;
        member_since?: string | null;
    } | null>(null);
    const [showUserProfileModal, setShowUserProfileModal] = useState(false);
    const [showAdminModal, setShowAdminModal] = useState(false);
    const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot_password' | 'reset_password' | 'admin_otp'>('login');
    const [authForm, setAuthForm] = useState({ id: "", email: "", password: "", otp: "", newPassword: "" });
    const [isAuthLoading, setIsAuthLoading] = useState(false);
    const [adminOtpEmail, setAdminOtpEmail] = useState<string>("");
    const [resendCooldown, setResendCooldown] = useState<number>(0);
    const [adminChallengeToken, setAdminChallengeToken] = useState<string>("");

    // Auto-Login States
    const [autoLoginStatus, setAutoLoginStatus] = useState<'idle' | 'processing' | 'success' | 'failed'>('processing');
    const [autoLoginMessage, setAutoLoginMessage] = useState<string>("");

    // Traffic & Analytics States
    const [showTrafficModal, setShowTrafficModal] = useState(false);
    const [trafficData, setTrafficData] = useState<{ summary: any, students: any[] } | null>(null);
    const [isTrafficLoading, setIsTrafficLoading] = useState(false);
    const [trafficSearch, setTrafficSearch] = useState("");
    const [trafficSort, setTrafficSort] = useState<'traffic' | 'logins' | 'recent' | 'id' | 'name'>('traffic');

    // Cover Generator State
    const [showCoverGenerator, setShowCoverGenerator] = useState(false);
    const [coverDetails, setCoverDetails] = useState({
        assignmentNo: "",
        courseName: "",
        courseCode: "",
        submittedTo: "",
        submittedBy: "",
        studentId: "",
        date: ""
    });

    // Upload/Folder States
    const [showAddFolderModal, setShowAddFolderModal] = useState(false);
    const [showAddFileModal, setShowAddFileModal] = useState(false);
    const [newFolderCode, setNewFolderCode] = useState("");
    const [targetYear, setTargetYear] = useState("Year 1");
    const [targetSemester, setTargetSemester] = useState("Semester 1");
    const [newFileTitle, setNewFileTitle] = useState("");
    const [targetFolderCode, setTargetFolderCode] = useState("");
    const [targetCategory, setTargetCategory] = useState("Course Materials");
    const [inputType, setInputType] = useState<"file" | "link">("file");
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [driveLink, setDriveLink] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // ✏️ Admin Edit / Replace File States
    const [editingFile, setEditingFile] = useState<any>(null);
    const [editTitle, setEditTitle] = useState("");
    const [editFolderCode, setEditFolderCode] = useState("");
    const [editCategory, setEditCategory] = useState("Course Materials");
    const [editReplaceMode, setEditReplaceMode] = useState<"none" | "file" | "link">("none");
    const [editUploadFile, setEditUploadFile] = useState<File | null>(null);
    const [editDriveLink, setEditDriveLink] = useState("");
    const [isEditingSubmit, setIsEditingSubmit] = useState(false);
    const [editUploadProgress, setEditUploadProgress] = useState(0);

    // 🔖 Bookmarks & Recently Viewed States
    const [bookmarks, setBookmarks] = useState<string[]>([]);
    const [recentFileIds, setRecentFileIds] = useState<string[]>([]);
    const [libraryFilter, setLibraryFilter] = useState<'all' | 'bookmarks' | 'recent'>('all');

    // 🚀 New AI & Academic Modals
    const [showGpaModal, setShowGpaModal] = useState(false);
    const [showQuizModal, setShowQuizModal] = useState(false);
    const [showCheatSheetModal, setShowCheatSheetModal] = useState(false);
    const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
    const [aiNotice, setAiNotice] = useState<string | null>(null);
    const [shareCopied, setShareCopied] = useState(false);
    const [copiedFileId, setCopiedFileId] = useState<string | null>(null);

    // 👥 Admin Student Roster Management States
    const [adminActiveTab, setAdminActiveTab] = useState<'analytics' | 'roster'>('analytics');
    const [newStudentForm, setNewStudentForm] = useState({ id: '', name: '', email: '' });
    const [batchCsvText, setBatchCsvText] = useState('');
    const [isRosterLoading, setIsRosterLoading] = useState(false);

    // 💾 Initialize Bookmarks & Recent Files
    useEffect(() => {
        if (typeof window !== 'undefined') {
            try {
                const savedBookmarks = localStorage.getItem('statnotes_bookmarks');
                if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks));
                const savedRecents = localStorage.getItem('statnotes_recent_files');
                if (savedRecents) setRecentFileIds(JSON.parse(savedRecents));
            } catch (e) {
                console.error("Storage load error:", e);
            }
        }
    }, []);

    const toggleBookmark = (fileId: string) => {
        setBookmarks(prev => {
            const next = prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId];
            if (typeof window !== 'undefined') {
                localStorage.setItem('statnotes_bookmarks', JSON.stringify(next));
            }
            return next;
        });
    };

    const handleCopyShareLink = (fileId: string, directUrl?: string) => {
        if (typeof window === 'undefined') return;
        if (!currentUser) {
            openLoginModal('login');
            return;
        }
        const file = files.find(f => f.id === fileId);
        const driveUrl = directUrl || file?.pdf_url;
        const urlToCopy = driveUrl || `${window.location.origin}${window.location.pathname}?file=${fileId}`;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(urlToCopy).catch(() => {
                const textarea = document.createElement('textarea');
                textarea.value = urlToCopy;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                try { document.execCommand('copy'); } catch (_) {}
                document.body.removeChild(textarea);
            });
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = urlToCopy;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try { document.execCommand('copy'); } catch (_) {}
            document.body.removeChild(textarea);
        }

        setShareCopied(true);
        setCopiedFileId(fileId);
        setTimeout(() => {
            setShareCopied(false);
            setCopiedFileId(null);
        }, 2000);
    };

    // 👥 Admin Roster Handlers
    async function handleAddSingleStudent() {
        if (!newStudentForm.id.trim()) {
            alert("Student ID is required.");
            return;
        }
        setIsRosterLoading(true);
        try {
            const res = await fetch('/api/admin/students', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: newStudentForm.id,
                    name: newStudentForm.name || 'Student',
                    email: newStudentForm.email || null
                })
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message || "Student added successfully!");
                setNewStudentForm({ id: '', name: '', email: '' });
                fetchTrafficAnalytics();
            } else {
                alert(data.error || "Failed to add student.");
            }
        } catch (err: any) {
            alert(err.message || "Network error adding student.");
        } finally {
            setIsRosterLoading(false);
        }
    }

    async function handleBatchImportStudents() {
        if (!batchCsvText.trim()) {
            alert("Please paste CSV lines to import.");
            return;
        }
        setIsRosterLoading(true);
        try {
            const lines = batchCsvText.trim().split('\n');
            const parsed = lines.map(line => {
                const parts = line.split(',').map(p => p.trim().replace(/^["']|["']$/g, ''));
                return {
                    id: parts[0] || '',
                    name: parts[1] || 'Student',
                    email: parts[2] || null
                };
            }).filter(s => Boolean(s.id));

            if (!parsed.length) {
                alert("No valid student IDs found in input.");
                setIsRosterLoading(false);
                return;
            }

            const res = await fetch('/api/admin/students', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ students: parsed })
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message || `Imported ${parsed.length} students!`);
                setBatchCsvText('');
                fetchTrafficAnalytics();
            } else {
                alert(data.error || "Failed to import students.");
            }
        } catch (err: any) {
            alert(err.message || "Network error importing students.");
        } finally {
            setIsRosterLoading(false);
        }
    }

    async function handleDeleteStudent(studentId: string) {
        if (!confirm(`Are you sure you want to remove student ID ${studentId} from the database?`)) return;
        setIsRosterLoading(true);
        try {
            const res = await fetch(`/api/admin/students?id=${encodeURIComponent(studentId)}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                fetchTrafficAnalytics();
            } else {
                alert(data.error || "Failed to delete student.");
            }
        } catch (err: any) {
            alert(err.message || "Network error deleting student.");
        } finally {
            setIsRosterLoading(false);
        }
    }

    // 🚦 Traffic Session Tracker: Tracks website open per browser session
    async function recordTrafficSession(user: any) {
        if (!user || user.role === 'admin' || !user.id) return;
        const sessionKey = `traffic_tracked_${user.id}`;
        if (typeof window !== 'undefined' && sessionStorage.getItem(sessionKey)) {
            return;
        }

        try {
            const res = await fetch('/api/traffic', { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                if (typeof window !== 'undefined') {
                    sessionStorage.setItem(sessionKey, 'true');
                }
                if (data.traffic_count !== undefined) {
                    setCurrentUser(prev => prev ? { ...prev, traffic_count: data.traffic_count } : null);
                }
            }
        } catch (err) {
            console.error("Traffic logging error:", err);
        }
    }

    async function fetchTrafficAnalytics() {
        setIsTrafficLoading(true);
        try {
            const res = await fetch('/api/admin/traffic');
            const data = await res.json();
            if (data.success) {
                setTrafficData({ summary: data.summary, students: data.students });
            } else {
                alert(data.error || "Failed to load traffic data");
            }
        } catch (err) {
            console.error("Traffic fetch error", err);
            alert("Failed to load traffic analytics.");
        } finally {
            setIsTrafficLoading(false);
        }
    }

    function exportTrafficCsv() {
        if (!trafficData?.students?.length) return alert("No student data to export.");
        const headers = ["Student ID", "Name", "Email", "Status", "Website Opens (Traffic)", "Logins", "Devices & Browsers Used", "Last Active"];
        const rows = trafficData.students.map(s => {
            const devicesSummary = (s.devices && s.devices.length > 0)
                ? s.devices.map((d: any) => `${d.os} (${d.browser})${d.count > 1 ? ` x${d.count}` : ''}`).join('; ')
                : (s.device?.label || 'No visit yet');

            return [
                `"${s.id}"`,
                `"${(s.name || '').replace(/"/g, '""')}"`,
                `"${s.email || 'Unregistered'}"`,
                `"${s.isRegistered ? 'Registered' : 'Pending'}"`,
                s.traffic_count || 0,
                s.login_count || 0,
                `"${devicesSummary}"`,
                `"${s.last_visited_at ? new Date(s.last_visited_at).toLocaleString() : 'Never'}"`
            ];
        });
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `student_traffic_report_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    useEffect(() => {
        try {
            const saved = localStorage.getItem('statnotes_user');
            if (saved) {
                setCurrentUser(JSON.parse(saved));
            }
            const savedDeleteToggle = localStorage.getItem('statnotes_allow_file_deletion');
            if (savedDeleteToggle !== null) {
                setAllowFileDeletion(savedDeleteToggle === 'true');
            }
            const savedEditToggle = localStorage.getItem('statnotes_allow_file_editing');
            if (savedEditToggle !== null) {
                setAllowFileEditing(savedEditToggle === 'true');
            }
        } catch {}
        attemptAutoLogin();
    }, []);

    useEffect(() => {
        fetchData();
    }, [currentUser]);

    const handleToggleFileDeletion = () => {
        setAllowFileDeletion(prev => {
            const next = !prev;
            try {
                localStorage.setItem('statnotes_allow_file_deletion', String(next));
            } catch {}
            return next;
        });
    };

    const handleToggleFileEditing = () => {
        setAllowFileEditing(prev => {
            const next = !prev;
            try {
                localStorage.setItem('statnotes_allow_file_editing', String(next));
            } catch {}
            return next;
        });
    };

    const syncProfileStats = (userObj: any, isFreshLogin = false) => {
        if (!userObj || !userObj.id) return userObj;
        const nowIso = new Date().toISOString();
        const key = `statnotes_profile_stats_${userObj.id}`;
        let stored: { login_count?: number; last_login_at?: string; member_since?: string } = {};
        try {
            const raw = localStorage.getItem(key);
            if (raw) stored = JSON.parse(raw);
        } catch {}

        const loginCount =
            typeof userObj.login_count === 'number' && userObj.login_count > 0
                ? userObj.login_count
                : isFreshLogin
                ? (stored.login_count || 0) + 1
                : (stored.login_count || 1);

        const lastLoginAt =
            userObj.last_login_at ||
            (isFreshLogin ? nowIso : stored.last_login_at) ||
            nowIso;

        const candidates = [userObj.member_since, stored.member_since, lastLoginAt, nowIso]
            .filter(Boolean)
            .map((d) => new Date(d as string))
            .filter((d) => !isNaN(d.getTime()))
            .sort((a, b) => a.getTime() - b.getTime());

        const memberSince = candidates[0]?.toISOString() || nowIso;

        const merged = {
            ...userObj,
            login_count: loginCount,
            last_login_at: lastLoginAt,
            member_since: memberSince,
        };

        try {
            localStorage.setItem(
                key,
                JSON.stringify({ login_count: loginCount, last_login_at: lastLoginAt, member_since: memberSince })
            );
        } catch {}

        return merged;
    };

    const formatMemberDuration = (isoDate?: string | null) => {
        if (!isoDate) return 'Today (< 1 day)';
        const start = new Date(isoDate);
        if (isNaN(start.getTime())) return 'Today (< 1 day)';
        const diffMs = Math.max(0, Date.now() - start.getTime());
        const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        if (totalDays === 0) return 'Today (< 1 day)';

        const years = Math.floor(totalDays / 365);
        const remAfterYears = totalDays % 365;
        const weeks = Math.floor(remAfterYears / 7);
        const days = remAfterYears % 7;

        const parts: string[] = [];
        if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
        if (weeks > 0) parts.push(`${weeks} ${weeks === 1 ? 'week' : 'weeks'}`);
        if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
        return parts.join(', ');
    };

    const formatLastLogin = (isoDate?: string | null) => {
        if (!isoDate) return 'Just now';
        const d = new Date(isoDate);
        if (isNaN(d.getTime())) return 'Just now';
        return d.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const handleOpenUserProfile = async () => {
        if (!currentUser) return;
        setShowUserProfileModal(true);
        try {
            const res = await fetch('/api/auth/me');
            const data = await res.json();
            if (data.success && data.user) {
                const enriched = syncProfileStats(data.user, false);
                setCurrentUser(enriched);
                try {
                    localStorage.setItem('statnotes_user', JSON.stringify(enriched));
                } catch {}
            }
        } catch {}
    };

    async function attemptAutoLogin() {
        setAutoLoginStatus('processing');
        try {
            const res = await fetch('/api/auth/me');
            const data = await res.json();

            if (data.success && data.user) {
                const enrichedUser = syncProfileStats(data.user, false);
                setCurrentUser(enrichedUser);
                try {
                    localStorage.setItem('statnotes_user', JSON.stringify(enrichedUser));
                } catch {}
                recordTrafficSession(enrichedUser);
                setAutoLoginStatus('success');
                setShowAdminModal(false);
                setTimeout(() => {
                    setAutoLoginStatus('idle');
                }, 800);
            } else {
                try {
                    localStorage.removeItem('statnotes_user');
                } catch {}
                setCurrentUser(null);
                setAutoLoginStatus('failed');
                setAutoLoginMessage("No active session found or session has expired.");
            }
        } catch (e) {
            console.error("Auto login error:", e);
            setAutoLoginStatus('failed');
            setAutoLoginMessage("Unable to verify session.");
        }
    }

    function openLoginModal(mode: 'login' | 'register' = 'login') {
        setAuthMode(mode);
        setAuthForm({ id: "", email: "", password: "", otp: "", newPassword: "" });
        setAdminOtpEmail("");
        setResendCooldown(0);
        setAdminChallengeToken("");
        if (typeof window !== 'undefined') {
            localStorage.removeItem('statnotes_saved_id');
        }
        setShowAdminModal(true);
    }

    useEffect(() => {
        if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }, [chatHistory, isAiLoading, suggestedQuestions]);

    // Handle Browser History & Mobile Back Button so pressing back closes the file instead of exiting the site
    useEffect(() => {
        if (window.location.hash === '#view') {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }

        const handlePopState = (event: PopStateEvent) => {
            if (!event.state?.fileViewer && window.location.hash !== '#view') {
                setSelectedFile(null);
                setIsAiOpen(false);
                setIsHeaderMenuOpen(false);
                setShowCheatSheetModal(false);
                setShowQuizModal(false);
                setShowFlashcardsModal(false);
            } else if (event.state?.fileViewer && event.state?.fileId) {
                const isGuestPreviewFile = files
                    .slice(0, GUEST_PREVIEW_FILE_LIMIT)
                    .some(previewFile => previewFile.id === event.state.fileId);
                if (!currentUser && !isGuestPreviewFile) {
                    setSelectedFile(null);
                    openLoginModal('login');
                    return;
                }
                const targetFile = files.find(f => f.id === event.state.fileId);
                if (targetFile) {
                    setShowCheatSheetModal(false);
                    setShowQuizModal(false);
                    setShowFlashcardsModal(false);
                    setSelectedFile(targetFile);
                }
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [files, currentUser]);

    useEffect(() => {
        if (selectedFile) {
            setIframeLoading(true);
            setChatHistory([]);
            setSuggestedQuestions([]);
            setIsHeaderMenuOpen(false);
            setShowCheatSheetModal(false);
            setShowQuizModal(false);
            setShowFlashcardsModal(false);

            // ⚡ Fast preview reveal: Google Drive iframe background telemetry can delay onLoad by 10s+.
            // Automatically clear the loading screen after 1.5s so user never waits unnecessarily.
            const timer = setTimeout(() => {
                setIframeLoading(false);
            }, 1500);

            return () => clearTimeout(timer);
        } else {
            setIsAiOpen(false);
            setIsHeaderMenuOpen(false);
            setShowCheatSheetModal(false);
            setShowQuizModal(false);
            setShowFlashcardsModal(false);
        }
    }, [selectedFile?.id]);

    // --- 🔒 SECURE AI CALLS ---
    async function generateSuggestions(title: string) {
        setIsAiLoading(true);
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: `Generate 3 short, curious questions I might ask a tutor about this course document "${title}". Return ONLY the questions separated by pipes (|).`,
                    context: title,
                    pdfUrl: selectedFile?.pdf_url || null,
                    courseCode: selectedFile?.course_code || null,
                    model: selectedAiModel
                })
            });

            const data = await response.json();
            if (data.error) throw new Error(data.error);

            const questions = data.text.split('|').map((q: string) => q.trim().replace(/^["'\d\.\-\s]+/, '').replace(/["']+$/, '')).filter(Boolean).slice(0, 3);
            setSuggestedQuestions(questions.length ? questions : ["Summarize key concepts", "Explain the main formulas", "Quiz me on this note"]);
        } catch (e) {
            console.error("Suggestion Error:", e);
            setSuggestedQuestions(["Summarize this", "Explain key concepts", "Quiz me"]);
        }
        setIsAiLoading(false);
    }

    async function handleChat(overrideInput?: string) {
        const messageToSend = overrideInput || chatInput;
        if (!messageToSend) return;

        setChatInput("");
        setChatHistory(prev => [...prev, { role: "user", text: messageToSend }]);
        setIsAiLoading(true);

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: messageToSend,
                    context: selectedFile?.title || null,
                    pdfUrl: selectedFile?.pdf_url || null,
                    courseCode: selectedFile?.course_code || null,
                    model: selectedAiModel,
                    history: chatHistory.slice(-4)
                })
            });

            const data = await response.json();
            if (data.error) throw new Error(data.error);

            setChatHistory(prev => [...prev, { 
                role: "bot", 
                text: data.text, 
                modelUsed: data.modelUsed,
                pdfAnalyzed: data.pdfAnalyzed 
            }]);
        } catch (error) {
            console.error("AI Error:", error);
            setChatHistory(prev => [...prev, { role: "bot", text: "⚠️ SYSTEM ERROR. CONNECTION LOST." }]);
        }
        setIsAiLoading(false);
    }

    // --- DATABASE & AUTH ---
    async function fetchData() {
        const { data: folderData } = await supabase.from('folders').select('*').order('code', { ascending: true });
        if (folderData) {
            setFolders(folderData.map((f: any) => ({ ...f, code: (f.code || '').trim() })));
        }
        let fileQuery = supabase.from('courses').select('*').order('created_at', { ascending: true });
        if (!currentUser) {
            fileQuery = fileQuery.limit(GUEST_PREVIEW_FILE_LIMIT);
        }
        const [{ data: fileData }, { count: fileCount }] = await Promise.all([
            fileQuery,
            supabase.from('courses').select('id', { count: 'exact', head: true })
        ]);
        setTotalFileCount(fileCount ?? fileData?.length ?? 0);
        if (fileData) {
            setFiles(fileData.map((f: any) => ({
                ...f,
                course_code: (f.course_code || '').trim(),
                category: (f.category || '').trim()
            })));
        }
    }

    // --- 🔒 SECURE LOGIN & ADMIN 2FA ---
    async function handleAuth() {
        setIsAuthLoading(true);

        try {
            let endpoint = '/api/auth';
            let body: any = {};

            if (authMode === 'admin_otp') {
                if (!authForm.otp.trim()) {
                    setIsAuthLoading(false);
                    return alert("Please enter the 6-digit verification code sent to your email.");
                }
                body.action = 'admin_verify_otp';
                body.otp = authForm.otp.trim();
                if (adminChallengeToken) {
                    body.challengeToken = adminChallengeToken;
                }
            } else if (authMode === 'login' || authMode === 'register') {
                if (!authForm.id.trim()) {
                    setIsAuthLoading(false);
                    return alert("Student ID is required.");
                }
                if (!authForm.password.trim()) {
                    setIsAuthLoading(false);
                    return alert("Password is required.");
                }
                body.id = authForm.id.trim();
                body.action = authMode;
                body.password = authForm.password.trim();
                if (authMode === 'register') body.email = authForm.email.trim();
            } else if (authMode === 'forgot_password') {
                if (!authForm.id.trim()) {
                    setIsAuthLoading(false);
                    return alert("Student ID is required.");
                }
                body.id = authForm.id.trim();
                endpoint = '/api/auth/forgot-password';
            } else if (authMode === 'reset_password') {
                if (!authForm.id.trim()) {
                    setIsAuthLoading(false);
                    return alert("Student ID is required.");
                }
                body.id = authForm.id.trim();
                endpoint = '/api/auth/reset-password';
                body.otp = authForm.otp.trim();
                body.newPassword = authForm.newPassword.trim();
            }

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (data.success) {
                // 🔐 Admin 2FA triggered for a new / untrusted device
                if (data.requireOtp) {
                    setAuthMode('admin_otp');
                    setAdminOtpEmail(data.email || 'Admin Email');
                    if (data.challengeToken) {
                        setAdminChallengeToken(data.challengeToken);
                    }
                    setAuthForm(prev => ({ ...prev, otp: "" }));
                    return;
                }

                if (authMode === 'login' || authMode === 'register' || authMode === 'admin_otp') {
                    const enrichedUser = syncProfileStats(data.user, true);
                    setCurrentUser(enrichedUser);
                    try {
                        localStorage.setItem('statnotes_user', JSON.stringify(enrichedUser));
                    } catch {}
                    recordTrafficSession(enrichedUser);
                    setAutoLoginStatus('idle');
                    setShowAdminModal(false);
                    setAuthForm({ id: "", email: "", password: "", otp: "", newPassword: "" });
                    setAuthMode('login');
                    setAdminOtpEmail("");
                } else if (authMode === 'forgot_password') {
                    alert("OTP Sent! PLEASE CHECK YOUR SPAM/JUNK FOLDER if you don't see it in your inbox.");
                    setAuthMode('reset_password');
                } else if (authMode === 'reset_password') {
                    alert(data.message || "Password reset successful! Please login.");
                    setAuthMode('login');
                }
            } else {
                alert("AUTH ERROR: " + (data.error || "Request Failed"));
            }
        } catch (error) {
            console.error("Auth Error:", error);
            alert("SYSTEM ERROR: CONNECTION FAILED");
        } finally {
            setIsAuthLoading(false);
        }
    }

    async function handleResendAdminOtp() {
        if (resendCooldown > 0) return;
        setIsAuthLoading(true);
        try {
            const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'admin_resend_otp' })
            });
            const data = await response.json();
            if (data.success) {
                if (data.challengeToken) {
                    setAdminChallengeToken(data.challengeToken);
                }
                alert(data.message || "New verification code dispatched!");
                setResendCooldown(60);
                const timer = setInterval(() => {
                    setResendCooldown(prev => {
                        if (prev <= 1) {
                            clearInterval(timer);
                            return 0;
                        }
                        return prev - 1;
                    });
                }, 1000);
            } else {
                alert("Failed to resend code: " + (data.error || "Please try again later."));
            }
        } catch {
            alert("Connection error while requesting new code.");
        } finally {
            setIsAuthLoading(false);
        }
    }

    async function handleLogout() {
        if (confirm("Terminate Session?")) {
            await fetch('/api/auth/logout', { method: 'POST' });
            try {
                localStorage.removeItem('statnotes_user');
            } catch {}
            setCurrentUser(null);
            setSelectedFile(null);
            setShowCheatSheetModal(false);
            setShowQuizModal(false);
            setAutoLoginStatus('idle');
        }
    }

    async function handleCreateFolder() {
        if (!newFolderCode) return alert("Enter a Course Code");
        try {
            const res = await fetch('/api/folders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: newFolderCode,
                    year: targetYear,
                    semester: targetSemester
                })
            });
            const data = await res.json();
            if (!data.success) {
                alert("Error: " + (data.error || "Failed to create folder"));
            } else {
                setShowAddFolderModal(false);
                setNewFolderCode("");
                fetchData();
            }
        } catch (err) {
            console.error("Folder creation error:", err);
            alert("Network error creating folder.");
        }
    }

    // --- 📂 FILE UPLOAD & DRIVE HELPER ---
    async function callDriveService(payload: any) {
        try {
            const proxyRes = await fetch('/api/drive', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const text = await proxyRes.text();
            if (text) {
                try {
                    const data = JSON.parse(text);
                    if (data && (data.success !== undefined || data.uploadUrl || data.fileId)) {
                        if (!proxyRes.ok || data.success === false) {
                            throw new Error(data.error || `Storage service returned HTTP ${proxyRes.status}.`);
                        }
                        return data;
                    }
                } catch {
                    if (!proxyRes.ok) {
                        throw new Error(`Storage service returned HTTP ${proxyRes.status}.`);
                    }
                }
            }
        } catch (err) {
            console.error("Storage service error:", err);
            if (err instanceof Error && err.message !== "Unable to communicate with the storage service.") {
                throw err;
            }
        }

        throw new Error("Unable to communicate with the storage service.");
    }

    async function uploadPayloadToDrive(file: File, uploadUrl: string, uploadCredential: string | undefined, onProgress: (pct: number) => void): Promise<any> {
        // Chunk size: 4MB (must be multiple of 256 KiB; 16 * 256KB = 4194304 bytes)
        // Faster throughput with fewer round trips, staying well within serverless payload limits
        const CHUNK_SIZE = 4 * 1024 * 1024;
        const totalSize = file.size;

        if (totalSize <= CHUNK_SIZE) {
            return new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", "/api/drive", true);
                xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
                xhr.setRequestHeader("x-upload-url", uploadUrl);
                if (uploadCredential) xhr.setRequestHeader("x-upload-credential", uploadCredential);
                xhr.setRequestHeader("Content-Range", `bytes 0-${totalSize - 1}/${totalSize}`);

                xhr.upload.onprogress = (e) => {
                    if (e.lengthComputable) {
                        onProgress((e.loaded / e.total) * 100);
                    }
                };

                xhr.onload = () => {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            resolve(JSON.parse(xhr.responseText));
                        } catch {
                            resolve({ raw: xhr.responseText });
                        }
                    } else {
                        let detail = xhr.responseText;
                        try { detail = JSON.parse(xhr.responseText)?.error || detail; } catch {}
                        reject(new Error(`Upload failed (${xhr.status}): ${detail || xhr.statusText || 'Server error'}`));
                    }
                };
                xhr.onerror = () => reject(new Error("Network connection error during upload."));
                xhr.send(file);
            });
        }

        // Upload in 4MB chunks for larger files
        let start = 0;
        let lastResult: any = null;

        while (start < totalSize) {
            const end = Math.min(start + CHUNK_SIZE, totalSize);
            const chunk = file.slice(start, end);
            const isLastChunk = end === totalSize;

            lastResult = await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", "/api/drive", true);
                xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
                xhr.setRequestHeader("x-upload-url", uploadUrl);
                if (uploadCredential) xhr.setRequestHeader("x-upload-credential", uploadCredential);
                xhr.setRequestHeader("Content-Range", `bytes ${start}-${end - 1}/${totalSize}`);

                xhr.upload.onprogress = (e) => {
                    if (e.lengthComputable) {
                        const currentLoaded = start + e.loaded;
                        onProgress((currentLoaded / totalSize) * 100);
                    }
                };

                xhr.onload = () => {
                    if (xhr.status === 308 || (xhr.status >= 200 && xhr.status < 300)) {
                        if (isLastChunk && xhr.status >= 200 && xhr.status < 300) {
                            try {
                                resolve(JSON.parse(xhr.responseText));
                            } catch {
                                resolve({ raw: xhr.responseText });
                            }
                        } else {
                            resolve(null);
                        }
                    } else {
                        let detail = xhr.responseText;
                        try { detail = JSON.parse(xhr.responseText)?.error || detail; } catch {}
                        reject(new Error(`Chunk upload failed (${xhr.status}): ${detail || xhr.statusText || 'Server error'}`));
                    }
                };
                xhr.onerror = () => reject(new Error("Network connection error during chunk upload."));
                xhr.send(chunk);
            });

            start = end;
        }

        return lastResult;
    }

    async function handleAddFile() {
        if (!newFileTitle || !targetFolderCode) return alert("Fill all fields");
        if (!currentUser) return alert("You must be logged in!");

        const selectedFolder = folders.find(f => (f.code || '').trim().toLowerCase() === targetFolderCode.trim().toLowerCase());
        if (!selectedFolder) return alert("Invalid Folder Selected");

        const finalYear = selectedFolder.year;
        const finalSemester = selectedFolder.semester;

        let finalUrl = "";
        let newlyUploadedFileId: string | null = null;
        setIsUploading(true);
        setUploadProgress(0);

        try {
            if (inputType === "file") {
                if (!uploadFile) return alert("Select a file");

                setUploadProgress(5);

                const initData = await callDriveService({
                    action: "get_upload_url",
                    filename: uploadFile.name,
                    mimeType: uploadFile.type
                });
                if (!initData || !initData.success || !initData.uploadUrl) {
                    throw new Error(initData?.error || "Failed to initialize upload session.");
                }

                const uploadUrl = initData.uploadUrl;

                const uploadResult: any = await uploadPayloadToDrive(uploadFile, uploadUrl, initData.uploadCredential, (pct) => {
                    setUploadProgress(5 + (pct * 0.85));
                });

                setUploadProgress(92);

                const uploadedFileId = uploadResult?.id;
                newlyUploadedFileId = uploadedFileId || null;

                try {
                    const finalizeData = await callDriveService({
                        action: "make_public",
                        filename: uploadFile.name,
                        fileId: uploadedFileId
                    });

                    if (finalizeData?.fileId) {
                        finalUrl = "https://drive.google.com/file/d/" + finalizeData.fileId + "/preview";
                        newlyUploadedFileId = finalizeData.fileId;
                    } else if (finalizeData?.url) {
                        finalUrl = finalizeData.url;
                    }
                } catch (finErr) {
                    console.warn("Make public verification warning:", finErr);
                }

                // If finalize didn't yield a URL but we got file id from resumable upload XHR response:
                if (!finalUrl && uploadedFileId) {
                    finalUrl = "https://drive.google.com/file/d/" + uploadedFileId + "/preview";
                }

                if (!finalUrl) {
                    throw new Error("File uploaded, but could not determine Google Drive view link.");
                }

            } else {
                if (!driveLink) return alert("Enter a link");
                let cleanLink = driveLink;
                if (cleanLink.includes("drive.google.com") && !cleanLink.includes("/preview")) {
                    cleanLink = cleanLink.replace(/\/view.*|\/edit.*/, '/preview');
                }
                finalUrl = cleanLink;
            }

            setUploadProgress(98);

            const courseRes = await fetch('/api/courses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newFileTitle,
                    course_code: targetFolderCode,
                    category: targetCategory,
                    year: finalYear,
                    semester: finalSemester,
                    pdf_url: finalUrl
                })
            });

            const courseData = await courseRes.json();
            if (!courseData.success) {
                // 🛑 AUTOMATIC ROLLBACK: If database integration fails, remove file from Google Drive
                if (newlyUploadedFileId) {
                    console.warn("Database integration failed. Removing orphaned file from Google Drive:", newlyUploadedFileId);
                    try {
                        await callDriveService({ action: "delete", fileId: newlyUploadedFileId });
                    } catch (cleanupErr) {
                        console.error("Failed to remove orphaned file:", cleanupErr);
                    }
                }
                alert("Upload Error: " + (courseData.error || "Failed to save material in database. File was automatically removed from storage."));
            } else {
                setShowAddFileModal(false);
                setNewFileTitle("");
                setUploadFile(null);
                setDriveLink("");
                fetchData();

                // 🤖 Trigger automated AI pre-generation (Cheat Sheet, Quiz & Flashcards)
                if (courseData.course?.id) {
                    const uploadedTitle = courseData.course.title || newFileTitle;
                    setAiNotice(`✨ Generating AI Cheat Sheet, Quiz & Flashcards for "${uploadedTitle}"...`);

                    fetch('/api/ai/pregenerate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            courseId: courseData.course.id,
                            title: uploadedTitle,
                            courseCode: courseData.course.course_code || targetFolderCode,
                            pdfUrl: finalUrl
                        })
                    })
                    .then(async (res) => {
                        const contentType = res.headers.get("content-type") || "";
                        if (contentType.includes("application/json")) {
                            return res.json();
                        }
                        return { success: false };
                    })
                    .then(pregenData => {
                        if (pregenData.success) {
                            setAiNotice(`✅ AI Study Suite ready for "${uploadedTitle}"!`);
                            fetchData(); // Refresh file cache in UI
                            setTimeout(() => setAiNotice(null), 5000);
                        } else {
                            setTimeout(() => setAiNotice(null), 3000);
                        }
                    })
                    .catch(pregenErr => {
                        console.warn("Background AI pregeneration notice:", pregenErr);
                        setTimeout(() => setAiNotice(null), 3000);
                    });
                }
            }
        } catch (error: any) {
            // 🛑 AUTOMATIC ROLLBACK ON EXCEPTION: Clean up file if uploaded to Drive before error occurred
            if (newlyUploadedFileId) {
                console.warn("Upload exception. Cleaning up orphaned Google Drive file:", newlyUploadedFileId);
                try {
                    await callDriveService({ action: "delete", fileId: newlyUploadedFileId });
                } catch (cleanupErr) {
                    console.error("Failed to clean up file after error:", cleanupErr);
                }
            }
            alert("Error: " + (error.message || error));
            console.error(error);
        }

        setUploadProgress(100);
        setTimeout(() => {
            setIsUploading(false);
            setUploadProgress(0);
        }, 500);
    }

    async function handleDeleteFile(file: any) {
        if (!allowFileDeletion) {
            return alert("PROTECTION LOCK ACTIVE: File deletion is currently disabled. Please enable 'File Deletion' in the Super Admin panel to delete files.");
        }

        if (!confirm("Confirm Deletion? This action is irreversible.")) return;

        if (currentUser?.role !== 'admin' && file.uploader !== currentUser?.name) {
            return alert("ACCESS DENIED: Insufficient Permissions.");
        }

        const fileId = getFileIdFromUrl(file.pdf_url);
        if (fileId) {
            try {
                await callDriveService({ action: "delete", fileId: fileId });
            } catch (err) {
                console.error("Drive Deletion Error:", err);
            }
        }

        try {
            const res = await fetch(`/api/courses?id=${file.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (!data.success) {
                alert("Error: " + (data.error || "Failed to delete file"));
            } else {
                fetchData();
                if (selectedFile?.id === file.id) handleGoHome();
            }
        } catch (err) {
            console.error("Delete error:", err);
            alert("Failed to delete file. Check your connection.");
        }
    }

    const openEditFileModal = (file: any) => {
        if (currentUser?.role !== 'admin') return;
        if (!allowFileEditing) {
            return alert("EDIT LOCK ACTIVE: Edit mode is currently disabled. Please turn ON 'Edit Mode' in the Admin panel to edit or replace files.");
        }
        setEditingFile(file);
        setEditTitle(file.title || "");
        setEditFolderCode((file.course_code || "").trim());
        setEditCategory((file.category || "Course Materials").trim());
        setEditReplaceMode("none");
        setEditUploadFile(null);
        setEditDriveLink("");
        setEditUploadProgress(0);
    };

    async function handleEditFile() {
        if (currentUser?.role !== 'admin' || !editingFile) return;
        if (!editTitle.trim() || !editFolderCode) {
            return alert("Title and target directory are required.");
        }

        const selectedFolder = folders.find(
            f => (f.code || '').trim().toLowerCase() === editFolderCode.trim().toLowerCase()
        );
        const finalYear = selectedFolder?.year || editingFile.year || "Year 1";
        const finalSemester = selectedFolder?.semester || editingFile.semester || "Semester 1";

        let newPdfUrl = "";
        let newlyUploadedFileId: string | null = null;

        setIsEditingSubmit(true);
        setEditUploadProgress(0);

        try {
            if (editReplaceMode === "file") {
                if (!editUploadFile) {
                    setIsEditingSubmit(false);
                    return alert("Select a replacement file to upload.");
                }

                setEditUploadProgress(5);

                const initData = await callDriveService({
                    action: "get_upload_url",
                    filename: editUploadFile.name,
                    mimeType: editUploadFile.type
                });
                if (!initData || !initData.success || !initData.uploadUrl) {
                    throw new Error(initData?.error || "Failed to initialize upload session.");
                }

                const uploadResult: any = await uploadPayloadToDrive(
                    editUploadFile,
                    initData.uploadUrl,
                    initData.uploadCredential,
                    (pct) => setEditUploadProgress(5 + (pct * 0.85))
                );

                setEditUploadProgress(92);

                const uploadedFileId = uploadResult?.id;
                newlyUploadedFileId = uploadedFileId || null;

                try {
                    const finalizeData = await callDriveService({
                        action: "make_public",
                        filename: editUploadFile.name,
                        fileId: uploadedFileId
                    });

                    if (finalizeData?.fileId) {
                        newPdfUrl = "https://drive.google.com/file/d/" + finalizeData.fileId + "/preview";
                        newlyUploadedFileId = finalizeData.fileId;
                    } else if (finalizeData?.url) {
                        newPdfUrl = finalizeData.url;
                    }
                } catch (finErr) {
                    console.warn("Make public verification warning:", finErr);
                }

                if (!newPdfUrl && uploadedFileId) {
                    newPdfUrl = "https://drive.google.com/file/d/" + uploadedFileId + "/preview";
                }

                if (!newPdfUrl) {
                    throw new Error("Replacement file uploaded, but could not determine Google Drive view link.");
                }
            } else if (editReplaceMode === "link") {
                if (!editDriveLink.trim()) {
                    setIsEditingSubmit(false);
                    return alert("Enter a replacement link.");
                }
                let cleanLink = editDriveLink.trim();
                if (cleanLink.includes("drive.google.com") && !cleanLink.includes("/preview")) {
                    cleanLink = cleanLink.replace(/\/view.*|\/edit.*/, '/preview');
                }
                newPdfUrl = cleanLink;
            }

            setEditUploadProgress(96);

            const payload: Record<string, any> = {
                id: editingFile.id,
                title: editTitle.trim(),
                course_code: editFolderCode,
                category: editCategory,
                year: finalYear,
                semester: finalSemester
            };

            if (newPdfUrl) {
                payload.pdf_url = newPdfUrl;
                payload.replaceDriveFile = true;
            }

            const res = await fetch('/api/courses', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data?.error || "Failed to update file.");
            }

            const updatedId = editingFile.id;
            const updatedCourse = data.course;
            setEditingFile(null);
            setEditUploadFile(null);
            setEditDriveLink("");
            setEditReplaceMode("none");
            fetchData();

            if (selectedFile?.id === updatedId && updatedCourse) {
                setSelectedFile({
                    ...updatedCourse,
                    course_code: (updatedCourse.course_code || '').trim(),
                    category: (updatedCourse.category || '').trim()
                });
                if (data.pdfReplaced) {
                    setUseDriveFallback(false);
                    setIframeLoading(true);
                }
            }

            if (data.warning) {
                setAiNotice(`⚠️ ${data.warning}`);
            } else if (data.pdfReplaced) {
                setAiNotice(
                    data.oldDriveFileDeleted
                        ? `✅ File & Google Drive version replaced for "${updatedCourse?.title || editTitle}".`
                        : `✅ File updated for "${updatedCourse?.title || editTitle}".`
                );
            } else {
                setAiNotice(`✅ Updated "${updatedCourse?.title || editTitle}".`);
            }
            setTimeout(() => setAiNotice(null), 5000);
        } catch (error: any) {
            if (newlyUploadedFileId) {
                console.warn("Edit exception. Cleaning up newly uploaded Google Drive file:", newlyUploadedFileId);
                try {
                    await callDriveService({ action: "delete", fileId: newlyUploadedFileId });
                } catch (cleanupErr) {
                    console.error("Failed to clean up replacement file after error:", cleanupErr);
                }
            }
            alert("Update Error: " + (error?.message || error));
        } finally {
            setEditUploadProgress(100);
            setTimeout(() => {
                setIsEditingSubmit(false);
                setEditUploadProgress(0);
            }, 300);
        }
    }

    const toggleState = (setter: any, val: string) => {
        setter((prev: string[]) => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]);
    };

    const isGuestPreviewFile = (file: any) => files
        .slice(0, GUEST_PREVIEW_FILE_LIMIT)
        .some(previewFile => previewFile.id === file.id);

    const handleSelectFile = (file: any) => {
        if (!currentUser && !isGuestPreviewFile(file)) {
            openLoginModal('login');
            return;
        }
        setShowCheatSheetModal(false);
        setShowQuizModal(false);
        setUseDriveFallback(false);
        setIframeLoading(true);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('file', file.id);
            window.history.pushState({ fileViewer: true, fileId: file.id }, '', url.toString());

            // Track recent files
            setRecentFileIds(prev => {
                const next = [file.id, ...prev.filter(id => id !== file.id)].slice(0, 8);
                try {
                    localStorage.setItem('statnotes_recent_files', JSON.stringify(next));
                } catch {
                    // ignore localStorage errors
                }
                return next;
            });
        }
        setSelectedFile(file);
        setIsMobileMenuOpen(false);
    };

    const handleGoHome = () => {
        setSelectedFile(null);
        setIsAiOpen(false);
        setIsHeaderMenuOpen(false);
        setShowCheatSheetModal(false);
        setShowQuizModal(false);
        setSearchTerm("");
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('file');
            window.history.pushState(null, '', url.pathname + (url.search ? url.search : ''));
        }
    };

    // 🔗 URL Deep Linking Effect: Auto-open file from ?file=id query parameter
    useEffect(() => {
        // Wait until auto-login check completes so we don't prematurely open login modal on refresh!
        if (autoLoginStatus === 'processing') return;

        if (files.length > 0 && typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const fileParam = params.get('file');
            if (fileParam && (!selectedFile || selectedFile.id !== fileParam)) {
                // 🔒 Stop Guest Read: prompt login if deep link opened as guest and auto-login has completed
                if (!currentUser) {
                    openLoginModal('login');
                    return;
                }
                setShowCheatSheetModal(false);
                setShowQuizModal(false);
                const match = files.find(f => f.id === fileParam);
                if (match) {
                    setUseDriveFallback(false);
                    setSelectedFile(match);
                    if (match.year && !expandedYears.includes(match.year)) {
                        setExpandedYears(prev => [...prev, match.year]);
                    }
                    if (match.semester && !expandedSemesters.includes(match.semester)) {
                        setExpandedSemesters(prev => [...prev, match.semester]);
                    }
                    if (match.course_code && !expandedCourses.includes(match.course_code)) {
                        setExpandedCourses(prev => [...prev, match.course_code]);
                    }
                }
            }
        }
    }, [files, currentUser, autoLoginStatus, selectedFile, expandedYears, expandedSemesters, expandedCourses]);

    const structure = ["Year 1", "Year 2", "Year 3", "Year 4"].map(year => ({
        year,
        semesters: ["Semester 1", "Semester 2"].map(sem => ({
            sem,
            folders: folders.filter(f => f.year === year && f.semester === sem)
        }))
    }));

    const CATEGORIES = ["Course Materials", "Hand Notes", "Previous Year Question Solve", "Assignments"];

    const recentFilesList = useMemo(() => {
        return recentFileIds.map(id => files.find(f => f.id === id)).filter(Boolean);
    }, [recentFileIds, files]);

    const dashboardFiles = useMemo(() => {
        return files.filter(f => {
            const matchesSearch = f.title.toLowerCase().includes(searchTerm) || (f.course_code && f.course_code.toLowerCase().includes(searchTerm));
            if (!matchesSearch) return false;
            if (libraryFilter === 'bookmarks') return bookmarks.includes(f.id);
            if (libraryFilter === 'recent') return recentFileIds.includes(f.id);
            return true;
        });
    }, [files, searchTerm, libraryFilter, bookmarks, recentFileIds]);

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="flex h-[100dvh] bg-[#efeae0] dark:bg-[#050505] text-zinc-950 dark:text-zinc-50 font-sans overflow-hidden relative transition-colors duration-300">
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 dark:bg-black/80 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
                )}
            </AnimatePresence>

            {/* ✨ ARCHITECTURAL FROSTED GLASS SIDEBAR ✨ */}
            <aside className={`fixed md:relative inset-y-0 left-0 w-80 glass-surface border-r border-[#b8860b]/40 dark:border-white/20 flex flex-col z-50 transform transition-transform duration-300 ease-out will-change-transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} shadow-xl md:shadow-[4px_0_24px_-12px_rgba(138,101,24,0.16)] dark:md:shadow-[4px_0_28px_-12px_rgba(0,0,0,0.8)]`}>
                <div className="p-5 border-b border-[#b8860b]/35 dark:border-white/20 flex flex-col gap-4 bg-transparent relative overflow-hidden">
                    <div className="flex justify-between items-center gap-2">
                        <div className="cursor-pointer group" onClick={handleGoHome}>
                            <BrandLogo />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={toggleTheme}
                                title={theme === 'dark' ? "Switch to White Mode" : "Switch to Black Mode"}
                                aria-label="Toggle color theme"
                                className="p-2 rounded-xl bg-white/90 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-300 border border-[#b8860b]/45 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 transition-all active:scale-95 cursor-pointer shadow-xs"
                            >
                                {themeMounted && theme === 'dark' ? <Sun size={15} /> : <Moon size={15} className="text-[#8a6518] dark:text-zinc-300" />}
                            </button>
                            <button className="md:hidden p-1.5 text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white" onClick={() => setIsMobileMenuOpen(false)}><X size={20} /></button>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button onClick={handleGoHome} className="p-2.5 bg-white/90 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 rounded-xl text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition border border-[#b8860b]/45 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 shadow-xs">
                            <HomeIcon size={16} />
                        </button>

                        <div className="relative group flex-1">
                            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-[#8a6518] dark:group-focus-within:text-white transition-colors z-10" />
                            <input className="relative z-10 w-full bg-white/90 dark:bg-white/5 text-xs text-zinc-950 dark:text-zinc-100 pl-9 pr-8 py-2.5 rounded-xl outline-none border border-[#b8860b]/45 dark:border-white/22 focus:border-[#8a6518] dark:focus:border-white/50 focus:bg-white dark:focus:bg-white/10 transition-all placeholder-zinc-400 dark:placeholder-zinc-500 font-sans tracking-wide shadow-xs" placeholder="Search resources..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value.toLowerCase())} />
                            {searchTerm && (
                                <button
                                    onClick={() => setSearchTerm("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors z-20 p-0.5"
                                    title="Clear search"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                    </div>

                    {currentUser && (
                        <motion.div 
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            onClick={handleOpenUserProfile}
                            title="View Account Activity"
                            className="flex items-center gap-3.5 glass-card border border-[#b8860b]/45 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 p-2.5 rounded-2xl relative overflow-hidden group cursor-pointer transition-colors"
                        >
                            {/* Avatar */}
                            <div className="relative w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/45 dark:border-transparent shrink-0 shadow-sm">
                                <span>{currentUser.name.charAt(0)}</span>
                            </div>
                            
                            {/* Info */}
                            <div className="flex-1 overflow-hidden relative z-10">
                                <p className="text-[9px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    {currentUser.role === 'admin' ? 'Super Admin' : 'Student'}
                                </p>
                                <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate tracking-wide mt-0.5">{currentUser.name}</p>
                            </div>

                            <ChevronRight size={14} className="text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                        </motion.div>
                    )}
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar pb-20">
                    {!currentUser && (
                        <div className="p-3 mb-3 rounded-2xl glass-card border border-[#b8860b]/45 dark:border-white/22 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-[#b8860b] dark:bg-white animate-pulse shrink-0" />
                                <div className="leading-tight">
                                    <p className="text-[11px] font-mono font-semibold text-zinc-950 dark:text-white">Catalog Preview</p>
                                    <p className="text-[9px] text-zinc-500 dark:text-zinc-400">5 demo documents available</p>
                                    <p className="text-[9px] text-zinc-700 dark:text-zinc-300">Login to view all files</p>
                                </div>
                            </div>
                            <button
                                onClick={() => openLoginModal('login')}
                                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:opacity-90 text-[10px] font-mono uppercase font-semibold transition-all shrink-0"
                            >
                                Sign In
                            </button>
                        </div>
                    )}
                    {structure.map((yData) => (
                        <div key={yData.year}>
                            <button onClick={() => toggleState(setExpandedYears, yData.year)} className="w-full flex items-center gap-2.5 p-2 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-lg text-sm font-semibold transition-colors group">
                                {expandedYears.includes(yData.year) ? <ChevronDown size={14} className="text-zinc-950 dark:text-white" /> : <ChevronRight size={14} className="text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white" />}
                                <Folder size={14} className="text-zinc-700 dark:text-zinc-300 transition-colors" />
                                <span className="text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-950 dark:group-hover:text-white font-mono uppercase tracking-wider text-xs">{yData.year}</span>
                            </button>

                            <AnimatePresence>
                                {expandedYears.includes(yData.year) && (
                                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden ml-3 pl-3 border-l border-[#b8860b]/35 dark:border-white/20">
                                        {yData.semesters.map((sData) => (
                                            <div key={sData.sem}>
                                                <button onClick={() => toggleState(setExpandedSemesters, `${yData.year}-${sData.sem}`)} className="w-full flex items-center gap-2 p-2 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-lg text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white mt-1 font-mono uppercase">
                                                    {expandedSemesters.includes(`${yData.year}-${sData.sem}`) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                                    {sData.sem}
                                                </button>

                                                {expandedSemesters.includes(`${yData.year}-${sData.sem}`) && (
                                                    <div className="ml-4 mt-1 space-y-1">
                                                        {sData.folders.length === 0 && <div className="text-[10px] text-zinc-400 dark:text-zinc-600 pl-2 font-mono">NO_DATA_FOUND</div>}
                                                        {sData.folders.map(folder => {
                                                            const fCode = (folder.code || '').trim().toLowerCase();
                                                            const hasCourseMatch = searchTerm.length > 0 && files.some(f => (f.course_code || '').trim().toLowerCase() === fCode && f.title.toLowerCase().includes(searchTerm));
                                                            const hasNewInCourse = files.some(f => (f.course_code || '').trim().toLowerCase() === fCode && isNewUpload(f.created_at));
                                                            return (
                                                            <div key={folder.id}>
                                                                <button onClick={() => toggleState(setExpandedCourses, folder.code)} className="w-full flex items-center gap-2 p-2 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-lg text-xs text-zinc-700 dark:text-zinc-300 border border-transparent transition-colors group">
                                                                    {expandedCourses.includes(folder.code) ? <ChevronDown size={12} className="text-zinc-950 dark:text-white" /> : <ChevronRight size={12} className="text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white" />}
                                                                    <span className={`font-semibold tracking-wide transition-colors ${hasCourseMatch ? 'text-zinc-950 dark:text-white underline underline-offset-4' : 'text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-950 dark:group-hover:text-white'}`}>{folder.code}</span>
                                                                    {hasCourseMatch ? (
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 dark:bg-white ml-auto" title="Contains matching files" />
                                                                    ) : hasNewInCourse ? (
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 dark:bg-white animate-pulse ml-auto" title="Contains newly uploaded files" />
                                                                    ) : null}
                                                                </button>

                                                                {expandedCourses.includes(folder.code) && (
                                                                    <div className="ml-3 pl-2 border-l border-[#b8860b]/35 dark:border-white/20 mt-1 space-y-1">
                                                                        {CATEGORIES.map(cat => {
                                                                            const catLower = cat.trim().toLowerCase();
                                                                            const catFiles = files.filter(f => (f.course_code || '').trim().toLowerCase() === fCode && (f.category || '').trim().toLowerCase() === catLower && f.title.toLowerCase().includes(searchTerm));
                                                                            const catKey = `${folder.code}-${cat}`;
                                                                            const hasNewInCat = catFiles.some(f => isNewUpload(f.created_at));
                                                                            return (
                                                                                <div key={cat}>
                                                                                    <button onClick={() => toggleState(setExpandedCategories, catKey)} className={`w-full flex items-center gap-2 p-1.5 hover:bg-zinc-100 dark:hover:bg-white/5 rounded text-[10px] uppercase font-mono tracking-wider transition-colors ${expandedCategories.includes(catKey) ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'}`}>
                                                                                        {expandedCategories.includes(catKey) ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                                                                                        {cat}
                                                                                        <div className="ml-auto flex items-center gap-1.5">
                                                                                            {hasNewInCat && (
                                                                                                <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 dark:bg-white animate-pulse" title="New file uploaded recently" />
                                                                                            )}
                                                                                            <span className={`text-[9px] px-1.5 rounded border transition-colors ${searchTerm && catFiles.length > 0 ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white font-bold' : 'bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10'}`}>{catFiles.length}</span>
                                                                                        </div>
                                                                                    </button>
                                                                                    {expandedCategories.includes(catKey) && (
                                                                                        <div className="ml-4 space-y-1 mt-1">
                                                                                            {catFiles.length === 0 && <div className="text-[9px] text-zinc-400 dark:text-zinc-600 italic px-2 font-mono">// EMPTY</div>}
                                                                                            {catFiles.map(file => {
                                                                                                const isNew = isNewUpload(file.created_at);
                                                                                                return (
                                                                                                <div key={file.id} className="relative group">
                                                                                                    <button onClick={() => handleSelectFile(file)} className={`w-full text-left flex items-center gap-2 p-2 rounded-lg text-[11px] border transition-colors ${selectedFile?.id === file.id ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-sm font-medium' : (searchTerm && file.title.toLowerCase().includes(searchTerm) ? 'bg-zinc-100 dark:bg-white/10 text-zinc-950 dark:text-white border-zinc-300 dark:border-white/20 font-medium' : isNew ? 'bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10' : 'hover:bg-zinc-100 dark:hover:bg-white/5 text-zinc-600 dark:text-zinc-400 border-transparent bg-transparent hover:text-zinc-950 dark:hover:text-zinc-100')}`}>
                                                                                                        <FileText size={12} className="shrink-0" />
                                                                                                        <span className="truncate flex-1"><HighlightText text={file.title} highlight={searchTerm} /></span>
                                                                                                        {!currentUser && (
                                                                                                            <span title="Login required to read" className="inline-flex items-center shrink-0">
                                                                                                                <Lock size={10} className="opacity-60" />
                                                                                                            </span>
                                                                                                        )}
                                                                                                        {isNew && (
                                                                                                            <span className="shrink-0 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 tracking-wider uppercase" title="Uploaded within the last 72 hours">
                                                                                                                NEW
                                                                                                            </span>
                                                                                                        )}
                                                                                                    </button>
                                                                                                    {currentUser?.role === 'admin' && allowFileEditing && (
                                                                                                        <button
                                                                                                            onClick={(e) => { e.stopPropagation(); openEditFileModal(file); }}
                                                                                                            title="Edit / Replace file"
                                                                                                            className={`absolute ${allowFileDeletion ? 'right-6' : 'right-1'} top-1.5 p-1 text-zinc-600 dark:text-zinc-300 opacity-0 group-hover:opacity-100 hover:bg-zinc-200 dark:hover:bg-white/15 rounded transition-all btn-smooth`}
                                                                                                        >
                                                                                                            <Pencil size={10} />
                                                                                                        </button>
                                                                                                    )}
                                                                                                    {currentUser && allowFileDeletion && (currentUser.role === 'admin' || file.uploader === currentUser.name) && (
                                                                                                        <button onClick={() => handleDeleteFile(file)} title="Delete file" className="absolute right-1 top-1.5 p-1 text-rose-600 dark:text-rose-400 opacity-0 group-hover:opacity-100 hover:bg-rose-500/15 rounded transition-all btn-smooth">
                                                                                                            <Trash2 size={10} />
                                                                                                        </button>
                                                                                                    )}
                                                                                                </div>
                                                                                            );})}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );})}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ))}
                </div>

                <div className="p-3.5 border-t border-[#b8860b]/35 dark:border-white/20 glass-surface flex items-center gap-2 relative">
                    {!currentUser ? (
                        <>
                            <button
                                onClick={() => openLoginModal('login')}
                                className="flex-1 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 rounded-xl flex items-center justify-center gap-2 py-2.5 text-xs font-semibold transition uppercase tracking-wider shadow-sm"
                            >
                                <Unlock size={14} /> Student Login
                            </button>
                            <button
                                onClick={() => setShowGpaModal(true)}
                                title="Semester GPA & CGPA Calculator"
                                className="p-2.5 rounded-xl transition text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                            >
                                <Calculator size={15} />
                            </button>
                            <button
                                onClick={() => setShowCoverGenerator(true)}
                                title="Cover Page Generator"
                                className="p-2.5 rounded-xl transition text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                            >
                                <FileText size={15} />
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={handleLogout}
                                title="Logout"
                                className="p-2 rounded-xl transition text-zinc-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                            >
                                <Lock size={15} />
                            </button>
                            {currentUser?.role === 'admin' && (
                                <button
                                    onClick={() => { setShowTrafficModal(true); fetchTrafficAnalytics(); }}
                                    title="Account Traffic, Analytics & Student Roster"
                                    className="p-2 rounded-xl transition text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                                >
                                    <BarChart2 size={15} />
                                </button>
                            )}
                            <button
                                onClick={() => setShowGpaModal(true)}
                                title="Semester GPA & CGPA Calculator"
                                className="p-2 rounded-xl transition text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                            >
                                <Calculator size={15} />
                            </button>
                            <button
                                onClick={() => setShowCoverGenerator(true)}
                                title="Cover Page Generator"
                                className="p-2 rounded-xl transition text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10 border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 bg-white dark:bg-white/5"
                            >
                                <FileText size={15} />
                            </button>
                            <div className="flex-1 flex gap-1.5">
                                <button onClick={() => setShowAddFolderModal(true)} className="flex-1 bg-white dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-900 dark:text-zinc-100 rounded-xl flex items-center justify-center gap-1 text-[10px] font-semibold border border-[#b8860b]/40 hover:border-[#8a6518]/75 dark:border-white/22 dark:hover:border-white/45 transition uppercase py-2"><FolderPlus size={13} /> Folder</button>
                                <button onClick={() => setShowAddFileModal(true)} className="flex-1 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 rounded-xl flex items-center justify-center gap-1 text-[10px] font-semibold transition uppercase py-2"><Plus size={13} /> File</button>
                            </div>
                        </>
                    )}
                </div>
            </aside>

            <div className="flex-1 flex flex-col relative bg-transparent w-full max-w-full overflow-hidden">
                {/* Mobile Header */}
                {!selectedFile && (
                    <div className="md:hidden h-14 border-b border-[#b8860b]/35 dark:border-white/20 flex items-center px-4 justify-between glass-surface shrink-0 z-20">
                        <div onClick={handleGoHome} className="cursor-pointer">
                            <BrandLogo compact size="sm" />
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={toggleTheme}
                                title={theme === 'dark' ? "Switch to White Mode" : "Switch to Black Mode"}
                                aria-label="Toggle color theme"
                                className="p-1.5 rounded-lg bg-white/90 dark:bg-white/5 border border-[#b8860b]/40 dark:border-white/22 text-zinc-700 dark:text-zinc-300"
                            >
                                {themeMounted && theme === 'dark' ? <Sun size={15} /> : <Moon size={15} className="text-[#8a6518] dark:text-zinc-300" />}
                            </button>
                            {currentUser?.role === 'admin' && (
                                <button 
                                    onClick={() => { setShowTrafficModal(true); fetchTrafficAnalytics(); }}
                                    className="px-2.5 py-1 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-[10px] font-semibold font-mono uppercase flex items-center gap-1"
                                >
                                    <BarChart2 size={12} /> Traffic
                                </button>
                            )}
                            <button onClick={() => setIsMobileMenuOpen(true)} className="text-zinc-950 dark:text-white p-1"><Menu size={22} /></button>
                        </div>
                    </div>
                )}

                {selectedFile && !currentUser && !isGuestPreviewFile(selectedFile) ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center m-4 glass-modal border border-[#c59b27]/25 dark:border-white/10 rounded-2xl">
                        <div className="w-16 h-16 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center mb-4 shadow-sm">
                            <Lock size={28} />
                        </div>
                        <h2 className="text-xl font-bold text-zinc-950 dark:text-white mb-2">Student Authentication Required</h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm font-mono mb-6 leading-relaxed">
                            This file is available to authenticated students only. Please sign in with your Student ID to read and view <span className="text-zinc-950 dark:text-white font-bold">{selectedFile.title}</span>.
                        </p>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => openLoginModal('login')}
                                className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 font-semibold uppercase text-xs tracking-wider transition-all shadow-sm"
                            >
                                Sign In to Read
                            </button>
                            <button
                                onClick={handleGoHome}
                                className="px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-200 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-300 dark:border-white/10 text-xs font-mono uppercase transition-all"
                            >
                                Back to Catalog
                            </button>
                        </div>
                    </div>
                ) : selectedFile ? (
                    <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-0 gap-0 md:gap-3 relative">
                        {/* PDF Viewer Area */}
                        <motion.div 
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -15 }}
                            transition={{ duration: 0.25, ease: "easeOut" }}
                            className="flex-1 bg-white dark:bg-[#09090B] overflow-hidden relative flex flex-col"
                        >
                            <div className="glass-surface border-b border-[#c59b27]/20 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between px-3 py-2 md:py-0 md:px-5 md:h-16 gap-1.5 md:gap-3 relative z-30 shrink-0">
                                <div className="flex items-center justify-between gap-2 w-full md:w-auto md:flex-1 md:min-w-0">
                                    <button
                                        onClick={handleGoHome}
                                        className="p-1.5 md:p-2 -ml-1 md:ml-0 text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/10 rounded-xl transition-all flex items-center gap-1.5 shrink-0 group border border-transparent hover:border-zinc-300 dark:hover:border-white/10"
                                        title="Back to Library"
                                        aria-label="Back to Library"
                                    >
                                        <ArrowLeft size={18} className="text-zinc-900 dark:text-white group-hover:-translate-x-0.5 transition-transform" />
                                        <span className="text-xs font-mono uppercase hidden sm:inline text-zinc-700 dark:text-zinc-300">Back</span>
                                    </button>
                                    <div className="hidden md:flex flex-col overflow-hidden flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 px-2.5 py-0.5 rounded-md whitespace-nowrap font-semibold tracking-wide">{selectedFile.category}</span>
                                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1 font-medium truncate"><User size={12} className="shrink-0" /> <span className="truncate">{selectedFile.uploader || "UNKNOWN_USER"}</span></span>
                                        </div>
                                        <span className="text-sm font-bold text-zinc-950 dark:text-white truncate mt-0.5 tracking-wide">{selectedFile.title}</span>
                                    </div>
                                    <div className="md:hidden flex-1 min-w-0">
                                        <span className="text-sm font-bold text-zinc-950 dark:text-white truncate block tracking-wide">{selectedFile.title}</span>
                                    </div>

                                    {/* Mobile Actions */}
                                    <div className="flex md:hidden items-center gap-1 shrink-0">
                                        <button
                                            onClick={() => toggleBookmark(selectedFile.id)}
                                            className={`p-2 rounded-xl border transition-all ${
                                                bookmarks.includes(selectedFile.id)
                                                    ? 'bg-zinc-950 border-zinc-950 text-white dark:bg-white dark:border-white dark:text-zinc-950'
                                                    : 'bg-white border-zinc-200 text-zinc-600 dark:bg-white/5 dark:border-white/10 dark:text-zinc-400'
                                            }`}
                                            title="Bookmark"
                                        >
                                            <Star size={16} className={bookmarks.includes(selectedFile.id) ? "fill-current" : ""} />
                                        </button>

                                        <button
                                            onClick={() => handleCopyShareLink(selectedFile.id, selectedFile.pdf_url)}
                                            className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-700 hover:text-zinc-950 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:text-white transition-all"
                                            title="Copy Drive Link"
                                        >
                                            {shareCopied ? <Check size={16} className="text-emerald-600 dark:text-emerald-400" /> : <Share2 size={16} />}
                                        </button>

                                        <a
                                            href={currentUser ? getDirectDownloadUrl(selectedFile.pdf_url) : '#'}
                                            download={currentUser ? selectedFile.title : undefined}
                                            target={currentUser ? "_blank" : undefined}
                                            rel="noopener noreferrer"
                                            onClick={(e) => {
                                                if (!currentUser) {
                                                    e.preventDefault();
                                                    openLoginModal('login');
                                                }
                                            }}
                                            className="p-2 text-white bg-zinc-950 hover:bg-zinc-800 border border-zinc-950 dark:text-zinc-950 dark:bg-white dark:hover:bg-zinc-200 dark:border-white rounded-xl transition-all shadow-sm flex items-center justify-center shrink-0"
                                            title="Direct Download"
                                            aria-label="Direct Download"
                                        >
                                            <Download size={16} />
                                        </a>

                                        {/* Mobile 3-Dot Menu */}
                                        <div className="relative flex items-center">
                                            <button onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)} className="p-2 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 rounded-lg border border-zinc-200 dark:border-white/10 transition-all">
                                                <MoreVertical size={20} />
                                            </button>

                                            {isHeaderMenuOpen && (
                                                <div className="fixed inset-0 z-40" onClick={() => setIsHeaderMenuOpen(false)} />
                                            )}

                                            <AnimatePresence>
                                                {isHeaderMenuOpen && (
                                                    <motion.div
                                                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                                        transition={{ duration: 0.15 }}
                                                        className="absolute right-0 top-full mt-2 w-56 bg-white/95 dark:bg-[#0D0D0F]/95 backdrop-blur-xl border border-zinc-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden"
                                                    >
                                                        <div className="p-1.5 flex flex-col gap-1">
                                                            <button
                                                                onClick={() => {
                                                                    setShowCheatSheetModal(true);
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full font-bold"
                                                            >
                                                                <BookOpen size={14} />
                                                                <span>Exam Cheat Sheet</span>
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    setShowQuizModal(true);
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full font-bold"
                                                            >
                                                                <Sparkles size={14} />
                                                                <span>Take Practice Quiz</span>
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    setShowFlashcardsModal(true);
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full font-bold"
                                                            >
                                                                <Layers size={14} />
                                                                <span>AI Flashcards</span>
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    setIsAiOpen(true);
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full font-bold"
                                                            >
                                                                <MessageSquare size={14} />
                                                                <span>AI Tutor Assistant</span>
                                                            </button>

                                                            <div className="h-[1px] bg-zinc-200 dark:bg-white/10 my-0.5"></div>

                                                            <a
                                                                href={currentUser ? getDirectDownloadUrl(selectedFile.pdf_url) : '#'}
                                                                download={currentUser ? selectedFile.title : undefined}
                                                                target={currentUser ? "_blank" : undefined}
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => {
                                                                    setIsHeaderMenuOpen(false);
                                                                    if (!currentUser) {
                                                                        e.preventDefault();
                                                                        openLoginModal('login');
                                                                    }
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full"
                                                            >
                                                                <Download size={14} />
                                                                <span>Direct Download</span>
                                                            </a>

                                                            <button
                                                                onClick={() => {
                                                                    setIsMobileMenuOpen(true);
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full"
                                                            >
                                                                <Menu size={14} />
                                                                <span>Browse Library</span>
                                                            </button>

                                                            <a
                                                                href={currentUser ? selectedFile.pdf_url : '#'}
                                                                target={currentUser ? "_blank" : undefined}
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => {
                                                                    setIsHeaderMenuOpen(false);
                                                                    if (!currentUser) {
                                                                        e.preventDefault();
                                                                        openLoginModal('login');
                                                                    }
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full"
                                                            >
                                                                <ExternalLink size={14} />
                                                                <span>External Link</span>
                                                            </a>

                                                            {currentUser?.role === 'admin' && allowFileEditing && (
                                                                <button
                                                                    onClick={() => {
                                                                        openEditFileModal(selectedFile);
                                                                        setIsHeaderMenuOpen(false);
                                                                    }}
                                                                    className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10 rounded-lg transition-colors text-left w-full font-bold"
                                                                >
                                                                    <Pencil size={14} />
                                                                    <span>Edit / Replace File</span>
                                                                </button>
                                                            )}

                                                            <div className="h-[1px] bg-zinc-200 dark:bg-white/10 my-1"></div>

                                                            <button
                                                                onClick={() => {
                                                                    handleGoHome();
                                                                    setIsHeaderMenuOpen(false);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs font-mono uppercase text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 rounded-lg transition-colors text-left w-full"
                                                            >
                                                                <ArrowLeft size={14} />
                                                                <span>Back to Library</span>
                                                            </button>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>
                                </div>

                                {/* Mobile Second Row: Category & Full Uploader Name */}
                                <div className="flex md:hidden items-center gap-2 pl-9 pr-1 min-w-0">
                                    <span className="text-[10px] bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 px-2 py-0.5 rounded-md font-semibold tracking-wide truncate max-w-[52%] shrink-0">
                                        {selectedFile.category}
                                    </span>
                                    <span className="text-[11px] text-zinc-600 dark:text-zinc-300 flex items-center gap-1 font-medium min-w-0 flex-1">
                                        <User size={11} className="shrink-0" />
                                        <span className="truncate">{selectedFile.uploader || "UNKNOWN_USER"}</span>
                                    </span>
                                </div>

                                {/* Desktop Actions: Sleek Icon Buttons with Smooth Hover Delay Reveal */}
                                <div className="hidden md:flex items-center gap-1.5 ml-auto shrink-0">
                                    <button
                                        onClick={() => toggleBookmark(selectedFile.id)}
                                        className={`group relative inline-flex items-center border p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95 ${
                                            bookmarks.includes(selectedFile.id)
                                                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                                                : 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-400 dark:hover:text-white'
                                        }`}
                                        title={bookmarks.includes(selectedFile.id) ? "Saved in Bookmarks" : "Bookmark Note"}
                                    >
                                        <Star size={16} className={`shrink-0 transition-transform duration-200 group-hover:scale-110 ${bookmarks.includes(selectedFile.id) ? "fill-current" : ""}`} />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            {bookmarks.includes(selectedFile.id) ? 'Saved' : 'Bookmark'}
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => handleCopyShareLink(selectedFile.id, selectedFile.pdf_url)}
                                        className="group relative inline-flex items-center border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 dark:hover:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title="Copy Drive Link"
                                    >
                                        {shareCopied ? (
                                            <Check size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        ) : (
                                            <Share2 size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        )}
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            {shareCopied ? 'Copied!' : 'Share'}
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => setShowCheatSheetModal(true)}
                                        className="group relative inline-flex items-center border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 dark:hover:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title="Exam Cheat Sheet"
                                    >
                                        <BookOpen size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            Cheat Sheet
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => setShowQuizModal(true)}
                                        className="group relative inline-flex items-center border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 dark:hover:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title="Take Practice Quiz"
                                    >
                                        <Sparkles size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            Quiz Me
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => setShowFlashcardsModal(true)}
                                        className="group relative inline-flex items-center border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 dark:hover:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title="Interactive AI Flashcards"
                                    >
                                        <Layers size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            Flashcards
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => setIsAiOpen(!isAiOpen)}
                                        className={`group relative inline-flex items-center border p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95 ${
                                            isAiOpen
                                                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                                                : 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 dark:hover:text-white'
                                        }`}
                                        title="Toggle AI Tutor"
                                    >
                                        <MessageSquare size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            AI Tutor
                                        </span>
                                    </button>

                                    <a
                                        href={currentUser ? getDirectDownloadUrl(selectedFile.pdf_url) : '#'}
                                        download={currentUser ? selectedFile.title : undefined}
                                        target={currentUser ? "_blank" : undefined}
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                            if (!currentUser) {
                                                e.preventDefault();
                                                openLoginModal('login');
                                            }
                                        }}
                                        className="group relative inline-flex items-center border border-zinc-950 bg-zinc-950 hover:bg-zinc-800 text-white dark:border-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title={currentUser ? "Download File" : "Login to Download"}
                                    >
                                        <Download size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            Download
                                        </span>
                                    </a>

                                    <a
                                        href={currentUser ? selectedFile.pdf_url : '#'}
                                        target={currentUser ? "_blank" : undefined}
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                            if (!currentUser) {
                                                e.preventDefault();
                                                openLoginModal('login');
                                            }
                                        }}
                                        className="group relative inline-flex items-center border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-300 dark:hover:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                        title={currentUser ? "Open in External Tab" : "Login to Open External Tab"}
                                    >
                                        <ExternalLink size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                            External
                                        </span>
                                    </a>

                                    {currentUser?.role === 'admin' && allowFileEditing && (
                                        <button
                                            onClick={() => openEditFileModal(selectedFile)}
                                            className="group relative inline-flex items-center border border-zinc-300 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white p-2.5 hover:px-3 rounded-xl transition-all duration-300 ease-out delay-0 group-hover:delay-150 shadow-sm active:scale-95"
                                            title="Edit / Replace File"
                                        >
                                            <Pencil size={16} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                            <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 group-hover:max-w-xs group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-300 ease-out delay-0 group-hover:delay-150 text-[11px] font-bold uppercase pointer-events-none">
                                                Edit
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="relative flex-1 w-full bg-white dark:bg-[#09090B] overflow-hidden flex flex-col">
                                {!useDriveFallback ? (
                                    <PdfCanvasViewer
                                        key={`${selectedFile.id}-${selectedFile.pdf_url}`}
                                        pdfUrl={selectedFile.pdf_url}
                                        title={selectedFile.title}
                                        onFallback={() => {
                                            setUseDriveFallback(true);
                                            setIframeLoading(true);
                                        }}
                                        onLoaded={() => setIframeLoading(false)}
                                    />
                                ) : (
                                    <>
                                        <AnimatePresence>
                                            {iframeLoading && (
                                                <motion.div 
                                                    initial={{ opacity: 1 }}
                                                    animate={{ opacity: 1 }}
                                                    exit={{ opacity: 0 }}
                                                    transition={{ duration: 0.35, ease: "easeOut" }}
                                                    className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/95 dark:bg-[#09090B]/95 backdrop-blur-md gap-5 select-none pointer-events-none"
                                                >
                                                    <div className="relative w-16 h-16 flex items-center justify-center">
                                                        <motion.div
                                                            animate={{ rotate: [0, 360] }}
                                                            transition={{
                                                                duration: 1.2,
                                                                repeat: Infinity,
                                                                ease: "linear"
                                                            }}
                                                            className="absolute inset-0 rounded-full border-2 border-zinc-200 border-t-zinc-950 dark:border-zinc-800 dark:border-t-white"
                                                        />

                                                        <motion.div
                                                            animate={{ rotate: [360, 0] }}
                                                            transition={{
                                                                duration: 1.8,
                                                                repeat: Infinity,
                                                                ease: "linear",
                                                                delay: 0.15
                                                            }}
                                                            className="absolute inset-1.5 rounded-full border border-dashed border-zinc-300 border-t-zinc-700 dark:border-zinc-700 dark:border-t-zinc-300"
                                                        />

                                                        <motion.div
                                                            animate={{ y: [-2, 2, -2] }}
                                                            transition={{
                                                                duration: 2,
                                                                repeat: Infinity,
                                                                ease: "easeInOut",
                                                                delay: 0.1
                                                            }}
                                                            className="relative z-10 flex items-center justify-center"
                                                        >
                                                            <FileText size={20} className="text-zinc-950 dark:text-white" />
                                                        </motion.div>
                                                    </div>

                                                    <div className="flex flex-col items-center gap-2 px-4 text-center">
                                                        <motion.p 
                                                            initial={{ opacity: 0, y: 6 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            transition={{ duration: 0.3, delay: 0.18 }}
                                                            className="text-xs font-mono font-bold tracking-widest uppercase text-zinc-950 dark:text-white"
                                                        >
                                                            INITIALIZING PREVIEW
                                                        </motion.p>
                                                        
                                                        <motion.p 
                                                            initial={{ opacity: 0, y: 6 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            transition={{ duration: 0.3, delay: 0.32 }}
                                                            className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono max-w-sm truncate"
                                                        >
                                                            {selectedFile.title}
                                                        </motion.p>

                                                        <motion.div 
                                                            initial={{ opacity: 0, scaleX: 0.8 }}
                                                            animate={{ opacity: 1, scaleX: 1 }}
                                                            transition={{ duration: 0.35, delay: 0.45 }}
                                                            className="w-32 h-1 bg-zinc-200 dark:bg-white/10 rounded-full overflow-hidden relative mt-1"
                                                        >
                                                            <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-zinc-950 dark:via-white to-transparent animate-shimmer" />
                                                        </motion.div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>

                                        <iframe
                                            key={`${selectedFile.id}-${selectedFile.pdf_url}`}
                                            src={getCleanPreviewUrl(selectedFile.pdf_url)}
                                            className="flex-1 border-0 bg-white dark:bg-[#09090B] -mx-3.5 w-[calc(100%+28px)] -mb-3.5 h-[calc(100%+14px)] dark:mx-0 dark:w-full dark:mb-0 dark:h-full"
                                            title="Preview"
                                            loading="eager"
                                            onLoad={() => setIframeLoading(false)}
                                        />
                                    </>
                                )}
                            </div>

                            <button onClick={() => setIsAiOpen(!isAiOpen)} className="absolute bottom-6 right-6 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 p-4 rounded-full shadow-lg hover:-translate-y-1 transition-all duration-300 z-10 flex items-center justify-center border border-zinc-800 dark:border-zinc-200 group">
                                {isAiOpen ? <ChevronRight size={22} /> : <MessageSquare size={22} />}
                            </button>
                        </motion.div>

                        {/* AI Tutor Panel */}
                        <AnimatePresence mode='popLayout'>
                            {isAiOpen && (
                                <motion.div initial={{ width: 0, opacity: 0, x: 50 }} animate={{ width: 350, opacity: 1, x: 0 }} exit={{ width: 0, opacity: 0, x: 50 }} transition={{ duration: 0.4, ease: "easeOut" }} className="fixed md:relative inset-y-0 right-0 z-30 w-full md:w-[350px] glass-modal border border-[#c59b27]/25 dark:border-white/10 flex flex-col md:rounded-2xl overflow-hidden shadow-2xl">
                                    <div className="gold-hairline h-[1.5px] w-full shrink-0" />
                                    <div className="p-4 border-b border-[#c59b27]/15 dark:border-white/10 bg-white/40 dark:bg-[#111114] flex flex-col gap-2 relative">
                                        <div className="flex justify-between items-center w-full">
                                            <div className="flex items-center gap-2">
                                                <Sparkles size={16} className="text-zinc-950 dark:text-white" />
                                                <span className="text-[14px] font-bold text-zinc-950 dark:text-white tracking-wide">Tutor AI</span>
                                            </div>
                                            <button onClick={() => setIsAiOpen(false)} className="text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition bg-white hover:bg-zinc-100 dark:bg-white/5 dark:hover:bg-white/10 p-1.5 rounded-lg border border-zinc-200 dark:border-white/10">
                                                <Minimize2 size={16} />
                                            </button>
                                        </div>

                                        {/* 🧠 Multi-Provider AI Model Selector */}
                                        <div className="flex items-center gap-1.5 bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-white/10 rounded-xl px-2.5 py-1">
                                            <span className="text-[10px] uppercase font-mono text-zinc-500 dark:text-zinc-400 shrink-0">Model:</span>
                                            <select
                                                value={selectedAiModel}
                                                onChange={(e) => setSelectedAiModel(e.target.value as any)}
                                                className="flex-1 bg-transparent text-[11px] font-mono text-zinc-950 dark:text-white outline-none cursor-pointer"
                                            >
                                                <option value="auto" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Auto (Gemini + Standby)</option>
                                                <option value="gemini" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Gemini 2.5 Flash</option>
                                                <option value="claude" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Claude 4.5 (OpenRouter)</option>
                                                <option value="llama" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Nemotron 3.5 (OpenRouter Free)</option>
                                            </select>
                                        </div>

                                        {/* 📄 Connected PDF Reading Indicator */}
                                        {selectedFile && (
                                            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-[10px] font-mono">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                                                <span className="truncate max-w-[210px]" title={selectedFile.title}>Reading PDF: {selectedFile.title}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-transparent flex flex-col" ref={chatScrollRef}>
                                        {chatHistory.length === 0 && (
                                            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                                                <div className="w-14 h-14 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-full flex items-center justify-center mb-5">
                                                    <Sparkles size={24} className="text-zinc-950 dark:text-white" />
                                                </div>
                                                <h3 className="text-sm font-bold text-zinc-950 dark:text-white mb-2 tracking-widest uppercase">System Ready</h3>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 font-mono">DOCUMENT CONNECTED: <br /><b className="text-zinc-950 dark:text-white">[{selectedFile.title}]</b></p>

                                                {suggestedQuestions.length === 0 ? (
                                                    <div className="mt-2 w-full">
                                                        <button
                                                            onClick={() => generateSuggestions(selectedFile.title)}
                                                            disabled={isAiLoading}
                                                            className="w-full flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 py-3 rounded-xl text-xs font-bold transition-all shadow-sm uppercase tracking-wider btn-smooth"
                                                        >
                                                            {isAiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                                            Init Analysis
                                                        </button>
                                                        <p className="text-[9px] text-zinc-400 dark:text-zinc-500 mt-3 font-mono uppercase">Reads full PDF content</p>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col gap-3 w-full">
                                                        {suggestedQuestions.map((q, i) => (
                                                            <button key={i} onClick={() => handleChat(q)} className="text-left text-xs bg-zinc-50 hover:bg-zinc-100 text-zinc-800 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-200 p-3.5 rounded-xl border border-zinc-200 dark:border-white/10 transition-all flex items-start gap-3 group btn-smooth">
                                                                <Lightbulb size={14} className="text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition mt-0.5 shrink-0" />
                                                                <span className="leading-relaxed">{q}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {chatHistory.map((msg, i) => (
                                            <div key={i} className={`mb-5 p-4 rounded-2xl text-sm leading-relaxed max-w-[90%] relative ${msg.role === 'user' ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 ml-auto rounded-br-none shadow-sm' : 'bg-zinc-100 dark:bg-[#16161A] border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-zinc-200 mr-auto rounded-bl-none shadow-sm'}`}>
                                                <div className={`text-[10px] font-mono mb-1.5 flex items-center gap-1.5 flex-wrap ${msg.role === 'user' ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'}`}>
                                                    {msg.modelUsed && (
                                                        <div className="flex items-center gap-1">
                                                            <Sparkles size={11} />
                                                            <span>{msg.modelUsed}</span>
                                                        </div>
                                                    )}
                                                    {msg.pdfAnalyzed && (
                                                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1 font-mono">
                                                            <FileText size={9} /> PDF Analyzed
                                                        </span>
                                                    )}
                                                </div>
                                                <div className={`prose max-w-none text-[13px] break-words ${msg.role === 'user' ? 'prose-invert dark:prose-zinc' : 'prose-zinc dark:prose-invert'}`}>
                                                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} components={{ p: ({ node, ...props }) => <p className="mb-2 last:mb-0" {...props} />, a: ({ node, ...props }) => <a className="underline font-medium" {...props} />, code: ({ node, ...props }) => <code className="bg-black/10 dark:bg-white/10 px-1.5 py-0.5 rounded font-mono text-[11px]" {...props} /> }}>{msg.text}</ReactMarkdown>
                                                </div>
                                            </div>
                                        ))}
                                        {isAiLoading && <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500 dark:text-zinc-400 pl-2 mb-4 uppercase tracking-wider"><Loader2 size={12} className="animate-spin" /> Processing...</div>}
                                    </div>

                                    <div className="p-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#111114] relative z-10">
                                        <div className="flex items-center gap-2 bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-white/10 focus-within:border-zinc-950 dark:focus-within:border-white rounded-xl px-2 py-1.5 transition-all shadow-sm">
                                            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleChat()} placeholder="Ask a question..." className="flex-1 bg-transparent border-none text-sm text-zinc-950 dark:text-white p-2 outline-none placeholder-zinc-400 dark:placeholder-zinc-500 font-mono" />
                                            <button onClick={() => handleChat()} className="bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 p-2.5 rounded-lg transition-all duration-200"><Send size={14} /></button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col bg-transparent overflow-hidden min-h-0 relative">
                        <ScrollReactiveBackground scrollContainerRef={mainScrollRef} />

                        <div ref={mainScrollRef} className="flex-1 p-4 md:p-8 overflow-y-auto custom-scrollbar flex flex-col z-10 relative" style={{ overscrollBehavior: 'contain' }}>
                            {/* Public Catalog Guest Banner */}
                            {!currentUser && (
                                <div className="mb-6 p-4 rounded-2xl glass-card border border-[#c59b27]/28 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative overflow-hidden shrink-0">
                                    <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/45 dark:border-transparent flex items-center justify-center shrink-0 shadow-sm">
                                            <BookOpen size={18} className="text-[#e5be5c] dark:text-zinc-950" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-semibold text-zinc-950 dark:text-white tracking-wide">Public Academic Catalog</span>
                                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#fdf8ec] dark:bg-white/10 border border-[#c59b27]/35 dark:border-white/10 text-[#8a6518] dark:text-zinc-300 font-semibold">Open Access</span>
                                            </div>
                                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Browse course notes, question solves, and exams freely. Sign in with your Student ID to save cloud bookmarks &amp; upload materials.</p>
                                            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 italic mt-1">"{STAT_QUOTES[quoteIndex]}"</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => openLoginModal('login')}
                                        className="px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 rounded-xl text-xs font-semibold font-mono uppercase tracking-wider transition-all hover:scale-[1.02] shrink-0 flex items-center gap-1.5 shadow-sm"
                                    >
                                        <LogIn size={13} /> Student Login
                                    </button>
                                </div>
                            )}

                            {/* Search Query Active Banner */}
                            {searchTerm && (
                                <div className="flex items-center justify-between mb-5 pb-3 border-b border-zinc-200 dark:border-white/10 shrink-0">
                                    <div className="flex items-center gap-2">
                                        <Search size={14} className="text-zinc-950 dark:text-white" />
                                        <p className="text-xs font-mono text-zinc-600 dark:text-zinc-300">
                                            Found <span className="text-zinc-950 dark:text-white font-bold">{dashboardFiles.length}</span> resource{dashboardFiles.length === 1 ? '' : 's'} matching "<span className="text-zinc-950 dark:text-white font-semibold">{searchTerm}</span>"
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setSearchTerm("")}
                                        className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white uppercase tracking-wider transition-colors hover:underline flex items-center gap-1"
                                    >
                                        <X size={12} /> Clear Filter
                                    </button>
                                </div>
                            )}

                            {/* Library Filter Tabs & Catalog Counter */}
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 shrink-0">
                                <div className="flex items-center gap-1 p-1 glass-surface border border-[#c59b27]/25 dark:border-white/10 rounded-xl">
                                    <button
                                        onClick={() => setLibraryFilter('all')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all ${
                                            libraryFilter === 'all'
                                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm'
                                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                                        }`}
                                    >
                                        All Resources ({files.length})
                                    </button>
                                    <button
                                        onClick={() => setLibraryFilter('bookmarks')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                                            libraryFilter === 'bookmarks'
                                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm'
                                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                                        }`}
                                    >
                                        <Star size={12} className={bookmarks.length > 0 ? "fill-current" : ""} />
                                        Bookmarks ({bookmarks.length})
                                    </button>
                                    <button
                                        onClick={() => setLibraryFilter('recent')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                                            libraryFilter === 'recent'
                                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm'
                                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                                        }`}
                                    >
                                        <Clock size={12} />
                                        Recent ({recentFilesList.length})
                                    </button>
                                </div>

                                <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                    <span>Catalog: {currentUser ? files.length : totalFileCount} Documents</span>
                                </div>
                            </div>

                            {/* Continue Studying (Recently Viewed Carousel) */}
                            {recentFilesList.length > 0 && libraryFilter === 'all' && !searchTerm && (
                                <div className="mb-8 shrink-0">
                                    <div className="flex items-center justify-between mb-3">
                                        <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                                            <Clock size={13} /> Continue Studying (Recently Viewed)
                                        </h2>
                                        <button
                                            onClick={() => setLibraryFilter('recent')}
                                            className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
                                        >
                                            View all ({recentFilesList.length}) →
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                        {recentFilesList.slice(0, 4).map((file: any) => (
                                            <div
                                                key={`recent-${file.id}`}
                                                onClick={() => handleSelectFile(file)}
                                                className="p-3 rounded-xl glass-card border border-[#b8860b]/30 dark:border-white/22 hover:border-[#b8860b]/65 dark:hover:border-white/45 transition-all cursor-pointer flex items-center gap-3 group"
                                            >
                                                <div className="w-10 h-12 bg-zinc-100 dark:bg-black/40 rounded-lg overflow-hidden shrink-0 border border-zinc-200 dark:border-white/10">
                                                    <FileThumbnail url={file.pdf_url} fileTitle={file.title} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">{file.title}</p>
                                                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-0.5 truncate">{file.course_code || 'General'}</p>
                                                </div>
                                                {!currentUser && !isGuestPreviewFile(file) && (
                                                    <span title="Login to Read" className="inline-flex items-center shrink-0">
                                                        <Lock size={12} className="text-zinc-400 dark:text-zinc-500" />
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {dashboardFiles.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
                                    {dashboardFiles.map((file, index) => {
                                        const isNew = isNewUpload(file.created_at);
                                        const isBookmarked = bookmarks.includes(file.id);
                                        return (
                                        <motion.div
                                            initial={{ opacity: 0, y: 34, scale: 0.975 }}
                                            whileInView={{ opacity: 1, y: 0, scale: 1 }}
                                            viewport={{ once: true, amount: 0.05, margin: "0px 0px -24px 0px" }}
                                            transition={{
                                                duration: 0.65,
                                                ease: [0.16, 1, 0.3, 1],
                                                delay: (index % 4) * 0.065
                                            }}
                                            key={file.id}
                                            className={`group card-smooth will-change-transform glass-card border ${searchTerm ? 'border-[#b8860b] dark:border-white/60' : isNew ? 'border-[#b8860b]/55 dark:border-white/40' : 'border-[#b8860b]/30 dark:border-white/22 hover:border-[#b8860b]/65 dark:hover:border-white/45'} p-5 rounded-2xl flex flex-col gap-4 relative cursor-pointer overflow-hidden`}
                                            onClick={() => handleSelectFile(file)}
                                        >
                                            <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                                            <div className="h-44 bg-zinc-100 dark:bg-black/40 rounded-xl mb-1 overflow-hidden relative border border-zinc-200 dark:border-white/10 transition-colors">
                                                <FileThumbnail url={file.pdf_url} fileTitle={file.title} />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent dark:from-black/75" />
                                                
                                                {isNew && (
                                                    <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" title="Uploaded within the last 72 hours">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-white dark:bg-zinc-950 animate-ping" />
                                                        <span className="text-[10px] font-mono font-bold tracking-wider uppercase">NEW</span>
                                                    </div>
                                                )}

                                                {/* Top Right Card Action Buttons: Bookmark Star & Share Link */}
                                                <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            toggleBookmark(file.id);
                                                        }}
                                                        className={`p-2 rounded-lg backdrop-blur-md border transition-all ${
                                                            isBookmarked
                                                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-sm'
                                                                : 'bg-white/85 dark:bg-black/65 border-zinc-200 dark:border-white/15 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-black/85'
                                                        }`}
                                                        title={isBookmarked ? "Remove Bookmark" : "Save Bookmark"}
                                                    >
                                                        <Star size={14} className={isBookmarked ? "fill-current" : ""} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleCopyShareLink(file.id, file.pdf_url);
                                                        }}
                                                        className="p-2 rounded-lg bg-white/85 dark:bg-black/65 hover:bg-white dark:hover:bg-black/85 border border-zinc-200 dark:border-white/15 text-zinc-700 dark:text-zinc-200 backdrop-blur-md transition-all"
                                                        title="Copy Drive Link"
                                                    >
                                                        {copiedFileId === file.id ? (
                                                            <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                                                        ) : (
                                                            <Share2 size={14} />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex items-start justify-between z-10">
                                                <div className="flex-1 min-w-0">
                                                    <h3 className="font-semibold text-zinc-950 dark:text-white text-[15px] truncate tracking-tight">
                                                        <HighlightText text={file.title} highlight={searchTerm} />
                                                    </h3>
                                                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 flex items-center gap-1 font-medium"><User size={12} /> {file.uploader || "Academic Roster"}</p>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    {currentUser?.role === 'admin' && allowFileEditing && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); openEditFileModal(file); }}
                                                            title="Edit / Replace file"
                                                            className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition p-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:bg-zinc-100 dark:hover:bg-white/10 rounded-lg btn-smooth"
                                                        >
                                                            <Pencil size={15} />
                                                        </button>
                                                    )}
                                                    {currentUser && allowFileDeletion && (currentUser.role === 'admin' || file.uploader === currentUser.name) && (
                                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteFile(file); }} title="Delete file" className="text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition p-2 opacity-0 group-hover:opacity-100 hover:bg-rose-500/10 rounded-lg btn-smooth"><Trash2 size={16} /></button>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 mt-auto z-10">
                                                <span className="text-[10px] bg-zinc-100 dark:bg-white/10 text-zinc-800 dark:text-zinc-200 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-white/10 truncate max-w-[50%] font-medium">{file.course_code}</span>
                                                <span className="text-[10px] bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-white/10 truncate max-w-[50%] font-medium">{file.category}</span>
                                                {!currentUser && !isGuestPreviewFile(file) && (
                                                    <span className="ml-auto text-[10px] bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-white/10 px-2 py-0.5 rounded-md flex items-center gap-1 font-mono font-medium shrink-0">
                                                        <Lock size={10} /> Login
                                                    </span>
                                                )}
                                            </div>
                                        </motion.div>
                                    );})}
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-600 gap-4 mb-8 py-16">
                                    <Grid size={52} className="opacity-30" />
                                    <div className="text-center max-w-md">
                                        {libraryFilter === 'bookmarks' ? (
                                            <>
                                                <p className="font-mono tracking-widest uppercase text-sm text-zinc-950 dark:text-white mb-1">NO_BOOKMARKS_SAVED</p>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400">Click the star button on any document card to bookmark it for fast retrieval.</p>
                                            </>
                                        ) : libraryFilter === 'recent' ? (
                                            <>
                                                <p className="font-mono tracking-widest uppercase text-sm text-zinc-950 dark:text-white mb-1">NO_RECENT_DOCUMENTS</p>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400">You haven't opened any materials recently. Select a course from the catalog to begin studying.</p>
                                            </>
                                        ) : searchTerm ? (
                                            <>
                                                <p className="font-mono tracking-widest uppercase text-sm text-zinc-700 dark:text-zinc-300 mb-1">NO_SEARCH_MATCHES</p>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">No resources matching "{searchTerm}".</p>
                                                <button
                                                    onClick={() => setSearchTerm("")}
                                                    className="text-xs font-mono text-zinc-950 dark:text-white underline underline-offset-4 transition-colors"
                                                >
                                                    Clear Search Filter
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <p className="font-mono tracking-widest uppercase text-sm text-zinc-700 dark:text-zinc-300 mb-1">NO_DATA_FOUND</p>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400">No resources available in the library yet.</p>
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Minimal Footer & Guest Unlock CTA */}
                            <div className="mt-auto pt-6 pb-4 w-full flex justify-center items-center shrink-0">
                                <div className="flex flex-col items-center gap-5 w-full">
                                    {!currentUser && (
                                        <div className="w-full max-w-2xl glass-modal border border-[#c59b27]/30 dark:border-white/10 rounded-2xl p-5 sm:p-6 relative overflow-hidden">
                                            <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                                                    <div className="w-11 h-11 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/45 dark:border-transparent flex items-center justify-center shrink-0 shadow-sm">
                                                        <Lock size={18} className="text-[#e5be5c] dark:text-zinc-950" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <h3 className="text-sm sm:text-[15px] font-semibold text-zinc-950 dark:text-white tracking-tight">
                                                                Unlock Full Academic Library
                                                            </h3>
                                                            {totalFileCount > files.length && (
                                                                <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 font-mono text-[10px] font-semibold whitespace-nowrap">
                                                                    +{Math.max(0, totalFileCount - files.length)} more files
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                                            Sign in with your Student ID to access all lecture notes, hand notes, assignments, and AI study tools.
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => openLoginModal('login')}
                                                    className="group shrink-0 px-4 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 text-xs font-semibold tracking-wide shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                                                >
                                                    <LogIn size={14} />
                                                    <span>Sign In to Unlock</span>
                                                    <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    <a
                                        href="https://github.com/soaib3217-lab"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="View Munif's GitHub Profile"
                                        className="group flex items-center gap-2 px-4 py-1.5 glass-card border border-[#c59b27]/25 dark:border-white/10 hover:border-[#b8860b]/60 dark:hover:border-white/30 active:scale-95 rounded-full transition-all duration-300 cursor-pointer no-underline"
                                    >
                                        <Github size={12} className="text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors" />
                                        <span className="text-[10px] font-medium tracking-widest text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 uppercase transition-colors">
                                            Developed By
                                        </span>
                                        <span className="text-[10px] font-bold tracking-widest text-zinc-950 dark:text-white uppercase transition-colors flex items-center gap-1">
                                            MUNIF
                                            <ExternalLink size={10} className="text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all" />
                                        </span>
                                    </a>
                                </div>
                            </div>

                        </div>
                    </div>
                )}
            </div>

            <AnimatePresence>
                {/* AUTH MODAL */}
                {showAdminModal && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md z-[60] flex items-center justify-center p-4"
                    >
                        <motion.div 
                            initial={{ scale: 0.96, y: 16, opacity: 0 }}
                            animate={{ scale: 1, y: 0, opacity: 1 }}
                            exit={{ scale: 0.96, y: 16, opacity: 0 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            className="relative w-full max-w-sm"
                        >
                            <div className="relative glass-modal border border-[#c59b27]/30 dark:border-white/15 p-8 rounded-3xl text-center overflow-hidden">
                                <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                <div className="flex justify-center mb-4">
                                    <BrandLogo compact />
                                </div>

                                <h3 className="text-lg font-bold mb-6 tracking-wide text-zinc-950 dark:text-white uppercase">
                                    {authMode === 'login' ? 'System Login' 
                                        : authMode === 'register' ? 'Register Account' 
                                        : authMode === 'forgot_password' ? 'Reset Request' 
                                        : authMode === 'admin_otp' ? 'Admin 2FA Verification'
                                        : 'New Password'}
                                </h3>

                                <form onSubmit={(e) => { e.preventDefault(); handleAuth(); }}>
                                    <div className="space-y-4 mb-6">
                                        {(authMode === 'login' || authMode === 'register' || authMode === 'forgot_password' || authMode === 'reset_password') && (
                                            <div className="relative">
                                                <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                                                <input type="text" placeholder="STUDENT ID" className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 pl-9 pr-3 py-3 rounded-xl text-zinc-950 dark:text-white font-medium text-sm outline-none focus:border-zinc-950 dark:focus:border-white/40 transition-all uppercase placeholder-zinc-400 dark:placeholder-zinc-600" value={authForm.id} onChange={(e) => setAuthForm({ ...authForm, id: e.target.value.toUpperCase() })} disabled={isAuthLoading || authMode === 'reset_password'} />
                                            </div>
                                        )}

                                        {authMode === 'register' && (
                                            <div className="relative">
                                                <input type="email" placeholder="EMAIL ADDRESS" className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 px-3.5 py-3 rounded-xl text-zinc-950 dark:text-white font-medium text-sm outline-none focus:border-zinc-950 dark:focus:border-white/40 transition-all placeholder-zinc-400 dark:placeholder-zinc-600" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} disabled={isAuthLoading} />
                                            </div>
                                        )}

                                        {(authMode === 'login' || authMode === 'register') && (
                                            <div className="relative">
                                                <input type="password" placeholder="PASSWORD" className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 px-3.5 py-3 rounded-xl text-zinc-950 dark:text-white font-medium text-sm outline-none focus:border-zinc-950 dark:focus:border-white/40 transition-all placeholder-zinc-400 dark:placeholder-zinc-600" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} disabled={isAuthLoading} />
                                            </div>
                                        )}

                                        {authMode === 'admin_otp' && (
                                            <div className="space-y-3.5 text-center">
                                                <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center shadow-sm">
                                                    <ShieldCheck size={24} />
                                                </div>
                                                <div>
                                                    <h4 className="text-zinc-950 dark:text-white font-bold text-sm tracking-wide">New Device Detected</h4>
                                                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                                        Enter the 6-digit verification code sent to <br/>
                                                        <span className="text-zinc-950 dark:text-white font-mono font-semibold">{adminOtpEmail || 'admin email'}</span>
                                                    </p>
                                                </div>
                                                <div className="bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-xl p-2.5 text-[10px] text-zinc-600 dark:text-zinc-300 leading-normal text-left">
                                                    🔒 <strong>Device Binding:</strong> Once verified, this device is automatically trusted. Future logins from this browser will not require an OTP.
                                                </div>
                                                <div className="relative">
                                                    <input 
                                                        type="text" 
                                                        placeholder="000000" 
                                                        maxLength={6}
                                                        autoFocus
                                                        className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-300 dark:border-white/25 px-3 py-3 rounded-xl text-zinc-950 dark:text-white font-mono font-bold text-xl tracking-[0.4em] outline-none focus:border-zinc-950 dark:focus:border-white transition-all text-center placeholder-zinc-300 dark:placeholder-zinc-700" 
                                                        value={authForm.otp} 
                                                        onChange={(e) => setAuthForm({ ...authForm, otp: e.target.value.replace(/\D/g, '') })} 
                                                        disabled={isAuthLoading} 
                                                    />
                                                </div>
                                                <div className="flex justify-between items-center text-[11px] px-1">
                                                    <button
                                                        type="button"
                                                        onClick={handleResendAdminOtp}
                                                        disabled={isAuthLoading || resendCooldown > 0}
                                                        className="text-zinc-950 dark:text-white hover:underline disabled:opacity-50 transition-colors font-medium cursor-pointer"
                                                    >
                                                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                                                    </button>
                                                    <span className="text-zinc-400 font-mono text-[10px]">Expires in 10m</span>
                                                </div>
                                            </div>
                                        )}

                                        {authMode === 'reset_password' && (
                                            <>
                                                <p className="text-[11px] text-zinc-700 dark:text-zinc-300 font-medium bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/15 p-2.5 rounded-xl text-center leading-relaxed">
                                                    OTP Sent! Check your <strong>SPAM / JUNK</strong> folder if you don't see it.
                                                </p>
                                                <div className="relative">
                                                    <input type="text" placeholder="6-DIGIT OTP" className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 px-3 py-3 rounded-xl text-zinc-950 dark:text-white font-medium text-sm outline-none focus:border-zinc-950 dark:focus:border-white/40 transition-all uppercase tracking-widest text-center placeholder-zinc-400 dark:placeholder-zinc-600" value={authForm.otp} onChange={(e) => setAuthForm({ ...authForm, otp: e.target.value })} disabled={isAuthLoading} />
                                                </div>
                                                <div className="relative">
                                                    <input type="password" placeholder="NEW PASSWORD" className="w-full bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 px-3 py-3 rounded-xl text-zinc-950 dark:text-white font-medium text-sm outline-none focus:border-zinc-950 dark:focus:border-white/40 transition-all placeholder-zinc-400 dark:placeholder-zinc-600" value={authForm.newPassword} onChange={(e) => setAuthForm({ ...authForm, newPassword: e.target.value })} disabled={isAuthLoading} />
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="flex gap-3 mb-4">
                                        <button type="button" onClick={() => { setShowAdminModal(false); setAuthMode('login'); setAdminOtpEmail(""); }} disabled={isAuthLoading} className="flex-1 py-3 rounded-xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-800 dark:text-white transition-colors text-xs font-semibold tracking-wider uppercase border border-zinc-200 dark:border-white/10">Abort</button>
                                        <button type="submit" disabled={isAuthLoading} className="flex-1 flex justify-center items-center py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 transition text-xs font-semibold tracking-wider shadow-sm uppercase">
                                            {isAuthLoading ? <Loader2 size={16} className="animate-spin" /> : (authMode === 'admin_otp' ? "Verify & Bind" : "Execute")}
                                        </button>
                                    </div>
                                </form>

                                <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-zinc-200 dark:border-white/10">
                                    {authMode === 'admin_otp' ? (
                                        <button onClick={() => { setAuthMode('login'); setAdminOtpEmail(""); setAuthForm({ id: "", email: "", password: "", otp: "", newPassword: "" }); }} className="text-[10px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white uppercase tracking-widest font-medium transition-colors">Back to Login</button>
                                    ) : authMode === 'login' ? (
                                        <>
                                            <button onClick={() => setAuthMode('register')} className="w-full py-3 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-950 dark:text-white text-xs font-semibold uppercase tracking-widest transition-all">Create New Account</button>
                                            <button onClick={() => setAuthMode('forgot_password')} className="text-[10px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white uppercase tracking-widest font-medium mt-1 transition-colors">Forgot Password?</button>
                                        </>
                                    ) : (
                                        <button onClick={() => setAuthMode('login')} className="text-[10px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white uppercase tracking-widest font-medium transition-colors">Back to Login</button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}

                {/* 📊 ADMIN TRAFFIC & ANALYTICS MODAL */}
                {showTrafficModal && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-md z-[75] flex items-center justify-center p-2 sm:p-4 md:p-6"
                    >
                        <motion.div 
                            initial={{ scale: 0.95, y: 15, opacity: 0 }}
                            animate={{ scale: 1, y: 0, opacity: 1 }}
                            exit={{ scale: 0.95, y: 15, opacity: 0 }}
                            transition={{ type: "spring", damping: 26, stiffness: 320 }}
                            className="relative w-full max-w-5xl h-[94dvh] sm:h-[88vh] flex flex-col glass-modal border border-[#c59b27]/25 dark:border-white/15 rounded-2xl sm:rounded-3xl overflow-hidden"
                        >
                            <div className="gold-hairline h-[1.5px] w-full shrink-0" />
                            {/* Header (fixed at top of modal) */}
                            <div className="p-3.5 sm:p-5 border-b border-[#c59b27]/15 dark:border-white/10 flex items-center justify-between gap-3 bg-white/40 dark:bg-[#111114] shrink-0">
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                                        <BarChart2 size={18} className="sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white tracking-tight truncate">
                                                Traffic & Analytics
                                            </h3>
                                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[9px] font-mono uppercase tracking-wider">Live DB</span>
                                        </div>
                                        <p className="text-[10px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-mono truncate hidden xs:block">Individual student website opens & activity</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                    {/* ✏️ Super Admin Edit Mode Toggle Button */}
                                    <button
                                        type="button"
                                        onClick={handleToggleFileEditing}
                                        title={allowFileEditing ? "Edit Mode is ACTIVE. Click to lock editing." : "Edit Mode is LOCKED. Click to enable editing & replacing files."}
                                        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-mono font-bold transition-all border ${
                                            allowFileEditing
                                                ? 'bg-zinc-950 border-zinc-950 text-white dark:bg-white dark:border-white dark:text-zinc-950'
                                                : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:bg-white/5 dark:border-white/15 dark:text-zinc-300 dark:hover:bg-white/10'
                                        }`}
                                    >
                                        <Pencil size={13} />
                                        <span className="hidden sm:inline">Edit:</span>
                                        <span className="uppercase">{allowFileEditing ? 'ON' : 'OFF'}</span>
                                    </button>

                                    {/* 🛡️ Super Admin File Deletion Toggle Button */}
                                    <button
                                        type="button"
                                        onClick={handleToggleFileDeletion}
                                        title={allowFileDeletion ? "File Deletion is ACTIVE. Click to lock deletion." : "File Deletion is LOCKED. Click to enable file deletion."}
                                        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-mono font-bold transition-all border ${
                                            allowFileDeletion
                                                ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                                                : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20'
                                        }`}
                                    >
                                        {allowFileDeletion ? (
                                            <>
                                                <Trash2 size={13} className="animate-pulse" />
                                                <span className="hidden sm:inline">Delete:</span>
                                                <span className="uppercase">ON</span>
                                            </>
                                        ) : (
                                            <>
                                                <ShieldCheck size={13} />
                                                <span className="hidden sm:inline">Delete:</span>
                                                <span className="uppercase">OFF</span>
                                            </>
                                        )}
                                    </button>

                                    <button
                                        onClick={fetchTrafficAnalytics}
                                        disabled={isTrafficLoading}
                                        title="Refresh Data"
                                        className="p-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-600 hover:text-zinc-950 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-zinc-300 dark:hover:text-white transition-all disabled:opacity-50"
                                    >
                                        <RefreshCw size={14} className={isTrafficLoading ? "animate-spin" : ""} />
                                    </button>
                                    <button
                                        onClick={exportTrafficCsv}
                                        title="Download CSV Report"
                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-600 hover:text-zinc-950 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-zinc-300 dark:hover:text-white text-[11px] sm:text-xs font-mono transition-all"
                                    >
                                        <Download size={13} />
                                        <span className="hidden sm:inline">CSV</span>
                                    </button>
                                    <button
                                        onClick={() => setShowTrafficModal(false)}
                                        className="p-1.5 sm:p-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-500 hover:text-zinc-950 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-zinc-400 dark:hover:text-white transition-all"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            </div>

                            {/* 🔀 Admin Subsystem Tabs */}
                            <div className="flex items-center gap-2 px-3 sm:px-6 pt-3 border-b border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-[#111114]/60 shrink-0">
                                <button
                                    onClick={() => setAdminActiveTab('analytics')}
                                    className={`pb-2.5 px-3 text-xs font-mono uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                                        adminActiveTab === 'analytics'
                                            ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white font-bold'
                                            : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <Activity size={13} /> Traffic & Analytics
                                </button>
                                <button
                                    onClick={() => setAdminActiveTab('roster')}
                                    className={`pb-2.5 px-3 text-xs font-mono uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                                        adminActiveTab === 'roster'
                                            ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white font-bold'
                                            : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <Users size={13} /> Student Roster & CSV Import ({trafficData?.students?.length || 0})
                                </button>
                            </div>

                            {adminActiveTab === 'analytics' ? (
                                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar smooth-scroll p-3 sm:p-5 space-y-4" style={{ overscrollBehavior: 'contain' }}>
                                    {/* 🛡️ Super Admin Protection & Edit Controls */}
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                        {/* Edit Mode Control Banner */}
                                        <div className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                            allowFileEditing
                                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                                : 'bg-zinc-50 border-zinc-200 dark:bg-[#141418] dark:border-white/10'
                                        }`}>
                                            <div className="flex items-center gap-2.5">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                                    allowFileEditing
                                                        ? 'bg-white/15 border-white/20 text-white dark:bg-zinc-950/10 dark:border-zinc-950/20 dark:text-zinc-950'
                                                        : 'bg-white border-zinc-200 text-zinc-600 dark:bg-white/5 dark:border-white/15 dark:text-zinc-400'
                                                }`}>
                                                    <Pencil size={15} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className={`text-xs font-bold tracking-wide ${allowFileEditing ? 'text-white dark:text-zinc-950' : 'text-zinc-950 dark:text-white'}`}>File Edit Mode</span>
                                                        <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                                                            allowFileEditing
                                                                ? 'bg-white/20 text-white border-white/30 dark:bg-zinc-950/10 dark:text-zinc-950 dark:border-zinc-950/20 font-bold'
                                                                : 'bg-white text-zinc-500 border-zinc-200 dark:bg-white/5 dark:text-zinc-400 dark:border-white/15 font-medium'
                                                        }`}>
                                                            {allowFileEditing ? '● Enabled' : '● Locked'}
                                                        </span>
                                                    </div>
                                                    <p className={`text-[10px] font-mono mt-0.5 ${allowFileEditing ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'}`}>
                                                        {allowFileEditing
                                                            ? 'Edit & replace icons are visible across files.'
                                                            : 'Turn ON to show edit & Drive replace buttons.'}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleToggleFileEditing}
                                                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold uppercase transition-all shrink-0 border flex items-center justify-center gap-1.5 ${
                                                    allowFileEditing
                                                        ? 'bg-white text-zinc-950 hover:bg-zinc-200 border-white dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-800 dark:border-zinc-950'
                                                        : 'bg-zinc-950 text-white hover:bg-zinc-800 border-zinc-950 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 dark:border-white'
                                                }`}
                                            >
                                                {allowFileEditing ? 'Lock Edit' : 'Turn ON Edit'}
                                            </button>
                                        </div>

                                        {/* File Deletion Control Banner */}
                                        <div className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                            allowFileDeletion
                                                ? 'bg-rose-500/10 border-rose-500/30'
                                                : 'bg-emerald-500/5 border-emerald-500/20'
                                        }`}>
                                            <div className="flex items-center gap-2.5">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                                    allowFileDeletion
                                                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-600 dark:text-rose-300'
                                                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                                }`}>
                                                    {allowFileDeletion ? <Trash2 size={15} /> : <ShieldCheck size={15} />}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-xs font-bold text-zinc-950 dark:text-white tracking-wide">File Deletion System</span>
                                                        <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                                                            allowFileDeletion
                                                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40 font-bold'
                                                                : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-medium'
                                                        }`}>
                                                            {allowFileDeletion ? '● Enabled' : '● Protected'}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                                                        {allowFileDeletion
                                                            ? 'Delete icons are active on hover. Click to lock.'
                                                            : 'Delete icons hidden. Turn ON to enable deleting.'}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleToggleFileDeletion}
                                                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold uppercase transition-all shrink-0 border flex items-center justify-center gap-1.5 ${
                                                    allowFileDeletion
                                                        ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500'
                                                        : 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-white/10 dark:hover:bg-white/15 dark:text-zinc-200 dark:border-white/15'
                                                }`}
                                            >
                                                {allowFileDeletion ? 'Lock Delete' : 'Turn ON Delete'}
                                            </button>
                                        </div>
                                    </div>
                                {/* 4 Summary Cards + Device Analytics */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                                    <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">Total Opens</span>
                                            <Eye size={12} className="text-zinc-500 dark:text-zinc-400" />
                                        </div>
                                        <p className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white font-mono mt-1">
                                            {trafficData?.summary?.totalTraffic ?? 0}
                                        </p>
                                    </div>

                                    <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">Total Logins</span>
                                            <Unlock size={12} className="text-zinc-500 dark:text-zinc-400" />
                                        </div>
                                        <p className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white font-mono mt-1">
                                            {trafficData?.summary?.totalLogins ?? 0}
                                        </p>
                                    </div>

                                    <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">Device Traffic</span>
                                            <span className="text-[11px]">📱 / 💻</span>
                                        </div>
                                        <div className="mt-1 flex items-baseline gap-2">
                                            <span className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white font-mono">
                                                📱 {trafficData?.summary?.deviceBreakdown?.mobilePercent ?? 0}%
                                            </span>
                                            <span className="text-xs sm:text-sm font-bold text-zinc-500 dark:text-zinc-400 font-mono">
                                                💻 {trafficData?.summary?.deviceBreakdown?.desktopPercent ?? 0}%
                                            </span>
                                        </div>
                                        <p className="text-[9px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                                            Top OS: {trafficData?.summary?.deviceBreakdown?.topOs || 'N/A'}{trafficData?.summary?.deviceBreakdown?.totalSessions ? ` (${trafficData.summary.deviceBreakdown.totalSessions} visits)` : ''}
                                        </p>
                                    </div>

                                    <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">Top Active</span>
                                            <Activity size={12} className="text-zinc-500 dark:text-zinc-400" />
                                        </div>
                                        <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate mt-1">
                                            {trafficData?.summary?.mostActive?.name || 'N/A'}
                                        </p>
                                        <p className="text-[9px] text-zinc-500 dark:text-zinc-400 font-mono">
                                            {trafficData?.summary?.mostActive ? `${trafficData.summary.mostActive.traffic_count || 0} opens` : 'No data'}
                                        </p>
                                    </div>
                                </div>

                                {/* Controls: Search & Sort Pills */}
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                                    <div className="relative flex-1">
                                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                        <input
                                            value={trafficSearch}
                                            onChange={(e) => setTrafficSearch(e.target.value)}
                                            placeholder="Search student ID, name, or email..."
                                            className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl pl-8 pr-7 py-1.5 sm:py-2 text-xs text-zinc-950 dark:text-white outline-none font-mono placeholder-zinc-400 dark:placeholder-zinc-600 transition-colors"
                                        />
                                        {trafficSearch && (
                                            <button onClick={() => setTrafficSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-950 dark:hover:text-white">
                                                <X size={12} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 custom-scrollbar">
                                        <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 uppercase mr-1 hidden sm:inline shrink-0">Sort:</span>
                                        {[
                                            { id: 'traffic', label: 'Opens' },
                                            { id: 'logins', label: 'Logins' },
                                            { id: 'recent', label: 'Recent' },
                                            { id: 'id', label: 'ID' }
                                        ].map(tab => (
                                            <button
                                                key={tab.id}
                                                onClick={() => setTrafficSort(tab.id as any)}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all shrink-0 ${trafficSort === tab.id ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold' : 'text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/5 border border-transparent'}`}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                            {/* Students Container inside unified scrollable view */}
                            <div>
                                {(() => {
                                    const rawList = trafficData?.students || [];
                                    const query = trafficSearch.trim().toLowerCase();
                                    const filtered = rawList.filter(s => 
                                        !query || 
                                        s.id.toLowerCase().includes(query) || 
                                        (s.name && s.name.toLowerCase().includes(query)) ||
                                        (s.email && s.email.toLowerCase().includes(query))
                                    );

                                    const sorted = [...filtered].sort((a, b) => {
                                        if (trafficSort === 'traffic') return (b.traffic_count || 0) - (a.traffic_count || 0);
                                        if (trafficSort === 'logins') return (b.login_count || 0) - (a.login_count || 0);
                                        if (trafficSort === 'recent') {
                                            const ta = a.last_visited_at ? new Date(a.last_visited_at).getTime() : 0;
                                            const tb = b.last_visited_at ? new Date(b.last_visited_at).getTime() : 0;
                                            return tb - ta;
                                        }
                                        if (trafficSort === 'id') return a.id.localeCompare(b.id);
                                        return 0;
                                    });

                                    if (isTrafficLoading && sorted.length === 0) {
                                        return (
                                            <div className="py-16 text-center text-zinc-500 dark:text-zinc-400 font-mono flex items-center justify-center gap-2">
                                                <Loader2 size={16} className="animate-spin text-zinc-950 dark:text-white" />
                                                <span className="text-xs">Connecting to Supabase...</span>
                                            </div>
                                        );
                                    }

                                    if (sorted.length === 0) {
                                        return (
                                            <div className="py-16 text-center text-zinc-500 dark:text-zinc-400 font-mono text-xs">
                                                No accounts match "{trafficSearch}"
                                            </div>
                                        );
                                    }

                                    return (
                                        <>
                                            {/* 📱 MOBILE VIEW: Smooth touch-friendly cards */}
                                            <div className="sm:hidden space-y-2">
                                                {sorted.map((student, idx) => (
                                                    <motion.div 
                                                        key={student.id}
                                                        initial={{ opacity: 0, y: 6 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.35) }}
                                                        className="p-3 rounded-xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 transition-all flex flex-col gap-2 shadow-sm"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="font-mono text-xs font-bold text-zinc-950 dark:text-white bg-white dark:bg-white/10 px-2 py-0.5 rounded border border-zinc-200 dark:border-white/15 tracking-wider">
                                                                {student.id}
                                                            </span>
                                                            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                                                                {student.last_visited_at ? (
                                                                    new Date(student.last_visited_at).toLocaleDateString(undefined, {
                                                                        month: 'short',
                                                                        day: 'numeric',
                                                                        hour: '2-digit',
                                                                        minute: '2-digit'
                                                                    })
                                                                ) : (
                                                                    <span className="text-zinc-400 dark:text-zinc-600 italic">Never</span>
                                                                )}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">{student.name}</p>
                                                            {student.email ? (
                                                                <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate max-w-[140px]" title={student.email}>
                                                                    {student.email}
                                                                </span>
                                                            ) : (
                                                                <span className="text-[9px] font-mono text-zinc-400 dark:text-zinc-600 uppercase italic">Unregistered</span>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center justify-between pt-1.5 border-t border-zinc-200 dark:border-white/10 flex-wrap gap-1.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${student.traffic_count > 0 ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950' : 'bg-zinc-100 text-zinc-500 dark:bg-white/5 dark:text-zinc-500 border border-zinc-200 dark:border-white/10'}`}>
                                                                    {student.traffic_count || 0} {student.traffic_count === 1 ? 'open' : 'opens'}
                                                                </span>
                                                                <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 bg-white dark:bg-white/5 px-2 py-0.5 rounded-full border border-zinc-200 dark:border-white/10">
                                                                    {student.login_count || 0} logins
                                                                </span>
                                                            </div>
                                                            {student.devices && student.devices.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {student.devices.map((d: any, didx: number) => (
                                                                        <span key={didx} className="text-[10px] font-mono text-zinc-700 dark:text-zinc-300 bg-white dark:bg-white/5 px-2 py-0.5 rounded-md border border-zinc-200 dark:border-white/10 flex items-center gap-1">
                                                                            <span>{d.icon}</span>
                                                                            <span>{d.os} ({d.browser}){d.count > 1 ? ` ×${d.count}` : ''}</span>
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            ) : student.device && student.device.type !== 'Unknown' ? (
                                                                <span className="text-[10px] font-mono text-zinc-700 dark:text-zinc-300 bg-white dark:bg-white/5 px-2 py-0.5 rounded-md border border-zinc-200 dark:border-white/10 flex items-center gap-1">
                                                                    <span>{student.device.icon}</span>
                                                                    <span>{student.device.os} ({student.device.browser})</span>
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    </motion.div>
                                                ))}
                                            </div>

                                            {/* 💻 DESKTOP & TABLET VIEW: Sleek Table with Solid Sticky Header */}
                                            <div className="hidden sm:block border border-zinc-200 dark:border-white/10 rounded-2xl overflow-x-auto bg-white dark:bg-[#111114]">
                                                <table className="w-full text-left border-collapse text-xs">
                                                    <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#16161A] border-b border-zinc-200 dark:border-white/10">
                                                        <tr className="text-zinc-500 dark:text-zinc-400 font-mono uppercase text-[10px] tracking-wider">
                                                            <th className="p-3.5 pl-4">Student ID</th>
                                                            <th className="p-3.5">Name</th>
                                                            <th className="p-3.5">Email / Status</th>
                                                            <th className="p-3.5">Device & Browser</th>
                                                            <th className="p-3.5 text-center">Opens (Traffic)</th>
                                                            <th className="p-3.5 text-center">Logins</th>
                                                            <th className="p-3.5 pr-4 text-right">Last Active</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-zinc-200 dark:divide-white/5 font-mono">
                                                        {sorted.map((student, idx) => (
                                                            <motion.tr 
                                                                key={student.id} 
                                                                initial={{ opacity: 0, y: 4 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                transition={{ duration: 0.15, delay: Math.min(idx * 0.015, 0.3) }}
                                                                className="hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors group"
                                                            >
                                                                <td className="p-3.5 pl-4">
                                                                    <span className="font-bold text-zinc-950 dark:text-white bg-zinc-100 dark:bg-white/10 px-2 py-1 rounded-md border border-zinc-200 dark:border-white/15 tracking-wider">
                                                                        {student.id}
                                                                    </span>
                                                                </td>
                                                                <td className="p-3.5 font-sans font-medium text-zinc-950 dark:text-white">
                                                                    {student.name}
                                                                </td>
                                                                <td className="p-3.5">
                                                                    {student.email ? (
                                                                        <span className="text-zinc-600 dark:text-zinc-300 text-[11px] truncate max-w-[180px] block" title={student.email}>
                                                                            {student.email}
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[10px] text-zinc-400 dark:text-zinc-600 uppercase italic">Unregistered</span>
                                                                    )}
                                                                </td>
                                                                <td className="p-3.5">
                                                                    {student.devices && student.devices.length > 0 ? (
                                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                                            {student.devices.map((d: any, didx: number) => (
                                                                                <div key={didx} className="flex items-center gap-1.5 bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 px-2 py-1 rounded-lg">
                                                                                    <span className="text-sm">{d.icon}</span>
                                                                                    <div className="flex flex-col">
                                                                                        <span className="text-zinc-950 dark:text-white text-[11px] font-mono font-medium leading-tight flex items-center gap-1">
                                                                                            {d.os}
                                                                                            {d.count > 1 && <span className="text-[9px] text-zinc-500 dark:text-zinc-400 font-bold font-mono">({d.count}x)</span>}
                                                                                        </span>
                                                                                        <span className="text-[9px] text-zinc-500 dark:text-zinc-400 font-mono leading-tight">{d.browser}</span>
                                                                                    </div>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    ) : student.device && student.device.type !== 'Unknown' ? (
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-base">{student.device.icon}</span>
                                                                            <div className="flex flex-col">
                                                                                <span className="text-zinc-950 dark:text-white text-xs font-mono font-medium leading-tight">{student.device.os}</span>
                                                                                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono leading-tight">{student.device.browser} • {student.device.type}</span>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-600 italic">No visit yet</span>
                                                                    )}
                                                                </td>
                                                                <td className="p-3.5 text-center">
                                                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${student.traffic_count > 0 ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950' : 'bg-zinc-100 text-zinc-500 dark:bg-white/5 dark:text-zinc-500 border border-zinc-200 dark:border-white/10'}`}>
                                                                        {student.traffic_count || 0}
                                                                    </span>
                                                                </td>
                                                                <td className="p-3.5 text-center">
                                                                    <span className="text-zinc-700 dark:text-zinc-300">
                                                                        {student.login_count || 0}
                                                                    </span>
                                                                </td>
                                                                <td className="p-3.5 pr-4 text-right text-zinc-500 dark:text-zinc-400 text-[11px]">
                                                                    {student.last_visited_at ? (
                                                                        new Date(student.last_visited_at).toLocaleString(undefined, {
                                                                            month: 'short',
                                                                            day: 'numeric',
                                                                            hour: '2-digit',
                                                                            minute: '2-digit'
                                                                        })
                                                                    ) : (
                                                                        <span className="text-zinc-400 dark:text-zinc-600 italic">Never</span>
                                                                    )}
                                                                </td>
                                                            </motion.tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </>
                                    );
                                })()}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar smooth-scroll p-4 sm:p-6 space-y-6" style={{ overscrollBehavior: 'contain' }}>
                            {/* Grid with Single Add and Batch CSV Import */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {/* Single Student Add */}
                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                    <div>
                                        <h4 className="text-xs font-mono font-bold uppercase text-zinc-950 dark:text-white flex items-center gap-2 mb-1">
                                            <User size={14} /> Add Single Student
                                        </h4>
                                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-4">Register an authorized student ID into the database.</p>
                                        <div className="space-y-3">
                                            <input
                                                type="text"
                                                placeholder="Student ID (e.g. 210101)"
                                                value={newStudentForm.id}
                                                onChange={(e) => setNewStudentForm({ ...newStudentForm, id: e.target.value.toUpperCase() })}
                                                className="w-full bg-white dark:bg-[#0D0D0F] border border-zinc-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-950 dark:text-white outline-none font-mono focus:border-zinc-950 dark:focus:border-white uppercase"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Full Name (optional)"
                                                value={newStudentForm.name}
                                                onChange={(e) => setNewStudentForm({ ...newStudentForm, name: e.target.value })}
                                                className="w-full bg-white dark:bg-[#0D0D0F] border border-zinc-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-950 dark:text-white outline-none focus:border-zinc-950 dark:focus:border-white"
                                            />
                                            <input
                                                type="email"
                                                placeholder="Email Address (optional)"
                                                value={newStudentForm.email}
                                                onChange={(e) => setNewStudentForm({ ...newStudentForm, email: e.target.value })}
                                                className="w-full bg-white dark:bg-[#0D0D0F] border border-zinc-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-950 dark:text-white outline-none focus:border-zinc-950 dark:focus:border-white"
                                            />
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleAddSingleStudent}
                                        disabled={isRosterLoading}
                                        className="mt-4 w-full py-2.5 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 rounded-xl text-xs font-mono uppercase tracking-wider font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isRosterLoading ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                                        Add Student to Roster
                                    </button>
                                </div>

                                {/* Batch CSV Import */}
                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 flex flex-col justify-between">
                                    <div>
                                        <h4 className="text-xs font-mono font-bold uppercase text-zinc-950 dark:text-white flex items-center gap-2 mb-1">
                                            <Upload size={14} /> Batch CSV Import
                                        </h4>
                                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-3">Paste multiple students: <span className="text-zinc-950 dark:text-white font-mono font-semibold">ID, Name, Email</span> (one per line).</p>
                                        <textarea
                                            rows={4}
                                            placeholder={`210101, Rahat Islam, rahat@du.ac.bd\n210102, Tanvir Ahmed, tanvir@du.ac.bd`}
                                            value={batchCsvText}
                                            onChange={(e) => setBatchCsvText(e.target.value)}
                                            className="w-full bg-white dark:bg-[#0D0D0F] border border-zinc-200 dark:border-white/10 rounded-xl p-3 text-xs text-zinc-950 dark:text-white outline-none font-mono focus:border-zinc-950 dark:focus:border-white resize-none placeholder-zinc-400 dark:placeholder-zinc-600"
                                        />
                                    </div>
                                    <button
                                        onClick={handleBatchImportStudents}
                                        disabled={isRosterLoading}
                                        className="mt-4 w-full py-2.5 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 rounded-xl text-xs font-mono uppercase tracking-wider font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isRosterLoading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                                        Import Batch Roster
                                    </button>
                                </div>
                            </div>

                            {/* Roster Table */}
                            <div className="border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden bg-white dark:bg-[#111114]">
                                <div className="p-3 bg-zinc-50 dark:bg-[#16161A] border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
                                    <span className="text-xs font-mono uppercase text-zinc-700 dark:text-zinc-300 font-bold">
                                        Enrolled Students ({trafficData?.students?.length || 0})
                                    </span>
                                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                                        Authorized for Portal Registration & Login
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-zinc-200 dark:border-white/10 text-zinc-500 dark:text-zinc-400 font-mono uppercase text-[10px] bg-zinc-50/70 dark:bg-white/[0.02]">
                                                <th className="p-3 pl-4">Student ID</th>
                                                <th className="p-3">Name</th>
                                                <th className="p-3">Email</th>
                                                <th className="p-3 text-center">Status</th>
                                                <th className="p-3 pr-4 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-200 dark:divide-white/5 font-mono">
                                            {(trafficData?.students || []).map((student: any) => (
                                                <tr key={student.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors">
                                                    <td className="p-3 pl-4 font-bold text-zinc-950 dark:text-white">{student.id}</td>
                                                    <td className="p-3 text-zinc-900 dark:text-white font-sans font-medium">{student.name}</td>
                                                    <td className="p-3 text-zinc-500 dark:text-zinc-400">{student.email || <span className="text-zinc-400 dark:text-zinc-600 italic">None</span>}</td>
                                                    <td className="p-3 text-center">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${student.isRegistered ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' : 'bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-white/10 dark:text-zinc-300 dark:border-white/15'}`}>
                                                            {student.isRegistered ? 'Registered' : 'Pending First Login'}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 pr-4 text-right">
                                                        <button
                                                            onClick={() => handleDeleteStudent(student.id)}
                                                            title="Remove Student"
                                                            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                        </motion.div>
                    </motion.div>
                )}

                {/* ✨ MONOCHROME ADD FOLDER MODAL ✨ */}
                {showAddFolderModal && (
                    <div className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md z-[60] flex items-center justify-center p-4">
                        <div className="relative w-full max-w-sm">
                            <div className="relative glass-modal border border-[#c59b27]/25 dark:border-white/15 p-6 rounded-2xl overflow-hidden">
                                <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                <button onClick={() => setShowAddFolderModal(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-white transition"><X size={18} /></button>

                                <h3 className="text-lg font-bold mb-5 text-zinc-950 dark:text-white flex items-center gap-2 uppercase tracking-wide">
                                    <FolderPlus size={18} /> New Directory
                                </h3>

                                <div className="space-y-4">
                                    <div className="relative">
                                        <input className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-sm text-zinc-950 dark:text-white outline-none transition-colors font-mono uppercase placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="DIR_CODE (e.g. STA 1201)" value={newFolderCode} onChange={(e) => setNewFolderCode(e.target.value)} />
                                    </div>
                                    <div className="flex gap-3">
                                        <select className="flex-1 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-2.5 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={targetYear} onChange={(e) => setTargetYear(e.target.value)}>{["Year 1", "Year 2", "Year 3", "Year 4"].map(y => <option key={y} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{y}</option>)}</select>
                                        <select className="flex-1 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-2.5 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={targetSemester} onChange={(e) => setTargetSemester(e.target.value)}>{["Semester 1", "Semester 2"].map(s => <option key={s} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{s}</option>)}</select>
                                    </div>
                                    <button onClick={handleCreateFolder} className="w-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 py-3 rounded-xl text-xs font-bold tracking-wider uppercase shadow-sm transition-all">Initialize Folder</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ✨ MONOCHROME ADD FILE MODAL ✨ */}
                {showAddFileModal && (
                    <div className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md z-[60] flex items-center justify-center p-4">
                        <div className="relative w-full max-w-sm">
                            <div className="relative glass-modal border border-[#c59b27]/25 dark:border-white/15 p-6 rounded-2xl overflow-hidden">
                                <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                <button onClick={() => setShowAddFileModal(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-white transition"><X size={18} /></button>

                                <h3 className="text-lg font-bold mb-5 text-zinc-950 dark:text-white flex items-center gap-2 uppercase tracking-wide">
                                    <File size={18} /> Inject File
                                </h3>

                                <div className="space-y-4">
                                    <select className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={targetFolderCode} onChange={(e) => setTargetFolderCode(e.target.value)}>
                                        <option value="" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Select Target Directory</option>
                                        {folders.map(f => <option key={f.id} value={f.code} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{f.code} ({f.year})</option>)}
                                    </select>
                                    <select className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={targetCategory} onChange={(e) => setTargetCategory(e.target.value)}>
                                        {CATEGORIES.map(c => <option key={c} value={c} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{c}</option>)}
                                    </select>
                                    <input className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-sm text-zinc-950 dark:text-white outline-none transition-colors font-mono placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="FILE_DESIGNATION" value={newFileTitle} onChange={(e) => setNewFileTitle(e.target.value)} />

                                    <div className="flex bg-zinc-100 dark:bg-[#141418] p-1 rounded-xl border border-zinc-200 dark:border-white/10">
                                        <button onClick={() => setInputType("file")} className={`flex-1 text-[10px] font-bold tracking-wider uppercase py-2 rounded-lg transition-colors ${inputType === "file" ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" : "text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"}`}>Upload</button>
                                        <button onClick={() => setInputType("link")} className={`flex-1 text-[10px] font-bold tracking-wider uppercase py-2 rounded-lg transition-colors ${inputType === "link" ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" : "text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"}`}>Link</button>
                                    </div>

                                    {inputType === "file" ? (
                                        <div className="flex flex-col gap-2">
                                            <label className="flex items-center justify-center w-full p-5 border-2 border-dashed border-zinc-300 dark:border-white/15 rounded-xl cursor-pointer hover:border-zinc-950 dark:hover:border-white/40 hover:bg-zinc-50 dark:hover:bg-white/5 transition-all group">
                                                <div className="flex flex-col items-center gap-2 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
                                                    <Upload size={24} className="group-hover:-translate-y-1 transition-transform" />
                                                    <span className="text-[10px] font-bold tracking-widest uppercase font-mono">Select Payload</span>
                                                </div>
                                                <input
                                                    key="file-input"
                                                    type="file"
                                                    className="hidden"
                                                    onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                                                />
                                            </label>
                                            {uploadFile && (
                                                <div className="text-[10px] font-mono text-center text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-white/5 py-1.5 px-3 rounded-lg truncate border border-zinc-200 dark:border-white/10">
                                                    QUEUED: {uploadFile.name}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <input
                                            key="link-input"
                                            className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-sm text-zinc-950 dark:text-white outline-none transition-colors font-mono placeholder-zinc-400 dark:placeholder-zinc-600"
                                            placeholder="PASTE_URL"
                                            value={driveLink || ""}
                                            onChange={(e) => setDriveLink(e.target.value)}
                                        />
                                    )}

                                    {isUploading && (
                                        <div className="w-full bg-zinc-200 dark:bg-white/10 h-1.5 rounded-full overflow-hidden">
                                            <div className="bg-zinc-950 dark:bg-white h-full transition-all duration-300 ease-out" style={{ width: `${uploadProgress}%` }}></div>
                                        </div>
                                    )}

                                    <button onClick={handleAddFile} disabled={isUploading} className="w-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 py-3 rounded-xl text-xs font-bold tracking-wider uppercase shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all">
                                        {isUploading ? `UPLOADING [${Math.round(uploadProgress)}%]` : "Execute Injection"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ✏️ ADMIN EDIT / REPLACE FILE MODAL ✏️ */}
                {editingFile && currentUser?.role === 'admin' && (
                    <div className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md z-[60] flex items-center justify-center p-4">
                        <div className="relative w-full max-w-sm">
                            <div className="relative glass-modal border border-[#c59b27]/25 dark:border-white/15 p-6 rounded-2xl overflow-hidden">
                                <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                                <button onClick={() => !isEditingSubmit && setEditingFile(null)} disabled={isEditingSubmit} className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-white transition disabled:opacity-40"><X size={18} /></button>

                                <h3 className="text-lg font-bold mb-5 text-zinc-950 dark:text-white flex items-center gap-2 uppercase tracking-wide">
                                    <Pencil size={18} /> Edit / Replace File
                                </h3>

                                <div className="space-y-4">
                                    <select className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={editFolderCode} onChange={(e) => setEditFolderCode(e.target.value)}>
                                        <option value="" className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">Select Target Directory</option>
                                        {folders.map(f => <option key={f.id} value={f.code} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{f.code} ({f.year})</option>)}
                                    </select>
                                    <select className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-xs text-zinc-700 dark:text-zinc-200 outline-none transition-colors font-mono uppercase" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                                        {CATEGORIES.map(c => <option key={c} value={c} className="bg-white text-zinc-950 dark:bg-[#111114] dark:text-white">{c}</option>)}
                                    </select>
                                    <input className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-sm text-zinc-950 dark:text-white outline-none transition-colors font-mono placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="FILE_DESIGNATION" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />

                                    <div className="flex bg-zinc-100 dark:bg-[#141418] p-1 rounded-xl border border-zinc-200 dark:border-white/10">
                                        <button type="button" onClick={() => setEditReplaceMode("none")} className={`flex-1 text-[10px] font-bold tracking-wider uppercase py-2 rounded-lg transition-colors ${editReplaceMode === "none" ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" : "text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"}`}>Keep File</button>
                                        <button type="button" onClick={() => setEditReplaceMode("file")} className={`flex-1 text-[10px] font-bold tracking-wider uppercase py-2 rounded-lg transition-colors ${editReplaceMode === "file" ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" : "text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"}`}>Reupload</button>
                                        <button type="button" onClick={() => setEditReplaceMode("link")} className={`flex-1 text-[10px] font-bold tracking-wider uppercase py-2 rounded-lg transition-colors ${editReplaceMode === "link" ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm" : "text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"}`}>New Link</button>
                                    </div>

                                    {editReplaceMode === "file" && (
                                        <div className="flex flex-col gap-2">
                                            <label className="flex items-center justify-center w-full p-4 border-2 border-dashed border-zinc-300 dark:border-white/15 rounded-xl cursor-pointer hover:border-zinc-950 dark:hover:border-white/40 hover:bg-zinc-50 dark:hover:bg-white/5 transition-all group">
                                                <div className="flex flex-col items-center gap-1.5 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
                                                    <Upload size={22} className="group-hover:-translate-y-0.5 transition-transform" />
                                                    <span className="text-[10px] font-bold tracking-widest uppercase font-mono">Select New Version</span>
                                                </div>
                                                <input
                                                    key="edit-file-input"
                                                    type="file"
                                                    className="hidden"
                                                    onChange={(e) => setEditUploadFile(e.target.files ? e.target.files[0] : null)}
                                                />
                                            </label>
                                            {editUploadFile && (
                                                <div className="text-[10px] font-mono text-center text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-white/5 py-1.5 px-3 rounded-lg truncate border border-zinc-200 dark:border-white/10">
                                                    NEW VERSION: {editUploadFile.name}
                                                </div>
                                            )}
                                            <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 text-center">
                                                The previous file on Google Drive will be trashed once replaced.
                                            </p>
                                        </div>
                                    )}

                                    {editReplaceMode === "link" && (
                                        <div className="flex flex-col gap-1.5">
                                            <input
                                                key="edit-link-input"
                                                className="w-full bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 focus:border-zinc-950 dark:focus:border-white rounded-xl p-3 text-sm text-zinc-950 dark:text-white outline-none transition-colors font-mono placeholder-zinc-400 dark:placeholder-zinc-600"
                                                placeholder="PASTE_NEW_DRIVE_URL"
                                                value={editDriveLink}
                                                onChange={(e) => setEditDriveLink(e.target.value)}
                                            />
                                            <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 text-center">
                                                Previous Google Drive file will be trashed if replaced.
                                            </p>
                                        </div>
                                    )}

                                    {isEditingSubmit && editReplaceMode === "file" && (
                                        <div className="w-full bg-zinc-200 dark:bg-white/10 h-1.5 rounded-full overflow-hidden">
                                            <div className="bg-zinc-950 dark:bg-white h-full transition-all duration-300 ease-out" style={{ width: `${editUploadProgress}%` }}></div>
                                        </div>
                                    )}

                                    <button onClick={handleEditFile} disabled={isEditingSubmit} className="w-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 py-3 rounded-xl text-xs font-bold tracking-wider uppercase shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all">
                                        {isEditingSubmit
                                            ? (editReplaceMode === "file" ? `UPLOADING [${Math.round(editUploadProgress)}%]` : "SAVING...")
                                            : (editReplaceMode === "none" ? "Save Changes" : "Replace & Save")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 👤 USER ACCOUNT ACTIVITY MODAL */}
                {showUserProfileModal && currentUser && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowUserProfileModal(false)}
                        className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md z-[70] flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.96, y: 12, opacity: 0 }}
                            animate={{ scale: 1, y: 0, opacity: 1 }}
                            exit={{ scale: 0.96, y: 12, opacity: 0 }}
                            transition={{ type: "spring", damping: 26, stiffness: 320 }}
                            onClick={(e) => e.stopPropagation()}
                            className="relative w-full max-w-sm glass-modal border border-[#c59b27]/30 dark:border-white/15 p-6 rounded-3xl overflow-hidden"
                        >
                            <div className="gold-hairline absolute top-0 left-0 right-0 h-[1.5px]" />
                            <button
                                onClick={() => setShowUserProfileModal(false)}
                                className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-white dark:hover:bg-white/10 transition"
                                aria-label="Close"
                            >
                                <X size={16} />
                            </button>

                            <div className="flex items-center gap-3.5 mb-5">
                                <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/45 dark:border-transparent flex items-center justify-center text-base font-bold shrink-0 shadow-sm">
                                    {currentUser.name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                            {currentUser.role === 'admin' ? 'Super Admin' : 'Student'}
                                        </span>
                                        <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                                            {currentUser.id}
                                        </span>
                                    </div>
                                    <h3 className="text-base font-bold text-zinc-950 dark:text-white truncate mt-1">
                                        {currentUser.name}
                                    </h3>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-[#c59b27]/20 dark:border-white/10 flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/10 text-[#8a6518] dark:text-white flex items-center justify-center shrink-0">
                                        <Clock size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Last Login Time</p>
                                        <p className="text-xs font-semibold text-zinc-950 dark:text-white mt-0.5 truncate">
                                            {formatLastLogin(currentUser.last_login_at)}
                                        </p>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-[#c59b27]/20 dark:border-white/10 flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/10 text-[#8a6518] dark:text-white flex items-center justify-center shrink-0">
                                        <LogIn size={16} />
                                    </div>
                                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Total Logins</p>
                                            <p className="text-xs font-semibold text-zinc-950 dark:text-white mt-0.5">
                                                {currentUser.login_count ?? 1} {(currentUser.login_count ?? 1) === 1 ? 'time' : 'times'}
                                            </p>
                                        </div>
                                        {currentUser.role !== 'admin' && typeof currentUser.traffic_count === 'number' && (
                                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-white/10">
                                                {currentUser.traffic_count} opens
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-[#c59b27]/20 dark:border-white/10 flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/10 text-[#8a6518] dark:text-white flex items-center justify-center shrink-0">
                                        <GraduationCap size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Using STAT · NOTES For</p>
                                        <p className="text-xs font-semibold text-zinc-950 dark:text-white mt-0.5">
                                            {formatMemberDuration(currentUser.member_since)}
                                        </p>
                                        {currentUser.member_since && (
                                            <p className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 mt-0.5">
                                                Since {new Date(currentUser.member_since).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ✨ COVER GENERATOR MODAL ✨ */}
            {showCoverGenerator && (
                <div className="fixed inset-0 bg-[#faf8f3] dark:bg-[#09090B] z-[70] flex flex-col overflow-hidden">
                    <div className="gold-hairline h-[1.5px] w-full shrink-0 print:hidden" />
                    <div className="h-14 border-b border-[#c59b27]/20 dark:border-white/10 flex items-center px-4 justify-between glass-surface shrink-0 print:hidden">
                        <span className="font-bold text-zinc-950 dark:text-white tracking-widest uppercase flex items-center gap-2 text-sm"><FileText size={18} className="text-[#8a6518] dark:text-white" /> Cover Page Generator</span>
                        <button onClick={() => setShowCoverGenerator(false)} className="text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition"><X size={24} /></button>
                    </div>
                    <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
                        <div className="w-full md:w-1/3 glass-surface border-r border-[#c59b27]/20 dark:border-white/10 p-6 overflow-y-auto custom-scrollbar flex flex-col gap-4 print:hidden">
                            <h3 className="text-sm font-bold text-zinc-950 dark:text-white uppercase tracking-widest mb-2 border-b border-zinc-200 dark:border-white/10 pb-2">Configuration</h3>
                            <input className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="Assignment no:" value={coverDetails.assignmentNo} onChange={e => setCoverDetails({ ...coverDetails, assignmentNo: e.target.value })} />
                            <input className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="Course Name:" value={coverDetails.courseName} onChange={e => setCoverDetails({ ...coverDetails, courseName: e.target.value })} />
                            <input className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="Course Code:" value={coverDetails.courseCode} onChange={e => setCoverDetails({ ...coverDetails, courseCode: e.target.value })} />

                            <textarea className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full resize-none h-24 placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="Submitted to:&#10;Dr. XYZ&#10;Professor..." value={coverDetails.submittedTo} onChange={e => setCoverDetails({ ...coverDetails, submittedTo: e.target.value })} />

                            <textarea className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full resize-none h-24 placeholder-zinc-400 dark:placeholder-zinc-600" placeholder="Submitted by:&#10;Munif&#10;Section: A" value={coverDetails.submittedBy} onChange={e => setCoverDetails({ ...coverDetails, submittedBy: e.target.value })} />

                            <input className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full placeholder-zinc-400 dark:placeholder-zinc-600" type="text" placeholder="Student ID (e.g. B21...)" value={coverDetails.studentId} onChange={e => setCoverDetails({ ...coverDetails, studentId: e.target.value })} />

                            <input className="bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/10 p-3 rounded-xl text-zinc-950 dark:text-white font-mono text-xs focus:border-zinc-950 dark:focus:border-white outline-none w-full placeholder-zinc-400 dark:placeholder-zinc-600" type="text" placeholder="Submission Date (e.g. 10 October 2026)" value={coverDetails.date} onChange={e => setCoverDetails({ ...coverDetails, date: e.target.value })} />

                            <button onClick={() => window.print()} className="mt-4 bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 py-3 rounded-xl font-bold tracking-widest uppercase shadow-sm transition-all flex items-center justify-center gap-2">Print Document</button>
                        </div>

                        <div className="flex-1 bg-zinc-200 dark:bg-[#18181B] p-4 md:p-8 overflow-auto print:p-0 print:bg-white print:m-0 print:overflow-visible">
                            <div className="min-w-[210mm] flex justify-center items-start">
                                {/* A4 Paper */}
                                <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl px-[20mm] pb-[20mm] pt-[15mm] text-black font-sans relative print:shadow-none print:w-[210mm] print:h-[297mm] print:p-0 flex flex-col justify-start">
                                    <div className="text-center mb-16">
                                        <img src="/logo.png" alt="University Logo" className="h-40 mx-auto mb-4 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                        <h2 className="text-[20px] font-bold uppercase tracking-widest leading-tight">DEPARTMENT OF STATISTICS</h2>
                                        <h1 className="text-[32px] font-black uppercase tracking-widest mt-1">JAGANNATH UNIVERSITY</h1>
                                    </div>

                                    <div className="w-[90%] mx-auto space-y-8 text-[22px] mt-8" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
                                        <div className="flex gap-4">
                                            <span className="font-bold italic w-44 shrink-0 flex justify-between items-end"><span>Assignment no</span><span>:</span></span>
                                            <span className="flex-1 min-h-[30px] border-b border-black outline-none flex items-end">{coverDetails.assignmentNo}</span>
                                        </div>
                                        <div className="flex gap-4">
                                            <span className="font-bold italic w-44 shrink-0 flex justify-between items-end"><span>Course Name</span><span>:</span></span>
                                            <span className="flex-1 min-h-[30px] border-b border-black outline-none flex items-end">{coverDetails.courseName}</span>
                                        </div>
                                        <div className="flex gap-4">
                                            <span className="font-bold italic w-44 shrink-0 flex justify-between items-end"><span>Course Code</span><span>:</span></span>
                                            <span className="flex-1 min-h-[30px] border-b border-black outline-none flex items-end">{coverDetails.courseCode}</span>
                                        </div>
                                        <div className="flex gap-4 items-start">
                                            <span className="font-bold italic w-44 shrink-0 mt-1 flex justify-between"><span>Submitted to</span><span>:</span></span>
                                            <span className="flex-1 whitespace-pre-wrap leading-tight border-b border-black outline-none min-h-[30px] mt-1">{coverDetails.submittedTo}</span>
                                        </div>
                                        <div className="flex gap-4 items-start">
                                            <span className="font-bold italic w-44 shrink-0 mt-1 flex justify-between"><span>Submitted by</span><span>:</span></span>
                                            <span className="flex-1 whitespace-pre-wrap leading-tight border-b border-black outline-none min-h-[30px] mt-1">{coverDetails.submittedBy}</span>
                                        </div>
                                        <div className="flex gap-4">
                                            <span className="font-bold italic w-44 shrink-0 flex justify-between items-end"><span>ID</span><span>:</span></span>
                                            <span className="flex-1 min-h-[30px] border-b border-black outline-none flex items-end">{coverDetails.studentId}</span>
                                        </div>
                                        <div className="flex gap-4 mt-12">
                                            <span className="font-bold italic w-44 shrink-0 flex justify-between items-end"><span>Submission Date</span><span>:</span></span>
                                            <span className="flex-1 min-h-[30px] border-b border-black outline-none flex items-end">{coverDetails.date}</span>
                                        </div>
                                    </div>

                                    <div className="absolute bottom-8 right-8">
                                        <img src="/logo.png" alt="Bottom Logo" className="h-16 opacity-30 object-contain grayscale" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 🎓 Academic & AI Superpower Modals */}
            <GpaCalculatorModal
                isOpen={showGpaModal}
                onClose={() => setShowGpaModal(false)}
            />

            {selectedFile && (
                <>
                    <QuizModal
                        isOpen={showQuizModal}
                        onClose={() => setShowQuizModal(false)}
                        courseId={selectedFile.id}
                        fileTitle={selectedFile.title}
                        courseCode={selectedFile.course_code || 'General'}
                        pdfUrl={selectedFile.pdf_url}
                    />

                    <CheatSheetModal
                        isOpen={showCheatSheetModal}
                        onClose={() => setShowCheatSheetModal(false)}
                        courseId={selectedFile.id}
                        fileTitle={selectedFile.title}
                        courseCode={selectedFile.course_code || 'General'}
                        pdfUrl={selectedFile.pdf_url}
                    />

                    <FlashcardsModal
                        isOpen={showFlashcardsModal}
                        onClose={() => setShowFlashcardsModal(false)}
                        courseId={selectedFile.id}
                        fileTitle={selectedFile.title}
                        courseCode={selectedFile.course_code || 'General'}
                        pdfUrl={selectedFile.pdf_url}
                    />
                </>
            )}

            {/* ⚡ Floating AI Notification Toast */}
            <AnimatePresence>
                {aiNotice && (
                    <motion.div
                        initial={{ opacity: 0, y: 30, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-zinc-800 dark:border-zinc-200 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm font-medium tracking-wide max-w-[90vw]"
                    >
                        <Sparkles size={18} className="shrink-0" />
                        <span>{aiNotice}</span>
                        <button
                            onClick={() => setAiNotice(null)}
                            className="p-1 rounded-lg hover:bg-white/10 dark:hover:bg-black/10 transition ml-2"
                        >
                            <X size={14} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

        </motion.div>
    );
}