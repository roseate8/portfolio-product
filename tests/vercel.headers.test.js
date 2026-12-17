import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const vercelConfig = JSON.parse(
    readFileSync(join(process.cwd(), 'vercel.json'), 'utf8')
);

/**
 * Converts a Vercel `headers[].source` pattern (path-to-regexp subset) into an
 * anchored RegExp while keeping parenthesized regex groups intact and escaping
 * literal characters outside groups.
 */
function sourceToRegExp(source) {
    let pattern = '';
    let i = 0;

    while (i < source.length) {
        if (source[i] === '(') {
            let depth = 1;
            let j = i + 1;
            while (j < source.length && depth > 0) {
                if (source[j] === '\\') {
                    j += 2;
                    continue;
                }
                if (source[j] === '(') depth += 1;
                else if (source[j] === ')') depth -= 1;
                j += 1;
            }
            pattern += source.slice(i, j);
            i = j;
        } else {
            pattern += source[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            i += 1;
        }
    }

    return new RegExp(`^${pattern}$`);
}

/**
 * Evaluates `vercel.json` header rules in declaration order for a request path.
 * Per Vercel's routing semantics, later matching rules override earlier ones
 * for the same header name (case-insensitive).
 */
function resolveHeaders(config, requestPath) {
    const resolved = new Map();

    for (const rule of config.headers || []) {
        if (!sourceToRegExp(rule.source).test(requestPath)) continue;
        for (const header of rule.headers || []) {
            resolved.set(header.key.toLowerCase(), header.value);
        }
    }

    return Object.fromEntries(resolved);
}

describe('vercel.json Cache-Control headers', () => {
    it('revalidates the unhashed /assets/data/portfolio.json fallback instead of caching it for a year', () => {
        const headers = resolveHeaders(vercelConfig, '/assets/data/portfolio.json');
        const cacheControl = headers['cache-control'];

        expect(cacheControl).toBeDefined();
        expect(cacheControl).not.toMatch(/\bimmutable\b/i);
        expect(cacheControl).toMatch(/\bmax-age=0\b/i);
        expect(cacheControl).toMatch(/\bmust-revalidate\b/i);
    });

    it('keeps 1-year immutable caching for hashed Vite build assets under /assets/', () => {
        const hashedAssets = [
            '/assets/main-DpYFyyH5.js',
            '/assets/main-GK73n0zZ.css',
            '/assets/daisy-C9_JBiRn.svg',
            '/assets/SpaceGrotesk-VariableFont_wght-DIScfSlK.ttf'
        ];

        for (const assetPath of hashedAssets) {
            const headers = resolveHeaders(vercelConfig, assetPath);
            expect(headers['cache-control']).toBe('public, max-age=31536000, immutable');
        }
    });

    it('does not apply asset Cache-Control rules to HTML routes', () => {
        expect(resolveHeaders(vercelConfig, '/')['cache-control']).toBeUndefined();
        expect(resolveHeaders(vercelConfig, '/nodes/industry')['cache-control']).toBeUndefined();
    });
});
