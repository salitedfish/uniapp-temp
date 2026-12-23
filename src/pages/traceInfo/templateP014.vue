<template>
  <up-steps :current="form.activeNum" style="margin-top: 10px; overflow-x: scroll" v-if="processList && processList.length">
    <up-steps-item v-for="(item, key) in processList" :key="key" :title="item.procedureName" :error="item.result != 1 && key != form.activeNum"></up-steps-item>
  </up-steps>

  <up-form class="common-form" labelPosition="left">
    <up-form-item class="common-form-item" label="计划单号:" borderBottom labelWidth="80" style="padding: 0" required v-if="!isTrace">
      <up-input-scan v-model="form.planCode" placeholder="请输入计划单号" clearable class="input-item" @scanSuccess="getPlanInfo"></up-input-scan>
    </up-form-item>

    <up-form-item class="common-form-item" label="产品编码:" borderBottom labelWidth="80" style="padding: 0">
      <TraceProductPicker v-if="isTrace" :lineDetailId="form.lineDetailId" v-model:selected="productSelected" @select="productSelect"></TraceProductPicker>
      <up-input v-else v-model="form.productCode" placeholder="计划单号自动带出" clearable class="input-item" readonly border="none"></up-input>
    </up-form-item>

    <up-form-item class="common-form-item" label="客户件号:" borderBottom labelWidth="80" style="padding: 0">
      <up-input v-model="form.cusProductCode" :placeholder="isTrace ? '选择产品自动带出' : '计划单号自动带出'" clearable class="input-item" readonly border="none"></up-input>
    </up-form-item>

    <up-form-item class="common-form-item" label="计划数量:" borderBottom labelWidth="80" style="padding: 0" v-if="!isTrace">
      <up-input v-model="form.planNum" placeholder="计划单号自动带出" clearable class="input-item" readonly border="none"></up-input>
    </up-form-item>

    <up-form-item class="common-form-item" :label="isTrace ? '当日数量:' : '实际数量:'" borderBottom labelWidth="80" style="padding: 0">
      <up-input v-model="form.realNum" :placeholder="isTrace ? '选择产品自动带出' : '计划单号自动带出'" clearable class="input-item" readonly border="none"></up-input>
    </up-form-item>
  </up-form>

  <!-- 自定义条码：单独一块 -->
  <up-form class="common-form common-form-next" labelPosition="left" v-if="codeRules && codeRules.length">
    <up-form-item class="common-form-item" :label="`${item.codeName}:`" borderBottom labelWidth="80" style="padding: 0" required v-for="(item, key) in codeRules" :key="key">
      <up-input-scan
        :focus="item.inputFocus"
        v-model="item.barCode"
        placeholder="请输入条码"
        clearable
        class="input-item"
        @focus="customInputFocus"
        @scanSuccess="(str: string) => codeRuleScanSuccess(str, item, key)"
        @blur="item.inputFocus = false"
      ></up-input-scan>
    </up-form-item>
  </up-form>

  <!-- 数量：单独一块 -->
  <up-form class="common-form common-form-next" labelPosition="left">
    <up-form-item class="common-form-item" label="数量:" borderBottom labelWidth="80" style="padding: 0">
      <up-input v-model="form.thisNum" placeholder="请输入数量" clearable class="input-item" type="number"></up-input>
    </up-form-item>
  </up-form>

  <!-- 检验单: 主页面只留一行入口, 明细收在右侧弹出栏里点开填写 -->
  <up-form class="common-form common-form-next" labelPosition="left" v-if="checkRecords && checkRecords.length">
    <up-form-item class="common-form-item" label="检验单:" borderBottom labelWidth="80" style="padding: 0">
      <view class="check-entry" @click="checkDrawerVisible = true">
        <text class="check-entry__sum">共 {{ checkRecords.length }} 项，已填 {{ filledCheckCount }} 项</text>
        <view class="check-entry__btn">
          <text class="check-entry__btn-text">去填写</text>
          <uni-icons type="right" :color="globalColor.primary" size="12"></uni-icons>
        </view>
      </view>
    </up-form-item>
  </up-form>

  <up-popup :show="checkDrawerVisible" mode="right" :customStyle="checkDrawerStyle" @close="checkDrawerVisible = false">
    <view class="check-drawer">
      <view class="check-drawer__head">
        <view class="check-drawer__bar">
          <view class="check-drawer__bar-text">
            <text class="check-drawer__title">检验单</text>
            <text class="check-drawer__sub">共 {{ checkRecords.length }} 项，已填 {{ filledCheckCount }} 项</text>
          </view>
          <view class="check-drawer__close" @click="checkDrawerVisible = false">
            <uni-icons type="closeempty" color="#ffffff" size="18"></uni-icons>
          </view>
        </view>
        <view class="check-drawer__progress">
          <view class="check-drawer__progress-inner" :style="{ width: checkProgress + '%' }"></view>
        </view>
      </view>
      <scroll-view class="check-drawer__body" scroll-y>
        <view class="check-drawer__list">
          <CheckRecord :checkItems="checkRecords" :form="form" @setFormResult="setFormResult" @setFailureMod="setFailureMod"></CheckRecord>
          <view class="check-drawer__tip">填完点「完成」收起；返回主页面后别忘了提交报工</view>
        </view>
      </scroll-view>
      <view class="check-drawer__foot">
        <up-button type="primary" :color="globalColor.primary" text="完成" shape="circle" @click="checkDrawerVisible = false"></up-button>
      </view>
    </view>
  </up-popup>

  <!-- 文档: 本工序+本产品在 web「文档管理」里维护的文档, 入口样式与上面的检验单一致。
       图片/PDF 点开直接看, 其余格式点开即下载, 见 TraceFileEntry -->
  <TraceFileEntry :files="traceFiles"></TraceFileEntry>

  <!-- 附件: 工序开了「是否上传附件」(ld_line_detail.upload_file=1) 才出现, 见 TraceAttachUpload。
       附件选传 —— 不选也能提交(所以没有块级 v-if 的空卡片问题: 这个开关一关整块都不渲染) -->
  <TraceAttachUpload :modelValue="form.images" v-if="form.uploadFile == '1'"></TraceAttachUpload>

  <!-- 块级 v-if 与下面各项的条件保持一致：各项都不渲染时别留一张只有 2px 边框的空卡片（追溯入口就是这种情形） -->
  <up-form class="common-form common-form-next" labelPosition="left" v-if="form.statistics == '1' || form.result === '0'">
    <up-form-item class="common-form-item" label="是否合格:" borderBottom labelWidth="80" style="padding: 0" required v-if="form.statistics == '1'">
      <u-radio-group placement="row" iconPlacement="right" class="radio-group result-radio-group" v-model="form.result">
        <u-radio name="1" label="合格" class="result-radio result-radio--pass" :class="{ 'result-radio--active': form.result == '1' }"
          :labelColor="form.result == '1' ? '#ffffff' : '#909399'" activeColor="#ffffff" iconColor="#67c23a" inactiveColor="#c0c4cc"></u-radio>
        <u-radio name="0" label="不合格" class="result-radio result-radio--fail" :class="{ 'result-radio--active': form.result == '0' }"
          :labelColor="form.result == '0' ? '#ffffff' : '#909399'" activeColor="#ffffff" iconColor="#f56c6c" inactiveColor="#c0c4cc"></u-radio>
      </u-radio-group>
    </up-form-item>
    <up-form-item class="common-form-item" label="失效模式:" borderBottom labelWidth="80" style="padding: 0" required v-if="form.result === '0'">
      <TraceFailureModPicker
        v-model:selected="failureModSelected"
        @select="failuerModSelect"
        :processId="form.processId"
        :orgIds="form.orgIds"
        readonly
        border="none"
        placeholder="请选择失效模式"
        :multiple="true"
      ></TraceFailureModPicker>
    </up-form-item>
  </up-form>

  <!-- 是否返工: 产线明细开了「是否显示返工按钮」(ld_line_detail.reworked=1) 才出现。
       选「是」提交时 submitType=2(返工提交): 后端按该条码把本条产线明细的原有报工置为历史(del=1)后再补新记录,
       并跳过条码重复校验与超计划数量校验(数量守恒) -->
  <up-form class="common-form common-form-next" v-if="form.reworked == 1">
    <up-form-item class="common-form-item" label="是否返工:" borderBottom labelWidth="80" style="padding: 0" v-if="form.reworked == 1">
      <u-radio-group placement="row" class="radio-group" v-model="form.submitType">
        <u-radio :name="'2'" label="是"></u-radio>
        <u-radio :name="'1'" label="否" style="margin-left: 10px"></u-radio>
      </u-radio-group>
    </up-form-item>
  </up-form>

  <up-form class="common-form common-form-next" v-if="equipments && equipments.length > 0">
    <up-form-item class="common-form-item" label="设备编码:" borderBottom labelWidth="80" style="padding: 0" v-if="equipments && equipments.length > 0">
      <up-input v-model="form.equipmentCode" @change="equipmentCodeChange" placeholder="请选择设备" class="input-item" clearable>
        <template #suffix>
          <uni-icons custom-prefix="custom-icon" type="icon-chaxun" size="18" :color="globalColor.primary" @click="openEquipmentPicker"></uni-icons>
          <up-picker :show="showEquipmentPicker" :columns="equipments" @confirm="equipmentSelect" @cancel="showEquipmentPicker = false" keyName="equipmentName"></up-picker>
        </template>
      </up-input>
    </up-form-item>
    <up-form-item class="common-form-item" label="设备名称:" borderBottom labelWidth="80" style="padding: 0" v-if="equipments && equipments.length > 0">
      <up-input v-model="form.equipmentName" placeholder="自动带出" readonly class="input-item" border="none"></up-input>
    </up-form-item>
    <!-- 设备数据入口: 选了设备才出现; 选中设备即开始每 3 秒轮询后端数采缓存快照, 点开弹窗 JSON 格式化展示当前数据 -->
    <up-form-item class="common-form-item" label="设备数据:" borderBottom labelWidth="80" style="padding: 0" v-if="form.equipmentCode">
      <view class="realtime-entry" @click="openRealtime">
        <text class="realtime-entry-link" :style="{ color: globalColor.primary }">查看设备数据</text>
        <text class="realtime-countdown">{{ realtimeCountdown }}s 后刷新</text>
      </view>
    </up-form-item>
    <!-- <up-form-item class="common-form-item" label="设备数据:" borderBottom labelWidth="80" style="padding: 0" v-if="equipments && equipments.length > 0">
      <up-textarea v-model="form.equipmentContent" placeholder="自动带出" class="input-item" disabled></up-textarea>
    </up-form-item>
    <up-form-item class="common-form-item" label="结果:" borderBottom labelWidth="80" style="padding: 0" v-if="equipments && equipments.length > 0">
      <up-input :modelValue="ResultMap[form.result]" placeholder="自动带出" readonly class="input-item" border="none"></up-input>
    </up-form-item> -->
  </up-form>

  <!-- 打印机: 工序开了「是否后端打印」(ld_line_detail.backend_print=1) 才出现。
       列表来自服务器 printer/list, 选择结果缓存到本地, 打印时机按条码规则的 printTiming 由前端判断 -->
  <up-form class="common-form common-form-next" v-if="form.backendPrint == 1">
    <up-form-item class="common-form-item" label="打印机:" borderBottom labelWidth="80" style="padding: 0">
      <up-input v-model="printerName" placeholder="请选择打印机" class="input-item" readonly>
        <template #suffix>
          <uni-icons custom-prefix="custom-icon" type="icon-chaxun" size="18" :color="globalColor.primary" @click="showPrinterPicker = true"></uni-icons>
          <up-picker :show="showPrinterPicker" :columns="[printerList]" @confirm="printerSelect" @cancel="showPrinterPicker = false"></up-picker>
        </template>
      </up-input>
    </up-form-item>
  </up-form>

  <view class="btn-box">
    <up-button type="primary" class="btn" shape="circle" @click="submit">确 认</up-button>
    <up-button type="primary" class="btn" shape="circle" @click="resetBarCode1A2">重 置</up-button>
  </view>

  <TraceTablePK5 ref="traceTableRef" :form="form" :codeRules="codeRules" style="margin-top: 10px"> </TraceTablePK5>

  <CustomModal>
    <!-- 前工序校验未通过: 列出全部不可跳过的前工序(合格的显示合格, 未通过的显示原先提示),
         含条码与设备参数; 其它校验失败仍保留原有输入框 -->
    <view v-if="showPrevProcessTable" class="prev-check-scroll">
      <view class="prev-check-table">
        <view class="prev-check-row prev-check-head">
          <view class="cell cell-process">工序</view>
          <view class="cell cell-result">结果</view>
          <view class="cell cell-barcode">条码</view>
          <view class="cell cell-param">设备参数</view>
        </view>
        <view class="prev-check-row" v-for="(item, index) in prevProcessList" :key="index">
          <view class="cell cell-process">{{ item.processName }}</view>
          <view class="cell cell-result" :class="item.result == 1 ? 'is-pass' : 'is-fail'">
            {{ prevResultLabel(item) }}
          </view>
          <view class="cell cell-barcode">
            <template v-if="(item.result == 1 || item.result == 0) && barcodeLines(item).length">
              <view class="barcode-line" v-for="(line, i) in barcodeLines(item)" :key="i">{{ line }}</view>
            </template>
            <text v-else>-</text>
          </view>
          <view class="cell cell-param">
            <view v-if="item.equipmentName || item.equipmentCode" class="equip-line">
              {{ item.equipmentName || item.equipmentCode }}
              <text v-if="item.equipmentName && item.equipmentCode">({{ item.equipmentCode }})</text>
            </view>
            <view v-if="item.equipmentContent" class="param-link" @click="openEquipmentDetail(item)">查看详情</view>
            <text v-else>-</text>
          </view>
        </view>
      </view>
    </view>
    <up-input v-else v-model="unlockCode" placeholder="请输入验证码" class="input-item"></up-input>
  </CustomModal>

  <!-- 前工序设备数据详情: 表格里只放「查看详情」, 点击弹窗展示完整内容 -->
  <up-popup :show="equipmentDetailVisible" mode="center" @close="equipmentDetailVisible = false" :round="10">
    <view class="equipment-detail-popup">
      <view class="equipment-detail-title">设备数据</view>
      <view v-if="equipmentDetail.name" class="equipment-detail-name">{{ equipmentDetail.name }}</view>
      <view class="equipment-detail-content">{{ formatEquipmentContent(equipmentDetail.content) }}</view>
    </view>
  </up-popup>

  <!-- 当前选中设备的实时数据: 数据源为后端数采缓存快照 /dataCollect/deviceRealtime, 与 web 数采总览同一份 -->
  <up-popup :show="realtimeVisible" mode="center" @close="closeRealtime" :round="10">
    <view class="equipment-detail-popup">
      <view class="equipment-detail-title">设备数据</view>
      <view v-if="form.equipmentName || form.equipmentCode" class="equipment-detail-name">
        {{ form.equipmentName || form.equipmentCode }}<text v-if="form.equipmentName && form.equipmentCode">({{ form.equipmentCode }})</text>
      </view>
      <view class="realtime-meta">最后上报：{{ realtimeData.lastSeenTime || "-" }} · 下次刷新：{{ realtimeCountdown }}s</view>
      <view v-if="!realtimeLoaded" class="equipment-detail-content">加载中...</view>
      <view v-else-if="realtimeError" class="equipment-detail-content">设备数据获取失败，稍后自动重试</view>
      <view v-else-if="realtimeData.hasData" class="equipment-detail-content">{{ realtimeJson }}</view>
      <view v-else class="equipment-detail-content">{{ realtimeEmptyText }}</view>
    </view>
  </up-popup>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from "vue"
