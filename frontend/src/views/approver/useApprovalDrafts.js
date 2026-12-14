import { computed, effectScope, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { openDraftStore } from './draftStore.js';

const defaults = {
  choice: 'average', customText: '', decision: 'approve', approved_price: null,
  notes: '', noteColor: '#ffffff',
};

function newDecision(saved = {}) {
  return { ...defaults, ...saved, showPricePopup: false, submitting: false, error: '' };
}

function decisionData(d) {
  if (!d) return null;
  const data = Object.fromEntries(Object.keys(defaults).map(key => [key, d[key]]));
  return Object.keys(defaults).some(key => data[key] !== defaults[key]) ? data : null;
}

export function useApprovalDrafts(userId, tabs) {
  const selectedCompany = ref('UAE');
  const decisions = ref({});
  const movements = reactive(Object.fromEntries(tabs.map(({ value }) => [value, { text: '', tax: 5 }])));
  const movementText = computed({
    get: () => movements[selectedCompany.value].text,
    set: text => { movements[selectedCompany.value].text = text; },
  });
  const taxPercent = computed({
    get: () => movements[selectedCompany.value].tax,
    set: tax => { movements[selectedCompany.value].tax = tax; },
  });
  const draftError = ref('');
  const pendingWrites = ref(0);
  const scope = effectScope();
  let store;
  let disposed = false;

  onBeforeUnmount(() => {
    disposed = true;
    scope.stop();
    store?.close();
  });

  async function persist(company, field, value) {
    if (!store || disposed) return;
    pendingWrites.value++;
    try {
      await store.write(company, field, value);
    } catch {
      draftError.value = 'تعذّر حفظ بعض التغييرات محليًا. تحقق من مساحة التخزين وأذونات المتصفح.';
    } finally {
      pendingWrites.value--;
    }
  }

  async function restoreDrafts(requests) {
    for (const req of requests) decisions.value[req._id] = newDecision();
    let records;
    try {
      store = await openDraftStore(userId);
      if (disposed) return store.close();
      records = await store.read();
    } catch {
      draftError.value = 'تعذّر فتح المسودات المحلية. يمكنك متابعة العمل دون حفظ تلقائي.';
      return;
    }
    if (disposed) return;

    const pending = new Map(requests.map(r => [r._id, r.company]));
    for (const { company, field, value } of records) {
      if (field === 'tab') {
        if (Object.hasOwn(movements, value)) selectedCompany.value = value;
      } else if (field === 'movement') {
        if (Object.hasOwn(movements, company)) movements[company] = value;
      } else if (pending.get(field) === company) {
        decisions.value[field] = newDecision(value);
      } else {
        // The request was decided elsewhere while this page was closed.
        persist(company, field, null);
      }
    }

    scope.run(() => {
      watch(selectedCompany, company => persist('', 'tab', company));
      for (const { value: company } of tabs) {
        watch(() => ({ ...movements[company] }), data => {
          persist(company, 'movement', data.text || data.tax !== 5 ? data : null);
        });
      }
      for (const { _id, company } of requests) {
        watch(() => decisionData(decisions.value[_id]), data => persist(company, _id, data));
      }
    });
  }

  function deleteDraft(requests) {
    const company = selectedCompany.value;
    const message = company === 'all'
      ? 'حذف حركة تبويب «الكل» وإعادة الضريبة إلى 5٪؟ ستبقى قرارات الشركات وملاحظاتها محفوظة.'
      : `حذف مسودة ${company}؟ ستُمسح الحركة والقرارات والملاحظات المحلية وتعود الضريبة إلى 5٪. لن تتأثر الطلبات المرسلة أو بقية الشركات.`;
    if (!window.confirm(message)) return;
    movements[company] = { text: '', tax: 5 };
    if (company !== 'all') {
      for (const req of requests) {
        if (req.company === company) decisions.value[req._id] = newDecision();
      }
    }
  }

  return { selectedCompany, decisions, movementText, taxPercent, restoreDrafts, deleteDraft, draftError, pendingWrites };
}
