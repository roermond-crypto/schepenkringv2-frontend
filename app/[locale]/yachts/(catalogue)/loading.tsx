import "../../../yacht-market.css";
export default function Loading() {
  return <main id="inhoud" className="reference-width yacht-market" aria-busy="true"><p role="status">Jachten laden…</p><div className="yacht-market-grid">{[1,2,3,4].map(item => <div key={item} className="market-skeleton" />)}</div></main>;
}