import type { UploadMedia } from "@/type/file"
import TraceTablePK5 from "./components/TraceTablePK5.vue"
import CheckRecord from "./components/CheckRecord.vue"
import TraceFileEntry from "./components/TraceFileEntry.vue"
import TraceAttachUpload from "./components/TraceAttachUpload.vue"
import UpInputScan from "@/components/UpInputScanNew.vue"
import TraceFailureModPicker from "@/components/TraceFailureModePicker.vue"
import TraceProductPicker from "@/components/TraceProductPicker.vue"
import { globalColor } from "@/store/theme"
import { Platform } from "@/util/env"
import { genFilePath } from "@/util/common"
import { useThrottle, useDebounce, useRmRepeat } from "@ultra-man/noa"
import mqtt from "mqtt/dist/mqtt.js"
import { getEquipmentByLineDetailId, getCheckItemListApi, getTraceFilesListApi, productJobSubmit, codeCheckInfoApi, traceCheckOneApi, getTraceLineDetail, getTraceRealNum, getPrinterList, backendLinePrint, getDeviceRealtime } from "@/api/trace"
import { getWorkPlan } from "@/api/workPlan"
import { getProductByCode } from "@/api/product"
import { P, PK, ResultMap } from "./enum"
import { setCustomModal } from "@/store/customModal"

