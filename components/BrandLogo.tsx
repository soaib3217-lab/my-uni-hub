"use client";

import React from "react";

interface BrandLogoProps {
    compact?: boolean;
    size?: "sm" | "md" | "lg";
    className?: string;
}

export default function BrandLogo({
    compact = false,
    size = "md",
    className = "",
}: BrandLogoProps) {
    const boxSize =
        size === "sm"
            ? "w-7 h-7 rounded-lg"
            : size === "lg"
            ? "w-10 h-10 rounded-xl"
            : "w-8 h-8 rounded-lg";

    const svgSize = size === "sm" ? 16 : size === "lg" ? 22 : 18;

    return (
        <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
            <div
                className={`${boxSize} bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center shrink-0 border border-[#c59b27]/45 ring-1 ring-[#d4a843]/25 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] dark:border-white/20 dark:ring-0 dark:shadow-sm transition-colors duration-300`}
            >
                <svg
                    width={svgSize}
                    height={svgSize}
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                >
                    {/* Minimalist baseline axis */}
                    <line
                        x1="3.5"
                        y1="17.5"
                        x2="20.5"
                        y2="17.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        opacity="0.4"
                    />
                    {/* Minimalist Gaussian bell-curve monogram */}
                    <path
                        d="M3.5 17.5C6.8 17.5 8.1 6.5 12 6.5C15.9 6.5 17.2 17.5 20.5 17.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    {/* Mean / peak indicator */}
                    <circle cx="12" cy="6.5" r="1.45" className="fill-[#e5be5c] dark:fill-[#b8860b]" />
                </svg>
            </div>

            <div className="flex items-baseline gap-0.5 leading-none">
                <span
                    className={`${
                        compact ? "text-sm" : size === "lg" ? "text-xl" : "text-base"
                    } font-semibold tracking-tight text-zinc-950 dark:text-white transition-colors duration-300`}
                >
                    STAT
                </span>
                <span className="text-[#b8860b] dark:text-zinc-500 font-light text-xs">·</span>
                <span
                    className={`${
                        compact ? "text-sm" : size === "lg" ? "text-xl" : "text-base"
                    } font-medium tracking-[0.14em] uppercase text-zinc-600 dark:text-zinc-300 transition-colors duration-300`}
                >
                    NOTES
                </span>
            </div>
        </div>
    );
}
