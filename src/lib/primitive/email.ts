import { LeptonString } from "./string";
import { LeptonError } from "../errors";

export type EmailOptions = {
    /** Allow + aliasing in the local part (e.g. user+tag@) — default: true */
    allowPlusAlias?: boolean;
    /** Allow quoted local parts like "John Doe"@example.com — default: false */
    allowQuotedLocal?: boolean;
    /** Allow Unicode in local part (validation is permissive) — default: true */
    allowUnicodeLocal?: boolean;
    /** Accept Unicode domains (IDN); we punycode via URL trick — default: true */
    allowUnicodeDomain?: boolean;
    /** Require a dot in the domain (i.e., TLD present) — default: true */
    requireTld?: boolean;
    /** Allow single-label hosts (e.g., localhost) — default: false */
    allowHostWithoutDot?: boolean;
    /** Allow IP-literal domains like [127.0.0.1] or [IPv6:...] — default: false */
    allowIpDomain?: boolean;
    /** Maximum total length (RFC suggests 254) — default: 254 */
    maxLength?: number;
    /** Custom error message */
    message?: string;
};

const DEFAULTS: Required<Omit<EmailOptions, "message">> = {
    allowPlusAlias: true,
    allowQuotedLocal: false,
    allowUnicodeLocal: true,
    allowUnicodeDomain: true,
    requireTld: true,
    allowHostWithoutDot: false,
    allowIpDomain: false,
    maxLength: 254,
};

function toAsciiDomain(domain: string, allowUnicode: boolean): string | null {
    // Use WHATWG URL to punycode/validate domains in both Node & browsers.
    try {
        const u = new URL(`http://${domain}`);
        const ascii = u.hostname; // already punycoded if needed
        // If Unicode is not allowed, reject if original had non-ASCII but ascii differs.
        if (!allowUnicode && /[^\x00-\x7F]/.test(domain)) return null;
        return ascii;
    } catch {
        return null;
    }
}

function isDotAtomLocal(local: string, allowPlusAlias: boolean, allowUnicodeLocal: boolean): boolean {
    // Disallow leading/trailing dot and consecutive dots
    if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;

    // Allowed characters per RFC 5322 dot-atom (simplified), optionally with Unicode.
    // ASCII set includes: A-Z a-z 0-9 and !#$%&'*+/=?^_`{|}~-
    // Optionally exclude '+' if allowPlusAlias = false.
    const plus = allowPlusAlias ? "\\+" : "";
    const asciiAtom = `[A-Za-z0-9!#$%&'*\\/${plus}=?^_\`{|}~-]+`;
    const asciiRe = new RegExp(`^(?:${asciiAtom})(?:\\.(?:${asciiAtom}))*$`);

    if (!allowUnicodeLocal) {
        return asciiRe.test(local);
    }

    // Permissive Unicode version: allow all non-control, non-space except specials and @
    // Keep dots as separators, enforce same dot rules.
    const uniAtom = `[^\\s"(),:;<>@[\\]\\\\]+`; // rough but effective; excludes specials
    const uniRe = new RegExp(`^(?:${uniAtom})(?:\\.(?:${uniAtom}))*$`, "u");
    return uniRe.test(local);
}

function isQuotedLocal(local: string): boolean {
    // RFC 5322 quoted-string (simplified): " qcontent " with escapes allowed
    // Accept visible ASCII + spaces, with backslash-escaped anything.
    return /^"([\x20-\x21\x23-\x5B\x5D-\x7E]|\\[\x00-\x7F])*"$/.test(local);
}

function isIpLiteralDomain(domain: string): boolean {
    // [127.0.0.1] or [IPv6:...]
    if (!domain.startsWith("[") || !domain.endsWith("]")) return false;
    const inner = domain.slice(1, -1);
    if (inner.startsWith("IPv6:")) {
        const addr = inner.slice(5);
        // Very loose IPv6 check
        return /^[0-9A-Fa-f:]+$/.test(addr) && addr.includes(":");
    }
    // IPv4
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(inner)) return false;
    return inner.split(".").every((n) => Number(n) >= 0 && Number(n) <= 255);
}

function validateEmailCore(input: string, opts: EmailOptions = {}): boolean {
    const o = { ...DEFAULTS, ...opts };
    const s = input.trim();

    // Quick length bound
    if (s.length === 0 || s.length > o.maxLength) return false;
    if (s.includes("\r") || s.includes("\n")) return false;

    // Disallow display-name formats by default (e.g., John <a@b.c>)
    // If you want to support them later, you can add an acceptDisplayName option.
    if (s.includes("<") || s.includes(">")) return false;

    const at = s.indexOf("@");
    if (at <= 0 || at !== s.lastIndexOf("@") || at === s.length - 1) return false;

    const local = s.slice(0, at);
    const domain = s.slice(at + 1);

    // Local part length (1..64)
    if (local.length === 0 || local.length > 64) return false;

    // Domain length (1..255)
    if (domain.length === 0 || domain.length > 255) return false;

    if (
        !o.allowPlusAlias &&
        local.includes("+") &&
        !(o.allowQuotedLocal && isQuotedLocal(local))
    ) {
        return false;
    }

    // Local validation
    const localOk =
        (o.allowQuotedLocal && isQuotedLocal(local)) ||
        isDotAtomLocal(local, o.allowPlusAlias, o.allowUnicodeLocal);
    if (!localOk) return false;

    // Domain validation
    if (o.allowIpDomain && isIpLiteralDomain(domain)) {
        return true;
    }


    const ascii = toAsciiDomain(domain, o.allowUnicodeDomain);
    if (!ascii) return false;

    // Split labels, enforce RFC-ish label rules
    const labels = ascii.split(".");
    if (labels.some((lbl) => lbl.length === 0 || lbl.length > 63)) return false;
    if (labels.some((lbl) => !/^[A-Za-z0-9-]+$/.test(lbl))) return false;
    if (labels.some((lbl) => lbl.startsWith("-") || lbl.endsWith("-"))) return false;

    const hasDot = labels.length > 1;
    if (o.requireTld && !hasDot && !o.allowHostWithoutDot) return false;

    return true;
}

export class LeptonEmail extends LeptonString {
    private _emailOptions: EmailOptions;

    constructor(options?: EmailOptions) {
        super();
        this._emailOptions = options ?? {};
    }

    override parse(input: unknown): string {
        const s = super.parse(input as string);
        if (!validateEmailCore(s, this._emailOptions)) {
            throw LeptonError.create(this._emailOptions.message ?? "Invalid email");
        }
        return s;
    }
}

/**
 * Creates a schema for UTF-8 email strings
 * @returns A schema for UTF-8 email strings
 */
export function email(options?: EmailOptions): LeptonEmail {
    return new LeptonEmail(options);
}
