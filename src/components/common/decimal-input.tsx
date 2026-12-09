import type React from "react";
import { useLayoutEffect, useRef } from "react";
import { Input } from "#/components/ui/input";
import {
	caretAfterSignificant,
	formatDecimalInput,
	normalizePastedNumber,
	parseDecimalInput,
	significantBefore,
} from "#/lib/number-input";

/**
 * Ô nhập số tiền / số lượng: hiển thị `1.250.000,5` khi gõ, giá trị trả ra vẫn là chuỗi chuẩn
 * `1250000.5`. Gõ `.` hay `,` đều là dấu thập phân (dấu chấm hàng nghìn do ô tự chèn).
 */
export function DecimalInput({
	value,
	onValueChange,
	onPaste,
	...props
}: Omit<
	React.ComponentProps<typeof Input>,
	"value" | "onChange" | "type" | "inputMode" | "defaultValue"
> & {
	/** Chuỗi chuẩn (`1250000.5`) */
	value: string | null | undefined;
	onValueChange: (value: string) => void;
}) {
	const ref = useRef<HTMLInputElement>(null);
	// Vị trí con trỏ cần đặt lại sau khi giá trị hiển thị đổi (tính theo ký tự có nghĩa)
	const pendingCaret = useRef<number | null>(null);
	const display = formatDecimalInput(value);

	useLayoutEffect(() => {
		const el = ref.current;
		if (!el || pendingCaret.current === null) return;
		if (document.activeElement === el) {
			const pos = caretAfterSignificant(display, pendingCaret.current);
			el.setSelectionRange(pos, pos);
		}
		pendingCaret.current = null;
	});

	const commit = (raw: string, caret: number) => {
		pendingCaret.current = significantBefore(raw, caret);
		onValueChange(parseDecimalInput(raw));
	};

	return (
		<Input
			{...props}
			ref={ref}
			type="text"
			inputMode="decimal"
			autoComplete="off"
			value={display}
			onChange={(e) => {
				const el = e.target;
				let raw = el.value;
				let caret = el.selectionStart ?? raw.length;
				// Dấu chấm vừa gõ = dấu thập phân (dấu chấm có sẵn là phân cách hàng nghìn)
				const typed = (e.nativeEvent as unknown as InputEvent).data;
				if ((typed === "." || typed === ",") && raw[caret - 1] === typed) {
					const before = raw.slice(0, caret - 1);
					const after = raw.slice(caret);
					if (before.includes(",") || after.includes(",")) {
						// Đã có phần thập phân → bỏ phím vừa gõ
						raw = before + after;
						caret -= 1;
					} else {
						raw = `${before},${after}`;
					}
				}
				commit(raw, caret);
			}}
			onPaste={(e) => {
				onPaste?.(e);
				if (e.defaultPrevented) return;
				e.preventDefault();
				const el = e.currentTarget;
				const text = normalizePastedNumber(e.clipboardData.getData("text"));
				const start = el.selectionStart ?? el.value.length;
				const end = el.selectionEnd ?? start;
				const raw = el.value.slice(0, start) + text + el.value.slice(end);
				commit(raw, start + text.length);
			}}
		/>
	);
}
