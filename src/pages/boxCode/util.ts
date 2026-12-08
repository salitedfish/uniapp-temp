import { Printer } from "@/fun/printer"
import { printPage } from "@/store/print"
import { blueToothStore } from "@/store/blueTooth"
import { setCustomModal } from "@/store/customModal"

// 箱码标签固定纸张：60×40mm；203dpi 打印机 1mm≈8点
const LABEL_WIDTH_MM = 60
const LABEL_HEIGHT_MM = 40
const DOTS_PER_MM = 8
const LABEL_MARGIN = 8
// 整版向右补偿 4mm（打印机走纸/装纸偏左时用）
const X_OFFSET = 4 * DOTS_PER_MM
// 二维码与右侧字标之间留 4mm
const MARK_GAP = 4 * DOTS_PER_MM
// 二维码右侧固定字标，加粗（同文本右移 2 点重复打印）
const MARK_TEXT = "GP12"
const MARK_FONT = "TSS24.BF2"
const MARK_SCALE = 5
// 码值优先用 24 点字；一行放不下改用 16 点字，最多两行
const CODE_FONT = "TSS16.BF2"
// TSS24.BF2：半角 1x 宽 12 点、全角 24 点，高 24 点
const FONT_HALF_WIDTH = 12
const FONT_CHAR_HEIGHT = 24
// TSS16.BF2：半角 1x 宽 8 点，高 16 点
const CODE_HALF_WIDTH = 8
const CODE_CHAR_HEIGHT = 16
// 码值最多两行，超出截断（二维码内容不受影响）
const CODE_MAX_LINES = 2
// 二维码 ECC L、字节模式的版本容量与模块数（TSPL QRCODE 用 A 自动模式时不超过此值）
const QR_CAPACITY = [17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858]
const QR_MODULES = [21, 25, 29, 33, 37, 41, 45, 49, 53, 57, 61, 65, 69, 73, 77, 81, 85, 89, 93, 97]

// 按 UTF-8 字节数估算二维码模块数（中文按 3 字节，偏保守不会算小）
const qrModulesOf = (text : string) => {
	let bytes = 0
	for (const ch of Array.from(text)) {
		const code = ch.codePointAt(0) || 0
		bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
	}
	for (let i = 0; i < QR_CAPACITY.length; i++) {
		if (bytes <= QR_CAPACITY[i]) return QR_MODULES[i]
	}
	return QR_MODULES[QR_MODULES.length - 1]
}

// 按半角/全角估算文本宽度（点）
const textWidthDots = (text : string, halfWidth : number, scale = 1) => {
	let width = 0
	for (const ch of Array.from(text)) {
		width += ch.charCodeAt(0) <= 0xff ? halfWidth : halfWidth * 2
	}
	return width * scale
}

// 按可用宽度把文本拆成多行
const wrapText = (text : string, maxWidth : number, halfWidth : number) => {
	const lines : string[] = []
	let line = ""
	for (const ch of Array.from(text)) {
		const next = line + ch
		if (line && textWidthDots(next, halfWidth) > maxWidth) {
			lines.push(line)
			line = ch
		} else {
			line = next
		}
	}
	if (line) lines.push(line)
	return lines
}

// 把文本按宽度均分成两行，避免第二行只剩几个字符
const balanceText = (text : string, halfWidth : number) => {
	const chars = Array.from(text)
	const total = textWidthDots(text, halfWidth)
	let width = 0
	let split = 1
	for (let i = 0; i < chars.length; i++) {
		width += textWidthDots(chars[i], halfWidth)
		if (width >= total / 2) {
			split = Math.min(chars.length - 1, Math.max(1, i + 1))
			break
		}
	}
	return [chars.slice(0, split).join(""), chars.slice(split).join("")]
}

// 尝试在逗号处把码值断成两行（条码/数量/日期/流水号不被拆开）
const splitAtComma = (text : string, maxWidth : number, halfWidth : number) => {
	const chars = Array.from(text)
	let best : string[] | null = null
	let bestGap = Number.MAX_VALUE
	for (let i = 0; i < chars.length - 1; i++) {
		if (chars[i] != ",") continue
		const first = chars.slice(0, i + 1).join("")
		const second = chars.slice(i + 1).join("")
		const firstW = textWidthDots(first, halfWidth)
		const secondW = textWidthDots(second, halfWidth)
		if (firstW > maxWidth || secondW > maxWidth) continue
		const gap = Math.abs(firstW - secondW)
		if (gap < bestGap) {
			bestGap = gap
			best = [first, second]
		}
	}
	return best
}

