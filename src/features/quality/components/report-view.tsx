import type { TestReportDetail } from "#/api/quality-api";
import { InfoCard } from "#/components/common/info-list";
import { StatusBadge } from "#/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { formatDate } from "#/lib/format";
import { criterionLimit, observedText, testResultMap } from "../constants";
import {
	createdSignature,
	QualitySheet,
	SheetSection,
	SheetTable,
} from "./quality-sheet";

const day = (v: string | null) => (v ? formatDate(v) : null);

export function ReportView({ report: r }: { report: TestReportDetail }) {
	return (
		<div className="space-y-6">
			<InfoCard
				title="Lấy mẫu và nơi kiểm"
				items={[
					{ label: "Ngày lấy mẫu", value: day(r.sampled_on) },
					{ label: "Người lấy mẫu", value: r.sampled_by },
					{ label: "Lượng mẫu", value: r.sample_qty },
					{ label: "Ngày kiểm", value: day(r.tested_on) },
					{ label: "Nơi kiểm nghiệm", value: r.lab_name ?? "Nhà máy tự kiểm" },
					{ label: "Số phiếu của nơi kiểm nghiệm", value: r.lab_report_no },
					{ label: "Ghi chú", value: r.notes, wide: true },
				]}
			/>
			<Card>
				<CardHeader>
					<CardTitle>Kết quả từng chỉ tiêu</CardTitle>
				</CardHeader>
				<CardContent>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Chỉ tiêu</TableHead>
								<TableHead>Yêu cầu</TableHead>
								<TableHead>Kết quả</TableHead>
								<TableHead>Kết luận</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{r.results.map((x) => (
								<TableRow key={x.line_no}>
									<TableCell className="whitespace-normal">
										<div className="font-medium">{x.name}</div>
										{x.method && (
											<div className="text-xs text-muted-foreground">
												{x.method}
											</div>
										)}
									</TableCell>
									<TableCell className="whitespace-normal">
										{criterionLimit(x)}
									</TableCell>
									<TableCell className="whitespace-normal">
										{observedText(x) || "—"}
									</TableCell>
									<TableCell>
										{x.passed === null ? (
											"—"
										) : (
											<StatusBadge
												status={x.passed ? "PASS" : "FAIL"}
												map={testResultMap}
											/>
										)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</CardContent>
			</Card>
		</div>
	);
}

export function ReportSheet({ report: r }: { report: TestReportDetail }) {
	return (
		<QualitySheet
			title="Phiếu kiểm nghiệm"
			number={r.report_number}
			info={[
				["Hàng hoá", r.item.name],
				["Mã hàng", r.item.code],
				["Mã lô", r.lot.lot_code],
				["Theo tiêu chuẩn", `${r.item.code} v${r.spec_version}`],
				["Ngày lấy mẫu", day(r.sampled_on)],
				["Người lấy mẫu", r.sampled_by],
				["Lượng mẫu", r.sample_qty],
				["Ngày kiểm", day(r.tested_on)],
				["Nơi kiểm nghiệm", r.lab_name],
				["Số phiếu của nơi kiểm nghiệm", r.lab_report_no],
			]}
			signatures={[
				{ title: "Người lập", signature: createdSignature(r) },
				{ title: "Người gửi duyệt", signature: r.submitted },
				{ title: "Người duyệt", signature: r.approved },
			]}
		>
			<SheetTable
				columns={[
					{ label: "STT", width: "10mm", align: "center" },
					{ label: "Chỉ tiêu" },
					{ label: "Yêu cầu" },
					{ label: "Phương pháp thử" },
					{ label: "Kết quả" },
					{ label: "Kết luận", width: "20mm", align: "center" },
				]}
				rows={r.results.map((x) => ({
					key: x.line_no,
					cells: [
						x.line_no,
						x.name,
						criterionLimit(x),
						x.method,
						observedText(x),
						x.passed === null ? "" : x.passed ? "Đạt" : "Không đạt",
					],
				}))}
			/>
			{r.notes && <SheetSection title="Ghi chú">{r.notes}</SheetSection>}
			<div>
				Kết luận:{" "}
				<b>
					{r.status !== "APPROVED"
						? "Chưa duyệt"
						: r.result === "PASS"
							? "Lô đạt tiêu chuẩn"
							: "Lô không đạt tiêu chuẩn"}
				</b>
			</div>
		</QualitySheet>
	);
}