const props = defineProps<{
  lineDetailData?: Obj
  lineDetailId?: string
  procedureName?: string
  planCode?: string
  // 追溯入口跳转时带 noPlan=1: 报工页不展示计划相关信息与逻辑(页面 query 参数均为字符串)
  noPlan?: string
}>()

const oriForm = () => ({
  orgIds: "",
  lineId: "",
  lineDetailId: props.lineDetailId,
  planId: "",
  planCode: props.planCode,
  processId: 0,
  productCode: "",
  cusProductCode: "",
  planNum: null as Num,
  realNum: null as Num,
  thisNum: 1,
  checked: "",
  barcode1: "",
  barcode2: "",
  barcode3: "",
  barcode4: "",
  barcode5: "",
  barcode6: "",
  scanCode: 0,
  unbind: 0,
  images: [] as UploadMedia[],
  fileUrl: "",
  fileName: "",
  remark: "",
  equipmentCode: "",
  equipmentName: "",
  equipmentContent: "",
  equipmentCode1: "",
  equipmentMac1: "",
  equipmentName1: "",
  equipmentContent1: "",
  equipmentCode2: "",
  equipmentMac2: "",
  equipmentName2: "",
  equipmentContent2: "",
  submitType: "1",
  statistics: "",
  result: "1" as keyof typeof ResultMap,
  result1: "1" as keyof typeof ResultMap,
  result2: "2" as keyof typeof ResultMap,
  failureModeIds: "",
  failureModeNames: "",
  procedureCode: "" as P,
  procedureKindCode: 0 as PK,
  codeRules: [] as Objs,
  reworked: 0,
  // 工序是否允许上传附件(ld_line_detail.upload_file, 字符串口径与 checked 一致): 只管附件入口显不显示
  uploadFile: "",
  // 工序是否后端打印(ld_line_detail.backend_print): 1 时显示打印机选择, 并按规则的 printTiming 触发打印
  backendPrint: 0,
  activeNum: null as Num,
})
const oriCodeCheckInfo = () => ({ canSave: 0 })

const form = ref(oriForm())
const codeRules = ref<Objs>([])
const equipments = ref<Objs[]>([])
const checkRecords = ref<Objs>([])
// 「文档管理」里本工序+本产品关联的文档, 与检验单并列的入口(见 TraceFileEntry)
const traceFiles = ref<Objs>([])
// 检验单明细收在右侧弹出栏里, 主页面只留入口(见模板里的 .check-entry)
const checkDrawerVisible = ref(false)
// 弹出栏宽度: 宽屏(PC 浏览器)按视口 70% 且不超过 720px, 窄屏(手机)占 85%
const checkDrawerStyle = (() => {
  const w = uni.getSystemInfoSync().windowWidth || 375
  return { width: (w >= 768 ? Math.min(720, Math.round(w * 0.7)) : Math.round(w * 0.85)) + "px", height: "100%" }
})()
// 单条「填完了」的判据与 preSubmit 里的校验项逐条对齐: 必填项齐了才算, 免得入口显示"已填"、提交却被拦
const isCheckItemFilled = (item: Obj) =>
  (item.needSurvey != "1" || (item.surveyValue !== "" && item.surveyValue !== undefined && item.surveyValue !== null)) &&
  (!item.needPicture || item.images.length > 0) &&
  !!item.result &&
  (item.result !== "0" || (item.failureModSelected.length > 0 && !!item.reason))
const filledCheckCount = computed(() => checkRecords.value.filter(isCheckItemFilled).length)
// 弹出栏顶部那条进度: 已填项数占比, 纯展示
const checkProgress = computed(() =>
  checkRecords.value.length ? Math.round((filledCheckCount.value / checkRecords.value.length) * 100) : 0
)
const failureModSelected = ref<Objs>([])
const codeCheckInfo = ref<Obj>(oriCodeCheckInfo())
// 前工序校验未通过时弹窗展示前工序表格(用后端 prevProcessList); 其它校验失败不展示
const showPrevProcessTable = ref(false)
const prevProcessList = computed<Objs>(() => {
  const data = codeCheckInfo.value || {}
  return data.prevProcessList || []
})
// 前工序表格里「设备数据」的查看详情弹窗
const equipmentDetailVisible = ref(false)
const equipmentDetail = ref<Obj>({ name: "", content: "" })
// 当前选中设备的实时数据(后端数采缓存最新快照): 选中设备即开始每 3 秒轮询,
// 关闭弹窗不影响轮询; 切设备/清空设备/卸载才停止
const realtimeVisible = ref(false)
const realtimeData = ref<Obj>({})
const realtimeLoaded = ref(false)
const realtimeError = ref(false)
const REALTIME_POLL_MS = 3000
// 距下一次轮询的剩余秒数(入口与弹窗都展示倒计时)
const realtimeCountdown = ref(Math.ceil(REALTIME_POLL_MS / 1000))
let realtimeTimer: ReturnType<typeof setInterval> | null = null
let realtimeCountdownTimer: ReturnType<typeof setInterval> | null = null
let realtimeNextPollAt = 0
const realtimeUnmounted = ref(false)
const realtimeJson = computed(() => JSON.stringify(realtimeData.value.snapshot == null ? null : realtimeData.value.snapshot, null, 2))
const realtimeEmptyText = computed(() => realtimeData.value.lastSeenTime ? "数据已过期清理" : "该设备从未上报过数据")
const openEquipmentDetail = (item: Obj) => {
  const name = item.equipmentName && item.equipmentCode
    ? `${item.equipmentName}(${item.equipmentCode})`
    : (item.equipmentName || item.equipmentCode || "")
  equipmentDetail.value = { name, content: item.equipmentContent || "" }
  equipmentDetailVisible.value = true
}
// 前工序条码列: 每条按「条码名称:条码值」一行; 后端没给名称(兜底关联码)时只显示码值; 老接口无 barcodeDetails 时回落 barcodes
const barcodeLines = (item: Obj) => {
  const lines: string[] = []
  if (item.barcodeDetails && item.barcodeDetails.length) {
    for (const detail of item.barcodeDetails) {
      if (!detail || !detail.barcode) continue
      lines.push(detail.barcodeName ? `${detail.barcodeName}:${detail.barcode}` : String(detail.barcode))
    }
    return lines
  }
  if (item.barcodes && item.barcodes.length) {
    for (const code of item.barcodes) {
      if (code) lines.push(String(code))
    }
  }
  return lines
}
// 前工序结果列统一显示简洁标签, 不展示长提示; 详细原因仍在弹窗顶部 checkCodeMsg
const prevResultLabel = (item: Obj) => {
  if (item.result == 1) return "合格"
  if (item.result == 0) return "不合格"
  if (item.result == -1) return "无数据"
  if (item.result == -2) return "配置异常"
  return item.message || "未通过"
}
const traceTableRef = ref<Obj | null>(null)
const processList = ref<Objs>([])
const showEquipmentPicker = ref(false)
// 后端打印: 服务器打印机列表 + 当前选择(缓存到本地, 下次进页面回显)
const printerList = ref<string[]>([])
const printerName = ref("")
const showPrinterPicker = ref(false)
const unlockCode = ref()
// 追溯入口(从人工报工进入)不依赖工作计划(页面 query 参数均为字符串)
const isTrace = computed(() => props.noPlan == "1")
const productSelected = ref<Objs>([])
let mqttClient: mqtt.MqttClient | null = null

