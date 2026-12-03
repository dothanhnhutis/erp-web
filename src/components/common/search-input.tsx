import { SearchIcon, XIcon } from "lucide-react";
import React from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "#/components/ui/input-group";

/**
 * Ô tìm kiếm cho trang danh sách: gõ xong `delay` ms mới gọi `onChange`
 * (tránh gọi API mỗi lần gõ phím). `value` là giá trị đang nằm trên URL.
 */
export function SearchInput({
	value,
	onChange,
	placeholder = "Tìm kiếm...",
	delay = 400,
	className,
}: {
	value: string | undefined;
	onChange: (value: string | undefined) => void;
	placeholder?: string;
	delay?: number;
	className?: string;
}) {
	const [text, setText] = React.useState(value ?? "");

	// Đồng bộ khi URL đổi từ bên ngoài (Back/Forward, xoá filter)
	React.useEffect(() => {
		setText(value ?? "");
	}, [value]);

	React.useEffect(() => {
		const next = text.trim() || undefined;
		if (next === (value ?? undefined)) return;
		const timer = setTimeout(() => onChange(next), delay);
		return () => clearTimeout(timer);
	}, [text, value, delay, onChange]);

	return (
		<InputGroup className={className}>
			<InputGroupAddon>
				<SearchIcon />
			</InputGroupAddon>
			<InputGroupInput
				value={text}
				onChange={(e) => setText(e.target.value)}
				placeholder={placeholder}
				maxLength={100}
			/>
			{text && (
				<InputGroupAddon align="inline-end">
					<InputGroupButton
						size="icon-xs"
						aria-label="Xoá tìm kiếm"
						onClick={() => setText("")}
					>
						<XIcon />
					</InputGroupButton>
				</InputGroupAddon>
			)}
		</InputGroup>
	);
}
