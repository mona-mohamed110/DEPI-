import { useMemo } from 'react';
import { makeQR, qrPath } from '../../utils/qr.js';

// رمز QR كـ SVG (مسار واحد)
export default function EmergencyQR({ text, size = 220, id }) {
  const q = useMemo(() => { try { return qrPath(makeQR(text, 'M'), 3); } catch { return null; } }, [text]);
  if (!q) return null;
  return (
    <svg id={id} className="em-qr" width={size} height={size} viewBox={`0 0 ${q.size} ${q.size}`} role="img" shapeRendering="crispEdges">
      <rect width={q.size} height={q.size} fill="#fff" />
      <path d={q.d} fill="#000" />
    </svg>
  );
}