const customInputFocus = () => {
  if (Platform.isApp()) uni.hideKeyboard()
}

onMounted(async () => {
  try {
    if (!props.lineDetailData) return
    const d = props.lineDetailData
    form.value.processId = d.processId
    form.value.lineId = d.lineId
    form.value.orgIds = d.factoryId
    form.value.procedureCode = d.procedureCode
    form.value.procedureKindCode = d.procedureKindCode
    form.value.submitType = String(d.submitType || "1")
    form.value.statistics = d.statistics
    form.value.unbind = d.unbind
    form.value.scanCode = d.scanCode
    form.value.codeRules = d.codeRules ? JSON.parse(d.codeRules) : []
    form.value.reworked = d.reworked
    form.value.checked = d.checked || ""
    form.value.uploadFile = d.uploadFile || ""
    form.value.backendPrint = d.backendPrint || 0
    if (form.value.backendPrint == 1) loadPrinterList()
    if (form.value.planCode) {
      getPlanInfo()
    }
    // 追溯入口: 默认带出上次选的产品(须在产线条码规则解析之后)
    if (isTrace.value) applyCachedProduct()
    getEquipment()
    // pda端不需要实时采集设备数据了
    // initWebSocket()
  } catch (e) {
    console.error(e)
  }
})

onBeforeUnmount(() => {
  // 退出页面: 清掉定时器与当前设备的实时数据状态, 在途响应回来也不再写入
  realtimeUnmounted.value = true
  resetRealtime()
  if (mqttClient) {
    mqttClient.end()
    mqttClient = null
  }
})

// 报工记录列表: 当前产线明细下的全部历史(不按生产日过滤), 换产品/换计划/提交后都重查并回到第一页
const refreshTraceTable = () => {
  if (traceTableRef.value) {
    traceTableRef.value.reSetPage()
    traceTableRef.value.searchList({
      lineDetailId: form.value.lineDetailId,
      planId: form.value.planId,
      productCode: form.value.productCode
    })
  }
}

const getPlanInfo = async () => {
  if (!form.value.planCode) {
    initFormPlan()
    return
  }
  uni.showLoading({ mask: true, title: "计划详情获取中" })
  try {
    const r = await getWorkPlan({ planCode: form.value.planCode, lineDetailId: form.value.lineDetailId })
    const { planId, productCode, planNum, realNum } = r.data
    form.value.planId = planId
    form.value.productCode = productCode
    form.value.planNum = planNum
    form.value.realNum = realNum
    const re = await getProductByCode({ productCode })
    if (re && re.data) form.value.cusProductCode = re.data.cusProductCode
    refreshTraceTable()
    if (form.value.checked == "1") await getCheckItemList()
    await getTraceFiles()
    getCodeRules()
    form.value.result = "1"
  } catch (e) {
    console.error(e)
  } finally {
    uni.hideLoading()
  }
}

const initFormPlan = () => {
  form.value.planCode = ""
  // 计划已清空: planId 也要清, 否则底部报工记录还按上一单过滤
  form.value.planId = ""
  form.value.productCode = ""
  form.value.planNum = 0
  form.value.realNum = 0
  form.value.checked = ""
  // 计划/产品已清空, 关联文档一并清掉(否则会留着上一单的文档)
  traceFiles.value = []
}

// 追溯入口: 取「当日数量」= 当前生产日 + 选定产品 + 当前产线明细的报工数量之和(不限计划)
// 报工提交成功、切换产品后都要重取(见 refreshAfterSubmit / productSelect)
const refreshRealNum = async () => {
  if (!isTrace.value) return
  if (!form.value.productCode || !form.value.lineDetailId) {
    form.value.realNum = 0
    return
  }
  try {
    const r = await getTraceRealNum({ lineDetailId: form.value.lineDetailId, productCode: form.value.productCode })
    form.value.realNum = r.data == null ? 0 : r.data
  } catch (e) {
    console.error(e)
  }
}

// 追溯入口: 产品弹窗单选回调(换产品必须把上一产品的条码与检测状态全部重来)
const productSelect = async (res: Objs) => {
  if (res.length <= 0) return
  const item = res[0]
  // 回显赋值会触发组件 watch 再 emit 一次, 同产品直接返回防重入
  if (item.productCode == form.value.productCode) return
  form.value.productCode = item.productCode
  form.value.cusProductCode = item.cusProductCode || ""
  form.value.barcode1 = ""
  form.value.barcode2 = ""
  form.value.thisNum = 1
  form.value.equipmentContent = ""
  form.value.result = "1"
  form.value.failureModeIds = ""
  form.value.failureModeNames = ""
  failureModSelected.value = []
  checkRecords.value = []
  // complete=true: 不继承上一产品的「批次」条码
  getCodeRules(true)
  if (codeRules.value.length > 0) {
    // 只缓存本工序确实配了条码规则的产品, 避免把不可用的选择记下来
    uni.setStorageSync(
      "traceProduct",
      JSON.stringify({
        productCode: item.productCode,
        productName: item.productName,
        cusProductCode: item.cusProductCode,
      }),
    )
  } else {
    setCustomModal({ visiable: true, content: "该产品在当前工序未配置条码规则，无法报工" })
  }
  if (form.value.checked == "1") await getCheckItemList()
  await getTraceFiles()
  refreshTraceTable()
  await refreshRealNum()
}

