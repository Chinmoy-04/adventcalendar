import type { PictureIcon as Icon } from "@/lib/contracts/extra-games-new";
import { heartPath } from "../../scene/heart";

/** Original little pictures for picture clues, drawn on a 40 × 40 box centred on 0,0. Classes come from the caller. */
export function PictureIcon({ icon, fill, line }: { icon: Icon; fill: string; line: string }) {
  switch (icon) {
    case "eye":
      return (
        <g>
          <path d="M-17 0 C -9 -11 9 -11 17 0 C 9 11 -9 11 -17 0 Z" className={line} />
          <circle r="6.5" className={fill} />
          <circle cx="2" cy="-2" r="2" fill="#fff" />
          {[-12, -6, 0, 6, 12].map((x) => (
            <path key={x} d={`M${x} ${-8.5 + Math.abs(x) * 0.25} l${x / 6} -4`} className={line} />
          ))}
        </g>
      );
    case "ewe": // front on, with a bow: a girl sheep
      return (
        <g>
          <path d="M-5 11 L-5 18 M5 11 L5 18" className={line} />
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={Math.cos(a) * 11} cy={Math.sin(a) * 9} r="5.4" className={line} style={{ fill: "#fff" }} />;
          })}
          <ellipse rx="12" ry="10" fill="#fff" />
          <path d="M-6 -2 C -14 -5 -14 3 -6 2 Z M6 -2 C 14 -5 14 3 6 2 Z" className={fill} />
          <path d="M-6 -3 C -6 -8 6 -8 6 -3 L4.5 6 C 3 9.5 -3 9.5 -4.5 6 Z" className={fill} />
          <circle cx="-2.8" cy="-0.5" r="1.2" fill="#2a1c06" />
          <circle cx="2.8" cy="-0.5" r="1.2" fill="#2a1c06" />
          <path d="M-1.4 4.4 L0 5.6 L1.4 4.4" fill="none" stroke="#2a1c06" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M0 -9 L-7 -13 L-7 -5 Z M0 -9 L7 -13 L7 -5 Z" fill="#b8323f" />
          <circle cy="-9" r="1.8" fill="#8e2430" />
        </g>
      );
    case "bee":
      return (
        <g>
          <ellipse cx="-4" cy="-11" rx="6" ry="8" className={line} fill="#fff" transform="rotate(-25 -4 -11)" />
          <ellipse cx="5" cy="-11" rx="6" ry="8" className={line} fill="#fff" transform="rotate(25 5 -11)" />
          <ellipse rx="14" ry="9" className={fill} />
          <path d="M-5 -8.6 L-5 8.6 M2 -9 L2 9" stroke="#2a1c06" strokeWidth="3" />
          <circle cx="11" cy="-2" r="1.3" fill="#2a1c06" />
          <path d="M-14 0 L-19 0" className={line} />
        </g>
      );
    case "tea":
      return (
        <g>
          <path d="M-13 -5 L13 -5 L10 10 C 8 14 -8 14 -10 10 Z" className={fill} />
          <path d="M13 -1 C 20 -1 20 7 11 7" className={line} />
          <path d="M-18 15 L18 15" className={line} />
          <path d="M-4 -9 C -7 -12 -1 -14 -4 -18 M4 -9 C 1 -12 7 -14 4 -18" className={line} />
        </g>
      );
    case "sea":
      return (
        <g className={line}>
          {[-9, 0, 9].map((y) => (
            <path key={y} d={`M-18 ${y} C -12 ${y - 6} -6 ${y - 6} 0 ${y} C 6 ${y + 6} 12 ${y + 6} 18 ${y}`} />
          ))}
        </g>
      );
    case "pear":
      return (
        <g>
          <path d="M0 -12 C -5 -12 -6 -6 -6 -3 C -13 1 -13 16 0 16 C 13 16 13 1 6 -3 C 6 -6 5 -12 0 -12 Z" className={fill} />
          <path d="M0 -12 L1 -17" className={line} />
          <path d="M1 -15 C 6 -19 10 -16 9 -14 C 6 -13 3 -13 1 -15 Z" className={line} />
        </g>
      );
    case "knot":
      return (
        <path
          d="M-16 8 C -6 8 -2 -14 6 -12 C 14 -10 10 4 0 4 C -10 4 -14 -10 -6 -12 C 2 -14 6 8 16 8"
          className={line}
          strokeWidth="3.5"
        />
      );
    case "deer":
      return (
        <g>
          <path d="M-7 -6 L-12 -16 M-10 -12 L-16 -13 M-11 -14 L-9 -19 M7 -6 L12 -16 M10 -12 L16 -13 M11 -14 L9 -19" className={line} />
          <path d="M-8 -6 C -8 -10 8 -10 8 -6 L5 10 C 3 15 -3 15 -5 10 Z" className={fill} />
          <circle cx="-3.5" cy="-2" r="1.3" fill="#2a1c06" />
          <circle cx="3.5" cy="-2" r="1.3" fill="#2a1c06" />
          <circle cy="11" r="2.4" fill="#b8323f" />
        </g>
      );
    case "heart":
      return <path d={heartPath(0, 1, 32)} fill="#b8323f" className={line} />;
    case "leaf":
      return (
        <g>
          <path d="M-14 14 C -16 -6 0 -16 16 -16 C 16 2 4 16 -14 14 Z" className={fill} />
          <path d="M-14 14 L10 -10 M-4 4 L-4 -4 M2 -2 L8 -2" className={line} />
        </g>
      );
    case "can":
      return (
        <g>
          <path d="M-10 -12 L-10 12 C -10 16 10 16 10 12 L10 -12" className={fill} />
          <ellipse cy="-12" rx="10" ry="3.5" className={line} fill="#fff" />
          <path d="M-10 -3 C -10 0 10 0 10 -3 M-10 4 C -10 7 10 7 10 4" className={line} />
        </g>
      );
    case "log":
      return (
        <g>
          <path d="M-14 -7 L10 -7 L10 7 L-14 7 Z" className={fill} />
          <ellipse cx="10" rx="5" ry="7" className={line} fill="#e9d2a6" />
          <ellipse cx="10" rx="2" ry="3" className={line} />
          <path d="M-10 -2 L4 -2 M-6 3 L6 3" className={line} />
        </g>
      );
    case "moon":
      return <path d="M5 -15 A 15 15 0 1 0 5 15 A 11 11 0 1 1 5 -15 Z" className={fill} />;
    case "ring":
      return (
        <g>
          <circle cy="4" r="11" className={line} strokeWidth="3" />
          <polygon points="0,-16 6,-10 0,-5 -6,-10" className={fill} />
        </g>
      );
    case "sun":
      return (
        <g>
          <circle r="8" className={fill} />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M0 -11 L0 -17" transform={`rotate(${i * 45})`} className={line} />
          ))}
        </g>
      );
    case "rose":
      return (
        <g>
          <path d="M0 4 L0 18 M0 12 C 5 9 9 11 9 13" className={line} />
          <circle cy="-3" r="10" fill="#b8323f" className={line} />
          <path d="M0 -3 m-3 0 a3 3 0 1 1 6 0 a6 6 0 1 1 -12 0" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.4" />
        </g>
      );
  }
}
