import { ImageResponse } from "next/og";

export const size = {
  width: 64,
  height: 64
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f8f83",
          color: "white",
          fontSize: 34,
          fontWeight: 800,
          fontFamily: "Arial",
          borderRadius: 12
        }}
      >
        T
      </div>
    ),
    size
  );
}
