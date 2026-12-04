<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  existingKeys: { type: Array, default: () => [] },
  initialDate: { type: String, default: '' },
  anchorDate: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  mode: { type: String, default: 'batch' }
})
const emit = defineEmits(['close', 'confirm', 'update:items'])

const localItems = ref([])
const replaceSelectedId = ref('')
const startDate = ref('')

watch(
  () => [props.visible, props.initialDate, props.anchorDate, props.mode],
  () => {
    if (!props.visible) return
    localItems.value = props.items.map(item => ({
      ...item,
      targetDate: props.mode === 'replace'
        ? (props.anchorDate || props.initialDate)
        : (item.shotDate && item.isRepresentative !== false ? item.shotDate : ''),
      manualDate: props.mode === 'replace'
    }))
    startDate.value = props.anchorDate || props.initialDate || todayKey()
    replaceSelectedId.value = localItems.value.find(item => !item.error)?.id || ''
    if (props.mode === 'replace') emitItems()
    else assignMissingDates()
  },
  { deep: true, immediate: true }
)

function todayKey() {
  return toKey(new Date())
}
function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return y + '-' + m + '-' + day
}
function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}
function nextKey(key) {
  const date = fromKey(key)
  date.setDate(date.getDate() + 1)
  return toKey(date)
}

function assignMissingDates() {
  // 起始日期变化时，先清除系统上一次自动安排的日期；保留用户手动调整的日期。
  for (const item of localItems.value) {
    if (!item.error && !item.shotDate && !item.manualDate) {
      item.targetDate = ''
    }
  }

  const reserved = new Set()
  // 有拍摄日期的照片始终按真实日期归位，不受当前浏览月份或入口影响。
  for (const item of localItems.value) {
    if (item.error) {
      item.targetDate = ''
      continue
    }
    if (item.shotDate && !item.manualDate) {
      item.targetDate = item.isRepresentative === false ? '' : item.shotDate
    }
    if (item.targetDate) reserved.add(item.targetDate)
  }

  // 无拍摄日期的照片才使用用户指定的起始日期，按选择顺序连续安排。
  let cursor = startDate.value || todayKey()
  for (const item of localItems.value) {
    if (item.error || item.shotDate || item.manualDate || item.targetDate) continue
    while (reserved.has(cursor)) cursor = nextKey(cursor)
    item.targetDate = cursor
    reserved.add(cursor)
    cursor = nextKey(cursor)
  }
  emitItems()
}

