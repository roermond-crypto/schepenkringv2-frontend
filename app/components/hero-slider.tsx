"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type HeroSlide = {
  label: string;
  title: string;
  description: string;
  image: string;
  action: { label: string; href: string };
  secondary?: { label: string; href: string };
};

export function HeroSlider({ slides }: { slides: readonly [HeroSlide, ...HeroSlide[]] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const slide = slides[index];
  const rotating = playing && !hovered && !focused;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % slides.length), 7000);
    return () => window.clearTimeout(timer);
  }, [index, rotating, slides.length]);

  function select(next: number) {
    setPlaying(false);
    setIndex((next + slides.length) % slides.length);
  }

  return (
    <section
      className="hero-slider"
      aria-label="Ontdek NauticSecure"
      aria-roledescription="carrousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        select(index + (event.key === "ArrowLeft" ? -1 : 1));
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        const touch = event.changedTouches[0];
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) select(index + (dx < 0 ? 1 : -1));
      }}
      onTouchCancel={() => { touchStart.current = null; }}
    >
      <div className="hero-slider-media">
        {slides.map(({ image }, position) => (
          <Image key={image} className={index === position ? "is-active" : undefined} src={image} alt="" fill sizes="100vw" preload={position === 0} />
        ))}
      </div>
      <div className="container hero-slider-inner" aria-live={rotating ? "off" : "polite"}>
        <div className="hero-slider-copy" key={slide.label}>
          <p className="eyebrow"><span />{slide.label}</p>
          <h1>{slide.title}</h1>
          <p>{slide.description}</p>
          <div className="button-group">
            <Link className="button button-primary" href={slide.action.href}>{slide.action.label}<ArrowUpRight size={18} aria-hidden="true" /></Link>
            {slide.secondary && <Link className="button button-outline" href={slide.secondary.href}>{slide.secondary.label}</Link>}
          </div>
        </div>
      </div>
      <div className="container hero-slider-controls" role="group" aria-label="Diabediening">
        <div className="hero-slider-dots">
          {slides.map(({ label }, position) => (
            <button key={label} type="button" aria-label={label} aria-current={index === position ? "true" : undefined} onClick={() => select(position)}><span /></button>
          ))}
        </div>
        <div className="hero-slider-arrows">
          <button type="button" aria-label={playing ? "Automatisch afspelen pauzeren" : "Automatisch afspelen starten"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
          </button>
          <button type="button" aria-label="Vorige dia" onClick={() => select(index - 1)}><ArrowLeft size={19} aria-hidden="true" /></button>
          <button type="button" aria-label="Volgende dia" onClick={() => select(index + 1)}><ArrowRight size={19} aria-hidden="true" /></button>
        </div>
      </div>
    </section>
  );
}