// 追溯入口: 进页面默认带出上次选的产品(仅当本工序确实配了该产品的条码规则)
const applyCachedProduct = () => {
  let cached: Obj = {}
  try {
    cached = JSON.parse(uni.getStorageSync("traceProduct") || "{}")
  } catch (e) {
    console.error(e)
    uni.removeStorageSync("traceProduct")
    return
  }
  if (!cached.productCode) return
  if (!form.value.codeRules.some((r: Obj) => r.productCode == cached.productCode)) return
  productSelected.value = [{ productCode: cached.productCode, productName: cached.productName, cusProductCode: cached.cusProductCode }]
  productSelect(productSelected.value)
}

// 提交成功后的刷新: 追溯入口没有计划单号, 走 getPlanInfo 会被 initFormPlan 清掉已选产品
const refreshAfterSubmit = async () => {
  if (!isTrace.value) {
    await getPlanInfo()
    return
  }
  getCodeRules()
  if (form.value.checked == "1") await getCheckItemList()
  await getTraceFiles()
  form.value.result = "1"
  refreshTraceTable()
  // 报工完成: 当日数量要重新获取(本次提交已落库)
  await refreshRealNum()
}

const getCodeRules = (complete?: boolean) => {
  for (const item of form.value.codeRules) {
    if (item.productCode === form.value.productCode) {
      const ori = codeRules.value
      codeRules.value = item.ruleList.map((r: Obj) => ({
        ...r,
        inputFocus: false,
        barCode: "",
      }))
      if (!complete && ori.length > 0) {
        for (const cr of codeRules.value) {
          if (cr.repeat === "批次") {
            for (const o of ori) {
              if (cr.codeRuleId === o.codeRuleId) {
                cr.barCode = o.barCode
                break
              }
            }
          }
        }
      }
      nextTick(() => {
        if (codeRules.value[0]) codeRules.value[0].inputFocus = true
      })
      return
    }
  }
  codeRules.value = []
}

const initWebSocket = () => {
  mqttClient = mqtt.connect(import.meta.env.VITE_BASE_API_URL_WEB_WEBSOCKET, {
    username: "admin",
    password: "admin123",
    clientId: "client_yin_shen_app_" + Date.now(),
  })
  mqttClient.on("message", (topic: Obj, message: string) => {
    const payload = JSON.parse(message.toString()).payload
    // 如果收到的mqtt消息和当前选中的设备匹配，才处理
    if (form.value.equipmentCode == payload.deviceSn) {
      const equipmentData = payload.properties
      form.value.equipmentContent = JSON.stringify(equipmentData)
      if (!equipmentData.result || equipmentData.result === "OK") {
        form.value.result = "1"
      } else if (equipmentData.result === "NG") {
        form.value.result = "0"
      }
    }
  })
  mqttClient.subscribe("lab_data_hub/get_device_data", { qos: 0 }, (err: string) => {
    if (err) {
      setCustomModal({
        visiable: true,
        content: "mqtt订阅失败：" + err,
      })
    }
  })
}

const getEquipment = async () => {
  const res = await getEquipmentByLineDetailId({
    lineDetailId: props.lineDetailId,
  })
  if (res.data && res.data.length > 0) {
    equipments.value[0] = res.data.map((item: Obj) => ({
      equipmentCode: item.equipmentCode,
      equipmentName: item.equipmentName,
    }))
    const equipment = JSON.parse(uni.getStorageSync("traceEquipment") || "{}")
    form.value.equipmentCode = equipment.equipmentCode
    form.value.equipmentName = equipment.equipmentName
    // 缓存里已有设备: 进页面就算选了设备, 同样开始轮询
    if (form.value.equipmentCode) {
      startRealtimePoll()
      await fetchRealtimeData()
    }
  }
}

const openEquipmentPicker = () => {
  showEquipmentPicker.value = true
}

const equipmentCodeChange = useDebounce((res: string) => {
  equipmentSelect({
    value: [{ equipmentCode: res }],
  })
})

const equipmentSelect = useThrottle(async (res: { value: Objs }) => {
  resetRealtime()
  form.value.equipmentContent = ""
  form.value.result = "1"
  let code = res.value[0].equipmentCode
  showEquipmentPicker.value = false
  for (const item of equipments.value[0]) {
    if (item.equipmentCode === code) {
      form.value.equipmentCode = item.equipmentCode
      form.value.equipmentName = item.equipmentName
      uni.setStorageSync(
        "traceEquipment",
        JSON.stringify({
          equipmentCode: form.value.equipmentCode,
          equipmentName: form.value.equipmentName,
        }),
      )
      // 选中设备即开始轮询实时数据(不等打开弹窗), 先立即取一次再按间隔刷新
      startRealtimePoll()
      await fetchRealtimeData()
      return
    }
  }
  form.value.equipmentCode = ""
  form.value.equipmentName = ""
})

// 后端打印: 取服务器打印机列表; 本地缓存的名字不在列表里说明打印机已不可用, 清掉并提示
// 请求失败时保留缓存(不因网络抖动把用户的选择清掉)
const loadPrinterList = async () => {
  const cached = uni.getStorageSync("printer") || ""
  try {
    const r = await getPrinterList()
    printerList.value = r.data || []
    if (cached && printerList.value.includes(cached)) {
      printerName.value = cached
    } else if (cached) {
      uni.removeStorageSync("printer")
      printerName.value = ""
      uni.showToast({ icon: "none", title: "原打印机不可用，请重新选择" })
    }
  } catch (e) {
    console.error(e)
    printerName.value = cached
  }
}

const printerSelect = (res: { value: string[] }) => {
  showPrinterPicker.value = false
  const name = res.value && res.value[0] ? String(res.value[0]) : ""
  printerName.value = name
  if (name) uni.setStorageSync("printer", name)
}

// 按打印时机打印: 时机判断全在前端, 只把该时机且有码值的条目交给后端;
// fire-and-forget, 打印失败只 toast, 绝不阻断报工
const printByTiming = async (timing: number, list: Objs) => {
  if (form.value.backendPrint != 1 || !printerName.value) return
  const items = list
    .filter((item: Obj) => item.printTiming == timing && item.barCode)
    .map((item: Obj) => ({ codeRuleId: item.codeRuleId, barcode: item.barCode }))
  if (items.length == 0) return
  try {
    const r = await backendLinePrint({
      lineDetailId: form.value.lineDetailId,
      productCode: form.value.productCode,
      printerName: printerName.value,
      items,
    })
    // failed = 出纸/渲染失败; skipped = 缺模版/分段不匹配等配置问题 —— 都轻提示, 不阻断
    const failed = (r && r.data && r.data.failed) || []
    const skipped = (r && r.data && r.data.skipped) || []
    const problem = failed[0] || skipped[0]
    if (problem) {
      uni.showToast({ icon: "none", title: problem.reason || "打印失败" })
    }
  } catch (e) {
    console.error(e)
    uni.showToast({ icon: "none", title: "打印失败，请检查打印机" })
  }
}

