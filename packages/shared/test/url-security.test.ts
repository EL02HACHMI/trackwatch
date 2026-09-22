import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl } from "../src/index.js";

const resolver = async (hostname: string) => {
  if (hostname === "example.com") {
    return [{ address: "93.184.216.34", family: 4 as const }];
  }
  if (hostname === "internal.test") {
    return [{ address: "10.0.0.2", family: 4 as const }];
  }
  return [];
};

describe("SSRF protections", () => {
  it("accepts public HTTP URLs", async () => {
    await expect(assertPublicHttpUrl("https://example.com/product", resolver)).resolves.toBeInstanceOf(URL);
  });

  it("blocks localhost", async () => {
    await expect(assertPublicHttpUrl("http://localhost:3000", resolver)).rejects.toMatchObject({
      code: "URL_HOST_BLOCKED"
    });
  });

  it("blocks private DNS resolutions", async () => {
    await expect(assertPublicHttpUrl("https://internal.test", resolver)).rejects.toMatchObject({
      code: "SSRF_BLOCKED_ADDRESS"
    });
  });

  it("blocks non-standard ports", async () => {
    await expect(assertPublicHttpUrl("https://example.com:8080", resolver)).rejects.toMatchObject({
      code: "URL_PORT_BLOCKED"
    });
  });
});
