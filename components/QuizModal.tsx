"use client";

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertCircle, HelpCircle, Trophy, RotateCcw, Sparkles, ChevronRight, Database } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export interface QuizQuestion {
    id: number;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
}

export default function QuizModal({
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
    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isCached, setIsCached] = useState(false);
    const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isFinished, setIsFinished] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const fetchQuiz = async (forceRefresh = false) => {
        setIsLoading(true);
        setErrorMessage(null);
        setSelectedAnswers({});
        setCurrentIndex(0);
        setIsFinished(false);
        setIsCached(false);

        try {
            const res = await fetch('/api/ai/quiz', {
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
                    throw new Error("Quiz generation timed out. Please click retry.");
                } else if (res.status === 502) {
                    throw new Error("Server configuration error (502). Please check Netlify environment variables.");
                } else {
                    throw new Error(`Server returned HTTP ${res.status}. Please try again.`);
                }
            }

            if (res.ok && data?.success && Array.isArray(data.questions) && data.questions.length > 0) {
                setQuestions(data.questions);
                setIsCached(true);
            } else {
                throw new Error(data?.error || "Failed to load quiz questions.");
            }
        } catch (err: any) {
            console.error("Quiz fetch error:", err);
            setErrorMessage(err.message || "Failed to load AI quiz. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen && fileTitle) {
            fetchQuiz(false);
        }
    }, [isOpen, fileTitle, courseId]);

    const handleSelectOption = (qIndex: number, optionIdx: number) => {
        if (selectedAnswers[qIndex] !== undefined) return;
        setSelectedAnswers(prev => ({ ...prev, [qIndex]: optionIdx }));
    };

    const totalQuestions = questions.length;
    const answeredCount = Object.keys(selectedAnswers).length;
    const correctCount = questions.reduce((acc, q, idx) => {
        return selectedAnswers[idx] === q.correctIndex ? acc + 1 : acc;
    }, 0);

    const currentQ = questions[currentIndex];

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 dark:bg-black/80 backdrop-blur-sm">
                <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 12 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full max-w-2xl glass-modal border border-[#c59b27]/25 dark:border-white/10 rounded-3xl flex flex-col max-h-[90vh] overflow-hidden relative transform-gpu"
                >
                    <div className="gold-hairline h-[1.5px] w-full shrink-0" />
                    {/* Header */}
                    <div className="flex items-start sm:items-center justify-between p-4 sm:p-5 border-b border-[#c59b27]/15 dark:border-white/10 bg-white/40 dark:bg-white/[0.02] gap-3 shrink-0">
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-[#c59b27]/40 dark:border-transparent flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-sm">
                                <Sparkles size={18} className="sm:w-[20px] sm:h-[20px]" />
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
                                    AI Practice Quiz
                                </h3>
                                <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-full font-sans">
                                    {fileTitle}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <button
                                onClick={() => fetchQuiz(true)}
                                disabled={isLoading}
                                className="p-1.5 sm:p-2 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors text-xs font-mono"
                                title="Regenerate Quiz"
                            >
                                <RotateCcw size={15} className={isLoading ? "animate-spin" : ""} />
                            </button>
                            <button
                                onClick={onClose}
                                className="p-1.5 sm:p-2 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 rounded-xl transition-colors border border-zinc-200 dark:border-white/10"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Body */}
                    <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 overscroll-contain [scroll-behavior:auto!important] [transform:translateZ(0)] [will-change:scroll-position] [contain:content]">
                        {isLoading && (
                            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
                                <div className="relative w-14 h-14 flex items-center justify-center">
                                    <div className="absolute inset-0 rounded-full border-2 border-zinc-200 dark:border-white/15 border-t-zinc-950 dark:border-t-white animate-spin" />
                                    <HelpCircle size={20} className="text-zinc-950 dark:text-white" />
                                </div>
                                <h4 className="text-base font-semibold text-zinc-950 dark:text-white">Loading Practice Quiz...</h4>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs font-mono">
                                    Formulating conceptual questions &amp; mathematical derivations for this note.
                                </p>
                            </div>
                        )}

                        {!isLoading && errorMessage && (
                            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
                                <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
                                    <AlertCircle size={28} />
                                </div>
                                <h4 className="text-base font-semibold text-zinc-950 dark:text-white">Quiz Loading Error</h4>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md">{errorMessage}</p>
                                <button
                                    onClick={() => fetchQuiz(false)}
                                    className="px-4 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-mono flex items-center gap-2 hover:opacity-90 transition-all"
                                >
                                    <RotateCcw size={14} /> Try Again
                                </button>
                            </div>
                        )}

                        {!isLoading && !errorMessage && isFinished && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.96 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="py-10 flex flex-col items-center justify-center text-center space-y-5"
                            >
                                <div className="w-20 h-20 rounded-3xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center shadow-lg">
                                    <Trophy size={34} />
                                </div>

                                <div>
                                    <span className="text-xs font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Quiz Completed</span>
                                    <h3 className="text-3xl font-bold text-zinc-950 dark:text-white mt-1">
                                        Your Score: <span className={correctCount >= 3 ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-950 dark:text-white"}>{correctCount}</span> / {totalQuestions}
                                    </h3>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 font-mono">
                                        {correctCount === 5 ? "Outstanding mastery! Complete comprehension achieved." :
                                         correctCount >= 3 ? "Solid comprehension! Review the explanations below." :
                                         "Keep studying! Review the formulas in the Exam Cheat Sheet."}
                                    </p>
                                </div>

                                <div className="flex items-center gap-3 pt-4">
                                    <button
                                        onClick={() => fetchQuiz(false)}
                                        className="px-5 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-mono uppercase tracking-wider hover:opacity-90 transition-all flex items-center gap-2 font-semibold"
                                    >
                                        <RotateCcw size={14} /> Retake Quiz
                                    </button>
                                    <button
                                        onClick={() => setIsFinished(false)}
                                        className="px-5 py-2.5 rounded-xl bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/15 text-xs font-mono uppercase tracking-wider hover:bg-zinc-200 dark:hover:bg-white/15 transition-all"
                                    >
                                        Review Answers
                                    </button>
                                </div>
                            </motion.div>
                        )}

                        {!isLoading && !errorMessage && !isFinished && currentQ && (
                            <div className="space-y-6">
                                {/* Question Progress & Dots */}
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-mono text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                                        Question {currentIndex + 1} of {totalQuestions} • {answeredCount}/{totalQuestions} Answered
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        {questions.map((_, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => setCurrentIndex(idx)}
                                                className={`w-2.5 h-2.5 rounded-full transition-all ${
                                                    idx === currentIndex
                                                        ? 'bg-zinc-950 dark:bg-white scale-125'
                                                        : selectedAnswers[idx] !== undefined
                                                            ? selectedAnswers[idx] === questions[idx].correctIndex
                                                                ? 'bg-emerald-500'
                                                                : 'bg-rose-500'
                                                            : 'bg-zinc-300 dark:bg-white/20'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                {/* Question Title with KaTeX */}
                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10">
                                    <div className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-white leading-relaxed">
                                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                                            {currentQ.question}
                                        </ReactMarkdown>
                                    </div>
                                </div>

                                {/* Options */}
                                <div className="space-y-2.5">
                                    {currentQ.options.map((option, optIdx) => {
                                        const isSelected = selectedAnswers[currentIndex] === optIdx;
                                        const isAnswered = selectedAnswers[currentIndex] !== undefined;
                                        const isCorrect = optIdx === currentQ.correctIndex;

                                        let style = "bg-white dark:bg-white/[0.03] border-zinc-200 dark:border-white/10 hover:bg-zinc-50 dark:hover:bg-white/[0.07] text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/30";
                                        if (isAnswered) {
                                            if (isCorrect) {
                                                style = "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 dark:border-emerald-500/50 text-emerald-900 dark:text-emerald-200";
                                            } else if (isSelected) {
                                                style = "bg-rose-50 dark:bg-rose-500/15 border-rose-500 dark:border-rose-500/50 text-rose-900 dark:text-rose-200";
                                            } else {
                                                style = "bg-zinc-50 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/5 text-zinc-400 dark:text-zinc-500 opacity-60";
                                            }
                                        }

                                        return (
                                            <button
                                                key={optIdx}
                                                disabled={isAnswered}
                                                onClick={() => handleSelectOption(currentIndex, optIdx)}
                                                className={`w-full text-left p-3.5 rounded-xl border transition-all text-xs sm:text-sm font-sans flex items-center justify-between gap-3 ${style}`}
                                            >
                                                <div className="flex-1">
                                                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                                                        {option}
                                                    </ReactMarkdown>
                                                </div>
                                                {isAnswered && isCorrect && <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />}
                                                {isAnswered && isSelected && !isCorrect && <AlertCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Explanation Banner once answered */}
                                {selectedAnswers[currentIndex] !== undefined && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/10 text-xs space-y-1.5"
                                    >
                                        <div className="font-mono uppercase font-bold text-[10px] text-zinc-950 dark:text-white flex items-center gap-1.5">
                                            <HelpCircle size={12} /> Solution Explanation:
                                        </div>
                                        <div className="text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans">
                                            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                                                {currentQ.explanation}
                                            </ReactMarkdown>
                                        </div>
                                    </motion.div>
                                )}

                                {/* Bottom navigation buttons */}
                                <div className="flex items-center justify-between pt-2">
                                    <button
                                        disabled={currentIndex === 0}
                                        onClick={() => setCurrentIndex(prev => prev - 1)}
                                        className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                    >
                                        Previous
                                    </button>

                                    {currentIndex < totalQuestions - 1 ? (
                                        <button
                                            onClick={() => setCurrentIndex(prev => prev + 1)}
                                            className="px-4 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-mono hover:opacity-90 transition-all flex items-center gap-1 font-semibold"
                                        >
                                            Next <ChevronRight size={14} />
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => setIsFinished(true)}
                                            className="px-5 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold text-xs font-mono uppercase tracking-wider hover:opacity-90 transition-all"
                                        >
                                            View Final Results
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
