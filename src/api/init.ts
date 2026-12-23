
import { routes } from "@/store/route"
import { useGenParamsUrl } from "@ultra-man/noa"
import { setCustomModal, customModalStore } from "@/store/customModal"

// 生成请求头
export const genHeader = () => {
	return {
		token: uni.getStorageSync("token"),
		"Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
	}
}

type RequestOptions = UniApp.RequestOptions & { params ?: Obj; silent ?: boolean }

// 封装请求
export class URequest {

	// 基础配置
	// baseUrl 支持传函数：登录页「系统配置」可在运行时改接口地址，每次请求都要现取，
	// 不能在模块加载时就把地址固定死
	constructor(private baseConfig : { baseUrl : string | (() => string) }) { }

	// 取当前生效的接口地址
	private getBaseUrl() {
		return typeof this.baseConfig.baseUrl == "function" ? this.baseConfig.baseUrl() : this.baseConfig.baseUrl
	}

	public async get<T>(config : RequestOptions) {
		config.method = 'GET'
		return await this.request<T>(config)
	}

	public async post<T>(config : RequestOptions) {
		config.method = 'POST'
		return await this.request<T>(config)
	}

	public async put<T>(config : RequestOptions) {
		config.method = 'PUT'
		return await this.request<T>(config)
	}

	public async delete<T>(config : RequestOptions) {
		config.method = 'DELETE'
		return await this.request<T>(config)
	}

	private async request<T>(config : RequestOptions) {
		// 请求拦截
		if (!config.header) {
			config.header = genHeader()
		} else {
			config.header = { ...genHeader(), ...config.header }
		}
		// config.withCredentials = true          
		config.url = this.getBaseUrl() + config.url

		if (config.params) {
			config.url = useGenParamsUrl(config.url, config.params)
		}

		return new Promise<T>((resolve, reject) => {
			// 响应拦截器
			config.success = (res) => {
				console.log("请求返回res：", res)
				if (res.statusCode === 200) {
					// 请求成功
					if ((res.data as any).status === 200) {
						if ((res.data as any).data && (res.data as any).data.errMsg) {
							if (customModalStore.exist) {
								setCustomModal({
									visiable: true,
									title: "异常",
									content: (res.data as any).data.errMsg,
								})
							} else {
								uni.showModal({
									title: '异常',
									content: (res.data as any).data.errMsg,
								});
							}
							uni.hideLoading()
						}
						// 请求成功，数据也正常
						resolve(res.data as unknown as T)
					} else {
						// 如果1000则跳转登录页面
						if ((res.data as any).status === 1000) {
							uni.redirectTo({
								url: routes.login.path
							})
							uni.removeStorageSync("token")
							uni.removeStorageSync("userInfo")
						}
						// 请求成功，数据不正常
						if (!config.silent) {
							if (customModalStore.exist) {
								setCustomModal({
									visiable: true,
									title: "异常",
									content: (res.data as any).msg,
								})
							} else {
								uni.showModal({
									title: '异常',
									content: (res.data as any).msg,
								});
							}
						}
						uni.hideLoading()
						reject(res)
					}
				} else {
					// 请求失败
					if (!config.silent) {
						if (customModalStore.exist) {
							setCustomModal({
								visiable: true,
								title: "异常",
								content: res.data ? (res.data as any).msg || (res.data as any).error : (res as any).errMsg,
							})
						} else {
							uni.showModal({
								title: '异常',
								content: res.data ? (res.data as any).msg || (res.data as any).error : (res as any).errMsg,
							});
						}
					}
					uni.hideLoading()
					reject(res)
				}
			}
			config.fail = (err) => {
				console.log("请求返回err：", err)
				if (!config.silent) {
					if (customModalStore.exist) {
						setCustomModal({
							visiable: true,
							title: "异常",
							content: err.errMsg,
						})
					} else {
						uni.showModal({
							title: '异常',
							content: err.errMsg,
						});
					}
				}
				uni.hideLoading()
				reject(err)
			}
			console.log("请求配置：", config)
			uni.request(config)
		})
	}
}