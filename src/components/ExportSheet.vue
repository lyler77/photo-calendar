<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  previewUrl: { type: String, default: '' },
  error: { type: String, default: '' },
  exportType: { type: String, default: 'month' },
  dynamicReady: { type: Boolean, default: false },
  dynamicPlaying: { type: Boolean, default: false },
  dynamicRecording: { type: Boolean, default: false },
  dynamicProgress: { type: Number, default: 0 },
  dynamicPhotoCount: { type: Number, default: 0 },
  dynamicBpm: { type: Number, default: 120 },
  dynamicPhotosPerBeat: { type: Number, default: 2 },
  dynamicVideoUrl: { type: String, default: '' }
})
defineEmits(['close', 'save', 'save-video', 'download-video', 'copy', 'change-type', 'change-bpm', 'change-photos-per-beat', 'play-dynamic', 'replay-dynamic', 'record-dynamic'])
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="mask" @click="$emit('close')">
      <div class="sheet" @click.stop>
        <div class="sheet-topbar">
          <div class="handle" />
          <button class="sheet-close" type="button" aria-label="关闭导出面板" @click="$emit('close')">×</button>
        </div>

        <div class="tabs">
          <button :class="{ active: exportType === 'month' }" @click="$emit('change-type', 'month')">单月图</button>
          <button :class="{ active: exportType === 'month-video' }" @click="$emit('change-type', 'month-video')">动态月历</button>
          <button :class="{ active: exportType === 'year-h' }" @click="$emit('change-type', 'year-h')">全年横版 <small>Beta</small></button>
          <button :class="{ active: exportType === 'year-v' }" @click="$emit('change-type', 'year-v')">全年竖版 <small>Beta</small></button>
        </div>

        <div class="preview-wrap" :class="{ 'video-preview-wrap': exportType === 'month-video' }">
          <div v-if="loading" class="loading">正在准备预览…</div>
          <div v-else-if="error" class="error">{{ error }}</div>
          <template v-else-if="exportType === 'month-video'">
            <video
              v-if="dynamicVideoUrl"
              :src="dynamicVideoUrl"
              class="preview-video"
              controls
              playsinline
              preload="metadata"
            />
            <slot v-else name="dynamic-preview" />
          </template>
          <img v-else-if="previewUrl" :src="previewUrl" alt="预览" class="preview-img" />
        </div>

        <template v-if="exportType === 'month-video'">
          <div class="dynamic-settings">
            <label>节奏
              <select :value="dynamicBpm" :disabled="loading || dynamicPlaying || dynamicRecording" @change="$emit('change-bpm', Number($event.target.value))">
                <option :value="90">90 BPM</option>
                <option :value="100">100 BPM</option>
                <option :value="110">110 BPM</option>
                <option :value="120">120 BPM</option>
                <option :value="130">130 BPM</option>
                <option :value="140">140 BPM</option>
              </select>
            </label>
            <label>每拍照片
              <select :value="dynamicPhotosPerBeat" :disabled="loading || dynamicPlaying || dynamicRecording" @change="$emit('change-photos-per-beat', Number($event.target.value))">
                <option :value="2">2 张</option>
                <option :value="3">3 张</option>
                <option :value="4">4 张</option>
              </select>
            </label>
          </div>
          <div class="dynamic-meta">{{ dynamicPhotoCount }} 张照片 · 3:4 画幅 · 最后停留约 2.2 秒</div>
          <div class="progress-track"><div class="progress-fill" :style="{ width: `${dynamicProgress * 100}%` }" /></div>
          <div class="actions">
            <button class="btn primary" :disabled="loading || !dynamicReady || dynamicPlaying || dynamicRecording || !!dynamicVideoUrl" @click="$emit('play-dynamic')">{{ dynamicProgress >= 1 && !dynamicVideoUrl ? '重新播放' : '播放预览' }}</button>
            <button class="btn" :disabled="loading || !dynamicReady || dynamicPlaying || dynamicRecording || !!dynamicVideoUrl" @click="$emit('replay-dynamic')">从头播放</button>
          </div>
          <div class="actions">
            <button
              v-if="!dynamicVideoUrl"
              class="btn primary"
              :disabled="loading || !dynamicReady || dynamicPlaying || dynamicRecording"
              @click="$emit('record-dynamic')"
            >{{ dynamicRecording ? '正在生成视频…' : '生成 MP4 视频' }}</button>
            <button v-else class="btn primary" @click="$emit('save-video')">系统分享 / 保存</button>
          </div>
          <div v-if="dynamicVideoUrl" class="actions">
            <button class="btn" @click="$emit('download-video')">改用下载 MP4 文件</button>
          </div>
          <p class="tip">{{ dynamicRecording ? '正在实时录制，请保持页面在前台，不要切换应用。' : dynamicVideoUrl ? '视频已生成。iPhone 可点击“保存视频”，在分享菜单中选择“存储视频”。' : '视频将在当前设备本地生成，照片不会上传。' }}</p>
        </template>

        <template v-else>
          <p v-if="exportType !== 'month' && previewUrl" class="tip-warn">空白格会保留，填更多月份效果更好</p>
          <div class="actions">
            <button class="btn primary" :disabled="loading || !previewUrl" @click="$emit('save')">保存图片</button>
            <button class="btn" :disabled="loading || !previewUrl" @click="$emit('copy')">复制文案</button>
          </div>
          <p class="tip">导出高清 JPEG。<br>iPhone 用户请直接<b>长按上方图片</b>，选择“存储到照片”。</p>
        </template>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45); z-index: 150; display: flex; align-items: flex-end; justify-content: center; }
