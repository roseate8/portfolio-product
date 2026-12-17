import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const supabase = vi.hoisted(() => ({ fetchPortfolioData: vi.fn() }));

vi.mock('../backend/supabase.js', () => supabase);

const { default: Map } = await import('../assets/js/components/Map.js');
const { default: Page } = await import('../assets/js/components/Page.js');

function renderBaseDom() {
    document.body.innerHTML = `
        <section class="map-container">
            <svg width="100%" height="100%" class="map-lines"></svg>
        </section>
        <div class="page">
            <div class="page-container">
                <button class="header-content"></button>
                <div class="main-content">
                    <div class="main-content-inner">
                        <div class="page-index tabs group">
                            <div class="page-tab tab-open">
                                <div class="tab-content"><p>Loading...</p></div>
                            </div>
                            <div class="page-tab">
                                <div class="tab-content"><ul class="list" id="initiatives-list"></ul></div>
                            </div>
                            <div class="page-tab">
                                <div class="tab-content"><ul class="list" id="work-list"></ul></div>
                            </div>
                            <div class="page-tab">
                                <div class="tab-content"><ul class="list" id="paths-list"></ul></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

describe('missing-data resilience', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        renderBaseDom();
        delete window.__portfolio;

        Map.data = {};
        Map.uniqueDates = [];
        Map.currentNode = null;
        Map.simulation = null;
        Map.animationFrameId = null;
        Map.isDataInitialized = false;
        Map.dataLoadFailed = false;
        Page.firstLoad = false;

        supabase.fetchPortfolioData.mockReset();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('does not poll endlessly when Map data is not yet initialized', () => {
        Page.populateHomePageIndex();
        const initialLogCount = console.log.mock.calls.length;

        vi.advanceTimersByTime(1000);

        expect(console.log.mock.calls.length).toBe(initialLogCount);
    });

    it('fails gracefully and replaces Loading... when Supabase and fallback JSON both fail', async () => {
        supabase.fetchPortfolioData.mockResolvedValue(null);
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, statusText: 'Not Found' }));

        Map.initialize(null, null);
        Page.populateHomePageIndex();

        // Flush the async Data.buildData() promise chain
        await vi.advanceTimersByTimeAsync(1000);

        expect(Map.isDataInitialized).toBe(false);
        expect(Map.dataLoadFailed).toBe(true);

        const indexContent = document.querySelector('.page-index .page-tab:first-child .tab-content');
        expect(indexContent.textContent).not.toContain('Loading...');
        expect(indexContent.textContent.toLowerCase()).toContain('unavailable');
        // Keep raw Supabase / plumbing details out of the UI
        expect(indexContent.textContent.toLowerCase()).not.toContain('supabase');

        // Advancing time further must not trigger any retry logs
        const logCountAfterFail = console.log.mock.calls.length;
        vi.advanceTimersByTime(5000);
        expect(console.log.mock.calls.length).toBe(logCountAfterFail);
    });

    it('does not throw when Map.resizeMap runs while Map.simulation is null', () => {
        const rafCallbacks = [];
        vi.stubGlobal('requestAnimationFrame', vi.fn((cb) => {
            rafCallbacks.push(cb);
            return rafCallbacks.length;
        }));
        vi.stubGlobal('cancelAnimationFrame', vi.fn());

        expect(() => {
            Map.resizeMap();
            rafCallbacks.forEach(cb => cb(performance.now() + 16));
        }).not.toThrow();

        expect(rafCallbacks.length).toBe(0);
    });

    it('still populates the homepage index when data arrives asynchronously after initial call', async () => {
        const tree = {
            uuid: 'root-0',
            uri: '/',
            title: 'Root',
            summary: 'Welcome summary',
            originDate: '2020-01-01',
            children: []
        };
        supabase.fetchPortfolioData.mockResolvedValue(tree);
        vi.spyOn(Map, 'setupMap').mockImplementation(() => {});

        Map.initialize(null, null);
        Page.populateHomePageIndex();

        // While loading, no retry spam should occur
        expect(document.querySelector('.page-index .page-tab:first-child .tab-content').textContent).toContain('Loading...');

        await vi.advanceTimersByTimeAsync(100);

        expect(Map.isDataInitialized).toBe(true);
        expect(Map.dataLoadFailed).toBe(false);
        expect(document.querySelector('.page-index .page-tab:first-child .tab-content').textContent).toContain('Welcome summary');
    });
});
