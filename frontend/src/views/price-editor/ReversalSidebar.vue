<template>
  <button v-if="hidden" type="button" class="reopen" @click="toggle(false)">
    إظهار متابعة التراجع ({{ items.length }})
  </button>
  <aside v-else class="reversals" aria-label="متابعة التراجع">
    <header>
      <h2>متابعة التراجع ({{ items.length }})</h2>
      <button type="button" @click="toggle(true)">إخفاء</button>
    </header>
    <p v-if="loading">جارٍ التحميل…</p>
    <p v-if="error" class="error" role="alert">{{ error }}
      <button type="button" @click="refresh">تحديث</button>
    </p>
    <p v-if="!items.length && !loading && !error">لا توجد تعديلات ملغاة بانتظار التراجع.</p>
    <div class="cards">
      <details v-for="item in items" :key="item._id" :open="item._id === recent">
        <summary>
          <bdi>{{ item.material }}</bdi> · {{ item.company }}
          <span>العودة من {{ item.approved_price }} إلى <b>{{ item.current_price }}</b></span>
          <span v-if="item.branches_updated.length">
            المتبقي {{ item.branches_pending_reversal.length }} من {{ item.branches_updated.length }}
          </span>
          <span v-else>لم يؤكد أي فرع التعديل</span>
        </summary>
        <div v-if="!item.branches_updated.length" class="branch">
          <button type="button" :disabled="busy" @click="confirmReversal(item)">إنهاء المتابعة</button>
        </div>
        <div v-for="branch in item.branches_updated" :key="branch" class="branch">
          <bdi>{{ branch }}</bdi>
          <button v-if="item.branches_pending_reversal.includes(branch)" type="button"
            :disabled="busy" @click="confirmReversal(item, branch)">تأكيد التراجع</button>
          <span v-else class="done">تم التراجع ✓</span>
        </div>
      </details>
    </div>
  </aside>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import apiClient from '@/api/client';

const key = 'priceEdits.reversalsHidden';
const hidden = ref(false);
try { hidden.value = localStorage.getItem(key) === 'true'; } catch { /* Optional storage */ }
function toggle(value) {
  hidden.value = value;
  try { localStorage.setItem(key, String(value)); } catch { /* Keep in memory */ }
}

const items = ref([]);
const recent = ref(null);
const busy = ref(false);
const loading = ref(false);
const error = ref('');
let revision = 0;

async function refresh() {
  const current = ++revision;
  loading.value = true;
  error.value = '';
  try {
    const { data } = await apiClient.get('/price-edits/reversals');
    if (current === revision) items.value = data;
  } catch {
    if (current === revision) error.value = 'تعذّر تحميل المتابعة.';
  } finally {
    if (current === revision) loading.value = false;
  }
}

function add(item) {
  items.value = [item, ...items.value.filter(row => row._id !== item._id)];
  recent.value = item._id;
  if (loading.value || error.value) refresh();
}

async function confirmReversal(item, branch) {
  const message = branch === undefined
    ? `إنهاء متابعة ${item.material} في ${item.company}؟ لم يؤكد أي فرع التعديل.`
    : `هل تأكدت من إعادة سعر ${item.material} إلى ${item.current_price} في فرع ${branch} (${item.company})؟`;
  if (busy.value || !window.confirm(message)) return;
  busy.value = true;
  error.value = '';
  try {
    const { data } = await apiClient.patch(`/price-edits/${item._id}/reversal`,
      branch === undefined ? { finish: true } : { branch });
    items.value = data.branches_pending_reversal
      ? items.value.map(row => row._id === data._id ? data : row)
      : items.value.filter(row => row._id !== data._id);
    if (loading.value) refresh();
  } catch (err) {
    if (err.response?.status === 409) await refresh();
    error.value = err.response?.data?.error || 'تعذّر حفظ المتابعة.';
  } finally {
    busy.value = false;
  }
}

onMounted(refresh);
defineExpose({ add, refresh });
</script>

<style scoped>
.reversals {
  position: sticky;
  top: 16px;
  flex: 0 0 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  margin: 32px 0;
  max-height: calc(100dvh - 32px);
  background: white;
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 4px 18px rgb(15 23 42 / 4%);
  font-size: 14px;
}
header, .branch { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
header { padding: 16px; border-bottom: 1px solid var(--border); }
h2 { margin: 0; font-size: 16px; }
p { padding: 0 16px; line-height: 1.7; color: var(--text-secondary); }
.cards { overflow-y: auto; padding: 0 14px; }
details { margin: 12px 0; border-radius: 10px; border: 1px solid var(--border); overflow: hidden; }
summary { background: #fff7ed; padding: 12px; cursor: pointer; font-weight: 700; }
summary span { display: block; font-weight: 400; margin-top: 6px; }
summary span:last-child { color: #92400e; font-size: 13px; }
.branch { padding: 10px; border-top: 1px solid var(--border-light); font-size: 13px; }
bdi { overflow-wrap: anywhere; }
button {
  background: #eff6ff;
  color: #1d4ed8;
  border: none;
  border-radius: 8px;
  padding: 7px 10px;
  cursor: pointer;
  font: inherit;
  flex-shrink: 0;
}
button:hover { background: #dbeafe; }
button:disabled { opacity: .6; cursor: wait; }
.done { color: #15803d; flex-shrink: 0; }
.error { color: var(--danger); }
.reopen {
  position: fixed;
  top: 35%;
  left: 0;
  z-index: 3;
  writing-mode: vertical-rl;
  padding: 12px 4px;
  border-radius: 0 8px 8px 0;
  box-shadow: 0 2px 8px rgb(15 23 42 / 10%);
  font-size: 13px;
}
@media (max-width: 960px) {
  .reversals { position: static; max-height: 48dvh; margin: 16px 0; }
  .reopen { position: static; writing-mode: horizontal-tb; padding: 10px; margin-top: 16px; }
}
</style>