.sheet { width: 100%; max-width: 560px; background: #fff; border-radius: 18px 18px 0 0; padding: 0 18px calc(16px + env(safe-area-inset-bottom)); max-height: min(88vh, 760px); max-height: min(88dvh, 760px); overflow-y: auto; overscroll-behavior: contain; }
.sheet-topbar { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: center; height: 38px; margin: 0 -18px 8px; padding: 0 14px; background: #fff; border-radius: 18px 18px 0 0; }
.handle { width: 36px; height: 4px; background: #ddd; border-radius: 2px; }
.sheet-close { position: absolute; right: 14px; top: 4px; display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; background: #f2f2f0; color: #555; font: 23px/1 Arial, sans-serif; cursor: pointer; }
.tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-bottom: 14px; background: #f2f2f2; padding: 4px; border-radius: 10px; }
.tabs button { min-width: 0; padding: 9px 2px; border: none; background: transparent; font-size: 12px; color: #666; border-radius: 8px; cursor: pointer; white-space: nowrap; }
.tabs button small { font-size: 9px; opacity: 0.7; }
.tabs button.active { background: #fff; color: #222; font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
.preview-wrap { display: flex; align-items: center; justify-content: center; min-height: 220px; max-height: 50vh; background: #f7f7f7; border-radius: 10px; padding: 8px; overflow: hidden; }
.video-preview-wrap { padding: 0; background: #f7f7f7; }
.preview-img { max-width: 100%; max-height: 50vh; object-fit: contain; border-radius: 6px; }
.preview-video { display: block; width: auto; max-width: 100%; max-height: 50vh; aspect-ratio: 3 / 4; background: #111; object-fit: contain; }
:slotted(.dynamic-canvas) { display: block; width: auto; max-width: 100%; max-height: 50vh; height: auto; aspect-ratio: 3 / 4; object-fit: contain; }
.loading, .error { font-size: 14px; color: #888; padding: 60px 0; }
.error { color: #e54; text-align: center; padding: 24px; }
.tip-warn { text-align: center; font-size: 12px; color: #e88f00; margin: 8px 0 0; }
.dynamic-settings { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
.dynamic-settings label { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: #666; font-size: 13px; }
.dynamic-settings select { min-width: 92px; border: 1px solid #e5e5e5; border-radius: 8px; padding: 8px 10px; background: #fff; color: #222; font: inherit; font-size: 13px; }
.dynamic-meta { margin-top: 10px; color: #999; font-size: 11px; text-align: center; }
.progress-track { height: 3px; margin-top: 12px; border-radius: 3px; background: #eee; overflow: hidden; }
.progress-fill { height: 100%; background: #555; transition: width .08s linear; }
.actions { display: flex; gap: 10px; margin-top: 14px; }
.btn { flex: 1; padding: 14px; border: none; border-radius: 10px; font-size: 15px; cursor: pointer; background: #f2f2f2; color: #333; }
.btn.primary { flex: 2; background: #222; color: #fff; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.tip { text-align: center; font-size: 12px; color: #888; line-height: 1.6; margin: 12px 0 0; }
.tip b { color: #333; }
@media (max-width: 380px) { .tabs button { font-size: 11px; } .dynamic-settings label { font-size: 12px; } .dynamic-settings select { min-width: 82px; padding: 7px 8px; } }
</style>
