import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Map from '../assets/js/components/Map.js';
import Page from '../assets/js/components/Page.js';

describe('Map.renderMap label escaping', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <svg class="map-lines"></svg>
            <div class="map-container"></div>
        `;
        Map.previousNodes = new Set();
        Map.previousLinks = new Set();
        Map.currentNode = null;
        Map.nodeSize = 10;
        Page.visitedUris = [];
    });

    afterEach(() => {
        Map.simulation?.stop();
    });

    it('escapes HTML in title and summary on initial node render', () => {
        const maliciousTitle = '<img src=x onerror="alert(1)">Title';
        const maliciousSummary = '<script>alert(2)</script><b>Summary</b>';

        Map.renderMap({
            uuid: 'root-1',
            uri: 'nodes/root',
            title: 'Root',
            summary: 'Home',
            type: 'root',
            children: [
                {
                    uuid: 'child-1',
                    uri: 'nodes/xss-node',
                    title: maliciousTitle,
                    summary: maliciousSummary,
                    type: 'project',
                },
            ],
        });

        const label = document.querySelector('[data-uri="nodes/xss-node"] .node-label');
        expect(label).not.toBeNull();
        expect(label.querySelector('img, script, b')).toBeNull();
        expect(label.querySelector('h2').textContent).toBe(maliciousTitle);
        expect(label.querySelector('h3').textContent).toBe(maliciousSummary);
    });

    it('escapes HTML in title and summary when updating existing nodes', () => {
        const initialTree = {
            uuid: 'root-1',
            uri: 'nodes/root',
            title: 'Root',
            summary: 'Home',
            type: 'root',
            children: [
                {
                    uuid: 'child-1',
                    uri: 'nodes/xss-node',
                    title: 'Safe Title',
                    summary: 'Safe Summary',
                    type: 'project',
                },
            ],
        };

        Map.renderMap(initialTree);

        const updatedTitle = '<svg onload="alert(1)">Updated</svg>';
        const updatedSummary = '<a href="javascript:alert(2)">Click</a>';

        Map.renderMap({
            ...initialTree,
            children: [
                {
                    uuid: 'child-1',
                    uri: 'nodes/xss-node',
                    title: updatedTitle,
                    summary: updatedSummary,
                    type: 'project',
                },
            ],
        });

        const label = document.querySelector('[data-uri="nodes/xss-node"] .node-label');
        expect(label).not.toBeNull();
        expect(label.querySelector('svg, a')).toBeNull();
        expect(label.querySelector('h2').textContent).toBe(updatedTitle);
        expect(label.querySelector('h3').textContent).toBe(updatedSummary);
    });
});

describe('Page.buildMedia image URL sanitization', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        document.body.innerHTML = `
            <div class="page"></div>
            <div class="main-content-inner"><div class="page-content"></div></div>
        `;
        Page.firstLoad = false;
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('blocks dangerous protocols in image smallImage URLs', () => {
        Page.buildMedia({
            media: [
                { type: 'image/png', smallImage: 'javascript:alert(1)', alt: 'js' },
                { type: 'image/png', smallImage: 'data:text/html,<script>alert(1)</script>', alt: 'data-html' },
                { type: 'image/svg+xml', smallImage: 'data:image/svg+xml,<svg onload=alert(1)>', alt: 'data-svg' },
            ],
        });

        vi.runAllTimers();

        const imgs = Array.from(document.querySelectorAll('.media-item img'));
        expect(imgs).toHaveLength(3);
        for (const img of imgs) {
            expect(img.getAttribute('src')).toBeNull();
        }
    });

    it('preserves safe http(s) and relative image URLs', () => {
        Page.buildMedia({
            media: [
                { type: 'image/jpeg', smallImage: 'https://example.com/photo.jpg', alt: 'remote' },
                { type: 'image/png', smallImage: '/assets/img/local.png', alt: 'local' },
            ],
        });

        vi.runAllTimers();

        const imgs = Array.from(document.querySelectorAll('.media-item img'));
        expect(imgs).toHaveLength(2);
        expect(imgs[0].getAttribute('src')).toBe('https://example.com/photo.jpg');
        expect(imgs[1].getAttribute('src')).toBe('/assets/img/local.png');
    });
});
