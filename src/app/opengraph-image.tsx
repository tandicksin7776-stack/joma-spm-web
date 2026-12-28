import { ImageResponse } from "next/og";

export const alt = "JomA+ · SPM KSSM Question Bank, Timed Mock Exams & Revision Notes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)",
          color: "#ffffff",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "76px",
              height: "76px",
              borderRadius: "20px",
              background: "rgba(255,255,255,0.16)",
              border: "2px solid rgba(255,255,255,0.28)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "38px",
              fontWeight: 900,
              color: "#34d399",
            }}
          >
            A+
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "0.14em", color: "#c7d2fe" }}>
              MALAYSIAN SPM KSSM · FORM 1–5
            </div>
            <div style={{ fontSize: "58px", fontWeight: 900, lineHeight: 1.05 }}>JomA+</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "980px" }}>
          <div style={{ fontSize: "40px", fontWeight: 800, lineHeight: 1.2, color: "#ffffff" }}>
            Instant SPM Practice, Timed Mock Exams &amp; Formula Revision Notes
          </div>
          <div style={{ fontSize: "24px", color: "#e0e7ff", lineHeight: 1.4 }}>
            Audited against KPM KSSM syllabus with step-by-step explanations, Mistake Review &amp;
            private DELIMa PDF matching.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          {[
            "16 KSSM Subjects",
            "378 Chapters",
            "4,158 Verified Questions",
            "1,692 Formulas",
            "Offline PWA",
          ].map((pill) => (
            <div
              key={pill}
              style={{
                padding: "10px 22px",
                borderRadius: "999px",
                background: "rgba(15,23,42,0.38)",
                border: "1.5px solid rgba(255,255,255,0.25)",
                fontSize: "20px",
                fontWeight: 700,
                color: "#f8fafc",
              }}
            >
              {pill}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
