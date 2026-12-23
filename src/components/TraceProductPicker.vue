<script lang="ts" setup>
	import { ref, onMounted, watch, nextTick } from "vue"
	import { globalColor } from "@/store/theme"
	import { useTable } from "@/hook/usePageTable"
	import { getProductList } from "@/api/product"
	import TablePicker from "@/components/TablePicker.vue"

	// 基础数据
	const props = defineProps<
		{
			multiple ?: boolean,
			selected ?: Obj[],
			// 传了则只列该工序(产线明细)关联的产品; 不传按原逻辑列全部启用产品
			lineDetailId ?: string | number
		}>()
	const emit = defineEmits<{
		(event : "select", result : Obj[]) : void;
		(event : "update:selected", selected : Obj[]) : void
	}>()

	onMounted(() => {
		// 长度判断不能省：否则挂载时会空 emit 一次 select，导致预选流程重入
		if (props.selected && props.selected.length) {
			emit("select", props.selected as Obj[])
			inputText.value = props.selected.map(item => item.productCode).join(", ")
		}
	})

	watch(() => props.selected, () => {
		if (props.selected && props.selected.length) {
			emit("select", props.selected as Obj[])
			inputText.value = props.selected.map(item => item.productCode).join(", ")
		}
	})

	// input显示的字符串
	const inputText = ref("")

	// 是否显示popup
	const showPopup = ref(false)
	// 打开弹窗
	const open = () => {
		showPopup.value = true
		nextTick(() => {
			if (props.lineDetailId) {
				reSetPage()
				searchList({ lineDetailId: props.lineDetailId })
			} else {
				searchList()
			}
		})
	}
	// 关闭弹窗
	const close = () => {
		showPopup.value = false
	}

	// 生成分页所需的数据和方法(queryType=0 走关键字搜索, enabled=1 只列启用产品)
	const { searching, searchParam, resultData, searchList, reSetPage } = useTable(getProductList, {
		queryType: 0,
		enabled: 1
	})

	// 确认搜索
	const search = () => {
		reSetPage()
		searchList()
	}
	// 分页搜索
	const pageSearch = (page : { current : number }) => {
		searchParam.value.currentPage = page.current
		searchList()
	}

	const select = () => {
		close()
	}
	const updateSelected = (selected : Obj[]) => {
		emit("update:selected", selected)
	}

	const colums = [{ label: "产品编码", key: "productCode" }, { label: "产品名称", key: "productName" }, { label: "客户件号", key: "cusProductCode" }]
</script>

<template>
	<view @click="open" style="width: 100%;">
		<up-input v-model="inputText" border="none" placeholder="请选择产品编码" readonly clearable class="input-item"
			style="pointer-events: none">
			<template #suffix>
				<uni-icons custom-prefix="custom-icon" type="icon-chaxun" size="18" :color="globalColor.primary"></uni-icons>
			</template>
		</up-input>
	</view>

	<u-popup :show="showPopup" @close="close" mode="bottom">
		<view style="height: 80vh">
			<view class="common-table common-page-container popup-content">
				<view class="search-box">
					<u-search class="search" placeholder="输入搜索关键字" v-model="searchParam.condition" @search="search"
						@custom="search"></u-search>
				</view>

				<TablePicker :selected="selected" @update:selected="updateSelected" selectKey="productCode"
					:searching="searching" :tableData="resultData?.list" @select="select" :multiple="multiple" :colums="colums"
					withIndex>
					<view class="page-box">
						<uni-pagination title="分页" show-icon="true" :total="resultData?.totalCount"
							:current="searchParam.currentPage" :pageSize="searchParam.pageSize" @change="pageSearch"></uni-pagination>
					</view>
				</TablePicker>
			</view>
		</view>
	</u-popup>
</template>

<style lang="scss" scoped>
	.popup-content {
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: space-between;

		.search-box {
			padding: 10px 0;
		}
	}
</style>
