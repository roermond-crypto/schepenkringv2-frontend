import "../../../yacht-market.css";
export default function Loading() {
  return <main id="inhoud" className="ym-page" aria-busy="true"><div className="ym-shell" style={{ paddingBlock: "3rem" }}><p role="status" className="ym-visually-hidden">Loading…</p><div className="yacht-market-grid">{[1, 2, 3, 4, 5, 6].map(item => <div key={item} className="market-skeleton" />)}</div></div></main>;
}
