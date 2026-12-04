import { Env } from "@/type/env"
import { batchFormat } from "@/store/common"
/**
 * 判断登录信息是否齐全
 */
export const logged = () => {
	const token = uni.getStorageSync("token")
	// const userInfo = uni.getStorageSync("userInfo")
	// if (token === '' || token === null || token === undefined || userInfo === '' || userInfo === null || userInfo === undefined) {
	if (token === '' || token === null || token === undefined) {
		return false
	} else {
		return true
	}
}

// 通过网络url获取本地临时路径
export const genLocalFileUrl = (fileUrl : string) => {
	// #ifdef APP-PLUS
	return `file://${plus.io.convertLocalFileSystemURL(fileUrl)}`
	// #endif
	// #ifdef H5
	return fileUrl
	// #endif
}

// 接口地址配置的本地存储 key（登录页「系统配置」写入，删掉即恢复环境变量默认值）
export const API_BASE_URL_STORAGE_KEY = "apiBaseUrl"

// 规范化接口地址：去首尾空格；非空且不以 / 结尾时补一个 /
// 请求封装是 baseUrl + 相对路径 直接拼接（如 .../ + token/login3），少了结尾的 / 会拼出坏地址
export const normalizeBaseUrl = (url : string) => {
	let target = (url || "").trim()
	if (!target) return ""
	if (target.charAt(target.length - 1) != "/") target += "/"
	return target
}

// 环境变量里的默认后端地址（各端、各构建环境不同）
export const getDefaultBaseUrl = () => {
	let baseUrl = ""
	// #ifdef APP-PLUS
	if (process.env.NODE_ENV === Env.DEV) {
		baseUrl = import.meta.env.VITE_BASE_API_URL_APP_DEV
	}
	if (process.env.NODE_ENV === Env.PROD) {
		baseUrl = import.meta.env.VITE_BASE_API_URL_APP_PRO
	}
	// #endif
	// #ifdef H5
	baseUrl = import.meta.env.VITE_BASE_API_URL_WEB
	// #endif
	return baseUrl
}

// 获取后端地址：本地配置过就用配置的，没配置才用环境变量的默认值
// 每次调用现读 storage，改完配置无需重启应用，后续请求立即生效
export const getBaseUrl = () => {
	const custom = normalizeBaseUrl(uni.getStorageSync(API_BASE_URL_STORAGE_KEY))
	if (custom) return custom
	return getDefaultBaseUrl()
}

// H5 下把站内路径转成带 origin 的绝对地址:
// uni-h5 的图片组件(uni-image)内部会走 getRealPath → addBase, 把以 / 开头的 src 再拼一次路由 base
// (如 /digitalPlatform_h5/), /digitalPlatform_api_prod/uploadFiles/... 会被改成
// /digitalPlatform_h5/digitalPlatform_api_prod/uploadFiles/... —— 打不中静态映射, 只拿到 index.html, 图片必然挂。
// 只有 http(s)/data/blob 开头的地址会被原样放行, 所以站内文件一律输出全绝对地址。
const toH5Absolute = (path : string) => {
	// #ifdef H5
	if (typeof window !== "undefined" && path.charAt(0) == "/" && path.charAt(1) != "/") {
		return window.location.origin + path
	}
	// #endif
	return path
}

// 展示用: 库里(报工附件/文档/检验单图片/APK地址)存的是后端映射的相对路径(如 uploadFiles/file/fujian/202609/xxx.png),
// 各端按自己环境的 base 拼成可直接访问的地址 —— 与 web 的 utils/index.js#fileUrl 同口径。
// 带守卫: 值已是绝对地址(http/https/data/blob)的一律原样返回 —— 兼容外部地址。
// 以 / 开头的历史站内路径在 H5 下补 origin(见 toH5Absolute), 其余端原样返回。
// 入库前一律还原成相对路径(别把拼好的地址存回去)。
export const genFileUrl = (url : string) => {
	const target = url || ""
	if (!target) return ""
	if (/^(https?:|data:|blob:)/i.test(target)) return target
	if (target.charAt(0) == "/") return toH5Absolute(target)
	return toH5Absolute(getBaseUrl() + target)
}

// 入库用: 展示地址还原成后端映射的相对路径(与 genFileUrl 互逆)。
// 上传组件列表里存的是拼好 base 的展示地址(缩略图/放大预览要能直接用), 提交前必须过这里再落库,
// 否则库里又存成带 IP 的绝对地址(换机器就是死链)。外部地址不会被本函数改动。
export const genFilePath = (url : string) => {
	const target = url || ""
	if (!target) return ""
	const base = getBaseUrl()
	// #ifdef H5
	// 展示地址已带 origin(见 genFileUrl), 入库前把 origin 一起去掉
	const origin = typeof window !== "undefined" ? window.location.origin : ""
	if (origin && target.indexOf(origin) === 0) {
		const rest = target.slice(origin.length)
		if (base && base.length > 1 && rest.indexOf(base) === 0) return rest.slice(base.length)
		return rest
	}
	// #endif
	if (base && base.length > 1 && target.indexOf(base) === 0) return target.slice(base.length)
	return target
}

// 解析扫码后的数据
export const splitCodes = (code : string) => {
	const codes = code.split("^")
	if (codes.length > 1) {
		// 扫的是长码
		// 供应商编码
		const supplierCode = codes[6] && codes[6] !== 'null' ? codes[6] : ""
		// 批次号
		const batch = codes[4] && codes[4] !== 'null' ? codes[4] : batchFormat
		return {
			code: codes[0] === '1' ? codes[1].slice(0, -1) : codes[1],
			quantity: codes[5] !== 'null' ? codes[5] : "0",
			// batch: supplierCode ? supplierCode + "-" + batch : batch
			batch: supplierCode ? supplierCode + batch : batch
		}
	} else {
		// 扫的是物料编码
		return {
			code,
			quantity: '',
			batch: batchFormat
		}
	}
}