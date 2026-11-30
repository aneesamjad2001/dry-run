"use client";

import { useMemo } from "react";
import qrcode from "qrcode-generator";

const MARGIN = 4; // the quiet border scanners need, in squares

/** A QR code for `url`: dark squares on white in both themes, so any phone camera reads it. */
export function JoinQr({ url, size = 184 }: { url: string; size?: number }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    let path = "";
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return { path, count };
  }, [url]);
  const box = count + 2 * MARGIN;
  return (
    <svg role="img" aria-label="QR code to join this room" width={size} height={size} viewBox={`${-MARGIN} ${-MARGIN} ${box} ${box}`} shapeRendering="crispEdges" className="rounded-xl">
      <rect x={-MARGIN} y={-MARGIN} width={box} height={box} fill="#ffffff" />
      <path d={path} fill="#1c1a17" />
    </svg>
  );
}
