"use client";

import { useEffect, RefObject } from "react";

/**
 * Inertial wheel-scroll interpolation driven by requestAnimationFrame.
 * Works smoothly even when Windows "Animation effects" (prefers-reduced-motion) are turned OFF.
 */
export function useSmoothWheelScroll(
    containerRef: RefObject<HTMLElement | null>,
    enabled = true
) {
    useEffect(() => {
        const el = containerRef.current;
        if (!el || !enabled) return;

        // Prevent CSS smooth-scrolling from fighting per-frame rAF scrollTop updates
        const prevScrollBehavior = el.style.scrollBehavior;
        el.style.scrollBehavior = "auto";

        let targetScrollTop = el.scrollTop;
        let currentScrollTop = el.scrollTop;
        let rafId: number | null = null;
        let isAnimating = false;
        let lastTime = 0;

        const stopAnimation = () => {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            isAnimating = false;
            currentScrollTop = el.scrollTop;
            targetScrollTop = el.scrollTop;
        };

        const hasScrollableAncestor = (target: EventTarget | null): boolean => {
            let node = target as HTMLElement | null;
            while (node && node !== el) {
                if (
                    node.tagName === "TEXTAREA" ||
                    node.tagName === "SELECT" ||
                    node.tagName === "IFRAME"
                ) {
                    return true;
                }
                const style = window.getComputedStyle(node);
                const overflowY = style.overflowY;
                if (
                    (overflowY === "auto" || overflowY === "scroll") &&
                    node.scrollHeight > node.clientHeight + 2
                ) {
                    return true;
                }
                node = node.parentElement;
            }
            return false;
        };

        const tick = (now: number) => {
            const dt = lastTime > 0 ? Math.max(0.001, Math.min((now - lastTime) / 1000, 0.05)) : 1 / 60;
            lastTime = now;

            const diff = targetScrollTop - currentScrollTop;
            if (Math.abs(diff) < 0.08) {
                el.scrollTop = targetScrollTop;
                currentScrollTop = targetScrollTop;
                isAnimating = false;
                rafId = null;
                lastTime = 0;
                return;
            }
            const factor = 1 - Math.exp(-6.2 * dt);
            currentScrollTop += diff * factor;
            el.scrollTop = currentScrollTop;
            rafId = requestAnimationFrame(tick);
        };

        const onWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey || e.deltaY === 0) return;
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
            if (hasScrollableAncestor(e.target)) return;

            const maxScroll = el.scrollHeight - el.clientHeight;
            if (maxScroll <= 0) return;

            e.preventDefault();

            if (!isAnimating) {
                currentScrollTop = el.scrollTop;
                targetScrollTop = el.scrollTop;
                lastTime = 0;
            }

            const deltaMultiplier = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? el.clientHeight : 1;
            const delta = e.deltaY * deltaMultiplier * 1.05;
            targetScrollTop = Math.max(0, Math.min(maxScroll, targetScrollTop + delta));

            if (!isAnimating) {
                isAnimating = true;
                rafId = requestAnimationFrame(tick);
            }
        };

        const onNativeScroll = () => {
            if (!isAnimating) {
                currentScrollTop = el.scrollTop;
                targetScrollTop = el.scrollTop;
            }
        };

        el.addEventListener("wheel", onWheel, { passive: false });
        el.addEventListener("scroll", onNativeScroll, { passive: true });
        el.addEventListener("pointerdown", stopAnimation, { passive: true });
        el.addEventListener("touchstart", stopAnimation, { passive: true });
        window.addEventListener("keydown", stopAnimation, { passive: true });

        return () => {
            el.removeEventListener("wheel", onWheel);
            el.removeEventListener("scroll", onNativeScroll);
            el.removeEventListener("pointerdown", stopAnimation);
            el.removeEventListener("touchstart", stopAnimation);
            window.removeEventListener("keydown", stopAnimation);
            if (rafId !== null) cancelAnimationFrame(rafId);
            el.style.scrollBehavior = prevScrollBehavior;
        };
    }, [containerRef, enabled]);
}
