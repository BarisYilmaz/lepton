import { lepton } from "../../src";

describe("lepton.url()", () => {
  test("accepts absolute http(s)", () => {
    const s = lepton.url();
    expect(s.parse("https://example.com")).toBe("https://example.com");
    expect(s.parse("http://sub.domain.org/path?q=1#x")).toBeTruthy();
  });

  test("rejects missing protocol by default", () => {
    const s = lepton.url();
    expect(() => s.parse("example.com")).toThrow(/Invalid URL/);
  });

  test("allows protocol-optional when configured", () => {
    const s = lepton.url({ requireProtocol: false });
    expect(s.parse("example.com")).toBe("example.com");
  });

  test("relative allowed when configured", () => {
    const s = lepton.url({ allowRelative: true });
    expect(s.parse("/foo/bar")).toBe("/foo/bar");
    expect(s.parse("../baz")).toBe("../baz");
  });

  test("protocol allow-list", () => {
    const s = lepton.url({ protocols: ["https:"] });
    expect(() => s.parse("http://x.com")).toThrow();
    expect(s.parse("https://x.com")).toBe("https://x.com");
  });

  test("localhost handling", () => {
    const s = lepton.url({ requireProtocol: false, allowHostWithoutDot: true });
    expect(s.parse("localhost:3000")).toBe("localhost:3000");
  });
});