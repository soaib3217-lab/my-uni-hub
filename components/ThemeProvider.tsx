"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MotionConfig } from "framer-motion";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
    theme: ThemeMode;
    setTheme: (theme: ThemeMode) => void;
    toggleTheme: () => void;
    mounted: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: "light",
    setTheme: () => {},
    toggleTheme: () => {},
    mounted: false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setThemeState] = useState<ThemeMode>("light");
    const [mounted, setMounted] = useState(false);
    const transitionTimerRef = useRef<number | null>(null);

    const applyThemeToDom = (next: ThemeMode) => {
        try {
            localStorage.setItem("statnotes_theme", next);
        } catch {}
        document.documentElement.classList.toggle("dark", next === "dark");
        document.documentElement.style.colorScheme = next;
    };

    useEffect(() => {
        try {
            const stored = localStorage.getItem("statnotes_theme");
            const initial: ThemeMode = stored === "dark" ? "dark" : "light";
            setThemeState(initial);
            document.documentElement.classList.toggle("dark", initial === "dark");
            document.documentElement.style.colorScheme = initial;
        } catch {
            document.documentElement.classList.remove("dark");
            document.documentElement.style.colorScheme = "light";
        }
        setMounted(true);

        return () => {
            if (transitionTimerRef.current !== null) {
                window.clearTimeout(transitionTimerRef.current);
            }
        };
    }, []);

    const setTheme = (next: ThemeMode) => {
        if (typeof document !== "undefined" && "startViewTransition" in document) {
            try {
                (document as any).startViewTransition(() => {
                    flushSync(() => {
                        setThemeState(next);
                    });
                    applyThemeToDom(next);
                });
                return;
            } catch {
                // Fall back to synchronized CSS transition if View Transition fails
            }
        }

        if (typeof document !== "undefined") {
            if (transitionTimerRef.current !== null) {
                window.clearTimeout(transitionTimerRef.current);
            }
            document.documentElement.classList.add("theme-transitioning");
            transitionTimerRef.current = window.setTimeout(() => {
                document.documentElement.classList.remove("theme-transitioning");
                transitionTimerRef.current = null;
            }, 460);
        }
        setThemeState(next);
        applyThemeToDom(next);
    };

    const toggleTheme = () => {
        setTheme(theme === "dark" ? "light" : "dark");
    };

    return (
        <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, mounted }}>
            <MotionConfig reducedMotion="never">
                {children}
            </MotionConfig>
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
