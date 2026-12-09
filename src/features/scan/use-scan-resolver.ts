import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import globalServices from "#/api/global";
import type { ScanResult } from "#/api/lot-api";
import { normalizeScanCode } from "./dedupe";

export const scanKeys = {
	all: ["scan"] as const,
	code: (code: string) => [...scanKeys.all, code] as const,
};

/** Thùng đã huỷ: báo lỗi thay vì điền vào phiếu */
export class ScanRejected extends Error {}

/**
 * Tra mã vừa quét (`GET /scan/{code}`). Cache ngắn (5 giây) để quét lại cùng nhãn không gọi lại BE;
 * tồn của lô vẫn đủ mới cho việc điền sẵn dòng (BE kiểm lại khi lưu / ghi sổ).
 */
export function useScanResolver() {
	const queryClient = useQueryClient();
	return useCallback(
		async (raw: string): Promise<ScanResult> => {
			const code = normalizeScanCode(raw);
			const result = await queryClient.fetchQuery({
				queryKey: scanKeys.code(code),
				queryFn: async () => (await globalServices.scan.resolve(code)).data,
				staleTime: 5_000,
				retry: false,
			});
			if (result.kind === "PACKAGE" && result.package.status === "VOID")
				throw new ScanRejected(
					`Thùng ${result.package.package_code} đã huỷ${result.package.void_reason ? `: ${result.package.void_reason}` : ""}`,
				);
			return result;
		},
		[queryClient],
	);
}

/**
 * Mã thùng đã quét trong phiếu (chỉ trong phiên trình duyệt, không lưu xuống BE): quét lại cùng
 * thùng → cảnh báo "Thùng này đã quét".
 */
export function useScannedPackages(docId: string) {
	const storageKey = `erp.scanned-packages.${docId}`;
	const [codes, setCodes] = useState<Set<string>>(() => {
		try {
			const raw = sessionStorage.getItem(storageKey);
			const parsed: unknown = raw ? JSON.parse(raw) : [];
			return new Set(
				Array.isArray(parsed)
					? parsed.filter((x): x is string => typeof x === "string")
					: [],
			);
		} catch {
			return new Set();
		}
	});

	const add = useCallback(
		(code: string) =>
			setCodes((prev) => {
				if (prev.has(code)) return prev;
				const next = new Set(prev).add(code);
				try {
					sessionStorage.setItem(storageKey, JSON.stringify([...next]));
				} catch {
					// Trình duyệt chặn storage: chỉ nhớ trong trang
				}
				return next;
			}),
		[storageKey],
	);

	return { has: (code: string) => codes.has(code), add };
}
