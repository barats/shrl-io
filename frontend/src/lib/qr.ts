import QRCode from 'qrcode';

export interface QrOptions {
	// Foreground (dark) and background (light) colors. Both must contrast for
	// the code to scan; callers fall back to the defaults when the library
	// rejects a combination.
	dark?: string;
	light?: string;
	// Rendered image width in pixels and quiet-zone margin in modules.
	width?: number;
	margin?: number;
}

// Generate a QR code data URL for a text value, entirely in the browser.
export async function qrDataUrl(text: string, opts: QrOptions = {}): Promise<string> {
	return QRCode.toDataURL(text, {
		errorCorrectionLevel: 'M',
		margin: opts.margin ?? 2,
		width: opts.width ?? 1024,
		color: {
			dark: opts.dark ?? '#000000',
			light: opts.light ?? '#ffffff'
		}
	});
}

// Trigger a client-side download of a data URL.
export function downloadDataUrl(dataUrl: string, filename: string): void {
	const a = document.createElement('a');
	a.href = dataUrl;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
}
