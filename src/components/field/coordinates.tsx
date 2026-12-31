"use client";

import { CopyButton } from "@/components/ui/copy-button";
import { dmsText, plusCode, utmText } from "@/lib/coordinates";
import { decimal } from "@/lib/format";
import type { Point } from "@/lib/geo";

/** One place in the four forms that rescuers and maps use. The one that people read out over a radio comes first. */
export function Coordinates({ point }: { point: Point }) {
  const { lat, lon } = decimal(point.lat, point.lon);
  const utm = utmText(point);
  const [south, east] = [dmsText(point.lat, "lat"), dmsText(point.lon, "lon")];
  return (
    <dl>
      <div className="flex items-start gap-2 pb-3">
        <div className="min-w-0 flex-1"><dt className="text-[12px] font-semibold text-muted">Degrees, minutes, seconds</dt><dd className="readout mt-1 text-[23px] leading-[1.25] font-bold min-[400px]:text-[27px]">{south}<br />{east}</dd></div>
        <CopyButton text={`${south}, ${east}`} name="DMS" />
      </div>
      {([["UTM, WGS 84", utm, "UTM"], ["Decimal", `${lat}, ${lon}`, "decimal"], ["Plus Code", plusCode(point), "Plus Code"]] as const).map(([label, value, name]) => value ? (
        <div key={label} className="flex items-center gap-2 border-t border-line py-1.5">
          <div className="min-w-0 flex-1"><dt className="text-[12px] font-semibold text-muted">{label}</dt><dd className="readout text-[16px] font-bold [overflow-wrap:anywhere] min-[400px]:text-[18px]">{value}</dd></div>
          <CopyButton text={name === "decimal" ? `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}` : value} name={name} />
        </div>
      ) : null)}
    </dl>
  );
}