// 单码校验: 每扫完一个码都校验这一个码自身的规则与重码(不限打印场景);
// 该码要「扫码后打印」(printTiming=1)时, 校验通过紧跟着打这一张, 不等整批扫完。
// 返回 true = 可继续下一码/自动提交(已校验过、或接口异常都不拦);
// false = 该码校验不通过或还没选打印机, 留在当前输入项让操作员重扫。
const checkOneCodeAndPrint = async (item: Obj) => {
  if (!item.barCode) return true
  // 扫码枪 change 后 blur 会把同一个值再发一次 scanSuccess, 已校验过的值不重复校验/打印
  if (item.checking || item.checkedBarcode == item.barCode) return true
  const needPrint = form.value.backendPrint == 1 && item.printTiming == 1 && item.printedBarcode != item.barCode
  // 扫码后打印是逐码即打, 没选打印机就没有「提交时补打」的机会了, 先提醒选打印机再重扫
  if (needPrint && !printerName.value) {
    uni.showToast({ icon: "none", title: "请先选择打印机" })
    return false
  }
  item.checking = true
  uni.showLoading({ mask: true, title: "条码校验中" })
  try {
    const r = await traceCheckOneApi({
      lineDetailId: form.value.lineDetailId,
      productCode: form.value.productCode,
      codeRuleId: item.codeRuleId,
      barCode: item.barCode,
      submitType: form.value.submitType,
    })
    const d = r.data || {}
    if (d.checkCode != 1) {
      // 与整批校验同一个红色弹窗; 取消/确认关闭后清空这个码的输入框, 让操作员重扫
      showPrevProcessTable.value = false
      setCustomModal({
        visiable: true,
        content: d.checkCodeMsg || "条码校验未通过",
        showSlot: true,
        success: () => {
          clearOneBarcode(item)
          return true
        },
        cancel: () => {
          clearOneBarcode(item)
          return true
        },
      })
      return false
    }
    item.checkedBarcode = item.barCode
    if (needPrint) {
      item.printedBarcode = item.barCode
      printByTiming(1, [{ ...item }])
    }
    return true
  } catch (e) {
    // 单码校验接口失败不阻断报工: 不打印, 提交前还有整批 checkBarcode 兜底
    console.error(e)
    return true
  } finally {
    item.checking = false
    uni.hideLoading()
  }
}

const codeRuleScanSuccess = async (res: string, item: Obj) => {
  item.barCode = res
  if (!item.barCode) return
  // 码都扫完了(本次扫的是最后一个): 直接提交, 由提交前的整批 checkBarcode 统一校验,
  // 不再对这个码单独调用 checkBarcodeOne; 它要「扫码后打印」的, 在整批校验通过后补打
  const allFilled = codeRules.value.every((cr: Obj) => !!cr.barCode)
  if (allFilled) {
    submit()
    return
  }
  const ok = await checkOneCodeAndPrint(item)
  if (!ok) {
    nextTick(() => {
      item.inputFocus = true
    })
    return
  }
  for (const cr of codeRules.value) {
    if (!cr.barCode) {
      nextTick(() => {
        cr.inputFocus = true
      })
      return
    }
  }
}

const getCheckItemList = async () => {
  const r = await getCheckItemListApi({ lineDetailId: form.value.lineDetailId, productCode: form.value.productCode })
  checkRecords.value = r.data.map((item: Obj) => ({
    ...item,
    images: [],
    result: "",
    reason: "",
    failureModSelected: [],
    processId: form.value.processId,
  }))
}

// 取本工序+本产品在 web「文档管理」里维护的文档; 工序/产品没齐时清空(不查)
// 自带 try/catch: 文档是报工的附属信息, 查不到不该把报工流程带崩
const getTraceFiles = async () => {
  traceFiles.value = []
  if (!form.value.lineDetailId || !form.value.productCode) return
  try {
    const r = await getTraceFilesListApi({ lineDetailId: form.value.lineDetailId, productCode: form.value.productCode })
    traceFiles.value = r.data || []
  } catch (e) {
    console.error(e)
  }
}

const setFailureMod = () => {
  const arr = checkRecords.value.filter((item: Obj) => item.failureModeId).map((item: Obj) => ({ id: item.failureModeId, failureModeName: item.failureModeName }))
  failureModSelected.value = useRmRepeat(arr)({ condition: (item: Obj) => item.id })
  // 检验单里选的失效模式要同步回主表单再随报工提交: 主表单那块只是 readonly 展示,
  // 不写回 failureModeIds 的话 ld_trace_failure_mode 就没有数据(看板/统计读的是那张表)
  failuerModSelect()
}

const setFormResult = () => {
  if (checkRecords.value.length === 0 || checkRecords.value.filter((item: Obj) => !item.result).length > 0) {
    form.value.result = "1"
  } else if (checkRecords.value.filter((item: Obj) => item.result === "0").length > 0) {
    form.value.result = "0"
  } else {
    form.value.result = "1"
  }
}

const failuerModSelect = () => {
  if (failureModSelected.value.length > 0) {
    form.value.failureModeIds = failureModSelected.value.map((item: Obj) => item.id).join(",")
    form.value.failureModeNames = failureModSelected.value.map((item: Obj) => item.failureModeName).join(",")
  } else {
    form.value.failureModeIds = ""
    form.value.failureModeNames = ""
  }
}

const resetBarCode1A2 = () => {
  form.value.barcode1 = ""
  form.value.barcode2 = ""
  form.value.thisNum = 1
  getCodeRules(true)
  form.value.equipmentContent = ""
  form.value.result = "1"
}

const preSubmit = () => {
  // 追溯入口没有计划: 计划id与计划数量都不校验
  if (!isTrace.value && !form.value.planId) {
    setCustomModal({ visiable: true, content: "请先填写计划id" })
    return false
  }
  if (isTrace.value && !form.value.productCode) {
    setCustomModal({ visiable: true, content: "请先选择产品编码" })
    return false
  }
  if (isTrace.value && codeRules.value.length == 0) {
    setCustomModal({ visiable: true, content: "该产品在当前工序未配置条码规则，无法报工" })
    return false
  }
  for (const item of codeRules.value) {
    if (!item.barCode) {
      setCustomModal({ visiable: true, content: "条码未填写完" })
      return false
    }
  }
  if (!isTrace.value && Number(form.value.realNum) + form.value.thisNum > Number(form.value.planNum) && form.value.submitType == "1") {
    setCustomModal({ visiable: true, content: "不能超过计划数量" })
    return false
  }
  // 附件选传(不选也能提交), 但选了就必须传完 —— 否则会把本地临时路径当成附件路径提交上去
  if (form.value.uploadFile == "1" && form.value.images.some((i: Obj) => i.status != "success")) {
    setCustomModal({ visiable: true, content: "附件还没上传完，请稍候或删除上传失败的附件" })
    return false
  }
  if (form.value.checked == "1") {
    for (const item of checkRecords.value) {
      if (item.needSurvey == "1" && (item.surveyValue === "" || item.surveyValue === undefined || item.surveyValue === null)) {
        setCustomModal({ visiable: true, content: "请填写测量值" })
        return false
      }
      if (item.needPicture && item.images.length <= 0) {
        setCustomModal({ visiable: true, content: "请上传检验单图片" })
        return false
      }
      if (!item.result) {
        setCustomModal({ visiable: true, content: "请选择检验单是否合格" })
        return false
      }
      if (item.result === "0" && item.failureModSelected.length <= 0) {
        setCustomModal({ visiable: true, content: "请选择检验单失效模式" })
        return false
      }
      if (item.result === "0" && form.value.result === "1") {
        setCustomModal({ visiable: true, content: "检测项目存在不合格，最终结果不能为合格" })
        return false
      }
    }
  }
  // 后端打印: 只有存在「扫码后/报工后」打印的规则时才要求选打印机; 全部不打印不打扰
  if (form.value.backendPrint == 1 && !printerName.value && codeRules.value.some((r: Obj) => r.printTiming == 1 || r.printTiming == 2)) {
    setCustomModal({ visiable: true, content: "请先选择打印机" })
    return false
  }
  return true
}

// 单码校验不通过: 红色弹窗点取消/确认关掉后, 清空这一个码的输入框并重新聚焦, 让操作员重扫
const clearOneBarcode = (cr: Obj) => {
  cr.barCode = ""
  // 校验/打印记录一并清掉: 同一个码值重扫时要重新走单码校验, 不能当成「已校验过」跳过
  cr.checkedBarcode = ""
  cr.printedBarcode = ""
  nextTick(() => {
    cr.inputFocus = true
  })
}

