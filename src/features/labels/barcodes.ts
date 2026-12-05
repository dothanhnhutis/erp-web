/**
 * Vẽ mã QR + Code128 cho cùng một chuỗi (SVG). bwip-js khá nặng nên chỉ tải khi in
 * (dynamic import, tách chunk riêng). QR cho camera điện thoại / app mobile; Code128 cho
 * máy quét laser 1D. Code128 vẽ không kèm chữ và được kéo giãn ngang cho rộng hết nhãn (vạch
 * giãn đều nên vẫn quét được); không in chữ dưới vạch vì mã đã có trong phần thông tin nhãn.
 */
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

/** Vẽ sẵn mã cho nhiều chuỗi (trùng chuỗi chỉ vẽ một lần) */
export async function renderManyLabelCodes(
	texts: string[],
): Promise<Map<string, LabelCodes>> {
	const unique = [...new Set(texts)];
	const rendered = await Promise.all(unique.map(renderLabelCodes));
	return new Map(unique.map((text, i) => [text, rendered[i]]));
}
