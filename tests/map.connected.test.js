import { describe, it, expect, beforeEach } from 'vitest';
import Map from '../assets/js/components/Map.js';
import { fetchPortfolioTree } from '../backend/supabase.js';
import { makeRows, makeClient } from './fixtures/rows.js';

const uuidsIn = node => [node.uuid, ...(node.children || []).flatMap(uuidsIn)];

async function loadTree(options) {
    const tree = await fetchPortfolioTree(makeClient(makeRows(options)), 'https://test.supabase.co');
    Map.data = tree;
    Map.graphFlagSource = null;
    return tree;
}

describe('Map.filterNodes connectedNodes deduplication', () => {
    beforeEach(async () => {
        await loadTree({ homepageFlags: true });
    });

    it('does not duplicate an ancestor node referenced by connectedNodes', () => {
        // In the default fixture, ts-path has connectedNodes: ['root-0'].
        // Also add its direct parent to verify multi-level ancestors are skipped.
        const tsNode = Map.findNodeByUUID(Map.data, 'ts-path');
        tsNode.connectedNodes = ['root-0', 'product-path'];

        const filtered = Map.filterNodes(tsNode);
        const uuids = uuidsIn(filtered);

        expect(uuids.filter(id => id === 'root-0')).toHaveLength(1);
        expect(uuids.filter(id => id === 'product-path')).toHaveLength(1);
        expect(uuids).toEqual(['root-0', 'product-path', 'ts-path']);
    });

    it('does not duplicate the clicked node itself or its direct/pinned descendants', () => {
        const infoNode = Map.findNodeByUUID(Map.data, 'info-path');
        infoNode.connectedNodes = ['info-path', 'education-path', 'iitm-path'];

        const filtered = Map.filterNodes(infoNode);
        const uuids = uuidsIn(filtered);

        expect(uuids.filter(id => id === 'info-path')).toHaveLength(1);
        expect(uuids.filter(id => id === 'education-path')).toHaveLength(1);
        expect(uuids.filter(id => id === 'iitm-path')).toHaveLength(1);
    });

    it('keeps valid cross-branch connected nodes and deduplicates repeated UUIDs', () => {
        const tsNode = Map.findNodeByUUID(Map.data, 'ts-path');
        tsNode.connectedNodes = ['root-0', 'pb-path', 'pb-path', 'iitm-path'];

        const filtered = Map.filterNodes(tsNode);
        const uuids = uuidsIn(filtered);

        expect(uuids).toEqual(['root-0', 'product-path', 'ts-path', 'pb-path', 'iitm-path']);

        const renderedTs = Map.findNodeByUUID(filtered, 'ts-path');
        const connectedChildren = renderedTs.children.filter(child => child.isConnected);
        expect(connectedChildren.map(child => child.uuid)).toEqual(['pb-path', 'iitm-path']);
    });
});