// 整批校验不通过时, 后端会带回未通过的码位(failBarcodeTypes, 从 1 开始, 与页面输入框顺序一致);
// 红色弹窗点取消/确认关掉后, 把这些输入项清空并聚焦第一个, 操作员只重扫有问题的码, 不用全部重来
// 前工序校验弹窗里的设备参数: 是 JSON 对象/数组就缩进展示, 普通串原样展示
const formatEquipmentContent = (text: string) => {
  if (!text) return ""
  try {
    const parsed = JSON.parse(text)
    if (parsed != null && typeof parsed == "object") {
      return JSON.stringify(parsed, null, 2)
    }
  } catch (e) {
    // 非 JSON 文本按原文展示
  }
  return text
}

// 设备实时数据: 取后端数采缓存里该设备的最新一次上报快照(与 web 数采总览同一接口)
// 有快照时同步写进 form.equipmentContent, 报工提交时随 ld_trace.equipment_content 落库
const fetchRealtimeData = async () => {
  const code = form.value.equipmentCode
  if (!code) return
  try {
    const r = await getDeviceRealtime({ equipmentCode: code })
    // 请求期间切换/清空设备或已离开页面: 返回结果丢弃, 避免把旧设备数据写进当前表单
    if (realtimeUnmounted.value || form.value.equipmentCode != code) return
    const data = r.data || {}
    realtimeData.value = data
    realtimeError.value = false
    if (data.hasData && data.snapshot != null) {
      form.value.equipmentContent = JSON.stringify(data.snapshot)
    }
  } catch (e) {
    console.error(e)
    // 后台轮询失败不停止, 下一轮自动重试; 请求带 silent 不会每 3 秒弹全局提示
    if (!realtimeUnmounted.value && form.value.equipmentCode == code) realtimeError.value = true
  } finally {
    if (!realtimeUnmounted.value && form.value.equipmentCode == code) realtimeLoaded.value = true
  }
}

function stopRealtimePoll() {
  if (realtimeTimer) {
    clearInterval(realtimeTimer)
    realtimeTimer = null
  }
  if (realtimeCountdownTimer) {
    clearInterval(realtimeCountdownTimer)
    realtimeCountdownTimer = null
  }
  realtimeNextPollAt = 0
  realtimeCountdown.value = Math.ceil(REALTIME_POLL_MS / 1000)
}

const resetRealtimeCountdown = () => {
  realtimeNextPollAt = Date.now() + REALTIME_POLL_MS
  realtimeCountdown.value = Math.ceil(REALTIME_POLL_MS / 1000)
}

const startRealtimePoll = () => {
  stopRealtimePoll()
  resetRealtimeCountdown()
  realtimeTimer = setInterval(async () => {
    resetRealtimeCountdown()
    await fetchRealtimeData()
  }, REALTIME_POLL_MS)
  // 200ms 刷新一次展示, 保证 3→2→1 的切换及时且不闪
  realtimeCountdownTimer = setInterval(() => {
    if (!realtimeNextPollAt) return
    realtimeCountdown.value = Math.max(0, Math.ceil((realtimeNextPollAt - Date.now()) / 1000))
  }, 200)
}

const openRealtime = async () => {
  if (!form.value.equipmentCode) return
  realtimeVisible.value = true
  // 正常选中设备时已在轮询; 兜底(定时器丢了)时补起轮询并立即取一次
  if (!realtimeTimer) {
    startRealtimePoll()
    await fetchRealtimeData()
  }
}

// 关闭弹窗只是收起展示, 轮询继续(只要设备还选着)
const closeRealtime = () => {
  realtimeVisible.value = false
}

// 切换/清空设备时收起实时数据弹窗、停轮询并丢掉上一台设备的状态
const resetRealtime = () => {
  stopRealtimePoll()
  realtimeVisible.value = false
  realtimeData.value = {}
  realtimeLoaded.value = false
  realtimeError.value = false
}

const clearFailedBarcodes = () => {
  const types = (codeCheckInfo.value && codeCheckInfo.value.failBarcodeTypes) || []
  let first: Obj | null = null
  for (const type of types) {
    const cr = codeRules.value[type - 1]
    if (!cr) continue
    cr.barCode = ""
    // 校验/打印记录一并清掉: 同一个码值重扫时要重新走单码校验, 不能当成「已校验过」跳过
    cr.checkedBarcode = ""
    cr.printedBarcode = ""
    if (!first) first = cr
  }
  const firstItem: Obj | null = first
  if (firstItem) {
    nextTick(() => {
      firstItem.inputFocus = true
    })
  }
}

// 扫码后打印(printTiming=1)平时扫一个打一个; 最后一个码扫完时跳过了单码校验,
// 它的打印在整批 checkBarcode 通过后补上(已打过的不会重复打)
const printUnprintedTiming1 = () => {
  const list = codeRules.value.filter((cr: Obj) => cr.printTiming == 1 && cr.barCode && cr.printedBarcode != cr.barCode)
  if (list.length == 0) return
  const items = list.map((cr: Obj) => ({ ...cr }))
  for (const cr of list) {
    cr.checkedBarcode = cr.barCode
    cr.printedBarcode = cr.barCode
  }
  printByTiming(1, items)
}

const codeCheckInfoHandler = async () => {
  uni.showLoading({ mask: true, title: "条码校验中" })
  showPrevProcessTable.value = false
  equipmentDetailVisible.value = false
  try {
    const r = await codeCheckInfoApi({ ...form.value, barcodeList: codeRules.value })
    codeCheckInfo.value = r.data || oriCodeCheckInfo()
    if (r.data && r.data.canSave === 1) return true
    // prevResult: 1 合格 / 0 不合格 / -1 无数据(上工序没报过这个条码) —— -1 不能被 !prevResult 吃掉, 否则弹窗内容为空
    const checkData = r.data || {}
    // 前工序校验跑了(prevProcessList 非空)就展示前工序表格: 合格/未通过逐个列出, 含条码与设备参数
    showPrevProcessTable.value = (checkData.prevProcessList || []).length > 0
    let checkContent = checkData.checkCodeMsg
    if (!checkContent) {
      if (checkData.prevCheck == 1 && checkData.prevResult != 1) {
        checkContent = checkData.prevResult == -1 ? "上道工序无报工记录，请先完成上道工序报工" : "上道工序检查未通过"
      } else {
        checkContent = "条码校验未通过"
      }
    }
    setCustomModal({
      visiable: true,
      content: checkContent,
      showSlot: true,
      success: () => {
        clearFailedBarcodes()
        return true
      },
      cancel: () => {
        clearFailedBarcodes()
        return true
      },
    })
    return false
  } catch (e) {
    console.error(e)
    return false
  } finally {
    uni.hideLoading()
  }
}

// 报工携带的检验单明细: 后端 TraceService#saveTraceCheck 会把它落进
// ld_trace_check_main + ld_trace_check_item —— 与 web「检验单管理」同一个入库位置
// 工序没开「是否需要检验」时 checkRecords 为空, 传空数组, 后端不产生记录
const buildCheckList = () =>
  checkRecords.value.map((item: Obj) => ({
    checkItemId: item.checkItemId,
    checkItemCode: item.checkItemCode,
    checkItemName: item.checkItemName,
    checkTypeName: item.checkTypeName,
    checkRateName: item.checkRateName,
    checkWayName: item.checkWayName,
    checkContent: item.checkContent,
    importantItem: item.importantItem,
    result: item.result ? Number(item.result) : null,
    reason: item.reason,
    failureModeId: item.failureModeId || null,
    failureModeName: item.failureModeName,
    surveyValue: item.surveyValue,
    // 检验单图片: 上传组件列表里存的是拼好 base 的展示地址(缩略图要直接用), 入库前还原成相对路径
    imagesUrl: (item.images || []).map((i: Obj) => genFilePath(i.url)).join(","),
  }))

