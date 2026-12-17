import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, it, expect } from 'vitest';
import Page from '../assets/js/components/Page.js';

const dateModuleUrl = pathToFileURL(resolve('assets/js/utils/date.js')).href;

describe('Page.formatDateRange', () => {
	it('formats Jan 1 start with no end as year-only to Present', () => {
		expect(Page.formatDateRange('2023-01-01', null)).toBe('2023–Present');
		expect(Page.formatDateRange('2024-01-01', '')).toBe('2024–Present');
	});

	it('formats non-January start with no end as Month Year–Present', () => {
		expect(Page.formatDateRange('2019-06-01', null)).toBe('Jun 2019–Present');
		expect(Page.formatDateRange('2025-06-01', null)).toBe('Jun 2025–Present');
		expect(Page.formatDateRange('2024-11-01', null)).toBe('Nov 2024–Present');
	});

	it('formats full-year Jan–Dec ranges as year-only', () => {
		expect(Page.formatDateRange('2021-01-01', '2021-12-31')).toBe('2021');
		expect(Page.formatDateRange('2024-01-01', '2024-12-31')).toBe('2024');
		expect(Page.formatDateRange('2017-01-01', '2019-12-31')).toBe('2017–2019');
	});

	it('formats same-year month ranges without shifting months', () => {
		expect(Page.formatDateRange('2024-04-01', '2024-05-31')).toBe('Apr–May 2024');
	});

	it('formats cross-year month ranges without shifting months', () => {
		expect(Page.formatDateRange('2015-07-01', '2019-05-01')).toBe('Jul 2015–May 2019');
		expect(Page.formatDateRange('2021-08-01', '2022-01-31')).toBe('Aug 2021–Jan 2022');
		expect(Page.formatDateRange('2022-01-01', '2023-05-31')).toBe('Jan 2022–May 2023');
		expect(Page.formatDateRange('2023-06-01', '2025-04-01')).toBe('Jun 2023–Apr 2025');
	});

	it('handles ISO timestamps and empty/invalid inputs safely', () => {
		expect(Page.formatDateRange('2023-01-01T00:00:00Z', null)).toBe('2023–Present');
		expect(Page.formatDateRange(null, null)).toBe('');
		expect(Page.formatDateRange('', '2023-05-01')).toBe('');
		expect(Page.formatDateRange('not-a-date', null)).toBe('');
		expect(Page.formatDateRange('2023-02-30', null)).toBe('');
		expect(Page.formatDateRange('2023-01-01', 'not-a-date')).toBe('');
	});

	it.each(['America/New_York', 'Pacific/Honolulu', 'UTC', 'Asia/Kolkata', 'Pacific/Kiritimati'])(
		'returns identical calendar ranges in timezone %s',
		(tz) => {
			const script = `
				import { formatDateRange } from ${JSON.stringify(dateModuleUrl)};
				console.log(JSON.stringify([
					formatDateRange('2023-01-01', null),
					formatDateRange('2019-06-01', null),
					formatDateRange('2021-01-01', '2021-12-31'),
					formatDateRange('2015-07-01', '2019-05-01'),
					formatDateRange('2024-04-01', '2024-05-31')
				]));
			`;
			const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
				env: { ...process.env, TZ: tz },
				encoding: 'utf8',
			});
			expect(JSON.parse(out.trim())).toEqual([
				'2023–Present',
				'Jun 2019–Present',
				'2021',
				'Jul 2015–May 2019',
				'Apr–May 2024',
			]);
		}
	);
});
