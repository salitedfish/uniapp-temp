import { uRequest } from "./instance"
import type { Return } from "@/type/common"

// 托码记录：托码生成页「今日生成记录」用
export type PalletCodeRecord = {
	id : string;
	palletCode : string;
	// 关联箱码数量
	boxCount : number;
	// 是否已打印：0否 1是
	printed ?: number;
	createTime : string;
}

// 箱码已绑定的托码（扫码时即时提示，不能重复组托）
export type BoxBinding = {
	boxCode : string
	palletCode : string
}

// 查询箱码已绑定的托码
export const findBoxBindingsApi = async (boxCodes : string[]) => {
	return await uRequest.post<Return<BoxBinding[]>>({
		url: "ldPalletCode/bindings",
		data: { boxCodes },
		header: {
			"Content-Type": "application/json"
		}
	})
}

// 生成托码并绑定箱码（箱码是数组，必须走 JSON）
export const generatePalletCodeApi = async (data : { boxCodes : string[] }) => {
	return await uRequest.post<Return<string>>({
		url: "ldPalletCode/generate",
		data,
		header: {
			"Content-Type": "application/json"
		}
	})
}

// 打印托码装箱清单（后端生成 A4 PDF 并调指定打印机）
export const printPalletCodeApi = async (data : { palletCode : string; printerName : string }) => {
	return await uRequest.post<Return<Obj>>({
		url: "ldPalletCode/print",
		data
	})
}

// 标记托码已打印（打印成功后调用，返回实际更新条数）
export const markPalletCodesPrintedApi = async (palletCodes : string[]) => {
	return await uRequest.post<Return<number>>({
		url: "ldPalletCode/markPrinted",
		data: { palletCodes },
		header: {
			"Content-Type": "application/json"
		}
	})
}

// 当天本人生成的托码(倒序)
export const todayPalletCodesApi = async () => {
	return await uRequest.post<Return<PalletCodeRecord[]>>({
		url: "ldPalletCode/myToday"
	})
}
