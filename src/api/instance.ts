import { getBaseUrl } from "@/util/common"
import { URequest } from "./init"

// 传函数按请求实时取地址：登录页改了接口配置后无需重新加载，下一次请求即生效
export const uRequest = new URequest({ baseUrl: getBaseUrl })