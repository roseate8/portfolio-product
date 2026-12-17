import { describe, it, expect, beforeEach, vi } from 'vitest';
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
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3' }, '', '/');
        expect(window.location.pathname).toBe('/');
    });

    it('normalizes leading slashes on nested paths', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        expect(() => Router.navigate({}, '/nodes/industry')).not.toThrow();
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3' }, '', '/nodes/industry');
        expect(window.location.pathname).toBe('/nodes/industry');
    });

    it('preserves relative paths without a leading slash', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, 'nodes/industry');
        expect(pushStateSpy).toHaveBeenCalledWith({ sliderValue: '3' }, '', '/nodes/industry');
        expect(window.location.pathname).toBe('/nodes/industry');
    });

    it('handles empty, null, and undefined paths as root', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, '');
        Router.navigate({}, null);
        Router.navigate({}, undefined);

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(3, { sliderValue: '3' }, '', '/');
    });

    it('avoids duplicate slashes when basePath has a subpath', () => {
        Router.basePath = '/portfolio';
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        Router.navigate({}, '/');
        Router.navigate({}, '/nodes/industry');
        Router.navigate({}, 'nodes/industry');
        Router.navigate({}, '');

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3' }, '', '/portfolio/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3' }, '', '/portfolio/nodes/industry');
        expect(pushStateSpy).toHaveBeenNthCalledWith(3, { sliderValue: '3' }, '', '/portfolio/nodes/industry');
        expect(pushStateSpy).toHaveBeenNthCalledWith(4, { sliderValue: '3' }, '', '/portfolio/');
    });

    it('strips multiple leading slashes', () => {
        const pushStateSpy = vi.spyOn(window.history, 'pushState');

        expect(() => Router.navigate({}, '///')).not.toThrow();
        expect(() => Router.navigate({}, '///nodes/industry')).not.toThrow();

        expect(pushStateSpy).toHaveBeenNthCalledWith(1, { sliderValue: '3' }, '', '/');
        expect(pushStateSpy).toHaveBeenNthCalledWith(2, { sliderValue: '3' }, '', '/nodes/industry');
    });
});
