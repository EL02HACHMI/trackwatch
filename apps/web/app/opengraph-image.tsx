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
        <div style={{ color: "#0f8f83", fontSize: 34, fontWeight: 700 }}>TrackWatch</div>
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
