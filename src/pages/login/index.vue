<script lang="ts" setup>
	import { ref } from "vue"
	import { useThrottle } from "@ultra-man/noa"
	import { globalColor } from "@/store/theme"
	import { routes } from "@/store/route"
	import { useLogin } from "@/hook/useLogin"
	import { API_BASE_URL_KEY, getDefaultBaseUrl } from "@/util/common"
	import manifestJson from "@/manifest.json"

	const { logging, login } = useLogin()

	// 接口地址配置：留空走环境变量的默认地址
	const configShow = ref(false)
	const apiBaseInput = ref("")
	const defaultBaseUrl = getDefaultBaseUrl()

	// 打开配置弹窗，带出已保存的值
	const openConfig = () => {
		apiBaseInput.value = String(uni.getStorageSync(API_BASE_URL_KEY) || "")
		configShow.value = true
	}

	// 接口地址校验：http(s) 绝对地址或以 / 开头的相对地址，末尾统一补 /
	const normalizeApiBase = (raw : string) => {
		const value = (raw || "").trim()
		if (!value) {
			uni.showToast({
				icon: "none",
				title: "请输入接口地址"
			})
			return ""
		}
		if (!/^https?:\/\//i.test(value) && value.charAt(0) != "/") {
			uni.showToast({
				icon: "none",
				title: "接口地址需以 http:// 或 https:// 开头"
			})
			return ""
		}
		return value.charAt(value.length - 1) == "/" ? value : value + "/"
	}

	// 保存配置：请求按请求实时取地址，保存后下一次请求即生效
	const saveApiBase = () => {
		const value = normalizeApiBase(apiBaseInput.value)
		if (!value) return
		try {
			uni.setStorageSync(API_BASE_URL_KEY, value)
			configShow.value = false
			uni.showToast({
				icon: "none",
				title: "接口地址已保存"
			})
		} catch (err) {
			console.log(err)
			uni.showToast({
				icon: "none",
				title: "保存失败"
			})
		}
	}

	// 清除配置，回到环境变量默认地址
	const resetApiBase = () => {
		try {
			uni.removeStorageSync(API_BASE_URL_KEY)
			apiBaseInput.value = ""
			uni.showToast({
				icon: "none",
				title: "已恢复默认地址"
			})
		} catch (err) {
			console.log(err)
			uni.showToast({
				icon: "none",
				title: "恢复失败"
			})
		}
	}

	// 登录表单
	const loginForm = ref({
		jobNo: "",
		password: "",
	})

	// 校验登录
	const initLogin = useThrottle(() => {

		if (!loginForm.value.jobNo) {
			// uni.showToast({
			// 	icon: "none",
			// 	title: "请填写账号"
			// })
			uni.showModal({
				title: '提示',
				content: "请填写账号",
			});
		} else if (!loginForm.value.password) {
			// uni.showToast({
			// 	icon: "none",
			// 	title: "请填写密码"
			// })
			uni.showModal({
				title: '提示',
				content: "请填写密码",
			});
		} else {
			startLogin()
		}
	})
	// 开始登录
	const startLogin = async () => {
		try {
			logging.value = true
			uni.showLoading({
				mask: true,
				title: "登录中...",
			})
			await login(loginForm.value)
			uni.showToast({
				icon: "none",
				title: "登录成功",
			})
			uni.switchTab({
				url: routes.home.path
			})

		} catch (err) {
			// 失败请求接口统一处理
		} finally {
			uni.hideLoading()
			logging.value = false
		}
	}
</script>

<template>
	<u-navbar :fixed="true" placeholder :title="routes.login.style.navigationBarTitleText">
		<template #left>
			<view></view>
		</template>
		<template #right>
			<view class="config-entry" @click="openConfig">
				<up-icon name="setting" size="20" color="#606266"></up-icon>
			</view>
		</template>
	</u-navbar>

	<view class="login-container">
		<view class="logo_container">
			<image src="../../static/yinlun_logo.jpg" class="login_logo"></image>
		</view>
		<up-text :text="`银申卡特数字化系统 v${manifestJson.versionName}`" class="grid-title" bold align="center" size="24"
			style="text-align: center;"></up-text>

		<up-form labelPosition="left">
			<up-form-item class="form-item" label="账号:" borderBottom labelWidth="50">
				<up-input v-model="loginForm.jobNo" border="surround" placeholder="请输入账号" clearable
					class="input-item"></up-input>
			</up-form-item>

			<up-form-item class="form-item" label="密码:" borderBottom labelWidth="50">
				<up-input v-model="loginForm.password" border="surround" placeholder="请输入密码" clearable password
					class="input-item"></up-input>
			</up-form-item>
		</up-form>
		<up-button class="btn-item" @click="initLogin" type="primary" text="登录" :loading="logging"
			loadingMode="circle"></up-button>
	</view>

	<!-- 系统配置：后端接口地址 -->
	<up-popup :show="configShow" mode="center" :round="10" @close="configShow = false">
		<view class="config-popup">
			<view class="config-head">
				<text class="config-title">系统配置</text>
				<text class="config-close" @click="configShow = false">×</text>
			</view>
			<view class="config-label">后端接口地址</view>
			<up-input v-model="apiBaseInput" class="input-item" border="surround" clearable
				placeholder="留空使用默认地址"></up-input>
			<view class="config-default">默认：{{ defaultBaseUrl }}</view>
			<view class="config-btns">
				<up-button type="info" text="恢复默认" size="small" shape="circle" plain style="flex: 1"
					@click="resetApiBase"></up-button>
				<up-button type="primary" text="保存" size="small" shape="circle" style="flex: 1; margin-left: 20rpx"
					@click="saveApiBase"></up-button>
			</view>
		</view>
	</up-popup>
</template>

<style scoped lang="scss">
	.config-entry {
		padding: 10rpx 20rpx;
	}

	.config-popup {
		width: 80vw;
		max-width: 560px;
		padding: 36rpx 32rpx 32rpx;
		box-sizing: border-box;

		.config-head {
			display: flex;
			align-items: center;
			justify-content: space-between;
		}

		.config-title {
			font-size: 30rpx;
			font-weight: 600;
			color: #303133;
		}

		.config-close {
			font-size: 40rpx;
			color: #909399;
			line-height: 1;
		}

		.config-label {
			margin-top: 28rpx;
			font-size: 26rpx;
			color: #606266;
		}

		.config-default {
			margin-top: 14rpx;
			font-size: 22rpx;
			color: #909399;
			word-break: break-all;
		}

		.config-btns {
			display: flex;
			margin-top: 34rpx;
		}
	}

	.login-container {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		padding: 40rpx 80rpx;
		border: 2rpx solid v-bind("globalColor.default_background");
		background-color: v-bind("globalColor.default_background");
		border-radius: 10rpx;
		width: 80%;
		max-width: 600px;

		.logo_container {
			width: 50%;
			height: 0px;
			padding-bottom: 50%;
			position: relative;
			margin: 0 auto;
		}

		.login_logo {
			width: 100%;
			height: 100%;
			position: absolute;
			top: 0;
			left: 0;
			border-radius: 50%;
		}

		.form-item {

			.input-item {
				background-color: #fff;
			}
		}



		.btn-item {
			margin-top: 15rpx
		}
	}
</style>