import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630
};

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
          justifyContent: "center",
          background: "#f7f9fb",
          color: "#16202a",
          padding: 72,
          fontFamily: "Arial"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#0f8f83",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <svg width="58" height="58" viewBox="0 0 40 40" fill="none">
              <path
                d="M7.8 20c3.3-5.2 7.4-7.8 12.2-7.8S28.9 14.8 32.2 20c-3.3 5.2-7.4 7.8-12.2 7.8S11.1 25.2 7.8 20Z"
                fill="rgba(255,255,255,0.16)"
                stroke="white"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle cx="20" cy="20" r="4.4" fill="white" />
              <path d="M15.2 22.3 18.4 19l3.1 2.5 4.2-5.9" fill="none" stroke="#f9b24e" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="30.5" cy="9.5" r="3.5" fill="#f9b24e" />
            </svg>
          </div>
          <div style={{ display: "flex", color: "#16202a", fontSize: 42, fontWeight: 800 }}>
            <span>Track</span>
            <span style={{ color: "#0f8f83" }}>Watch</span>
          </div>
        </div>
        <div style={{ marginTop: 32, maxWidth: 920, fontSize: 72, lineHeight: 1.05, fontWeight: 800 }}>
          Surveillez prix, stocks et changements web.
        </div>
        <div style={{ marginTop: 28, maxWidth: 820, fontSize: 32, lineHeight: 1.35, color: "#52616f" }}>
          Recevez une alerte quand une information importante change.
        </div>
      </div>
    ),
    size
  );
}
