"use client";
import { useEffect } from "react";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function hasSaveData() {
  if (!("connection" in navigator)) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

export function LandingEffects() {
  useEffect(() => {
    if (window.matchMedia(REDUCED_MOTION).matches) return;

    const cleanups: Array<() => void> = [];
    const finePointer = window.matchMedia(FINE_POINTER);
    const limitedData = hasSaveData();

    const progress = document.querySelector<HTMLElement>("[data-landing-progress]");
    if (progress) {
      let frame = 0;
      const update = () => {
        frame = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
        progress.style.transform = `scaleX(${ratio})`;
      };
      const schedule = () => {
        if (frame === 0) frame = requestAnimationFrame(update);
      };
      update();
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
      cleanups.push(() => {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        if (frame !== 0) cancelAnimationFrame(frame);
      });
    }

    const parallax = document.querySelector<HTMLElement>("[data-parallax]");
    if (parallax) {
      const speed = Number(parallax.dataset.parallax ?? "0.05");
      let frame = 0;
      let applied = 0;
      const update = () => {
        frame = 0;
        const rect = parallax.getBoundingClientRect();
        const layoutTop = rect.top + window.scrollY - applied;
        const offset = clamp(
          (layoutTop + rect.height / 2 - (window.scrollY + window.innerHeight / 2)) * -speed,
          -64,
          64,
        );
        applied = offset;
        parallax.style.setProperty("--parallax-y", `${offset.toFixed(1)}px`);
      };
      const schedule = () => {
        if (frame === 0) frame = requestAnimationFrame(update);
      };
      update();
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
      cleanups.push(() => {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        if (frame !== 0) cancelAnimationFrame(frame);
      });
    }

    const glow = document.querySelector<HTMLElement>("[data-landing-glow]");
    if (glow && finePointer.matches && !limitedData) {
      const move = (event: PointerEvent) => {
        glow.dataset.active = "true";
        glow.style.setProperty("--glow-x", `${event.clientX}px`);
        glow.style.setProperty("--glow-y", `${event.clientY}px`);
      };
      const hide = () => {
        delete glow.dataset.active;
      };
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", hide);
      cleanups.push(() => {
        window.removeEventListener("pointermove", move);
        document.documentElement.removeEventListener("pointerleave", hide);
      });
    }

    const tilt = document.querySelector<HTMLElement>("[data-tilt]");
    if (tilt && finePointer.matches && !limitedData) {
      const max = 6;
      const onEnter = () => {
        tilt.dataset.tiltActive = "true";
      };
      const onMove = (event: PointerEvent) => {
        const rect = tilt.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        tilt.style.setProperty("--tilt-x", `${(-y * max).toFixed(2)}deg`);
        tilt.style.setProperty("--tilt-y", `${(x * max).toFixed(2)}deg`);
      };
      const onLeave = () => {
        tilt.dataset.tiltActive = "false";
        tilt.style.setProperty("--tilt-x", "0deg");
        tilt.style.setProperty("--tilt-y", "0deg");
      };
      tilt.addEventListener("pointerenter", onEnter);
      tilt.addEventListener("pointermove", onMove);
      tilt.addEventListener("pointerleave", onLeave);
      cleanups.push(() => {
        tilt.removeEventListener("pointerenter", onEnter);
        tilt.removeEventListener("pointermove", onMove);
        tilt.removeEventListener("pointerleave", onLeave);
      });
    }

    if (finePointer.matches && !limitedData) {
      for (const target of document.querySelectorAll<HTMLElement>("[data-spotlight]")) {
        const onMove = (event: PointerEvent) => {
          const rect = target.getBoundingClientRect();
          target.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
          target.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
        };
        target.addEventListener("pointermove", onMove);
        cleanups.push(() => target.removeEventListener("pointermove", onMove));
      }
    }

    if (!finePointer.matches) {
      const onPointerDown = (event: PointerEvent) => {
        if (!(event.target instanceof Element)) return;
        const target = event.target.closest<HTMLElement>("[data-ripple]");
        if (!target) return;
        const rect = target.getBoundingClientRect();
        const ink = document.createElement("span");
        ink.className = "landing-ripple";
        ink.style.left = `${event.clientX - rect.left}px`;
        ink.style.top = `${event.clientY - rect.top}px`;
        ink.addEventListener("animationend", () => ink.remove(), { once: true });
        target.appendChild(ink);
      };
      document.addEventListener("pointerdown", onPointerDown, { passive: true });
      cleanups.push(() => document.removeEventListener("pointerdown", onPointerDown));
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  return (
    <>
      <div aria-hidden data-landing-glow className="landing-glow" />
      <div aria-hidden className="landing-progress">
        <span data-landing-progress className="landing-progress-bar" />
      </div>
    </>
  );
}
