"use client";

import { ArrowUpRight, CirclePlay } from "lucide-react";
import { useState } from "react";

const videoId = "koC0ajOFESw";
const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
const audiences = [
  { label: "Partners", title: "Partnerflow", text: "Bekijk hoe jachthavens en andere partners kunnen samenwerken met NauticSecure." },
  { label: "Kopers", title: "Koperstraject", text: "Volg de stappen van je eerste interesse tot de overdracht van je boot." },
  { label: "Verkopers", title: "Verkoperstraject", text: "Bekijk welke begeleiding beschikbaar is tijdens de presentatie en verkoop van je boot." },
];

export function VideoWalkthrough({ initialAudience = 0 }: { initialAudience?: 0 | 1 | 2 }) {
  const [active, setActive] = useState<number>(initialAudience);
  const [playing, setPlaying] = useState(false);
  const audience = audiences[active];

  return (
    <section className="reference-width reference-video" aria-labelledby="video-title">
      <div className="reference-video-header">
        <div>
          <p className="eyebrow">Video-introductie</p>
          <h2 id="video-title">Bekijk hoe NauticSecure werkt.</h2>
          <p>Kies je rol voor meer informatie over het traject.</p>
        </div>
        <div className="reference-video-tabs" role="group" aria-label="Kies je rol">
          {audiences.map(({ label }, index) => (
            <button key={label} type="button" aria-pressed={index === active} onClick={() => setActive(index)}>{label}</button>
          ))}
        </div>
      </div>
      {playing ? (
        <iframe
          className="reference-video-frame"
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
          title="NauticSecure introductievideo"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button className="reference-video-frame reference-video-preview" type="button" onClick={() => setPlaying(true)} aria-label="Introductievideo afspelen">
          <CirclePlay size={26} aria-hidden="true" />
          <strong>{audience.title}</strong>
          <span>{audience.text}</span>
        </button>
      )}
      <div className="reference-video-details">
        <div aria-live="polite"><p className="eyebrow">Doelgroepuitleg</p><h3>{audience.title}</h3><p>{audience.text}</p></div>
        <div className="button-group">
          <button className="button button-dark" type="button" onClick={() => setPlaying(!playing)}>{playing ? "Sluit video" : "Video afspelen"}</button>
          <a className="button button-outline" href={videoUrl} target="_blank" rel="noreferrer">Open op YouTube <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
