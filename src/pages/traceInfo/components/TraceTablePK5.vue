<script lang='ts' setup>
	import {
		ref,
		reactive
	} from "vue"
	// hook
	import {
		useTable
	} from "@/hook/usePageTable"
	// 接口
	import {
		getTracePageList,
		backendLinePrint
	} from "@/api/trace"
	//
	import {
		P,
	} from "../enum"

	const props = defineProps < {
		form: Obj,
		codeRules: Objs
	} > ()

	const detail = reactive({
		visible: false,
		content: "",
		isJson: false
	})

	// 生成分页所需的数据和方法
	// 报工记录: 当前产线明细下的全部历史(不按生产日过滤), 换产品/换计划时再按所选产品/计划收窄
	const {
		searching,
		searchParam,
		resultData,
		searchList,
		reSetPage,
		reSetList
	} = useTable(getTracePageList, {
		lineDetailId: props.form.lineDetailId,
		planId: props.form.planId,
		productCode: ""
	})

	// 分页搜索
	const pageSearch = (page: {
		current: number
	}) => {
		searchParam.value.currentPage = page.current
		searchList()
	}

	// 设备数据是 JSON 对象/数组时按 2 空格缩进格式化展示; 普通文本原样返回
	const formatJsonText = (content: string) => {
		try {
			const parsed = JSON.parse(content)
			if (parsed != null && typeof parsed == "object") {
				return JSON.stringify(parsed, null, 2)
			}
		} catch (e) {
			// 非 JSON 按原文展示
		}
		return ""
	}

	const showDetail = (content: string, json = false) => {
		// 老记录可能没有备注/设备数据, 空内容不弹窗, 弹窗里也不再直接 split 空值
		if (!content) {
			uni.showToast({ icon: "none", title: "暂无详情" })
			return
		}
		const formatted = json ? formatJsonText(content) : ""
		detail.isJson = !!formatted
		detail.content = formatted || content
		detail.visible = true
	}
	const hideDetail = () => {
		detail.visible = false
		detail.content = ""
		detail.isJson = false
	}

	// 重打印: 记录列表每行带后端按规则过滤好的可打印条码(printItems),
	// 只在开启了后端打印的工序显示入口; 打印走服务器打印机, 打印机名与报工页共用本地缓存
	const reprint = reactive({
		visible: false,
		record: null as Obj | null,
		printerName: "",
		printingMap: {} as Record<string, boolean>
	})

	const reprintKey = (code: Obj) => `${code.codeRuleId}_${code.barcode}`

	const printTimingText = (timing: number) => {
		if (timing == 1) return "扫码后"
		if (timing == 2) return "报工后"
		return "-"
	}

	const openReprint = (record: Obj) => {
		if (!record.printItems || record.printItems.length == 0) {
			uni.showToast({ icon: "none", title: "该记录没有可重打印的条码" })
			return
		}
		reprint.record = record
		reprint.printerName = uni.getStorageSync("printer") || ""
		reprint.printingMap = {}
		reprint.visible = true
	}

	const closeReprint = () => {
		reprint.visible = false
		reprint.record = null
	}

	const reprintOne = async (code: Obj) => {
		const record = reprint.record
		if (!record) return
		const printerName = uni.getStorageSync("printer") || ""
		if (!printerName) {
			uni.showToast({ icon: "none", title: "请先在报工页选择打印机" })
			return
		}
		const key = reprintKey(code)
		if (reprint.printingMap[key]) return
		reprint.printingMap[key] = true
		try {
			const r = await backendLinePrint({
				lineDetailId: record.lineDetailId || props.form.lineDetailId,
				productCode: record.productCode || props.form.productCode,
				printerName,
				items: [{
					codeRuleId: code.codeRuleId,
					barcode: code.barcode
				}]
			})
			// failed = 出纸/渲染失败; skipped = 缺模版/分段不匹配等配置问题 —— 有原因优先提示原因
			const failed = (r && r.data && r.data.failed) || []
			const skipped = (r && r.data && r.data.skipped) || []
			const problem = failed[0] || skipped[0]
			if (problem) {
				uni.showToast({ icon: "none", title: problem.reason || "打印失败" })
			} else if (r && r.data && r.data.printed > 0) {
				uni.showToast({ icon: "none", title: "打印成功" })
			} else {
				uni.showToast({ icon: "none", title: "打印失败" })
			}
		} catch (e) {
			console.error(e)
			uni.showToast({ icon: "none", title: "打印失败，请检查打印机" })
		} finally {
			reprint.printingMap[key] = false
		}
	}

	defineExpose({
		searchList,
		reSetPage,
		reSetList
	})
</script>

