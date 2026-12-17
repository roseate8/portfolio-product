import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Map from '../assets/js/components/Map.js';
import Page from '../assets/js/components/Page.js';

function makeTree() {
    return {
        uuid: 'root-0',
        uri: '/',
        title: 'Root',
        summary: 'Home',
        type: 'root',
        isFeatured: true,
        children: [
            {
                uuid: 'ind-1',
                uri: 'nodes/industry',
                title: 'Industry Work',
                summary: 'Product roles',
                type: 'path',
                isFeatured: true,
                children: [
                    {
                        uuid: 'ts-1',
                        uri: 'nodes/thoughtspot',
                        title: 'ThoughtSpot',
                        summary: 'Analytics',
                        type: 'entity',
                        isFeatured: true,
                        children: []
                    }
                ]
            },
            {
                uuid: 'res-1',
                uri: 'nodes/research',
                title: 'Research',
                summary: 'Papers',
                type: 'research',
                isFeatured: true,
                isConnected: true,
                children: []
            }
        ]
    };
}

function getNodeEl(uri) {
    return document.querySelector(`.node[data-uri="${uri}"]`);
}

function getLinks() {
    return Array.from(document.querySelectorAll('svg.map-lines path.link'));
}

describe('Map.renderMap D3 update class synchronization', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        document.body.innerHTML = '<div class="map-container"><svg class="map-lines"></svg></div>';
        Map.previousNodes = new Set();
        Map.previousLinks = new Set();
        Map.currentNode = null;
        Page.visitedUris = [];
    });

    afterEach(() => {
        Map.simulation?.stop();
        Map.simulation = null;
        vi.useRealTimers();
    });

    it('adds .current-node and .ancestor-link when selecting an already-rendered node', () => {
        const tree = makeTree();
        Map.renderMap(tree);
        vi.advanceTimersByTime(1000);

        const industryEl = getNodeEl('nodes/industry');
        expect(industryEl.classList.contains('current-node')).toBe(false);
        expect(industryEl.classList.contains('node-visible')).toBe(true);

        Map.currentNode = tree.children[0];
        Map.renderMap(tree);

        expect(industryEl.classList.contains('current-node')).toBe(true);
        expect(industryEl.classList.contains('node-visible')).toBe(true);
        expect(industryEl.classList.contains('previously-visible')).toBe(true);

        const links = getLinks();
        const rootToIndustry = links.find(el => el.__data__?.target?.data?.uri === 'nodes/industry');
        expect(rootToIndustry.classList.contains('ancestor-link')).toBe(true);
        expect(rootToIndustry.classList.contains('link-visible')).toBe(true);
        expect(rootToIndustry.classList.contains('previously-visible')).toBe(true);
    });

    it('removes stale .current-node, .connected-node, and .ancestor-link on subsequent navigation or reset', () => {
        const tree = makeTree();
        Map.renderMap(tree);
        vi.advanceTimersByTime(1000);

        // Select Industry Work
        Map.currentNode = tree.children[0];
        Map.renderMap(tree);

        const industryEl = getNodeEl('nodes/industry');
        const researchEl = getNodeEl('nodes/research');
        expect(industryEl.classList.contains('current-node')).toBe(true);
        expect(researchEl.classList.contains('connected-node')).toBe(true);

        // Switch selection to Research (no longer marked isConnected) and mark Industry visited
        Page.visitedUris.push('nodes/industry');
        const updatedTree = makeTree();
        updatedTree.children[1].isConnected = false;
        Map.currentNode = updatedTree.children[1];
        Map.renderMap(updatedTree);

        expect(industryEl.classList.contains('current-node')).toBe(false);
        expect(industryEl.classList.contains('visited')).toBe(true);
        expect(researchEl.classList.contains('current-node')).toBe(true);
        expect(researchEl.classList.contains('connected-node')).toBe(false);

        // Reset to homepage (no current node)
        Map.currentNode = null;
        Map.renderMap(updatedTree);

        expect(researchEl.classList.contains('current-node')).toBe(false);
        const links = getLinks();
        expect(links.some(el => el.classList.contains('ancestor-link'))).toBe(false);
    });

    it('does not let a pending enter setTimeout clobber .current-node or .ancestor-link after a fast re-render', () => {
        const tree = makeTree();

        // Mirrors direct URL load in Map.initialize: initial render followed immediately by setCurrentNodeByUri
        Map.renderMap(tree);
        Map.currentNode = tree.children[0];
        Map.renderMap(tree);

        const industryEl = getNodeEl('nodes/industry');
        const rootToIndustry = getLinks().find(el => el.__data__?.target?.data?.uri === 'nodes/industry');

        expect(industryEl.classList.contains('current-node')).toBe(true);
        expect(rootToIndustry.classList.contains('ancestor-link')).toBe(true);

        // Advance past the initial enter animation delay (100-700ms)
        vi.advanceTimersByTime(1000);

        expect(industryEl.classList.contains('current-node')).toBe(true);
        expect(industryEl.classList.contains('node-visible')).toBe(true);
        expect(rootToIndustry.classList.contains('ancestor-link')).toBe(true);
        expect(rootToIndustry.classList.contains('link-visible')).toBe(true);
    });
});
