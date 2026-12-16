import { useId, type ReactNode } from "react";

type Props = {
  template?: string; note?: string; image?: string | null; mood?: string;
  weather?: string; children?: ReactNode; onEdit?: (text:string)=>void; onSave?: ()=>void;
};

export default function Postcard({template:postcardTemplate, note:dayNote="", image:dayImage,
  mood, weather, children, onEdit, onSave}: Props) {
  const clip = "stamp" + useId().replace(/[^a-z0-9_-]/gi,"");
  return (
    <div className="mx-3 mb-4">
      <svg width="0" height="0" className="absolute">
        <defs>
          <clipPath id={clip} clipPathUnits="objectBoundingBox">
            <path d="M0.04,0.02 
              Q0.06,0 0.08,0.02 Q0.10,0 0.12,0.02 Q0.14,0 0.16,0.02 Q0.18,0 0.20,0.02 
              Q0.22,0 0.24,0.02 Q0.26,0 0.28,0.02 Q0.30,0 0.32,0.02 Q0.34,0 0.36,0.02 
              Q0.38,0 0.40,0.02 Q0.42,0 0.44,0.02 Q0.46,0 0.48,0.02 Q0.50,0 0.52,0.02 
              Q0.54,0 0.56,0.02 Q0.58,0 0.60,0.02 Q0.62,0 0.64,0.02 Q0.66,0 0.68,0.02 
              Q0.70,0 0.72,0.02 Q0.74,0 0.76,0.02 Q0.78,0 0.80,0.02 Q0.82,0 0.84,0.02 
              Q0.86,0 0.88,0.02 Q0.90,0 0.92,0.02 Q0.94,0 0.96,0.02 
              L0.98,0.04 
              Q1,0.06 0.98,0.08 Q1,0.10 0.98,0.12 Q1,0.14 0.98,0.16 Q1,0.18 0.98,0.20 
              Q1,0.22 0.98,0.24 Q1,0.26 0.98,0.28 Q1,0.30 0.98,0.32 Q1,0.34 0.98,0.36 
              Q1,0.38 0.98,0.40 Q1,0.42 0.98,0.44 Q1,0.46 0.98,0.48 Q1,0.50 0.98,0.52 
              Q1,0.54 0.98,0.56 Q1,0.58 0.98,0.60 Q1,0.62 0.98,0.64 Q1,0.66 0.98,0.68 
              Q1,0.70 0.98,0.72 Q1,0.74 0.98,0.76 Q1,0.78 0.98,0.80 Q1,0.82 0.98,0.84 
              Q1,0.86 0.98,0.88 Q1,0.90 0.98,0.92 Q1,0.94 0.98,0.96 
              L0.96,0.98 
              Q0.94,1 0.92,0.98 Q0.90,1 0.88,0.98 Q0.86,1 0.84,0.98 Q0.82,1 0.80,0.98 
              Q0.78,1 0.76,0.98 Q0.74,1 0.72,0.98 Q0.70,1 0.68,0.98 Q0.66,1 0.64,0.98 
              Q0.62,1 0.60,0.98 Q0.58,1 0.56,0.98 Q0.54,1 0.52,0.98 Q0.50,1 0.48,0.98 
              Q0.46,1 0.44,0.98 Q0.42,1 0.40,0.98 Q0.38,1 0.36,0.98 Q0.34,1 0.32,0.98 
              Q0.30,1 0.28,0.98 Q0.26,1 0.24,0.98 Q0.22,1 0.20,0.98 Q0.18,1 0.16,0.98 
              Q0.14,1 0.12,0.98 Q0.10,1 0.08,0.98 Q0.06,1 0.04,0.98 
              L0.02,0.96 
              Q0,0.94 0.02,0.92 Q0,0.90 0.02,0.88 Q0,0.86 0.02,0.84 Q0,0.82 0.02,0.80 
              Q0,0.78 0.02,0.76 Q0,0.74 0.02,0.72 Q0,0.70 0.02,0.68 Q0,0.66 0.02,0.64 
              Q0,0.62 0.02,0.60 Q0,0.58 0.02,0.56 Q0,0.54 0.02,0.52 Q0,0.50 0.02,0.48 
              Q0,0.46 0.02,0.44 Q0,0.42 0.02,0.40 Q0,0.38 0.02,0.36 Q0,0.34 0.02,0.32 
              Q0,0.30 0.02,0.28 Q0,0.26 0.02,0.24 Q0,0.22 0.02,0.20 Q0,0.18 0.02,0.16 
              Q0,0.14 0.02,0.12 Q0,0.12 0.02,0.10 Q0,0.08 0.02,0.06 Q0,0.04 0.02,0.02 Z" />
          </clipPath>
        </defs>
      </svg>

      <div
        className="relative"
        style={{
          filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.12))",
        }}
      >
        <div
          className="p-3"
          style={{
            clipPath: "url(#" + clip + ")",
            background: postcardTemplate === "love" ? "#fce7f3" :
                        postcardTemplate === "dark" ? "#18181b" : "#dbeafe",
          }}
        >
          <div
            className="rounded-lg overflow-hidden"
            style={{
              background: postcardTemplate === "love" ? "#fff1f2" :
                          postcardTemplate === "dark" ? "#09090b" : "#eff6ff",
            }}
          >
            {/* Photo */}
            <div className="aspect-[4/3] relative bg-zinc-200 group">
              <img
                src={dayImage || "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&q=80"}
                alt="Postcard"
                className="w-full h-full object-cover"
              />
              {children}
            </div>

            {/* Text */}
            <div className="px-4 pt-3 pb-1">
              <textarea
                value={dayNote}
                readOnly={!onEdit}
                aria-label="Postcard message"
                onChange={(e) => onEdit?.(e.target.value)}
                onBlur={onSave}
                className="w-full text-[16px] leading-snug bg-transparent resize-none outline-none min-h-[64px] italic [field-sizing:content]"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  color: postcardTemplate === "love" ? "#9d174d" :
                         postcardTemplate === "dark" ? "#e4e4e7" : "#1e40af",
                }}
                placeholder={onEdit ? "Write about your day..." : ""}
              />
            </div>

            {/* Mood badge */}
            <div className="px-4 pb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                <span>{mood==="focused"?"🎯":mood==="peaceful"?"🌿":"💡"}</span>
                <span>{mood==="focused"?"Focused":mood==="peaceful"?"Peaceful":"Creative & Inspired"}{weather ? ` · ${weather}` : ""}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
