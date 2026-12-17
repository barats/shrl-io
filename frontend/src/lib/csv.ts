// RFC 4180 escaping and a client-side CSV download helper (mirrors the QR
// download pattern in qr.ts; no server round-trip).

export function csvEscape(value: string | number | null | undefined): string {
	const s = value == null ? '' : String(value);
	return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(
	headers: string[],
	rows: (string | number | null | undefined)[][]
): string {
	const lines = [headers, ...rows].map((r) => r.map(csvEscape).join(','));
	return `${lines.join('\r\n')}\r\n`;
}

export function downloadCsv(
	filename: string,
	headers: string[],
	rows: (string | number | null | undefined)[][]
): void {
	const blob = new Blob([toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