<template>
	<view class="common-table">
		<uni-table class="table-box" border stripe emptyText="暂无更多数据" :loading="searching">
			<!-- 表头行 -->
			<uni-tr>
				<uni-th class="nowrap" align="left" width="60rpx">序号</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx">{{ codeRules[0]?.codeName }}</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx">全部条码</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx" v-if="[P.条码自配].includes(form.procedureCode)">设备编号</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx" v-if="[P.条码自配].includes(form.procedureCode)">设备数据</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx" v-if="[P.条码自配].includes(form.procedureCode)">结果</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx">时间</uni-th>
				<uni-th class="nowrap" align="left" width="100rpx" v-if="form.backendPrint == 1">操作</uni-th>
			</uni-tr>
			<!-- 表格数据行 -->
			<uni-tr v-for="item,key in resultData?.list" :key="key">
				<uni-td class="nowrap">{{ key + 1 }}</uni-td>
				<uni-td class="nowrap">{{ item.barcode1 }}</uni-td>
				<uni-td class="nowrap">
					<view style="text-align: left;" class="link" v-if="item.remark" @click="showDetail(item.remark)">
						查看详情
					</view>
					<text v-else>-</text>
				</uni-td>
				<uni-td class="nowrap" v-if="[P.条码自配].includes(form.procedureCode)">{{ item.equipmentCode }}</uni-td>
				<uni-td class="nowrap" v-if="[P.条码自配].includes(form.procedureCode)">
					<view style="text-align: left;" class="link" v-if="item.equipmentContent"
						@click="showDetail(item.equipmentContent, true)">
						查看详情
					</view>
					<text v-else>-</text>
				</uni-td>
				<uni-td class="nowrap"
					v-if="[P.条码自配].includes(form.procedureCode)">{{ item.result === 1 ? '合格' : '不合格' }}</uni-td>
				<uni-td class="nowrap">{{ item.createTime }}</uni-td>
				<uni-td class="nowrap" v-if="form.backendPrint == 1">
					<view style="text-align: left;" class="link" v-if="item.printItems && item.printItems.length > 0"
						@click="openReprint(item)">重打印</view>
					<text v-else>-</text>
				</uni-td>
			</uni-tr>
		</uni-table>

		<uni-pagination title="分页" show-icon="true" :total="resultData?.totalCount" :current="searchParam.currentPage"
			:pageSize="searchParam.pageSize" @change="pageSearch"></uni-pagination>

		<up-popup :show="detail.visible" mode="center" @close="hideDetail" :round="10">
			<view style="padding: 10px 15px; width: 85vw; min-height: 20vh; max-height: 65vh; overflow-y: auto;">
				<text v-if="detail.isJson" class="detail-json">{{ detail.content }}</text>
				<view v-else v-for="item, key in (detail.content || '').split(';')" :key="key">{{ item }}</view>
			</view>
		</up-popup>

		<up-popup :show="reprint.visible" mode="center" @close="closeReprint" :round="10">
			<view style="padding: 10px 15px; width: 85vw; max-height: 65vh; overflow-y: auto;">
				<view style="font-size: 16px; font-weight: bold; margin-bottom: 6px;">重打印</view>
				<view style="font-size: 12px; color: #909399; margin-bottom: 10px;">
					打印机：{{ reprint.printerName || '未选择（请先在报工页选择）' }}
				</view>
				<view v-for="code, idx in reprint.record?.printItems || []" :key="reprintKey(code)"
					style="display: flex; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee;">
					<view style="flex: 1; min-width: 0; margin-right: 10px;">
						<view style="font-weight: bold;">{{ code.codeName || '条码' + (idx + 1) }}</view>
						<view style="font-size: 12px; color: #606266; word-break: break-all;">{{ code.barcode }}</view>
						<view style="font-size: 12px; color: #909399;">打印时机：{{ printTimingText(code.printTiming) }}</view>
					</view>
					<!-- up-button 在 H5 上宽度 100%，必须套定宽容器，否则会把左侧内容挤成一列竖排 -->
					<view style="flex: 0 0 auto; width: 70px;">
						<up-button size="mini" type="primary" text="打印" :loading="!!reprint.printingMap[reprintKey(code)]"
							:disabled="!!reprint.printingMap[reprintKey(code)]" @click="reprintOne(code)"></up-button>
					</view>
				</view>
			</view>
		</up-popup>
	</view>
</template>

<style scoped lang='less'>
	.table-box {
		/* padding-bottom: 40px; */
	}
	.detail-json {
		display: block;
		white-space: pre-wrap;
		word-break: break-all;
		font-family: monospace;
		font-size: 14px;
		line-height: 1.5;
		text-align: left;
	}
</style>