import { EyeIcon, EyeOffIcon } from "lucide-react";
import React from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "#/components/ui/input-group";

/** Ô nhập mật khẩu có nút ẩn/hiện */
export function PasswordInput(
	props: Omit<React.ComponentProps<typeof InputGroupInput>, "type">,
) {
	const [visible, setVisible] = React.useState(false);
	return (
		<InputGroup>
			<InputGroupInput
				type={visible ? "text" : "password"}
				placeholder="••••••••"
				{...props}
			/>
			<InputGroupAddon align="inline-end">
				<InputGroupButton
					size="icon-xs"
					aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
					onClick={() => setVisible((v) => !v)}
				>
					{visible ? <EyeOffIcon /> : <EyeIcon />}
				</InputGroupButton>
			</InputGroupAddon>
		</InputGroup>
	);
}
