import { describe, it, expect } from "vitest";
import { isValidGifUrl } from "./chatMedia";
describe("GIF links", () => {
  it("accepts Giphy and Tenor GIF links", () => {
    expect(isValidGifUrl("https://media.giphy.com/media/abc/giphy.gif")).toBe(true);
    expect(isValidGifUrl("https://media.tenor.com/x/y.gif")).toBe(true);
  });
  it("rejects other sites", () => {
    expect(isValidGifUrl("https://evil.com/a.gif")).toBe(false);
    expect(isValidGifUrl("http://media.giphy.com/a.gif")).toBe(false);
  });
});
