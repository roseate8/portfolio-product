import { describe, it, expect, beforeEach, vi } from 'vitest';
import Map from '../assets/js/components/Map.js';
import Router from '../assets/js/utils/Router.js';

describe('Router.navigate', () => {
    beforeEach(() => {
        document.body.innerHTML = '<input class="date-slider" value="3" />';
        Router.basePath = window.location.origin;
        window.history.replaceState({}, '', '/');
    });

    it('normalizes root path "/" without throwing SecurityError', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        expect(() => Router.navigate({}, '/')).not.toThrow();
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3', uri: '/' }, '', '/');
        expect(window.location.pathname).toBe('/');
    });

    it('normalizes leading slashes on nested paths', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        expect(() => Router.navigate({}, '/nodes/industry')).not.toThrow();
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3', uri: 'nodes/industry' }, '', '/nodes/industry');
        expect(window.location.pathname).toBe('/nodes/industry');
    });

    it('preserves relative paths without a leading slash', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, 'nodes/industry');
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3', uri: 'nodes/industry' }, '', '/nodes/industry');
        expect(window.location.pathname).toBe('/nodes/industry');
    });

    it('handles empty, null, and undefined paths as root', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, '');
        Router.navigate({}, null);
        Router.navigate({}, undefined);

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3', uri: '' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3', uri: '' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(3, { sliderValue: '3', uri: '' }, '', '/');
    });

    it('avoids duplicate slashes when basePath has a subpath', () => {
        Router.basePath = '/portfolio';
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, '/');
        Router.navigate({}, '/nodes/industry');
        Router.navigate({}, 'nodes/industry');
        Router.navigate({}, '');

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3', uri: '/' }, '', '/portfolio/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3', uri: 'nodes/industry' }, '', '/portfolio/nodes/industry');
        expect(pushStateSpy).toHaveBeenNthCalledWith(3, { sliderValue: '3', uri: 'nodes/industry' }, '', '/portfolio/nodes/industry');
        expect(pushStateSpy).toHaveBeenNthCalledWith(4, { sliderValue: '3', uri: '' }, '', '/portfolio/');
    });

    it('strips multiple leading slashes', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        expect(() => Router.navigate({}, '///')).not.toThrow();
        expect(() => Router.navigate({}, '///nodes/industry')).not.toThrow();

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3', uri: '/' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3', uri: 'nodes/industry' }, '', '/nodes/industry');
    });
});

describe('Router.routeBack', () => {
    beforeEach(() => {
        Router.basePath = window.location.origin;
        window.history.replaceState({}, '', '/');
    });

    it('restores Home content when popping back to a root-page history entry', () => {
        const initSpy = vi.spyOn(Map, 'initialize').mockImplementation(() => {});

        Router.routeBack({ state: { sliderValue: '3', uri: '/' } });

        expect(initSpy).toHaveBeenCalledWith('/', 3);
    });

    it('restores the bare graph when popping back to a reset history entry', () => {
        const initSpy = vi.spyOn(Map, 'initialize').mockImplementation(() => {});

        Router.routeBack({ state: { sliderValue: '3', uri: '' } });

        expect(initSpy).toHaveBeenCalledWith(null, 3);
    });

    it('restores nested node pages from the pathname', () => {
        const initSpy = vi.spyOn(Map, 'initialize').mockImplementation(() => {});
        window.history.replaceState({}, '', '/nodes/industry');

        Router.routeBack({ state: { sliderValue: '4', uri: 'nodes/industry' } });

        expect(initSpy).toHaveBeenCalledWith('nodes/industry', 4);
    });
});

describe('Map.setCurrentNodeByUri', () => {
    beforeEach(() => {
        Map.data = {
            uuid: 'root-0',
            uri: '/',
            title: 'Root',
            children: [
                { uuid: 'child-1', uri: 'nodes/industry', title: 'Industry', children: [] }
            ]
        };
        Map.currentNode = null;
    });

    it('preserves the timeline-filtered graph when selecting the root node', () => {
        const filterSpy = vi.spyOn(Map, 'filterAndRender').mockImplementation(() => {});

        Map.setCurrentNodeByUri('/');

        expect(Map.currentNode?.uuid).toBe('root-0');
        expect(filterSpy).not.toHaveBeenCalled();
    });

    it('filters and renders the neighborhood when selecting a non-root node', () => {
        const filterSpy = vi.spyOn(Map, 'filterAndRender').mockImplementation(() => {});

        Map.setCurrentNodeByUri('nodes/industry');

        expect(Map.currentNode?.uuid).toBe('child-1');
        expect(filterSpy).toHaveBeenCalledWith(Map.data.children[0]);
    });
});
