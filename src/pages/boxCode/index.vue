<script lang="ts" setup>
	import { onMounted, ref } from "vue"
	import CustomNavBar from "@/components/CustomNavBar.vue"
	import UpInputScan from "@/components/UpInputScan.vue"
	import AutoConnectBlueTooth from "@/components/AutoConnectBlueTooth.vue"
	import { routes } from "@/store/route"
	import { batchGenerateBoxCodesApi, markBoxCodesPrintedApi, todayBoxCodesApi } from "@/api/boxCode"
	import type { BoxCodeRecord } from "@/api/boxCode"
	import { setCustomModal } from "@/store/customModal"
	import { printBoxQrs } from "./util"

	// 扫码输入值；数量不再手填，由后端按零件档案里的每箱数量生成
	const barcode = ref("")
	// 生成/打印中禁止重复扫码
	const busy = ref(false)
	const historyList = ref<BoxCodeRecord[]>([])
	const historyLoading = ref(false)
	// 打码记录行内打印状态，按记录 id 独立控制
	const rowPrinting = ref<Record<string, boolean>>({})
	// 蓝牙重连组件：进页面时自动重连上次使用的打印机
	const autoConnectBlueTooth = ref<InstanceType<typeof AutoConnectBlueTooth> | null>(null)
	// 扫码输入框引用：每次扫码处理完把焦点定回这里
	const scanRef = ref<InstanceType<typeof UpInputScan> | null>(null)

	// 当天本人生成的箱码，进页面时查一次，生成成功后重查
	const loadHistory = async () => {
		try {
			historyLoading.value = true
			const res = await todayBoxCodesApi()
			historyList.value = res.data || []
		} catch (err) {
			// 接口异常已由请求封装统一弹窗
			console.log(err)
		} finally {
			historyLoading.value = false
		}
	}

	// 当天记录只展示时分秒，日期在标题里已限定
	const formatTime = (value : string) => {
		if (!value) return ""
		return value.length >= 19 ? value.slice(11, 19) : value
	}

	// 箱码第二段是数量
	const qtyOf = (code : string) => {
		const parts = (code || "").split(",")
		return parts.length > 1 ? parts[1] : "-"
	}

	onMounted(() => {
		loadHistory()
		autoConnectBlueTooth.value?.checkBlueTooth()
	})

	// 扫码：后端校验零件档案并按档案每箱数量生成 1 张箱码 → 直接打印 → 焦点回到扫码框
	const onScan = async (code : string) => {
		const value = (code || "").trim()
		barcode.value = ""
		if (!value) return
		if (busy.value) {
			scanRef.value?.focus()
			return
		}
		try {
			busy.value = true
			// 后端 batchGenerate 校验零件档案并按档案每箱数量发码，不存在或未配置每箱数量直接报错不发码
			const res = await batchGenerateBoxCodesApi({
				barcode: value,
				printCount: 1
			})
			const codes = res.data || []
			if (!codes.length) {
				setCustomModal({ visiable: true, content: "箱码生成失败" })
				return
			}
			await loadHistory()
			const ok = await printBoxQrs(codes)
			if (ok) {
				await markPrinted(codes)
			}
		} catch (err) {
			// 接口异常（如零件档案中不存在该条码）已由请求封装统一弹窗
			console.log(err)
		} finally {
			busy.value = false
			scanRef.value?.focus()
		}
	}

	// 打印成功后同步「已打印」状态：后端落库，本地记录直接改，不整页重查
	const markPrinted = async (codes : string[]) => {
		try {
			await markBoxCodesPrintedApi(codes)
			const codeSet = new Set(codes)
			historyList.value.forEach(item => {
				if (codeSet.has(item.boxCode)) item.printed = 1
			})
		} catch (err) {
			// 状态同步失败不影响打印结果，接口异常已由请求封装统一弹窗
			console.log(err)
		}
	}

	// 打码记录行内打印：只打这一条
	const printRecord = async (item : BoxCodeRecord) => {
		if (rowPrinting.value[item.id]) return
		try {
			rowPrinting.value[item.id] = true
			const ok = await printBoxQrs([item.boxCode])
			if (ok) await markPrinted([item.boxCode])
		} catch (err) {
			console.log(err)
			setCustomModal({ visiable: true, content: "打印失败" })
		} finally {
			rowPrinting.value[item.id] = false
		}
	}
</script>

