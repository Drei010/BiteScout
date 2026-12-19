"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function BurgerReveal() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = root.current!;
    const stage = canvas.current!;
    const caption = label.current!;
    const fill = bar.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let disposed = false;
    let scene: ReturnType<typeof import("./burger-scene").mountBurger>;
    let tween: gsap.core.Tween | undefined;

    const stop = () => {
      const active = tween?.scrollTrigger?.isActive;
      observer.disconnect();
      tween?.scrollTrigger?.kill();
      scene?.dispose();
      scene = undefined;
      section.dataset.motion = "still";
      if (active && !disposed) section.scrollIntoView({ behavior: "instant" });
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      import("./burger-scene").then(({ mountBurger }) => {
        if (disposed || !motion.matches || scene) return;
        scene = mountBurger(stage);
        if (!scene) return stop();

        const state = { progress: 0 };
        const update = () => {
          const name = scene!.draw(state.progress);
          fill.style.transform = `scaleX(${state.progress})`;
          if (caption.textContent !== name) caption.textContent = name;
        };
        tween = gsap.to(state, {
          progress: 1,
          ease: "none",
          onUpdate: update,
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () => "+=" + (section.clientHeight - section.firstElementChild!.clientHeight),
            scrub: 0.32,
          },
        });
        // Start at the restored scroll position even if Three.js loaded late.
        tween.progress(tween.scrollTrigger!.progress, true);
        update();
        section.dataset.motion = "ready";
      }).catch(stop);
    }, { rootMargin: "120% 0px" });

    const syncMotion = () => {
      if (!motion.matches) return stop();
      section.dataset.motion = "loading";
      observer.observe(section);
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);
    stage.addEventListener("webglcontextlost", stop);
    return () => {
      disposed = true;
      motion.removeEventListener("change", syncMotion);
      stage.removeEventListener("webglcontextlost", stop);
      stop();
    };
  }, []);

  return (
    <section className="burger-reveal-section" id="burger" ref={root} aria-labelledby="burger-reveal-heading">
      <div className="burger-reveal-frame">
        <div className="burger-reveal-copy">
          <p className="eyebrow">Built one layer at a time</p>
          <h2 id="burger-reveal-heading">Watch the <br />good stuff <br /><em>come together.</em></h2>
          <p className="reveal-copy-text">A toasted bun. Crisp greens. Sharp onion. Melted cheese. A hard-seared patty. Every layer earns its place before the whole bite comes together.</p>
          <div className="burger-progress" aria-hidden="true">
            <span ref={label} />
            <span className="burger-track"><span ref={bar} /></span>
          </div>
        </div>
        <div className="burger-reveal-stage" aria-hidden="true">
          <Image className="burger-reveal-poster" src="/images/burger/whole-burger.png" alt="" fill sizes="(max-width: 800px) 90vw, 54vw" />
          <canvas ref={canvas} />
        </div>
      </div>
    </section>
  );
}