// 码值字号按「24 点 2 倍 → 24 点 → 16 点」依次退让，最多两行
const layoutCode = (text : string, maxWidth : number) => {
	const tiers = [
		{ font : MARK_FONT, halfWidth : FONT_HALF_WIDTH, lineHeight : FONT_CHAR_HEIGHT, scale : 2 },
		{ font : MARK_FONT, halfWidth : FONT_HALF_WIDTH, lineHeight : FONT_CHAR_HEIGHT, scale : 1 },
		{ font : CODE_FONT, halfWidth : CODE_HALF_WIDTH, lineHeight : CODE_CHAR_HEIGHT, scale : 1 },
	]
	let last = tiers[tiers.length - 1]
	for (const tier of tiers) {
		last = tier
		let lines = wrapText(text, maxWidth / tier.scale, tier.halfWidth)
		if (lines.length <= CODE_MAX_LINES) {
			if (lines.length == 2) {
				const byComma = splitAtComma(text, maxWidth / tier.scale, tier.halfWidth)
				lines = byComma || balanceText(text, tier.halfWidth)
			}
			return { ...tier, lines }
		}
	}
	const lines = wrapText(text, maxWidth / last.scale, last.halfWidth).slice(0, CODE_MAX_LINES)
	const tail = lines[CODE_MAX_LINES - 1]
	lines[CODE_MAX_LINES - 1] = tail.slice(0, Math.max(0, tail.length - 1)) + "..."
	return { ...last, lines }
}

/**
 * 生成箱码标签的 TSPL 指令：纸张 60×40mm，分上下两段。
 * 上半段左二维码、右「GP12」大字（加粗，左侧留 4mm 间距）；下半段整行打码值，高度尽量压小。
 * 间隙取「蓝牙连接」页保存的 printPage.gap，未配置按 3mm。
 */
export const buildBoxQrTspl = (value : string) => {
	// 指令里的引号/换行会把 TSPL 截断，先清理掉
	const safe = value.replace(/"/g, "'").replace(/[\r\n]/g, " ")
	const gap = printPage.value.gap == null ? 3 : Number(printPage.value.gap)
	const w = LABEL_WIDTH_MM * DOTS_PER_MM
	const h = LABEL_HEIGHT_MM * DOTS_PER_MM

	// 整版右移后剩余的可打印区域
	const areaX = X_OFFSET + LABEL_MARGIN
	const areaW = w - LABEL_MARGIN - areaX

	// 下半段：码值整行居中
	const code = layoutCode(safe, areaW)
	const codeTextH = code.lines.length * code.lineHeight * code.scale
	const codeY = h - LABEL_MARGIN - codeTextH

	// 上半段：二维码靠左，右侧留给固定 5 倍字号的 GP12（与二维码之间留 MARK_GAP）
	const topBottom = codeY - 6
	const areaH = topBottom - LABEL_MARGIN
	const markW = textWidthDots(MARK_TEXT, FONT_HALF_WIDTH, MARK_SCALE)
	const markH = FONT_CHAR_HEIGHT * MARK_SCALE
	// 二维码宽度不能挤占 GP12 的固定宽度与左侧间距
	const maxQrDots = Math.min(areaH, areaW - MARK_GAP - markW)
	// 按码值字节数取二维码模块数
	const modules = qrModulesOf(safe)
	const cell = Math.max(2, Math.min(10, Math.floor(maxQrDots / modules)))
	const qrDots = cell * modules
	const qrX = areaX
	const qrY = LABEL_MARGIN + Math.max(0, Math.floor((areaH - qrDots) / 2))

	// 字标紧贴二维码右侧、间隔固定 MARK_GAP（不再随剩余宽度居中）
	const markX = qrX + qrDots + MARK_GAP
	const markY = LABEL_MARGIN + Math.max(0, Math.floor((areaH - markH) / 2))

	let command = `SIZE ${LABEL_WIDTH_MM} mm, ${LABEL_HEIGHT_MM} mm\n GAP ${gap} mm, 0 mm\n DIRECTION 0\n DENSITY 8\n CLS\n ` +
		`QRCODE ${qrX},${qrY},L,${cell},A,0,"${safe}"\n ` +
		`TEXT ${markX},${markY},"${MARK_FONT}",0,${MARK_SCALE},${MARK_SCALE},"${MARK_TEXT}"\n ` +
		`TEXT ${markX + 2},${markY},"${MARK_FONT}",0,${MARK_SCALE},${MARK_SCALE},"${MARK_TEXT}"\n `
	let lineY = codeY
	for (const line of code.lines) {
		const lineW = textWidthDots(line, code.halfWidth, code.scale)
		const lineX = areaX + Math.max(0, Math.floor((areaW - lineW) / 2))
		command += `TEXT ${lineX},${lineY},"${code.font}",0,${code.scale},${code.scale},"${line}"\n `
		lineY += code.lineHeight * code.scale
	}
	return command + `PRINT 1\n `
}

// 蓝牙打印机是否已就绪（未连接时直接提示，避免误清掉页面上的码）
const printerReady = () => {
	const characteristic = blueToothStore.characteristic
	return Boolean(
		blueToothStore.deviceId &&
		blueToothStore.serviceId &&
		blueToothStore.characteristicId &&
		characteristic &&
		characteristic.properties &&
		characteristic.properties.write
	)
}

// 调蓝牙打印机按顺序打出多张箱码；返回是否真的发出了打印指令
export const printBoxQrs = async (values : string[]) => {
	if (!values.length) return false
	if (!printerReady()) {
		setCustomModal({ visiable: true, content: "请先连接蓝牙打印机" })
		return false
	}
	const printer = new Printer()
	printer.setPrinterParams(blueToothStore)
	return await printer.printAsync(values.map(buildBoxQrTspl))
}

// 单张箱码打印
export const printBoxQr = async (value : string) => {
	return await printBoxQrs([value])
}
