const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseYearMonth(dateInput) {
	if (!dateInput) return null;

	if (typeof dateInput === 'string') {
		const match = dateInput.trim().match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
		if (match) {
			const year = Number(match[1]);
			const month = Number(match[2]) - 1;
			const day = match[3] ? Number(match[3]) : 1;
			const check = new Date(Date.UTC(year, month, day));
			if (
				check.getUTCFullYear() === year &&
				check.getUTCMonth() === month &&
				check.getUTCDate() === day
			) {
				return { year, month };
			}
			return null;
		}
	}

	const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
	if (Number.isNaN(date.getTime())) return null;

	return {
		year: date.getUTCFullYear(),
		month: date.getUTCMonth(),
	};
}

export function formatDateRange(originDate, endDate) {
	const start = parseYearMonth(originDate);
	if (!start) return '';

	if (!endDate) {
		// Year-only storage: Jan 1 start with no end → "YYYY–Present"
		if (start.month === 0) return `${start.year}–Present`;
		return `${MONTHS[start.month]} ${start.year}–Present`;
	}

	const end = parseYearMonth(endDate);
	if (!end) return '';

	// Year-only range: Jan–Dec (regardless of span)
	if (start.month === 0 && end.month === 11) {
		if (start.year === end.year) return `${start.year}`;
		return `${start.year}–${end.year}`;
	}

	// Same year, different months
	if (start.year === end.year) {
		return `${MONTHS[start.month]}–${MONTHS[end.month]} ${start.year}`;
	}

	// Different years
	return `${MONTHS[start.month]} ${start.year}–${MONTHS[end.month]} ${end.year}`;
}
