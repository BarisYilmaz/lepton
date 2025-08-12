import { lepton } from "../../src";

describe("lepton.email()", () => {
    test("accepts simple valid emails", () => {
        const s = lepton.email();
        expect(s.parse("user@example.com")).toBe("user@example.com");
        expect(s.parse("a.b-c_d+tag@sub.domain.org")).toBeTruthy();
    });

    test("rejects invalid basics", () => {
        const s = lepton.email();
        expect(() => s.parse("")).toThrow(/Invalid email/);
        expect(() => s.parse("noatsymbol")).toThrow();
        expect(() => s.parse("user@")).toThrow();
        expect(() => s.parse("@domain.com")).toThrow();
        expect(() => s.parse("user..dot@example.com")).toThrow();
        expect(() => s.parse(".user@example.com")).toThrow();
        expect(() => s.parse("user.@example.com")).toThrow();
    });

    test("plus alias control", () => {
        const strict = lepton.email({ allowPlusAlias: false });
        expect(() => strict.parse("user+tag@example.com")).toThrow();
        const lax = lepton.email({ allowPlusAlias: true });
        expect(lax.parse("user+tag@example.com")).toBeTruthy();
    });

    test("quoted local (optional)", () => {
        const s = lepton.email({ allowQuotedLocal: true });
        expect(s.parse('"John Doe"@example.com')).toBeTruthy();
    });

    test("unicode domain (IDN) allowed by default", () => {
        const s = lepton.email();
        expect(s.parse("user@bücher.example")).toBeTruthy(); // gets punycoded via URL
    });

    test("requireTld default", () => {
        const s = lepton.email();
        expect(() => s.parse("user@localhost")).toThrow();
    });

    test("allowHostWithoutDot", () => {
        const s = lepton.email({ allowHostWithoutDot: true });
        expect(s.parse("user@localhost")).toBe("user@localhost");
    });

    test("IP-literal domain (optional)", () => {
        const s = lepton.email({ allowIpDomain: true });
        expect(s.parse("user@[127.0.0.1]")).toBeTruthy();
        expect(s.parse("user@[IPv6:2001:db8::1]")).toBeTruthy();
    });
});
