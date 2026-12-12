"use client";

import React, { RefObject } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";

interface ScrollReactiveBackgroundProps {
    scrollContainerRef: RefObject<HTMLElement | null>;
}

export default function ScrollReactiveBackground({
    scrollContainerRef,
}: ScrollReactiveBackgroundProps) {
    const { scrollYProgress } = useScroll({
        container: scrollContainerRef,
    });

    const smoothProgress = useSpring(scrollYProgress, {
        stiffness: 75,
        damping: 26,
        mass: 0.45,
    });

    const gridTranslateY = useTransform(smoothProgress, [0, 1], [0, -72]);
    const veilTranslateY = useTransform(smoothProgress, [0, 1], [-24, 140]);
    const veilTranslateX = useTransform(smoothProgress, [0, 1], [-20, 60]);
    const veilScale = useTransform(smoothProgress, [0, 0.5, 1], [1, 1.12, 0.96]);
    const waveTranslateY = useTransform(smoothProgress, [0, 1], [20, -60]);
    const waveTranslateX = useTransform(smoothProgress, [0, 1], [0, -35]);

    return (
        <>
            {/* 1. Hairline top scroll progress bar (above scrollable cards) */}
            <motion.div
                aria-hidden="true"
                style={{ scaleX: smoothProgress }}
                className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#8a6518] via-[#d4a843] to-[#b8860b] dark:from-white/70 dark:via-white dark:to-white/70 origin-left z-30"
            />

            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden z-0 select-none"
            >
                {/* Subtle warm champagne / silver base wash */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#f8f3e8]/60 via-transparent to-[#f3ead5]/70 dark:from-white/[0.04] dark:via-transparent dark:to-white/[0.03]" />

            {/* 2. Parallax architectural dot grid */}
            <motion.div
                style={{ y: gridTranslateY }}
                className="
                    absolute -top-24 -bottom-24 inset-x-0 will-change-transform transform-gpu
                    bg-[radial-gradient(rgba(154,114,32,0.22)_1px,transparent_1px)]
                    dark:bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)]
                    [background-size:24px_24px]
                    opacity-80 dark:opacity-75
                "
            />

            {/* 2b. Dark mode diagonal white light ray */}
            <motion.div
                style={{ y: veilTranslateY, x: veilTranslateX }}
                className="
                    hidden dark:block absolute -inset-24 will-change-transform transform-gpu
                    bg-[linear-gradient(115deg,transparent_25%,rgba(255,255,255,0.07)_48%,rgba(255,255,255,0.02)_58%,transparent_75%)]
                "
            />

            {/* 3. Primary champagne-gold / white luminance veil */}
            <motion.div
                style={{
                    y: veilTranslateY,
                    x: veilTranslateX,
                    scale: veilScale,
                }}
                className="
                    absolute top-[-8%] right-[4%] w-[580px] h-[580px] rounded-full will-change-transform transform-gpu
                    bg-[radial-gradient(circle_at_center,rgba(212,168,67,0.26)_0%,rgba(229,190,92,0.1)_45%,transparent_72%)]
                    dark:bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.06)_45%,transparent_72%)]
                "
            />

            {/* 3a. Mid-left ambient golden / white orb behind the resource grid for visible frosted glass refraction */}
            <motion.div
                style={{
                    y: gridTranslateY,
                    scale: veilScale,
                }}
                className="
                    absolute top-[28%] left-[12%] w-[520px] h-[520px] rounded-full will-change-transform transform-gpu
                    bg-[radial-gradient(circle_at_center,rgba(232,197,116,0.24)_0%,rgba(184,134,11,0.08)_48%,transparent_72%)]
                    dark:bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.045)_48%,transparent_72%)]
                "
            />

            {/* 3b. Bottom-right champagne / silver ambient veil (opposite parallax) */}
            <motion.div
                style={{
                    y: waveTranslateY,
                    x: waveTranslateX,
                }}
                className="
                    absolute bottom-[-12%] right-[14%] w-[520px] h-[520px] rounded-full will-change-transform transform-gpu
                    bg-[radial-gradient(circle_at_center,rgba(212,168,67,0.22)_0%,rgba(184,134,11,0.06)_50%,transparent_72%)]
                    dark:bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.13)_0%,rgba(255,255,255,0.04)_50%,transparent_72%)]
                "
            />

            {/* 4. Minimalist statistical Gaussian contour lines */}
            <motion.svg
                style={{ y: waveTranslateY, x: waveTranslateX }}
                viewBox="0 0 1200 420"
                fill="none"
                preserveAspectRatio="none"
                className="absolute bottom-[-40px] left-[-5%] w-[110%] h-[340px] text-[#9a7220] dark:text-white opacity-[0.16] dark:opacity-[0.14] will-change-transform transform-gpu"
            >
                <path
                    d="M0 340 C240 340 340 120 600 120 C860 120 960 340 1200 340"
                    stroke="currentColor"
                    strokeWidth="1.25"
                />
                <path
                    d="M0 375 C270 375 380 185 620 185 C860 185 970 375 1200 375"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                />
                <path
                    d="M0 300 C210 300 320 70 580 70 C840 70 950 300 1200 300"
                    stroke="currentColor"
                    strokeWidth="0.9"
                />
            </motion.svg>
            </div>
        </>
    );
}