<template>
	<view class="common-page-container box-page">
		<CustomNavBar :title="routes.BoxCodeGenerate.style.navigationBarTitleText"></CustomNavBar>

		<!-- 蓝牙打印机重连 -->
		<view class="bt-connect">
			<AutoConnectBlueTooth ref="autoConnectBlueTooth"></AutoConnectBlueTooth>
		</view>

		<!-- 顶部说明 -->
		<view class="box-hero">
			<view class="hero-top">
				<view class="hero-mark">箱</view>
				<view class="hero-text">
					<text class="hero-title">箱码生成</text>
					<text class="hero-desc">扫描条码，按零件档案每箱数量自动生成并打印箱码</text>
				</view>
			</view>
			<view class="hero-steps">
				<view class="hero-step">
					<text class="hero-step-no">1</text>
					<text class="hero-step-text">扫条码</text>
				</view>
				<view class="hero-step-line"></view>
				<view class="hero-step">
					<text class="hero-step-no">2</text>
					<text class="hero-step-text">取每箱数量</text>
				</view>
				<view class="hero-step-line"></view>
				<view class="hero-step">
					<text class="hero-step-no">3</text>
					<text class="hero-step-text">自动打印</text>
				</view>
			</view>
		</view>

		<!-- 扫描区：扫一个码按档案每箱数量直接生成并打印 -->
		<view class="scan-card">
			<view class="scan-field">
				<view class="card-head">
					<view class="head-left">
						<text class="card-title">扫描条码</text>
						<text class="card-sub">扫完自动校验并打印</text>
					</view>
					<text class="required-tag">必填</text>
				</view>
				<view class="scan-box">
					<up-input-scan ref="scanRef" key="barcodeScan" v-model="barcode" @scanSuccess="onScan"
						placeholder="请扫描条码或二维码" clearable class="input-item" focus></up-input-scan>
				</view>
			</view>
			<view class="scan-tip">支持扫码枪和摄像头；扫码后校验零件档案并按档案里的每箱数量自动生成、打印箱码，打印完成焦点回到扫码框</view>
		</view>

		<!-- 当天记录 -->
		<view class="history-card">
			<view class="card-head">
				<view class="head-left">
					<text class="card-title">今日生成记录</text>
					<text class="count-badge">{{ historyList.length }}</text>
				</view>
				<text class="card-sub">{{ historyLoading ? "加载中..." : "仅显示本人" }}</text>
			</view>
			<view v-if="historyList.length" class="history-list">
				<view v-for="(item, index) in historyList" :key="item.id" class="history-item">
					<text class="history-index">{{ index + 1 }}</text>
					<view class="history-main">
						<view class="history-top">
							<text class="history-code">{{ item.boxCode }}</text>
							<text class="history-qty">数量：{{ qtyOf(item.boxCode) }}</text>
						</view>
						<view class="history-bottom">
							<text class="history-time">{{ formatTime(item.createTime) }}</text>
							<view class="history-actions">
								<text class="print-tag" :class="item.printed == 1 ? 'tag-printed' : 'tag-unprinted'">
									{{ item.printed == 1 ? "已打印" : "未打印" }}
								</text>
								<text class="bind-tag" :class="item.palletCode ? 'tag-bound' : 'tag-unbound'">
									{{ item.palletCode ? "已绑 " + item.palletCode : "未绑定" }}
								</text>
								<up-button type="primary" text="打印" size="mini" shape="circle" plain
									:customStyle="{ width: '120rpx', marginLeft: '16rpx' }"
									:loading="!!rowPrinting[item.id]" :disabled="!!rowPrinting[item.id]"
									@click="printRecord(item)"></up-button>
							</view>
						</view>
					</view>
				</view>
			</view>
			<view v-else class="history-empty">
				<view class="empty-icon">箱</view>
				<text class="empty-title">{{ historyLoading ? "正在加载..." : "今天还没有生成记录" }}</text>
				<text class="empty-sub">扫描条码生成第一张箱码</text>
			</view>
		</view>

		<!-- 全局异常提示（红色、点确认关闭） -->
		<CustomModal></CustomModal>
	</view>
</template>