const existingSet = computed(() => new Set(props.existingKeys))
const duplicateKeys = computed(() => {
  const counts = new Map()
  for (const item of localItems.value) {
    if (item.targetDate) counts.set(item.targetDate, (counts.get(item.targetDate) || 0) + 1)
  }
  return new Set([...counts].filter(([, count]) => count > 1).map(([key]) => key))
})
const groupedItems = computed(() => {
  const groups = new Map()
  for (const item of localItems.value) {
    const key = item.shotDate ? 'date:' + item.shotDate : 'item:' + item.id
    if (!groups.has(key)) groups.set(key, { key, date: item.shotDate, items: [] })
    groups.get(key).items.push(item)
  }
  return [...groups.values()].map(group => ({
    ...group,
    selected: group.items.find(item => item.targetDate) || group.items.find(item => !item.error) || group.items[0]
  }))
})
const expandedGroups = ref(new Set())
function toggleGroup(key) {
  const next = new Set(expandedGroups.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedGroups.value = next
}

const isAlternative = item => !!(item.shotDate && !item.targetDate && localItems.value.some(other =>
  other !== item && other.shotDate === item.shotDate && other.targetDate
))
const invalidCount = computed(() => props.mode === 'replace'
  ? (localItems.value.some(item => item.id === replaceSelectedId.value && !item.error) ? 0 : 1)
  : localItems.value.filter(item => item.error || (!item.targetDate && !isAlternative(item)) || duplicateKeys.value.has(item.targetDate)).length)
const readyCount = computed(() => props.mode === 'replace'
  ? (localItems.value.some(item => item.id === replaceSelectedId.value && !item.error) ? 1 : 0)
  : localItems.value.filter(item => item.targetDate && !item.error && !duplicateKeys.value.has(item.targetDate)).length)
const errorCount = computed(() => localItems.value.filter(item => item.error).length)
const replacementDates = computed(() => [...new Set(localItems.value
  .filter(item => item.targetDate && existingSet.value.has(item.targetDate))
  .map(item => item.targetDate))])
const replacementCount = computed(() => replacementDates.value.length)

function emitItems() {
  emit('update:items', localItems.value.map(item => ({
    ...item,
    // 已有日期默认替换；只改变月历记录，不删除设备原图。
    replaceExisting: !!item.targetDate && existingSet.value.has(item.targetDate)
  })))
}
function chooseRepresentative(index) {
  const item = localItems.value[index]
  if (!item?.shotDate || props.busy) return
  for (const other of localItems.value) {
    if (other.shotDate === item.shotDate) {
      other.targetDate = ''
      other.manualDate = false
      other.isRepresentative = false
    }
  }
  item.targetDate = item.shotDate
  item.manualDate = false
  item.isRepresentative = true
  emitItems()
}
function updateItem(index, field, value) {
  localItems.value[index][field] = value
  if (field === 'targetDate') {
    localItems.value[index].manualDate = !!value
    emitItems()
    return
  }
  emitItems()
}
function removeItem(index) {
  if (props.busy) return
  localItems.value.splice(index, 1)
  assignMissingDates()
}
function removeErrorItems() {
  if (props.busy || !errorCount.value) return
  localItems.value = localItems.value.filter(item => !item.error)
  assignMissingDates()
}
function formatShotDate(value) {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
}
function confirm() {
  if (props.busy) return
  if (props.mode === 'replace') {
    const item = localItems.value.find(item => item.id === replaceSelectedId.value && !item.error)
    if (item) emit('confirm', [{ ...item, targetDate: props.anchorDate || props.initialDate, replaceExisting: true }])
    return
  }
  if (invalidCount.value || !readyCount.value) return
  emit('confirm', localItems.value.filter(item => item.targetDate).map(item => ({ ...item, replaceExisting: existingSet.value.has(item.targetDate) })))
}
watch(startDate, () => assignMissingDates())
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="batch-mask" @click.self="$emit('close')">
      <section class="batch-sheet">
        <header class="batch-header">
          <h2>{{ mode === 'replace' ? '更换这一天的照片' : '添加照片' }}</h2>
          <button class="close" :disabled="busy" @click="$emit('close')">×</button>
        </header>

        <div class="batch-summary">
          <strong>{{ mode === 'replace' ? '选择 1 张作为这一天的新照片' : readyCount + ' 天待添加' }}</strong>
          <span v-if="invalidCount" class="warning">{{ invalidCount }} 张需调整</span>
          <button v-if="errorCount" class="remove-errors" :disabled="busy" @click="removeErrorItems">
            移除无法读取的 {{ errorCount }} 张
          </button>
        </div>

        <section v-if="mode !== 'replace'" class="date-options">
          <div class="date-control">
            <label for="batch-start-date">无拍摄日期，从</label>
            <input id="batch-start-date" v-model="startDate" type="date" :disabled="busy" />
          </div>
          <p class="helper">有拍摄日期的照片会自动放回对应日期，不受当前月份影响。</p>
          <p v-if="replacementCount" class="replacement-notice">
            确认后将替换 {{ replacementCount }} 天已有照片，原始照片不会被删除。
          </p>
        </section>

        <div v-if="mode === 'replace'" class="replace-grid">
          <button
            v-for="item in localItems"
            :key="item.id"
            type="button"
            class="replace-choice"
            :class="{ chosen: replaceSelectedId === item.id, unsupported: item.error }"
            :disabled="busy || !!item.error"
            @click="replaceSelectedId = item.id"
          >
            <img v-if="item.previewUrl" :src="item.previewUrl" alt="" />
            <span v-else class="image-placeholder">!</span>
            <span>{{ replaceSelectedId === item.id ? '✓ 已选择' : '选择这张' }}</span>
            <small v-if="item.error" class="warning">{{ item.error }}</small>
          </button>
          <p v-if="!localItems.length" class="empty-list">没有可用的照片</p>
        </div>
        <div v-else class="batch-list">
          <article v-for="group in groupedItems" :key="group.key" class="date-group">
            <div class="group-main">
              <img v-if="group.selected && group.selected.previewUrl" :src="group.selected.previewUrl" alt="" />
              <div v-else class="image-placeholder">!</div>
              <div class="group-info">
                <strong>{{ group.date || (group.selected && group.selected.error ? "无法读取的照片" : "未读取到拍摄日期") }}</strong>
                <small v-if="group.date && group.items.length > 1">{{ group.items.length }} 张照片 · 默认使用最早拍摄的一张</small>
                <small v-else-if="group.selected && group.selected.error" class="warning">{{ group.selected.error }}</small>
                <small v-else>{{ group.selected && group.selected.targetDate ? "将加入 " + group.selected.targetDate : "待安排日期" }}</small>
                <small v-if="group.selected && group.selected.targetDate && existingSet.has(group.selected.targetDate)" class="replace-notice">将替换这一天已有的照片</small>
                <div v-if="!group.date && group.selected && group.selected.targetDate" class="no-date-row">
                  <label>安排到</label>
                  <input class="target-date" type="date" :value="group.selected.targetDate" :disabled="busy" @change="updateItem(localItems.indexOf(group.selected), 'targetDate', $event.target.value)" />
                </div>
              </div>
              <button v-if="group.items.length > 1" class="group-toggle" type="button" :disabled="busy" @click="toggleGroup(group.key)">{{ expandedGroups.has(group.key) ? "收起" : "更换代表照片" }}</button>
              <button v-else class="remove" :disabled="busy" aria-label="从本次导入中删除" @click="removeItem(localItems.indexOf(group.items[0]))">×</button>
            </div>
            <div v-if="group.items.length > 1 && expandedGroups.has(group.key)" class="alternatives">
              <button v-for="item in group.items" :key="item.id" type="button" class="alternative-choice" :class="{ chosen: group.selected && group.selected.id === item.id }" :disabled="busy || !!item.error" @click="chooseRepresentative(localItems.indexOf(item))">
                <img v-if="item.previewUrl" :src="item.previewUrl" alt="" />
                <span>{{ group.selected && group.selected.id === item.id ? "当前使用" : "选这张" }}</span>
              </button>
            </div>
          </article>
          <p v-if="!localItems.length" class="empty-list">没有待导入的照片了</p>
        </div>

        <footer class="batch-actions">
          <button class="secondary" :disabled="busy" @click="$emit('close')">取消</button>
          <button class="primary" :disabled="busy || invalidCount > 0 || !localItems.length" @click="confirm">
            {{ busy ? '正在处理…' : (mode === 'replace' ? '确认更换' : '确认导入 ' + readyCount + ' 天') }}
          </button>
        </footer>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.batch-mask { position:fixed; inset:0; z-index:180; background:rgba(0,0,0,.45); display:flex; align-items:flex-end; justify-content:center; }
.batch-sheet { width:100%; max-width:560px; max-height:92vh; overflow:auto; background:#fff; color:#222; border-radius:16px 16px 0 0; padding:18px 18px 18px; padding:18px 18px calc(18px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box; }
.batch-header { display:flex; justify-content:space-between; align-items:center; gap:12px; }
.batch-header h2 { font-size:18px; margin:0; font-weight:600; }
.close { display:grid; place-items:center; flex:0 0 34px; width:34px; height:34px; box-sizing:border-box; padding:0; margin:0; border:0; -webkit-appearance:none; appearance:none; background:#f3f3f3; border-radius:50%; font-family:Arial,sans-serif; font-size:21px; font-weight:400; line-height:1; color:#555; text-align:center; }
.batch-summary { display:flex; gap:14px; align-items:center; flex-wrap:wrap; font-size:12px; color:#777; margin:16px 0 12px; }
.batch-summary strong { color:#222; font-size:14px; }
.remove-errors { margin-left:auto; border:0; padding:5px 0; background:transparent; color:#b75a3b; font:inherit; font-size:11px; white-space:nowrap; }
.warning { color:#c65d3a !important; }
.replace-notice { color:#b35b35 !important; font-weight:600; }
.choose-photo { align-self:flex-start; border:0; padding:2px 0; background:transparent; color:#555; font-size:10px; text-decoration:underline; }
.date-options { margin:4px 0 10px; }
.date-control { display:flex; align-items:center; gap:10px; }
.date-control label,.helper { font-size:11px; color:#777; }
.date-control input { flex:0 0 132px; width:132px; min-width:132px; max-width:132px; height:32px; box-sizing:border-box; white-space:nowrap; border:1px solid #ddd; border-radius:7px; padding:4px 5px; font:inherit; color:#333; background:#fff; font-size:12px; }
.helper { margin:7px 0 0; line-height:1.5; }
.replacement-notice { margin:7px 0 0; font-size:11px; line-height:1.5; }
.replace-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; max-height:52vh; overflow:auto; padding:2px; }
.replace-choice { min-width:0; display:flex; flex-direction:column; align-items:center; gap:6px; padding:7px; border:1px solid #eee; border-radius:10px; background:#fff; color:#777; font-size:11px; }
.replace-choice.chosen { border:2px solid #333; padding:6px; color:#222; background:#fafafa; }
.replace-choice img,.replace-choice .image-placeholder { width:100%; height:76px; object-fit:cover; border-radius:6px; }
.replace-choice small { font-size:9px; }
.date-group { border:1px solid #eee; border-radius:10px; padding:8px; }
.group-main { display:flex; align-items:center; gap:9px; min-height:48px; }
.group-main > img,.group-main > .image-placeholder { width:44px; height:44px; flex:0 0 44px; object-fit:cover; border-radius:6px; }
.group-info { display:flex; flex:1; flex-direction:column; gap:3px; min-width:0; }
.group-info strong { font-size:13px; font-weight:600; }
.group-info small { font-size:10px; color:#888; line-height:1.35; }
.group-toggle { flex:0 0 auto; border:0; background:transparent; color:#555; padding:7px 2px; font-size:11px; }
.alternatives { display:flex; gap:8px; overflow-x:auto; padding:10px 0 2px; }
.alternative-choice { flex:0 0 76px; display:flex; flex-direction:column; align-items:center; gap:5px; border:1px solid #eee; border-radius:8px; padding:5px; background:#fff; color:#777; font-size:10px; }
.alternative-choice.chosen { border-color:#333; color:#222; }
.alternative-choice img { width:64px; height:64px; object-fit:cover; border-radius:5px; }
.no-date-row { display:flex; align-items:center; gap:7px; margin:4px 0 0; font-size:11px; color:#777; white-space:nowrap; }
.no-date-row .target-date { flex:0 0 132px; width:132px; min-width:132px; max-width:132px; height:30px; box-sizing:border-box; padding:3px 5px; font-size:12px; white-space:nowrap; }

.batch-list { display:flex; flex-direction:column; gap:8px; min-height:0; max-height:48vh; overflow-y:auto; overflow-x:hidden; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; padding:2px; }
.batch-item { display:grid; flex:0 0 auto; grid-template-columns:48px minmax(0,1fr) 132px 32px; align-items:center; gap:9px; min-width:0; min-height:66px; box-sizing:border-box; border:1px solid #eee; border-radius:10px; padding:8px; }
.batch-item.invalid { border-color:#e6b49d; background:#fffaf7; }
.batch-item.unsupported { background:#fafafa; border-style:dashed; }
.batch-item img,.image-placeholder { display:block; width:48px; height:48px; object-fit:cover; border-radius:6px; background:#eee; }
.image-placeholder { display:flex; align-items:center; justify-content:center; color:#c65d3a; font-weight:600; }
.item-info { min-width:0; display:flex; flex-direction:column; gap:3px; overflow:hidden; }
.item-info small { display:block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:10px; color:#888; line-height:1.35; }
.target-date { width:100%; min-width:0; box-sizing:border-box; border:1px solid #ddd; border-radius:7px; padding:7px 5px; font:inherit; color:#333; background:#fff; font-size:12px; }
.target-date:disabled { opacity:.35; }
.remove { display:grid; place-items:center; width:30px; height:30px; box-sizing:border-box; padding:0; margin:0; border:0; -webkit-appearance:none; appearance:none; border-radius:8px; background:#fff0eb; color:#b75a3b; font-family:Arial,sans-serif; font-size:18px; line-height:1; text-align:center; }
.empty-list { text-align:center; color:#999; font-size:12px; padding:20px 0; }
.batch-actions { display:flex; gap:10px; margin-top:14px; }
.batch-actions button { border:0; border-radius:10px; padding:13px; font-size:14px; }
.batch-actions .secondary { flex:1; background:#f2f2f2; color:#333; }
.batch-actions .primary { flex:2; background:#222; color:#fff; }
.batch-actions button:disabled { opacity:.4; }
@media (max-width:620px) {
  .batch-sheet { padding-left:14px; padding-right:14px; }
  .batch-item { grid-template-columns:42px minmax(0,1fr) 32px; grid-template-rows:auto auto; align-content:center; align-items:center; column-gap:8px; row-gap:4px; min-height:72px; padding:9px; }
  .batch-item > img,.batch-item > .image-placeholder { grid-column:1; grid-row:1 / span 2; align-self:center; width:42px; height:42px; }
  .batch-item .item-info { grid-column:2; grid-row:1; align-self:center; min-width:0; min-height:16px; }
  .batch-item .target-date { grid-column:2; grid-row:2; width:100%; min-width:0; align-self:center; font-size:13px; padding:6px 7px; -webkit-appearance:none; appearance:none; }
  .batch-item .remove { grid-column:3; grid-row:1 / span 2; align-self:center; justify-self:center; width:32px; height:32px; }
  .item-info small { font-size:11px; line-height:1.25; }
  .choose-photo { font-size:11px; }
}
</style>