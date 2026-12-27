import type { BatchRecordDetail, Signature } from "#/api/quality-api";
import { formatDateTime, formatNumber, userName } from "#/lib/format";
import {
	batchYield,
	criterionLimit,
	STEP_SECTIONS,
	stepResultText,
	stepSectionLabels,
} from "../constants";
import {
	createdSignature,
	QualitySheet,
	SheetSection,
	SheetTable,
} from "./quality-sheet";

const signedBy = (s: Signature | null) =>
	s ? `${userName(s.by)}\n${formatDateTime(s.at)}` : "";

export function BatchRecordSheet({ record: r }: { record: BatchRecordDetail }) {
	const uom = r.item.base_uom_code;
	const percent = batchYield(r.order);
	return (
		<QualitySheet
			title="Hồ sơ lô sản xuất"
			number={r.record_number}
			info={[
				["Sản phẩm", r.item.name],
				["Mã hàng", r.item.code],
				["Lệnh sản xuất", r.order.order_number],
				["Công thức", `${r.item.code} v${r.order.bom_version}`],
				["Lô ra", r.lots.map((l) => l.lot_code).join(", ") || r.order.batch_no],
				["Lượng theo lệnh", `${formatNumber(r.order.planned_qty_base)} ${uom}`],
				[
					"Lượng thực nhập",
					r.order.produced_qty_base &&
						`${formatNumber(r.order.produced_qty_base)} ${uom}`,
				],
				["Hiệu suất", percent && `${percent}%`],
			]}
			signatures={[
				{ title: "Người lập", signature: createdSignature(r) },
				{ title: "Người gửi duyệt", signature: r.submitted },
				{ title: "Người duyệt", signature: r.approved },
			]}
		>
			<SheetSection title="Vật tư đã dùng">
				<SheetTable
					columns={[
						{ label: "Mã hàng", width: "28mm" },
						{ label: "Tên hàng" },
						{ label: "Lô", width: "32mm" },
						{ label: "Lô nhà cung cấp", width: "32mm" },
						{ label: "Lượng", width: "26mm", align: "right" },
					]}
					rows={r.materials.map((m) => ({
						key: m.lot_id,
						cells: [
							m.item.code,
							m.item.name,
							m.lot_code,
							m.vendor_lot_code,
							`${formatNumber(m.qty_base)} ${m.item.base_uom_code}`,
						],
					}))}
				/>
			</SheetSection>
			{STEP_SECTIONS.map((section) => {
				const steps = r.steps.filter((s) => s.section === section);
				if (steps.length === 0) return null;
				return (
					<SheetSection key={section} title={stepSectionLabels[section]}>
						<SheetTable
							columns={[
								{ label: "STT", width: "9mm", align: "center" },
								{ label: "Nội dung" },
								{ label: "Yêu cầu" },
								{ label: "Kết quả" },
								{ label: "Kết luận", width: "17mm", align: "center" },
								{ label: "Người làm", width: "28mm" },
								{ label: "Người kiểm", width: "28mm" },
							]}
							rows={steps.map((s) => ({
								key: s.id,
								cells: [
									s.line_no,
									[s.name, s.method].filter(Boolean).join("\n"),
									criterionLimit(s),
									[
										stepResultText(s),
										s.equipment && `Thiết bị: ${s.equipment}`,
										s.started_at && `Từ ${formatDateTime(s.started_at)}`,
										s.ended_at && `Đến ${formatDateTime(s.ended_at)}`,
										s.correction_reason && `Đã sửa: ${s.correction_reason}`,
									]
										.filter(Boolean)
										.join("\n"),
									s.passed === null ? "" : s.passed ? "Đạt" : "Không đạt",
									signedBy(s.done),
									signedBy(s.checked),
								],
							}))}
						/>
					</SheetSection>
				);
			})}
			{r.yield_notes && (
				<SheetSection title="Giải thích hiệu suất">
					{r.yield_notes}
				</SheetSection>
			)}
			{r.notes && <SheetSection title="Ghi chú">{r.notes}</SheetSection>}
			<div>
				Trạng thái hồ sơ:{" "}
				<b>{r.status === "APPROVED" ? "Đã duyệt" : "Chưa duyệt"}</b>
			</div>
		</QualitySheet>
	);
}