<style lang="scss" scoped>
	.box-page {
		box-sizing: border-box;
		min-height: 100vh;
		padding-bottom: 40rpx;
		background-color: #f5f6f8;
	}

	/* 蓝牙打印机重连 */
	.bt-connect {
		margin-top: 20rpx;
	}

	/* 顶部说明 */
	.box-hero {
		margin-top: 24rpx;
		padding: 36rpx 32rpx 30rpx;
		border-radius: 24rpx;
		background: linear-gradient(135deg, #2979ff 0%, #5b9bff 100%);
		box-shadow: 0 12rpx 30rpx rgba(41, 121, 255, 0.25);
	}

	.hero-top {
		display: flex;
		align-items: center;
	}

	.hero-mark {
		flex-shrink: 0;
		width: 88rpx;
		height: 88rpx;
		line-height: 88rpx;
		text-align: center;
		border-radius: 24rpx;
		background-color: rgba(255, 255, 255, 0.2);
		color: #ffffff;
		font-size: 40rpx;
		font-weight: bold;
	}

	.hero-text {
		display: flex;
		flex: 1;
		flex-direction: column;
		margin-left: 22rpx;
		min-width: 0;
	}

	.hero-title {
		color: #ffffff;
		font-size: 42rpx;
		font-weight: bold;
		line-height: 1.3;
	}

	.hero-desc {
		margin-top: 8rpx;
		color: rgba(255, 255, 255, 0.84);
		font-size: 24rpx;
		line-height: 1.5;
	}

	.hero-steps {
		display: flex;
		align-items: center;
		margin-top: 30rpx;
		padding-top: 24rpx;
		border-top: 1rpx solid rgba(255, 255, 255, 0.22);
	}

	.hero-step {
		display: flex;
		align-items: center;
	}

	.hero-step-no {
		width: 32rpx;
		height: 32rpx;
		line-height: 32rpx;
		margin-right: 8rpx;
		text-align: center;
		border-radius: 50%;
		background-color: rgba(255, 255, 255, 0.92);
		color: #2979ff;
		font-size: 20rpx;
		font-weight: bold;
	}

	.hero-step-text {
		color: #ffffff;
		font-size: 24rpx;
	}

	.hero-step-line {
		flex: 1;
		height: 2rpx;
		margin: 0 14rpx;
		background-color: rgba(255, 255, 255, 0.3);
	}

	/* 卡片通用 */
	.scan-card,
	.history-card {
		margin-top: 20rpx;
		padding: 28rpx;
		background-color: #ffffff;
		border-radius: 20rpx;
		box-shadow: 0 4rpx 18rpx rgba(0, 0, 0, 0.03);
	}

	.card-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 18rpx;
	}

	.head-left {
		display: flex;
		align-items: center;
		min-width: 0;
	}

	.card-title {
		color: #303133;
		font-size: 30rpx;
		font-weight: bold;
	}

	.card-sub {
		margin-left: 12rpx;
		color: #909399;
		font-size: 22rpx;
	}

	.required-tag {
		flex-shrink: 0;
		padding: 4rpx 14rpx;
		border-radius: 20rpx;
		background-color: #ecf5ff;
		color: #2979ff;
		font-size: 20rpx;
	}

	.scan-field {
		margin-top: 0;
	}

	.scan-box {
		padding: 4rpx 18rpx;
		border: 2rpx solid #c6e2ff;
		border-radius: 14rpx;
		background-color: #f7fbff;
	}

	.scan-box :deep(.u-input) {
		border: none;
		background-color: transparent;
	}

	.scan-tip {
		margin-top: 14rpx;
		color: #909399;
		font-size: 22rpx;
		line-height: 1.5;
	}

	/* 当天记录 */
	.count-badge {
		min-width: 36rpx;
		height: 36rpx;
		line-height: 36rpx;
		margin-left: 12rpx;
		padding: 0 10rpx;
		text-align: center;
		border-radius: 18rpx;
		background-color: #ecf5ff;
		color: #2979ff;
		font-size: 20rpx;
	}

	.history-list {
		margin-top: 4rpx;
	}

	.history-item {
		display: flex;
		align-items: flex-start;
		padding: 20rpx 0;
		border-top: 1rpx solid #f2f3f5;
	}

	.history-item:first-child {
		border-top: none;
	}

	.history-index {
		flex-shrink: 0;
		width: 40rpx;
		height: 40rpx;
		line-height: 40rpx;
		margin-right: 16rpx;
		text-align: center;
		border-radius: 50%;
		background-color: #f4f7ff;
		color: #2979ff;
		font-size: 22rpx;
		font-weight: bold;
	}

	.history-main {
		flex: 1;
		min-width: 0;
	}

	.history-top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	.history-qty {
		flex-shrink: 0;
		margin-left: 16rpx;
		color: #2979ff;
		font-size: 26rpx;
		font-weight: bold;
	}

	/* 码值是这一行的主体，加粗放大 */
	.history-code {
		flex: 1;
		min-width: 0;
		color: #303133;
		font-size: 28rpx;
		font-weight: bold;
		line-height: 1.4;
		word-break: break-all;
	}

	.history-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 8rpx;
	}

	.history-actions {
		display: flex;
		align-items: center;
	}

	.history-time {
		color: #c0c4cc;
		font-size: 22rpx;
	}

	.print-tag,
	.bind-tag {
		flex-shrink: 0;
		padding: 2rpx 12rpx;
		border-radius: 18rpx;
		font-size: 20rpx;
	}

	.print-tag {
		margin-right: 10rpx;
	}

	.tag-printed {
		background-color: #ecf5ff;
		color: #2979ff;
	}

	.tag-unprinted {
		background-color: #f4f4f5;
		color: #909399;
	}

	.tag-bound {
		background-color: #e8f5e9;
		color: #2e9e4f;
	}

	.tag-unbound {
		background-color: #f4f4f5;
		color: #909399;
	}

	.history-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 40rpx 0 30rpx;
	}

	.empty-icon {
		width: 96rpx;
		height: 96rpx;
		line-height: 96rpx;
		text-align: center;
		border-radius: 28rpx;
		background-color: #f4f7ff;
		color: #c6e2ff;
		font-size: 44rpx;
		font-weight: bold;
	}

	.empty-title {
		margin-top: 20rpx;
		color: #606266;
		font-size: 26rpx;
	}

	.empty-sub {
		margin-top: 6rpx;
		color: #c0c4cc;
		font-size: 22rpx;
	}

</style>
