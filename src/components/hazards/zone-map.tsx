import { CRATER, LABELS, ZONES } from "@/data/merapi";
import type { Point } from "@/lib/geo";
import { SAFE_SHELTERS } from "@/lib/zones";

const [WEST, EAST, NORTH, SOUTH] = [110.243, 110.547, -7.405, -7.802];
const WIDTH = 400;
/** Pixels for a degree. North to south a degree is longer than west to east. */
const X = WIDTH / (EAST - WEST);
const Y = X / Math.cos((7.6 * Math.PI) / 180);
const HEIGHT = Math.round((NORTH - SOUTH) * Y);
const KM = Y / 111.195;
const put = ({ lat, lon }: Point) => ({ x: (lon - WEST) * X, y: (NORTH - lat) * Y });
const outline = (level: 1 | 2 | 3) => ZONES[level].map((ring) => `M${ring.map(([lon, lat]) => { const p = put({ lat: lat!, lon: lon! }); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join("L")}Z`).join("");
const DRAWN = { 1: outline(1), 2: outline(2), 3: outline(3) };
const crater = put(CRATER);
const words = "fill-ink font-sans text-[12px] font-bold";

/** The zones, the shelters and you, in one picture that needs no map tiles. North is up. */
export function ZoneMap({ place, goal }: { place: Point | null; goal: (Point & { name: string }) | null }) {
  const me = place ? put(place) : null;
  const end = goal ? put(goal) : null;
  const angle = me && end ? Math.atan2(end.y - me.y, end.x - me.x) : 0;
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-canvas">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="mx-auto block w-full max-w-[480px]" role="img" aria-label={`Hazard zones of Merapi and ${SAFE_SHELTERS.length} shelters south of them${goal ? `. An arrow leads from you to ${goal.name}` : ""}`}>
        <path d={DRAWN[1]} fillRule="evenodd" fill="var(--moderate)" fillOpacity=".3" stroke="var(--moderate)" strokeWidth=".8" />
        <path d={DRAWN[2]} fillRule="evenodd" fill="var(--moderate)" fillOpacity=".16" stroke="var(--moderate)" strokeWidth="1" />
        <path d={DRAWN[3]} fillRule="evenodd" fill="var(--orange)" fillOpacity=".42" stroke="var(--orange)" strokeWidth="1.6" />
        {[10, 20].map((km) => <circle key={km} cx={crater.x} cy={crater.y} r={km * KM} fill="none" stroke="var(--muted)" strokeWidth=".9" strokeDasharray="1 5" strokeLinecap="round" />)}
        <path d="M-7 5 0-7 7 5Z" transform={`translate(${crater.x} ${crater.y})`} fill="var(--ink)" stroke="var(--canvas)" strokeWidth="1.5" />
        <g stroke="var(--canvas)" strokeWidth="3.5" paintOrder="stroke" strokeLinejoin="round" className={words}>
          <text x={crater.x + 10} y={crater.y + 4}>Crater</text>
          {LABELS.map(({ name, lat, lon }) => <text key={name} {...put({ lat, lon })}>{name}</text>)}
          <text x="66" y="66" className="fill-muted font-mono text-[11px]">20 km</text>
          <text x={crater.x + 7.4 * KM} y={crater.y - 7.4 * KM} className="fill-muted font-mono text-[11px]">10 km</text>
        </g>
        {SAFE_SHELTERS.map((shelter) => { const p = put(shelter); return <path key={shelter.name} d="M-4.4 4V-.6L0-4.6 4.4-.6V4Z" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} fill="var(--emerald)" stroke="var(--canvas)" strokeWidth="1" />; })}
        {me && end ? (
          <g>
            <path d={`M${me.x} ${me.y}L${end.x - Math.cos(angle) * 14} ${end.y - Math.sin(angle) * 14}`} stroke="var(--canvas)" strokeWidth="7" />
            <path d={`M${me.x} ${me.y}L${end.x - Math.cos(angle) * 14} ${end.y - Math.sin(angle) * 14}`} stroke="var(--ink)" strokeWidth="3" />
            <path d="M0 0-13-7V7Z" transform={`translate(${end.x - Math.cos(angle) * 6} ${end.y - Math.sin(angle) * 6}) rotate(${(angle * 180) / Math.PI})`} fill="var(--ink)" stroke="var(--canvas)" strokeWidth="1.5" />
          </g>
        ) : null}
        {me ? <g transform={`translate(${me.x} ${me.y})`}><circle r="7" fill="var(--ink)" stroke="var(--canvas)" strokeWidth="2.5" /><text x="11" y="4" stroke="var(--canvas)" strokeWidth="4" paintOrder="stroke" className={words}>You</text></g> : null}
        <g transform={`translate(${WIDTH - 22} 26)`}><path d="M0-14 5 0H-5Z" fill="var(--ink)" /><text y="13" textAnchor="middle" className={words}>N</text></g>
      </svg>
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line px-4 py-3 text-[13px] font-semibold text-muted">
        <span className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] border border-orange bg-orange/40" />KRB III</span>
        <span className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] border border-moderate bg-moderate/15" />KRB II</span>
        <span className="flex items-center gap-2"><i className="h-2 w-4 rounded-[3px] border border-moderate bg-moderate/40" />KRB I, along rivers</span>
        <span className="flex items-center gap-2"><svg viewBox="-6 -6 12 12" className="size-4" aria-hidden="true"><path d="M-4.4 4V-.6L0-4.6 4.4-.6V4Z" fill="var(--emerald)" /></svg>Shelter</span>
      </figcaption>
    </figure>
  );
}
