import { useForm, useStore } from "@tanstack/react-form";
import {
	CheckCircle2Icon,
	FileInputIcon,
	TriangleAlertIcon,
} from "lucide-react";
import type {
	InvoiceXmlCheck,
	VendorInvoiceDetail,
	VendorInvoiceLine,
	XmlLine,
} from "#/api/vendor-invoice-api";
import { CodeName } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDate, formatNumber, formatPrice } from "#/lib/format";
import { cn } from "#/lib/utils";
import { useVendorInvoiceMutations } from "../hooks";
import {
	mappedQty,
	pickableXmlLines,
	xmlIssueText,
	xmlLineName,
	xmlUnitPrice,
} from "../xml-check";

const KEEP = "keep";

export function ViXmlCheck({ invoice }: { invoice: VendorInvoiceDetail }) {
	const canEdit =
		usePermission("VENDOR_INVOICE_UPDATE") && invoice.status === "DRAFT";
	const dialog = useDialogState<never>();
	const check = invoice.xml_check;

	const open =
		invoice.status === "DRAFT" || invoice.status === "PENDING_APPROVAL";

	if (invoice.status === "CANCELLED") return null;
	if (!check)
		return open ? (
			<WarningBox>
				{invoice.xml_file
					? "Máy chưa đọc được nội dung file XML này nên không so được với hoá đơn. Tải lại file XML để máy đọc; nếu vẫn thấy dòng này thì bạn tự kiểm tra đơn giá và tổng tiền."
					: "Hoá đơn chưa có file XML nên máy chưa so được đơn giá và tổng tiền. Tải file XML lên để máy kiểm tra trước khi gửi ghi sổ."}
			</WarningBox>
		) : null;

	const source = [
		[check.series, check.number].filter(Boolean).join(" · "),
		check.invoice_date && `ngày ${formatDate(check.invoice_date)}`,
		`tổng tiền ${formatPrice(check.total_amount, invoice.currency)}`,
	]
		.filter(Boolean)
		.join(", ");

	if (check.issues.length === 0)
		return (
			<div
				data-slot="xml-check"
				className="flex items-start gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
			>
				<CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
				<span>Hoá đơn khớp với file XML ({source}).</span>
			</div>
		);

	return (
		<div
			data-slot="xml-check"
			className="space-y-3 rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-2">
					<TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
					<div className="min-w-0">
						<div className="font-medium text-destructive">
							Hoá đơn khác file XML
						</div>
						<div className="text-muted-foreground">XML: {source}</div>
					</div>
				</div>
				{canEdit && invoice.lines.length > 0 && (
					<Button size="sm" variant="outline" onClick={dialog.openCreate}>
						<FileInputIcon />
						Lấy giá theo XML
					</Button>
				)}
			</div>
			<ul className="list-disc space-y-1 pl-9">
				{check.issues.map((issue) => (
					<li
						key={`${issue.code}-${issue.line_no}`}
						className={cn(
							"wrap-break-word",
							issue.blocking && "font-medium text-destructive",
						)}
					>
						{xmlIssueText(issue, check, invoice.lines, invoice.currency)}
					</li>
				))}
			</ul>
			{check.blocked && invoice.status !== "POSTED" && (
				<p className="text-destructive">
					{invoice.status === "DRAFT"
						? "Chưa gửi ghi sổ được cho tới khi tổng tiền khớp với file XML."
						: "Chưa duyệt được vì tổng tiền khác file XML. Hãy trả lại để người lập sửa."}
				</p>
			)}
			<XmlPriceDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				invoice={invoice}
				check={check}
			/>
		</div>
	);
}

