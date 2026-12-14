<template>
  <aside class="duplicates" aria-label="المواد المكررة">
    <div class="duplicates-header">
      <h2>المواد المكررة</h2>
      <button type="button" class="hide-button" @click="$emit('hide')">إخفاء</button>
    </div>
    <h3>المواد المكررة في نفس الدفعة</h3>
    <p v-if="loading">جارٍ التحميل…</p>
    <p v-else-if="error">تعذّر تحميل الطلبات</p>
    <p v-else-if="!groups.length">لا توجد مواد مكررة في هذه الدفعة</p>
    <ul v-else>
      <li v-for="group in groups" :key="group.key">
        <button type="button" class="duplicate-link" @click="$emit('jump', group)">
          <bdi>{{ group.material }}</bdi>
          <span class="company-tag" dir="ltr">{{ group.company }}</span>
          <span class="count" dir="ltr" :aria-label="'عدد الطلبات: ' + group.ids.length">×{{ group.ids.length }}</span>
        </button>
      </li>
    </ul>
  </aside>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  requests: { type: Array, required: true },
  loading: Boolean,
  error: String,
});
defineEmits(['jump', 'hide']);

const order = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
const groups = computed(() => {
  const byMaterial = new Map();
  for (const { _id, material, company } of props.requests) {
    // Match the material catalogue's normalization, scoped to one company.
    const code = material.trim();
    const key = JSON.stringify([company, code.toUpperCase()]);
    if (!byMaterial.has(key)) byMaterial.set(key, { key, company, material: code, ids: [] });
    byMaterial.get(key).ids.push(_id);
  }
  return [...byMaterial.values()]
    .filter(group => group.ids.length > 1)
    .sort((a, b) => order.compare(a.material, b.material) || order.compare(a.company, b.company));
});
</script>

<style scoped>
.duplicates {
  position: sticky;
  top: 16px;
  flex: 0 0 260px;
  margin: 32px 0;
  background: white;
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 4px 18px rgb(15 23 42 / 4%);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 32px);
  min-width: 0;
}

.duplicates-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-light);
}

h2, h3, p { margin: 0; }
h2 { font-size: 17px; }
h3, p { padding: 14px 16px; font-size: 13px; color: var(--text-secondary); }
p { padding-top: 0; }
ul { list-style: none; padding: 0 8px 8px; margin: 0; overflow-y: auto; }
button { font: inherit; border: 0; cursor: pointer; border-radius: 8px; }
button:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.hide-button, .company-tag {
  font-size: 12px;
  font-weight: 600;
  color: var(--primary);
  background: #eff6ff;
  padding: 5px 9px;
}

.duplicate-link {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  background: white;
  text-align: start;
}
.duplicate-link:hover, .hide-button:hover { background: #f1f5f9; }
bdi { flex: 1; overflow-wrap: anywhere; }
.company-tag { border-radius: 6px; }
.count { color: #92400e; min-width: 24px; font-variant-numeric: tabular-nums; }

@media (max-width: 900px) {
  .duplicates {
    position: static;
    margin: 20px 0 0;
    max-height: 36dvh;
  }
}
</style>
