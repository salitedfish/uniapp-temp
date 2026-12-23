<script lang='ts' setup>
	import {
		ref,
		onMounted,
		watch
	} from "vue"
	// 组件
	import CustomNavBar from "@/components/CustomNavBar.vue"
	import UpInputScan from "@/components/UpInputScanNew.vue"
	import UpInputDatePicker from "@/components/UpInputDatePicker.vue"
	import TraceProcessPicker from "@/components/TraceProcessPicker.vue"
	// 数据
	import {
		routes
	} from "@/store/route"
	import {
		nowFormat
	} from "@/store/common"
	import {
		setToken
	} from "@/store/auth"
	// 工具
	import {
		useThrottle,
		useTimesClick
	} from "@ultra-man/noa"
	// hook
	import {
		useTable
	} from "@/hook/usePageTable"
	// 接口
	import {
		getWorkPlanList
	} from "@/api/workPlan"

	// 被 web 端「追溯管理 → 计划报工」用 iframe 内嵌时（地址带 embed=1）：不显示自带导航栏；
	// 内嵌时页面可能比 App.vue 的 initWeb 先挂载，先把地址上的 token 落本地，避免首个列表请求没带 token
	const isEmbed = typeof location !== "undefined" &&
		new URLSearchParams(location.search).get("embed") === "1"

	onMounted(async () => {
		if (isEmbed) {
			const embedToken = new URLSearchParams(location.search).get("token")
			if (embedToken && uni.getStorageSync("token") !== embedToken) {
				await setToken(embedToken)
			}
		}
		searchList();
	})

	// 表格
	const {
		searching,
		searchParam,
		resultData,
		searchList,
		reSetPage
	} = useTable(getWorkPlanList, {
		orderField: "plan_date",
		finishStatus: ""
	})

	// 是否完工多选(1已完工 0未完工), 不选或全选都不过滤
	const finishStatusSelected = ref < string[] > ([])
	watch(finishStatusSelected, (val) => {
		searchParam.value.finishStatus = (val || []).join(",")
	})

	const scanSuccess = useThrottle((res: string) => {
		const arr = res.split("*")
		if (!res) {
			searchParam.value.lineDetailId = ""
			searchParam.value.processCode = ""
			return
		}
		if (arr.length === 2) {
			searchParam.value.lineDetailId = arr[0]
			searchParam.value.processCode = arr[1]
		} else {
			searchParam.value.lineDetailId = arr[0]
			searchParam.value.processCode = arr[0]
		}
	}, 3000)

	// 工序
	const processSelected = ref < Objs > ([])
	const processSelect = (res: Objs) => {
		if (res.length > 0) {
			searchParam.value.processCode = res[0].processCode
		} else {
			searchParam.value.processCode = ""
		}
	}

	// 单据日期选择相关
	const dateSelected = ref([nowFormat, nowFormat])
	const dateSelect = (dates: string[]) => {
		if (dates.length > 0) {
			searchParam.value.planDateStart = dates[0]
			searchParam.value.planDateEnd = dates[1]
		}
	}

	// 分页搜索
	const pageSearch = (page: {
		current: number
	}) => {
		searchParam.value.currentPage = page.current
		searchList()
	}

	// 开工
	const goWork = (item: Obj) => {
		uni.navigateTo({
			url: `${routes.TraceInfo.path}?lineDetailId=${item.lineDetailId}&procedureName=${item.processName}&planCode=${item.planCode}`,
		})
	}
	// 双击开工
	const goWorkDouble = useTimesClick(goWork)
</script>

<template>
	<view class="common-page-container">
		<CustomNavBar v-if="!isEmbed" :title="routes.LdWorkPlan.style.navigationBarTitleText"></CustomNavBar>

		<up-form class="common-form" labelPosition="left">
			<up-form-item class="common-form-item" label="计划日期:" borderBottom labelWidth="80" style="padding: 0">
				<UpInputDatePicker border="none" placeholder="选择计划日期" clearable class="input-item" readonly
					v-model:selected="dateSelected" @select="dateSelect" mode="range">
				</UpInputDatePicker>
			</up-form-item>

			<!-- 			<up-form-item class="common-form-item" label="工序二维码:" borderBottom labelWidth="90" style="padding: 0">
				<up-input-scan v-model="searchParam.processCode" placeholder="请扫工序二维码" clearable class="input-item"
					@scanSuccess="scanSuccess"></up-input-scan>
			</up-form-item> -->

			<up-form-item class="common-form-item" label="工序:" borderBottom labelWidth="90" style="padding: 0">
				<TraceProcessPicker v-model:selected="processSelected" @select="processSelect">
				</TraceProcessPicker>
			</up-form-item>

			<up-form-item class="common-form-item" label="计划单号:" borderBottom labelWidth="90" style="padding: 0">
				<up-input placeholder="请输入计划单号" clearable class="input-item" v-model="searchParam.planCode">
				</up-input>
			</up-form-item>

			<up-form-item class="common-form-item" label="是否完工:" borderBottom labelWidth="90" style="padding: 0">
				<u-checkbox-group v-model="finishStatusSelected" placement="row" class="finish-checkbox-group">
					<u-checkbox class="finish-checkbox" name="1" label="已完工"></u-checkbox>
					<u-checkbox class="finish-checkbox" name="0" label="未完工"></u-checkbox>
				</u-checkbox-group>
			</up-form-item>
		</up-form>

		<up-button type="primary" text="查询" class="bottom-button" @click="searchList" shape="circle"></up-button>

		<view class="common-table">
			<uni-table border stripe emptyText="暂无更多数据" :loading="searching">
				<!-- 表头行 -->
				<uni-tr>
					<uni-th class="nowrap" align="left" width="60rpx">序号</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">计划编号</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">排产日期</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">报工工序</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">产线</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">产品编号</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">产品名称</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">规格型号</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">计划数量</uni-th>
					<uni-th class="nowrap" align="left" width="100rpx">实际数量</uni-th>
					<uni-th class="nowrap table-fixed-right" align="left" width="100rpx">操作</uni-th>
				</uni-tr>
				<!-- 表格数据行 -->
				<uni-tr v-for="item,key in resultData?.list" :key="key" @click='goWork(item)'>
					<uni-td class="nowrap">{{ key + 1 }}</uni-td>
					<uni-td class="nowrap">{{ item.planCode }}</uni-td>
					<uni-td class="nowrap">{{ item.planDate }}</uni-td>
					<uni-td class="nowrap">{{ item.processName }}</uni-td>
					<uni-td class="nowrap">{{ item.lineName }}</uni-td>
					<uni-td class="nowrap">{{ item.productCode }}</uni-td>
					<uni-td class="nowrap">{{ item.productName }}</uni-td>
					<uni-td class="nowrap">{{ item.productModel }}</uni-td>
					<uni-td class="nowrap">{{ item.planNum }}</uni-td>
					<uni-td class="nowrap">{{ item.realNum == null ? 0 : item.realNum }}</uni-td>
					<uni-td class="nowrap primary table-fixed-right">开工</uni-td>
				</uni-tr>
			</uni-table>
		</view>
		<view class="page-box">
			<uni-pagination title="分页" show-icon="true" :total="resultData?.totalCount" :current="searchParam.currentPage"
				:pageSize="searchParam.pageSize" @change="pageSearch"></uni-pagination>
		</view>


	</view>
</template>

<style scoped lang='less'>
	.bottom-button {
		margin-top: 10px;
	}

	.common-table {
		margin-top: 10px;
	}

	.finish-checkbox-group {
		padding-left: 10px;
	}

	.finish-checkbox {
		margin-right: 20px;
	}
</style>