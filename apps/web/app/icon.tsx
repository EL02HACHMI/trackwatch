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
          borderRadius: 14,
          position: "relative"
        }}
      >
        <svg width="52" height="52" viewBox="0 0 40 40" fill="none">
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
    ),
    size
  );
}
