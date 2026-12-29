import { CircleAlertIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import type { ScanSubject } from "./prefill";

export type ScanError = {
	code: string;
	title: string;
	text: string;
	subject?: ScanSubject;
};

export function ScanErrorPanel({
	error,
	onContinue,
}: {
	error: ScanError;
	onContinue: () => void;
}) {
	const { subject } = error;
	return (
		<div
			role="alert"
			className="absolute inset-x-0 bottom-0 flex max-h-full flex-col gap-3 bg-red-700 p-4 text-sm text-white"
		>
			<div className="min-h-0 space-y-1 overflow-y-auto">
				<div className="flex items-start gap-2 text-base font-semibold">
					<CircleAlertIcon className="mt-0.5 size-5 shrink-0" />
					<span className="min-w-0 break-words">{error.title}</span>
				</div>
				<div className="line-clamp-2 font-medium break-words">
					{subject ? subject.name : error.code}
				</div>
				{subject && (subject.code || subject.note) && (
					<div className="font-mono text-xs break-words text-white/85">
						{[subject.code, subject.note].filter(Boolean).join(" · ")}
					</div>
				)}
				<div className="break-words">{error.text}</div>
			</div>
			<Button
				type="button"
				variant="secondary"
				className="w-full shrink-0"
				onClick={onContinue}
			>
				Quét tiếp
			</Button>
		</div>
	);
}
