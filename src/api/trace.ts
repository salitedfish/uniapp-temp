import { uRequest } from "./instance"
import type { Return, ReturnList, Paging } from "@/type/common"

// 查询产线列表
export const getLineList = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		url: "ldLine/pageList",
		data
	})
}

// 追溯查询
export const getTraceList = async (data : Obj = {}) => {
	return await uRequest.post<Return<Objs>>({
		url: "trace/search",
		data
	})
}

// 追溯查询2
export const getTraceList2 = async (data : Obj = {}) => {
	return await uRequest.post<Return<Objs>>({
		url: "trace/search2",
		data
	})
}

// 获取追溯产线列表
export const getTraceLineList = async (data : Obj) => {
	return await uRequest.post<Return<Objs>>({
		url: "ldLine/listLineAll",
		data
	})
}

// 获取追溯产线详情
export const getTraceLineDetail = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "ldLine/findDetailByLineId",
		data
	})
}

// 获取产线详情
export const getLineDetail = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "ldLine/findDetailByLineDetailId",
		data
	})
}

// 获取报工记录列表(报工页底部按 lineDetailId/planId/productCode 查全部历史, 不按生产日过滤;
// 独立报工记录页传 createTimeStart/End 按生产日期解释)。
// 生产日 D = [D 第一段加工开始时刻, D+1 第一段加工开始时刻), 按工序档案「预计加工时间段」推导,
// 段后到下一段开始之间的收尾/加班归上一段(窗口由后端算, 前端只管传日期)
export const getTracePageList = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		url: "trace/pageList",
		data
	})
}

// 获取当前生产日已报数量(追溯入口报工页「实际数量」: 当前生产日+选定产品+当前产线明细, 不限计划)
export const getTraceRealNum = async (data : Obj) => {
	return await uRequest.post<Return<Num>>({
		url: "trace/findRealNum",
		data
	})
}

// 获取设备信息
export const getEquipmentByLineDetailId = async (data : Obj) => {
	return await uRequest.post<Return<Objs>>({
		url: "trace/findEquipment",
		data
	})
}

// 设备实时数据: 该设备在数采运行缓存里的最新一次上报快照
// 返回 {equipmentCode, lastSeenTime, hasData, snapshot}; hasData=false 时的文案由前端区分
// silent: 轮询请求失败由页面自己展示状态, 不弹全局错误弹窗
export const getDeviceRealtime = async (data : { equipmentCode : string }) => {
	return await uRequest.post<Return<Obj>>({
		url: "dataCollect/deviceRealtime",
		data,
		silent: true,
	})
}

// 获取失效模式
export const getFailureModList = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		url: "ldFailureMode/pageList",
		data
	})
}

// 获取失效模式类型(选择器筛选用)
export const getFailureModTypeList = async () => {
	return await uRequest.post<Return<Objs>>({
		url: "ldFailureModeType/listAll"
	})
}

// 失效模式类型分页列表(类型选择器用)
export const getFailureModTypePageList = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		url: "ldFailureModeType/pageList",
		data
	})
}

// 获取检验单列表
export const getCheckItemListApi = async (data : Obj) => {
	return await uRequest.post<Return<Objs>>({
		url: "ldCheckItem/checkList",
		data
	})
}

// 获取「文档管理」里本工序+本产品关联的文档
export const getTraceFilesListApi = async (data : Obj) => {
	return await uRequest.post<Return<Objs>>({
		url: "ldTraceFiles/listByLineDetail",
		data
	})
}

// 报工提交
export const productJobSubmit = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "trace/add",
		data,
		header: {
			"Content-Type": "application/json",
		}
	})
}

// 获取历史报工记录
export const getProductJobHistory = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		// url: "productJob/list",
		url: "trace/pageList",
		data
	})
}

// 码规则、重码、上到工序及返工校验
export const codeCheckInfoApi = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "trace/checkBarcode",
		data,
		header: {
			"Content-Type": "application/json",
		}
	})
}

// 单码校验: 扫码后打印用, 只校验这一条码自身的规则与重码(不校验关联码/上工序/额度)
export const traceCheckOneApi = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "trace/checkBarcodeOne",
		data,
		header: {
			"Content-Type": "application/json",
		}
	})
}

// 获取工序列表
export const getTraceProcessList = async (data : Paging & Obj) => {
	return await uRequest.post<Return<ReturnList<Obj>>>({
		url: "ldLine/pageListDetail",
		data
	})
}

// 获取服务器打印机列表(报工页「是否后端打印」开启时用于选择打印机)
export const getPrinterList = async () => {
	return await uRequest.post<Return<Objs>>({
		url: "printer/list"
	})
}

// 报工后端打印: 打印时机由前端按规则判断, 只把要打的条目传后端
export const backendLinePrint = async (data : Obj) => {
	return await uRequest.post<Return<Obj>>({
		url: "ldPrintBarcode/linePrint",
		data,
		header: {
			"Content-Type": "application/json",
		}
	})
}