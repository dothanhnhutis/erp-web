export type LabelCodes = { qr: string; code128: string };

export async function renderLabelCodes(text: string): Promise<LabelCodes> {
	const { qrcode, code128, drawingSVG } = await import("bwip-js/browser");
	const qr = qrcode(
		{ bcid: "qrcode", text, scale: 3, paddingwidth: 0 },
		drawingSVG(),
	);
	const bar = code128(
		{ bcid: "code128", text, scale: 2, height: 10 },
		drawingSVG(),
	).replace("<svg ", '<svg preserveAspectRatio="none" ');
	return { qr, code128: bar };
}

export async function renderManyLabelCodes(
	texts: string[],
): Promise<Map<string, LabelCodes>> {
	const unique = [...new Set(texts)];
	const rendered = await Promise.all(unique.map(renderLabelCodes));
	return new Map(unique.map((text, i) => [text, rendered[i]]));
}

export async function renderQr(text: string): Promise<string> {
	const { qrcode, drawingSVG } = await import("bwip-js/browser");
	return qrcode(
		{ bcid: "qrcode", text, scale: 3, paddingwidth: 0 },
		drawingSVG(),
	) as string;
}