function XmlPriceDialog({
	open,
	onOpenChange,
	invoice,
	check,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	invoice: VendorInvoiceDetail;
	check: InvoiceXmlCheck;
}) {
	const { applyXml } = useVendorInvoiceMutations(invoice.id);
	const options = pickableXmlLines(check);
	const form = useForm({
		defaultValues: {
			picked: Object.fromEntries(
				invoice.lines.map((l) => {
					const no = check.suggestions.find(
						(s) => s.line_id === l.id,
					)?.xml_line_no;
					return [l.id, no === undefined ? KEEP : String(no)];
				}),
			) as Record<string, string>,
		},
		onSubmit: async ({ value }) => {
			const lines = Object.entries(value.picked)
				.filter(([, no]) => no !== KEEP)
				.map(([line_id, no]) => ({ line_id, xml_line_no: Number(no) }));
			if (lines.length === 0) {
				toast.add({ type: "error", title: "Hãy chọn ít nhất một dòng XML" });
				return;
			}
			try {
				await applyXml.mutateAsync(lines);
				toast.add({
					type: "success",
					title: `Đã lấy giá theo XML cho ${lines.length} dòng`,
				});
				onOpenChange(false);
			} catch (error) {
				toast.add({ type: "error", title: getErrorMessage(error) });
			}
		},
	});
	const picked = useStore(form.store, (state) => state.values.picked);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Lấy giá theo XML"
			description="Kiểm tra mỗi dòng hoá đơn ứng với đúng dòng trong XML. Đơn giá và VAT sẽ được điền theo dòng đã chọn, số lượng giữ nguyên."
			submitLabel="Lấy giá"
			className="sm:max-w-2xl"
		>
			{invoice.lines.map((line) => (
				<form.Field key={line.id} name={`picked.${line.id}`}>
					{(field) => (
						<XmlLinePicker
							line={line}
							options={options}
							value={field.state.value}
							onChange={field.handleChange}
							total={mappedQty(invoice.lines, picked, field.state.value)}
							currency={invoice.currency}
						/>
					)}
				</form.Field>
			))}
		</FormDialog>
	);
}

function XmlLinePicker({
	line,
	options,
	value,
	onChange,
	total,
	currency,
}: {
	line: VendorInvoiceLine;
	options: XmlLine[];
	value: string;
	onChange: (value: string) => void;
	total: string;
	currency: string;
}) {
	const id = `xml-line-${line.line_no}`;
	const xml = options.find((o) => String(o.line_no) === value);
	const found = xml && xmlUnitPrice(line, xml, total);
	const describe = (o: XmlLine) =>
		[
			o.qty && `${formatNumber(o.qty)} ${o.uom ?? ""}`.trim(),
			o.unit_price && formatPrice(o.unit_price, currency),
		]
			.filter(Boolean)
			.join(" × ");

	return (
		<div className="space-y-2 rounded-2xl border p-3">
			<div className="flex items-start justify-between gap-3">
				<label htmlFor={id} className="min-w-0">
					<CodeName
						name={`${line.line_no}. ${line.item?.name ?? line.description ?? ""}`}
						code={line.item?.code}
					/>
				</label>
				<div className="shrink-0 text-right text-sm">
					{formatNumber(line.qty)} {line.uom_code}
				</div>
			</div>
			<Select<string>
				value={value}
				onValueChange={(next) => onChange(next ?? KEEP)}
				items={[
					{ value: KEEP, label: "Không lấy giá cho dòng này" },
					...options.map((o) => ({
						value: String(o.line_no),
						label: `${o.line_no}. ${xmlLineName(o)}`,
					})),
				]}
			>
				<SelectTrigger id={id} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent alignItemWithTrigger={false}>
					<SelectItem value={KEEP}>Không lấy giá cho dòng này</SelectItem>
					{options.map((o) => (
						<SelectItem key={o.line_no} value={String(o.line_no)}>
							<span className="flex min-w-0 flex-col">
								<span className="whitespace-normal">
									{o.line_no}. {xmlLineName(o)}
								</span>
								<span className="text-xs text-muted-foreground">
									{describe(o)}
								</span>
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{xml && (
				<p
					className={cn(
						"text-sm",
						found ? "text-muted-foreground" : "text-destructive",
					)}
				>
					{found ? (
						<>
							Đơn giá {formatPrice(line.unit_price, currency)} →{" "}
							<span className="font-medium text-foreground">
								{formatPrice(found.price, currency)}
							</span>
							{xml.vat_rate_pct !== null && (
								<> · VAT {formatNumber(xml.vat_rate_pct)}%</>
							)}
							{found.converted && (
								<span className="block">
									XML tính theo {xml.uom ?? "đơn vị khác"} nên đơn giá = thành
									tiền XML chia cho {formatNumber(total)}{" "}
									{line.uom_code ?? "số lượng"}.
								</span>
							)}
						</>
					) : (
						"Dòng XML này không có đơn giá, hãy chọn dòng khác."
					)}
				</p>
			)}
		</div>
	);
}
