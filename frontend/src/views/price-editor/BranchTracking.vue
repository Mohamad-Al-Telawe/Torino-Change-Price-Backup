<template>
  <div class="branch-list">
    <div class="list-labels">
      <span>الفرع والشركة</span>
      <span>طلبات لم تُعدّل بعد</span>
    </div>
    <button v-for="group in branches" :key="group.key" type="button" class="branch-row"
      aria-haspopup="dialog" @click="showDetails(group)">
      <span class="branch-name"><bdi>{{ group.name }}</bdi><span class="company">{{ group.company }}</span></span>
      <span class="count">{{ group.requests.length }}</span>
    </button>
  </div>

  <dialog ref="dialog" aria-labelledby="branch-title" @close="selected = null">
    <template v-if="selected">
      <header>
        <h3 id="branch-title"><bdi>{{ selected.name }}</bdi> · {{ selected.company }}</h3>
        <button type="button" class="close" autofocus @click="dialog.close()">إغلاق</button>
      </header>
      <p>عدد الطلبات بانتظار تأكيد التعديل <strong>{{ selected.requests.length }}</strong></p>
      <ol>
        <li v-for="item in selected.requests" :key="item._id"><bdi>{{ item.material }}</bdi></li>
      </ol>
    </template>
  </dialog>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';

const props = defineProps({ items: { type: Array, required: true } });
const dialog = ref(null);
const selected = ref(null);
const order = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });

const branches = computed(() => {
  const groups = new Map();
  for (const item of props.items) {
    // One entry per pending request, even when two requests have the same material.
    for (const name of new Set(item.branches_not_updated)) {
      const key = JSON.stringify([item.company, name]);
      if (!groups.has(key)) groups.set(key, { key, name, company: item.company, requests: [] });
      groups.get(key).requests.push(item);
    }
  }
  return [...groups.values()].sort((a, b) =>
    b.requests.length - a.requests.length ||
    order.compare(a.name, b.name) ||
    order.compare(a.company, b.company)
  );
});

async function showDetails(group) {
  selected.value = group;
  await nextTick();
  dialog.value.showModal();
  dialog.value.querySelector('ol').scrollTop = 0;
}
</script>

<style scoped>
.branch-list { padding: 16px; display: grid; gap: 10px; }
.list-labels, .branch-row, header, .branch-name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.list-labels { padding: 0 16px; color: var(--text-secondary); font-size: 13px; }
button { font: inherit; cursor: pointer; }
.branch-row {
  padding: 12px 16px;
  color: var(--text);
  background: white;
  border: 1px solid var(--border);
  border-radius: 12px;
  text-align: start;
  font-size: 15px;
  font-weight: 600;
}
.branch-row:hover { background: #f8fbff; border-color: #bfdbfe; }
.branch-name { flex-wrap: wrap; justify-content: flex-start; }
bdi { overflow-wrap: anywhere; }
.company, .close {
  border: none;
  padding: 5px 10px;
  border-radius: 8px;
  background: #eff6ff;
  color: var(--primary-hover);
  font-size: 13px;
}
.count, strong {
  min-width: 42px;
  text-align: center;
  border-radius: 9px;
  padding: 8px;
  color: #92400e;
  background: var(--warning-bg);
  font-weight: 700;
}
dialog {
  width: min(460px, 94vw);
  padding: 0;
  border: none;
  border-radius: 16px;
  color: var(--text);
  box-shadow: 0 16px 48px #0f172a30;
}
dialog::backdrop { background: #0f172a66; }
header { padding: 18px 20px; border-bottom: 1px solid var(--border-light); }
h3 { margin: 0; font-size: 17px; }
p { font-size: 14px; padding: 6px 20px; }
strong { margin-inline-start: 4px; padding: 3px 8px; }
ol { margin: 0 16px 16px; max-height: 55dvh; overflow-y: auto; padding-inline-start: 36px; }
li { padding: 9px 4px; border-bottom: 1px solid var(--border-light); font-size: 14px; }
li::marker { color: var(--text-secondary); }
</style>
