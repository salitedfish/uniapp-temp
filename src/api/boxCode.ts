import { uRequest } from "./instance"
import type { Return } from "@/type/common"

// 箱码记录：箱码生成页「今日生成记录」用
export type BoxCodeRecord = {
	id : string;
	boxCode : string;
	partNo ?: string;
	palletCode ?: string;
	// 是否已打印：0否 1是
	printed ?: number;
	createTime : string;
}

// 生成箱码值：后端发流水号，返回「条码值,数量,日期,流水号」
export const generateBoxCodeApi = async (data : { barcode : string; quantity : number }) => {
	return await uRequest.post<Return<string>>({
		url: "boxCode/generate",
		data
	})
}

// 批量生成箱码值：一次发「打码数量」个流水号，返回对应数量的箱码
export const batchGenerateBoxCodesApi = async (data : { barcode : string; quantity : number; printCount : number }) => {
	return await uRequest.post<Return<string[]>>({
		url: "boxCode/batchGenerate",
		data
	})
}

// 标记箱码已打印（打印成功后调用，返回实际更新条数）
export const markBoxCodesPrintedApi = async (boxCodes : string[]) => {
	return await uRequest.post<Return<number>>({
		url: "boxCode/markPrinted",
		data: { boxCodes },
		header: {
			"Content-Type": "application/json"
		}
	})
}

// 当天本人生成的箱码(倒序)
export const todayBoxCodesApi = async () => {
	return await uRequest.post<Return<BoxCodeRecord[]>>({
		url: "boxCode/myToday"
	})
}
