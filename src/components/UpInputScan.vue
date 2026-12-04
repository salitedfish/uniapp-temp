<script lang="ts" setup>
	import { nextTick, ref, watch } from "vue"
	import ScanCode from "@/components/ScanCode.vue"
	import { useDebounce } from "@ultra-man/noa"

	const props = defineProps<{
		manInput ?: boolean,
		focus ?: boolean
	}>()

	const emit = defineEmits<{
		(event : "scanSuccess", result : string) : void;
	}>()

	// 输入框聚焦状态：父组件传 focus 时跟随；扫码处理完可由父组件调用 focus() 重新聚焦
	const focused = ref(!!props.focus)
	watch(() => props.focus, (val) => {
		focused.value = !!val
	})

	// 焦点定回输入框：focus 需从 false 变 true 才会重新拉起
	const refocus = async () => {
		focused.value = false
		await nextTick()
		focused.value = true
	}
	defineExpose({ focus: refocus })

	// 摄像头扫码
	const scanSuccess = (res : string) => {
		if (res) {
			emit("scanSuccess", res)
		}
	}

	// 扫码枪输入
	const changeSuccess = useDebounce((res : string) => {
		// 如果配置了手动输入，则不处理
		if (props.manInput) return
		if (res) {
			emit("scanSuccess", res)
		}
	})
	// 如果是手动输入
	const blurSuccess = useDebounce((res : string) => {
		// 如果配置了不是手动输入，则不处理
		if (!props.manInput) return
		if (res) {
			emit("scanSuccess", res)
		}
	})
</script>

<template>
	<up-input :focus="focused" @change="changeSuccess" @blur="blurSuccess">
		<template #suffix>
			<ScanCode @scanSuccess="scanSuccess"></ScanCode>
		</template>
	</up-input>
</template>

<style lang="scss" scoped>
</style>