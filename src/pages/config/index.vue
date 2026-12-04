<script lang="ts" setup>
	import { ref } from "vue"
	import { routes } from "@/store/route"
	import {
		API_BASE_URL_STORAGE_KEY,
		getBaseUrl,
		getDefaultBaseUrl,
		normalizeBaseUrl
	} from "@/util/common"

	// 环境变量里的默认接口地址（各构建环境不同）
	const defaultBaseUrl = getDefaultBaseUrl()
	// 本地已配置的地址，空串表示没配过、走默认
	const savedBaseUrl = uni.getStorageSync(API_BASE_URL_STORAGE_KEY)
	// 当前实际生效的地址
	const currentBaseUrl = getBaseUrl()

	const configForm = ref({
		baseUrl: savedBaseUrl || "",
	})
	const saving = ref(false)

	// 校验并保存配置
	const initSave = async () => {
		try {
			const baseUrl = normalizeBaseUrl(configForm.value.baseUrl)
			if (!baseUrl) {
				uni.showToast({
					icon: "none",
					title: "请输入接口地址",
				})
				return
			}
			// 支持 http(s) 绝对地址；H5 也允许站内相对路径（与默认的 /api/ 同口径）
			if (!/^https?:\/\//i.test(baseUrl) && baseUrl.charAt(0) != "/") {
				uni.showToast({
					icon: "none",
					title: "接口地址需以 http:// 或 https:// 开头",
				})
				return
			}
			saving.value = true
			uni.setStorageSync(API_BASE_URL_STORAGE_KEY, baseUrl)
			uni.showToast({
				icon: "none",
				title: "保存成功",
			})
			setTimeout(() => {
				uni.navigateBack()
			}, 300)
		} catch (err) {
			console.log("保存接口地址失败：", err)
			uni.showToast({
				icon: "none",
				title: "保存失败",
			})
		} finally {
			saving.value = false
		}
	}

	// 清掉本地配置，恢复环境变量默认地址
	const initReset = async () => {
		try {
			saving.value = true
			uni.removeStorageSync(API_BASE_URL_STORAGE_KEY)
			uni.showToast({
				icon: "none",
				title: "已恢复默认地址",
			})
			setTimeout(() => {
				uni.navigateBack()
			}, 300)
		} catch (err) {
			console.log("恢复默认接口地址失败：", err)
			uni.showToast({
				icon: "none",
				title: "恢复失败",
			})
		} finally {
			saving.value = false
		}
	}
</script>

<template>
	<u-navbar :fixed="true" placeholder :title="routes.config.style.navigationBarTitleText" />

	<view class="config-container">
		<view class="config-card">
			<view class="config-item">
				<text class="config-label">当前生效地址</text>
				<text class="config-value">{{ currentBaseUrl }}</text>
			</view>
			<view class="config-item">
				<text class="config-label">地址来源</text>
				<text class="config-value">{{ savedBaseUrl ? '本地配置' : '环境变量默认' }}</text>
			</view>
			<view class="config-item">
				<text class="config-label">默认地址</text>
				<text class="config-value">{{ defaultBaseUrl }}</text>
			</view>
		</view>

		<view class="config-card">
			<view class="config-title">接口地址</view>
			<up-input v-model="configForm.baseUrl" border="surround" placeholder="请输入接口地址，如 http://192.168.1.10:8097/"
				clearable class="config-input"></up-input>
			<view class="config-tip">
				不配置时使用环境变量默认地址；配置后立即生效，恢复默认即清除本地配置。
			</view>
			<up-button class="config-btn" type="primary" text="保存" :disabled="saving" :loading="saving"
				loadingMode="circle" @click="initSave"></up-button>
			<up-button class="config-btn" text="恢复默认" :disabled="saving" @click="initReset"></up-button>
		</view>
	</view>
</template>

<style scoped lang="scss">
	.config-container {
		padding: 30rpx;
	}

	.config-card {
		background-color: #fff;
		border-radius: 10rpx;
		padding: 30rpx;
		margin-bottom: 30rpx;
	}

	.config-item {
		display: flex;
		flex-direction: column;
		margin-bottom: 20rpx;

		&:last-child {
			margin-bottom: 0;
		}

		.config-label {
			font-size: 26rpx;
			color: #909399;
			margin-bottom: 8rpx;
		}

		.config-value {
			font-size: 28rpx;
			color: #303133;
			word-break: break-all;
		}
	}

	.config-title {
		font-size: 30rpx;
		font-weight: bold;
		color: #303133;
		margin-bottom: 20rpx;
	}

	.config-input {
		background-color: #fff;
	}

	.config-tip {
		font-size: 24rpx;
		color: #909399;
		line-height: 1.5;
		margin: 16rpx 0 30rpx;
	}

	.config-btn {
		margin-top: 20rpx;
	}
</style>
