"use client";

import { ArrowUpRight, CirclePlay } from "lucide-react";
import { useState } from "react";
import { pwaBrandName } from "../navigation-brand";
import type { Locale } from "../i18n";

const videoId = "koC0ajOFESw";
const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
const audiences = [
  { label: "Partners", title: "Partnerflow", text: "Bekijk hoe jachthavens en andere partners kunnen samenwerken met NauticSecure." },
  { label: "Kopers", title: "Koperstraject", text: "Volg de stappen van je eerste interesse tot de overdracht van je boot." },
  { label: "Verkopers", title: "Verkoperstraject", text: "Bekijk welke begeleiding beschikbaar is tijdens de presentatie en verkoop van je boot." },
];

export function VideoWalkthrough({ initialAudience = 0, locale = "nl" }: { initialAudience?: 0 | 1 | 2; locale?: Locale }) {
  const [active, setActive] = useState<number>(initialAudience);
  const [playing, setPlaying] = useState(false);
  const en = locale === "en";
  const options = en ? [
    {label:"Partners",title:"Partner journey",text:"See how marinas and other partners work with NauticSecure."},
    {label:"Buyers",title:"Buyer journey",text:"Follow the steps from your first enquiry to the transfer of your boat."},
    {label:"Sellers",title:"Seller journey",text:"Explore the guidance available when presenting and selling your boat."},
  ] : audiences;
  const audience = options[active];
  if (pwaBrandName === "Schepenkring") return null;

  return (
    <section className="reference-width reference-video" aria-labelledby="video-title">
      <div className="reference-video-header">
        <div>
          <p className="eyebrow">{en ? "Video introduction" : "Video-introductie"}</p>
          <h2 id="video-title">{en ? "See how NauticSecure works." : "Bekijk hoe NauticSecure werkt."}</h2>
          <p>{en ? "Choose your role to learn about the journey." : "Kies je rol voor meer informatie over het traject."}</p>
        </div>
        <div className="reference-video-tabs" role="group" aria-label="Kies je rol">
          {options.map(({ label }, index) => (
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
        <button className="reference-video-frame reference-video-preview" type="button" onClick={() => setPlaying(true)} aria-label={en ? "Play introduction video" : "Introductievideo afspelen"}>
          <CirclePlay size={26} aria-hidden="true" />
          <strong>{audience.title}</strong>
          <span>{audience.text}</span>
        </button>
      )}
      <div className="reference-video-details">
        <div aria-live="polite"><p className="eyebrow">{en ? "Your journey" : "Doelgroepuitleg"}</p><h3>{audience.title}</h3><p>{audience.text}</p></div>
        <div className="button-group">
          <button className="button button-dark" type="button" onClick={() => setPlaying(!playing)}>{en ? (playing ? "Close video" : "Play video") : (playing ? "Sluit video" : "Video afspelen")}</button>
          <a className="button button-outline" href={videoUrl} target="_blank" rel="noreferrer">{en ? "Open on YouTube" : "Open op YouTube"} <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