const submit = useThrottle(async () => {
  if (!preSubmit()) return
  if (!(await codeCheckInfoHandler())) return
  // 扫码后打印(printTiming=1)平时已在 checkOneCodeAndPrint 里逐码完成;
  // 最后一个码扫完时跳过了单码校验, 这里补打整批校验通过但还没打过的码
  printUnprintedTiming1()
  uni.showLoading({ mask: true, title: "提交中" })
  try {
    // 报了设备就在提交前取一次最新快照写进 equipmentContent, 随报工记录落库(取不到不阻断提交)
    if (form.value.equipmentCode) await fetchRealtimeData()
    const params: Obj = Object.assign({}, form.value)
    params.fileUrl = params.images.map((item: Obj) => item.url).join(",")
    params.fileName = params.images.map((item: Obj) => item.name).join(",")
    params.barcodeList = codeRules.value
    params.barcode1 = params.barcodeList[0]?.barCode
    params.barcode2 = params.barcodeList[1]?.barCode
    params.checkList = buildCheckList()
    await productJobSubmit(params)
    // 报工后打印(printTiming=2): refreshAfterSubmit 会清掉 barCode, 先快照再触发
    printByTiming(2, codeRules.value.map((r: Obj) => ({ ...r })))
    uni.showToast({ icon: "none", title: "提交成功" })
    await refreshAfterSubmit()
    form.value.thisNum = 1
    form.value.remark = ""
    form.value.images = []
    form.value.submitType = "1"
    failureModSelected.value = []
  } catch (e) {
    console.error(e)
  } finally {
    uni.hideLoading()
  }
})
</script>

<style scoped lang="scss">
.check-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  font-size: 14px;

  &__sum {
    color: #606266;
  }
  &__btn {
    display: flex;
    align-items: center;
    padding: 2px 10px;
    border-radius: 20px;
    background-color: rgba(84, 157, 248, 0.1);
  }
  &__btn-text {
    margin-right: 2px;
    font-size: 13px;
    color: v-bind("globalColor.primary");
  }
}
.check-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__head {
    padding: 14px 15px 12px;
    background-color: v-bind("globalColor.primary");
  }
  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  &__bar-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  &__title {
    font-size: 16px;
    font-weight: bold;
    color: #ffffff;
  }
  &__sub {
    margin-top: 4px;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.85);
  }
  &__close {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background-color: rgba(255, 255, 255, 0.22);
  }
  &__progress {
    height: 4px;
    margin-top: 10px;
    border-radius: 2px;
    overflow: hidden;
    background-color: rgba(255, 255, 255, 0.3);
  }
  &__progress-inner {
    height: 100%;
    border-radius: 2px;
    background-color: #ffffff;
    transition: width 0.3s ease;
  }
  &__body {
    flex: 1;
    min-height: 0;
    background-color: #f5f6f8;
  }
  &__list {
    padding: 10px 10px 20px;
  }
  &__tip {
    padding: 6px 2px 0;
    font-size: 12px;
    color: #909399;
    text-align: center;
  }
  &__foot {
    padding: 10px 15px;
    background-color: #ffffff;
    border-top: 1px solid #ebeef5;
  }
}
.btn-box {
  display: flex;
  justify-content: space-between;
  margin: 10px 0;
  .btn + .btn {
    margin-left: 5px;
  }
}
.radio-group {
  justify-content: space-around;
}
// 是否合格：两个选项做成独立的圆角色块，合格绿、不合格红。
// 未选中浅色填充 + 同色文字；选中后整块填成实色、文字转白（文字色由模板按 form.result 绑定）。
// iconPlacement=right 时 u-radio 整块响应点击（见 u-radio 的 wrapperClickHandler），点击范围比只点文字/圆圈大
.result-radio-group {
  justify-content: space-between;
  .result-radio {
    flex: 1;
    min-width: 0;
    min-height: 46px;
    padding: 10px 14px;
    margin: 0;
    border: 1px solid #dcdfe6;
    border-radius: 8px;
    background-color: #f5f7fa;
    box-sizing: border-box;
    // 只有选中项才上色：文字转白（模板按 form.result 绑定），边框与底色变实色
    &.result-radio--active {
      &.result-radio--pass {
        border-color: #67c23a;
        background-color: #67c23a;
      }
      &.result-radio--fail {
        border-color: #f56c6c;
        background-color: #f56c6c;
      }
    }
  }
  // 两块平分整行，中间只留 12px 空隙
  .result-radio + .result-radio {
    margin-left: 12px;
  }
}
// 校验弹窗里的前工序明细表: 工序 / 结果 / 条码 / 设备参数四列。
// 列宽有最小基准不跟着窄屏压缩, 放不下时横向滚动(自适应宽屏富余宽度由各列按 grow 分摊)
.prev-check-scroll {
  width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
}
.prev-check-table {
  width: 100%;
  min-width: 860rpx;
  margin: 10rpx 0;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 1.4;
  overflow: hidden;
  box-sizing: border-box;
}
.prev-check-row {
  display: flex;
  border-bottom: 1px solid rgba(255, 255, 255, 0.3);
  &:last-child {
    border-bottom: none;
  }
}
.prev-check-head {
  font-weight: bold;
  background-color: rgba(255, 255, 255, 0.15);
}
.cell {
  padding: 8rpx 10rpx;
  box-sizing: border-box;
  word-break: break-all;
  & + .cell {
    border-left: 1px solid rgba(255, 255, 255, 0.3);
  }
}
// flex-shrink 固定为 0: 窄屏不压缩, 保持基准宽度靠外层横向滚动; flex-grow 让宽屏均分富余宽度
.cell-process {
  flex: 1.1 0 170rpx;
}
.cell-result {
  flex: 0.7 0 110rpx;
  white-space: pre-wrap;
}
.cell-barcode {
  flex: 2.2 0 340rpx;
}
.cell-param {
  flex: 1.6 0 240rpx;
}
.is-pass {
  font-weight: bold;
}
.is-fail {
  font-weight: bold;
  color: #ffe58f;
}
.barcode-line {
  word-break: break-all;
}
.equip-line {
  margin-bottom: 4rpx;
  opacity: 0.9;
}
.param-link {
  text-decoration: underline;
  font-weight: bold;
}
.realtime-entry {
  display: flex;
  align-items: center;
  width: 100%;
}
.realtime-entry-link {
  font-weight: bold;
  text-decoration: underline;
}
.realtime-countdown {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: #909399;
}
.realtime-meta {
  font-size: 24rpx;
  color: #909399;
  margin-bottom: 10rpx;
}
.equipment-detail-popup {
  width: 85vw;
  padding: 20rpx 24rpx;
  box-sizing: border-box;
}
.equipment-detail-title {
  font-size: 34rpx;
  font-weight: bold;
  text-align: center;
  margin-bottom: 12rpx;
}
.equipment-detail-name {
  font-size: 26rpx;
  color: #606266;
  margin-bottom: 10rpx;
}
.equipment-detail-content {
  font-size: 26rpx;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 55vh;
  overflow-y: auto;
}
</style>
