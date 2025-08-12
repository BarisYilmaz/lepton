import { LeptonError } from "../errors";
import { LeptonString } from "./string";

export type UrlOptions = {
    protocols?: string[]; // ['http:', 'https:', ...]
    requireProtocol?: boolean; // default true
    allowRelative?: boolean; // default false
    allowHostWithoutDot?: boolean; // default false (e.g., localhost)
    message?: string; // custom error message
};

function isLikelyRelative(s: string) {
    return s.startsWith("/") || s.startsWith("./") || s.startsWith("../");
}

function isValidURL(
    s: string,
    {
        protocols = ["http:", "https:", "ws:", "wss:", "ftp:"],
        requireProtocol = true,
        allowRelative = false,
        allowHostWithoutDot = false,
    }: UrlOptions = {},
): boolean {
    if (allowRelative && isLikelyRelative(s)) return true;

    // If protocol is optional, prepend 'http://' for parsing, then check later.
    const candidate = requireProtocol || s.includes("://") ? s : `http://${s}`;

    let u: URL;
    try {
        u = new URL(candidate);
    } catch {
        return false;
    }

    if (!protocols.includes(u.protocol)) return false;

    if (requireProtocol && !s.includes("://")) return false;

    const host = u.hostname;
    const hasDot = host.includes(".");
    if (!hasDot && !allowHostWithoutDot) return false;
    if (host.endsWith(".") || host.startsWith(".")) return false;

    return true;
}

export class LeptonUrl extends LeptonString {
    private _urlOptions: UrlOptions;

    constructor(options?: UrlOptions) {
        super();
        this._urlOptions = options ?? {};
    }

    // Inherit all string checks (min/max/regex/etc.) from LeptonString.
    // Just add URL validation on top during parse.
    override parse(input: unknown): string {
        const s = super.parse(input as string);
        if (!isValidURL(s, this._urlOptions)) {
            throw LeptonError.create(this._urlOptions.message ?? "Invalid URL");
        }
        return s;
    }
}

/**
 * Creates a schema for UTF-8 url strings
 * @returns A schema for UTF-8 url strings
 */
export function url(options?: UrlOptions): LeptonUrl {
	return new LeptonUrl(options);
}
