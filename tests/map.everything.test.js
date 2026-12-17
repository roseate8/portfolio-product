import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Map from '../assets/js/components/Map.js';
import Page from '../assets/js/components/Page.js';
import Router from '../assets/js/utils/Router.js';
import Slider from '../assets/js/components/Slider.js';
import { fetchPortfolioTree } from '../backend/supabase.js';
import { makeRows, makeClient } from './fixtures/rows.js';

function setupDom() {
    document.body.className = '';
    document.body.innerHTML = `
        <div class="map-container">
            <svg class="map-lines"></svg>
        </div>
        <div class="page">
            <div class="page-container">
                <div class="main-content"></div>
            </div>
        </div>
        <div class="slider-container">
            <input type="range" class="date-slider" min="0" max="1" value="1" />
        </div>
    `;
}

describe('everything view (e key) and keydown listener lifecycle', () => {
    let tree;
    let renderMapSpy;

    beforeEach(async () => {
        setupDom();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});

        tree = await fetchPortfolioTree(makeClient(makeRows({ homepageFlags: true })), 'https://test.supabase.co');

        Map.data = tree;
        Map.uniqueDates = ['2020-01-01', '2025-01-01'];
        Map.isDataInitialized = true;
        Map.currentNode = null;
        Map.graphFlagSource = null;
        Map.isEverythingMode = false;
        Map._lastNormalData = null;

        vi.spyOn(Page, 'openPage').mockImplementation(() => {});
        vi.spyOn(Page, 'closePage').mockImplementation(() => {});
        vi.spyOn(Router, 'navigate').mockImplementation(() => {});
        vi.spyOn(Slider, 'initialize').mockImplementation((mapInstance) => {
            Slider.map = mapInstance;
        });
        Slider.map = Map;
        renderMapSpy = vi.spyOn(Map, 'renderMap').mockImplementation(() => {});
    });

    afterEach(() => {
        document.body.className = '';
    });

    it('toggles everything mode on and off with the e key and restores the homepage view', () => {
        Map.initialize();
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);
        expect(renderMapSpy).toHaveBeenCalledWith(tree, true);

        renderMapSpy.mockClear();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);
        expect(renderMapSpy.mock.calls[0][1]).not.toBe(true);
    });

    it('exits everything mode on Escape and restores the open node view', () => {
        Map.initialize();
        const productNode = Map.findNodeByUUID(tree, 'product-path');
        Map.currentNode = productNode;
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);

        renderMapSpy.mockClear();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);
        expect(renderMapSpy.mock.calls[0][1]).not.toBe(true);
    });

    it('does not leak duplicate keydown listeners across repeated Map.initialize navigations', () => {
        Map.initialize();
        Map.initialize('nodes/industry', 1);
        Map.initialize(null, 1);
        Map.initialize('nodes/information', 1);
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);
    });

    it('exits everything mode when navigating via setupMap or resetMap', () => {
        Map.initialize();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);

        Map.setupMap(null, 1);
        expect(document.body.classList.contains('everything')).toBe(false);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);

        Map.resetMap();
        expect(document.body.classList.contains('everything')).toBe(false);
    });

    it('exits everything mode when a graph node is clicked', () => {
        Map.setUpListeners();
        Map.initialize();

        const nodeEl = document.createElement('div');
        nodeEl.className = 'node';
        nodeEl.setAttribute('data-uri', 'nodes/industry');
        document.querySelector('.map-container').appendChild(nodeEl);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);

        nodeEl.click();
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(Page.openPage).toHaveBeenCalledWith('nodes/industry');
    });

    it('ignores modified e shortcuts and typing inside form inputs', () => {
        Map.initialize();
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', metaKey: true, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', altKey: true, bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).not.toHaveBeenCalled();

        const input = document.createElement('input');
        document.body.appendChild(input);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).not.toHaveBeenCalled();
    });

    it('ignores e key when map data has not finished initializing', () => {
        Map.setUpListeners();
        Map.isDataInitialized = false;
        Map.data = {};
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).not.toHaveBeenCalled();
    });

    it('ignores repeated keydown events when holding e', () => {
        Map.initialize();
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', repeat: false, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', repeat: true, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', repeat: true, bubbles: true }));

        expect(document.body.classList.contains('everything')).toBe(true);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);
    });

    it('restores the homepage graph (including homepage-pinned descendants) after clicking root', () => {
        Map.initialize();
        Map.currentNode = tree; // homepage root selected without re-filtering
        renderMapSpy.mockClear();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(true);

        renderMapSpy.mockClear();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(document.body.classList.contains('everything')).toBe(false);
        expect(renderMapSpy).toHaveBeenCalledTimes(1);

        const restoredTree = renderMapSpy.mock.calls[0][0];
        const uuids = (node) => [node.uuid, ...(node.children || []).flatMap(uuids)];
        expect(uuids(restoredTree)).toContain('ts-path');
    });
});
