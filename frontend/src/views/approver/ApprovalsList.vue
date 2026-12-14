<template>
  <div class="page-container">
    <TopBar />

    <div class="approvals-layout">
      <DuplicateMaterials v-if="!duplicatesHidden" :requests="approvals" :loading="loading" :error="error"
        @hide="setDuplicatesHidden(true)" @jump="jumpToDuplicate" />
      <button v-else type="button" class="btn-ghost reopen-duplicates"
        @click="setDuplicatesHidden(false)">إظهار المواد المكررة</button>

    <div class="page-content">
      <section class="section">
        <div class="section-card">
          <div class="section-header">
            <h1 class="section-title">طلبات بانتظار المراجعة</h1>
            <div class="company-tabs">
              <button v-for="tab in companyTabs" :key="tab.value" type="button" class="company-tab" :disabled="loading || !!error"
                :class="{ active: selectedCompany === tab.value }" @click="selectedCompany = tab.value">
                {{ tab.label }}<span class="tab-count">({{ companyCounts[tab.value] ?? 0 }})</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-card movement-card">
          <div class="section-header">
            <label for="movementText" class="section-title">حركة المادة (الصق النص المنسوخ من Excel)</label>
            <div class="draft-actions">
              <span v-if="!loading && !error && !draftError" role="status">
                {{ pendingWrites ? 'جارٍ حفظ المسودة…' : 'الحفظ التلقائي مفعّل على هذا المتصفح' }}
              </span>
              <button type="button" class="btn-ghost btn-sm delete-draft"
                :disabled="loading || !!error || filteredApprovals.some(r => decisions[r._id]?.submitting)"
                @click="deleteDraft(approvals)">حذف المسودة</button>
            </div>
          </div>

          <div class="movement-card-body">
            <p v-if="draftError" role="alert" class="status-pill danger">{{ draftError }}</p>
            <textarea id="movementText" v-model="movementText" :disabled="loading || !!error" class="movement-textarea"
              placeholder="انسخ الجدول من Excel ثم الصقه هنا..."></textarea>

            <div class="movement-actions">
              <label class="tax-label">
                نسبة الضريبة %
                <input type="number" v-model.number="taxPercent" :disabled="loading || !!error" min="0" step="0.1" class="tax-input">
              </label>

              <div class="movement-actions-row">
                <div class="action-group content-actions">
                  <button type="button" class="btn-ghost btn-sm" :disabled="!filteredApprovals.length"
                    @click="copyMaterials">
                    {{ copiedFeedback ? 'تم النسخ ✓' : 'نسخ المواد' }}
                  </button>
                  <button type="button" class="btn-ghost btn-sm" @click="clearAnalysis">مسح</button>
                </div>

                <div class="action-group primary-actions">
                  <button type="button" class="btn-primary btn-sm" @click="runAnalysis">تحليل الحركة</button>
                  <button type="button" class="btn-primary btn-sm" @click="exportPdf"
                    :disabled="!analysisResult.length || exportingPdf || fetchingImages">
                    {{ exportingPdf ? pdfProgress : '🖨️ تصدير PDF' }}
                  </button>
                  <button type="button" class="btn-primary btn-sm" :disabled="!analysisResult.length || fetchingImages"
                    @click="fetchImages">
                    {{ fetchingImages ? '... جارٍ جلب الصور' : 'جلب الصور' }}
                  </button>
                </div>
              </div>
            </div>

            <p v-if="analysisError" class="status-pill danger">{{ analysisError }}</p>
            <p v-else-if="analysisResult.length" class="status-pill success">تم تحليل {{ analysisResult.length }} مادة
            </p>
            <p v-if="pdfError" class="status-pill danger">{{ pdfError }}</p>
            <p v-if="imagesMessage" class="status-pill success">{{ imagesMessage }}</p>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-card">
          <div v-if="loading" class="table-state">جارِ التحميل...</div>
          <div v-else-if="error" class="table-state error">{{ error }}</div>
          <div v-else-if="approvals.length === 0" class="table-state empty">لا توجد طلبات قيد المراجعة</div>
          <div v-else-if="filteredApprovals.length === 0" class="table-state empty">لا توجد طلبات لهذه الشركة</div>

          <div v-else class="requests-table-wrapper">
            <table class="requests-table">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>السعر الحالي</th>
                  <th>السعر المطلوب</th>
                  <th>مقدّم الطلب</th>
                  <th>سبب طلب التعديل</th>
                  <th>آخر تعديل</th>
                  <th>القرار</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="(req, i) in filteredApprovals" :key="req._id">
                  <tr :id="'approval-' + req._id" class="stamp-in" tabindex="-1"
                    :class="{ 'duplicate-highlight': highlightedIds.has(req._id) }"
                    :style="{ '--i': Math.min(i, 8) }">
                    <td>{{ req.material }}</td>
                    <td>{{ req.current_price }}</td>
                    <td class="requested-price">{{ req.requested_price }}</td>
                    <td>{{ req.requester?.name }}</td>
                    <td class="request-reason" dir="auto">{{ req.notes?.trim() || '—' }}</td>
                    <td class="last-change">
                      <template v-if="req.lastChange">
                        <div dir="ltr">{{ changeDate.format(new Date(req.lastChange.createdAt)) }}</div>
                        <strong dir="ltr">{{ req.lastChange.current_price }} → {{ req.lastChange.approved_price }}</strong>
                      </template>
                      <span v-else>طلب جديد</span>
                    </td>
                    <td class="decision-cell">
                      <div class="decision-controls">
                        <div class="decision-row-controls">
                          <select :value="decisions[req._id].choice" class="decision-select"
                            aria-label="القرار" :disabled="decisions[req._id].submitting"
                            @change="onDecisionChange(req, $event.target)">
                            <option value="">-</option>
                            <option v-for="(preset, key) in decisionPresets" :key="key" :value="key">
                              {{ preset.text }}
                            </option>
                            <option value="custom">اكتب بنفسك</option>
                          </select>

                          <button v-if="decisions[req._id].choice === 'custom'" type="button"
                            class="btn-ghost btn-sm" :disabled="decisions[req._id].submitting"
                            @click="openCustomDecision(req)">تعديل القرار</button>

                          <button type="button" class="btn-primary btn-sm"
                            :disabled="decisions[req._id].submitting || !decisions[req._id].decision"
                            @click="submitDecision(req)">
                            {{ decisions[req._id].submitting ? '...' : 'تنفيذ القرار' }}
                          </button>
                        </div>

                        <div v-if="decisions[req._id].choice === 'custom'" class="custom-summary">
                          {{ customStatuses[decisions[req._id].decision] }}
                          <template v-if="decisions[req._id].decision === 'modify'">
                            — السعر المعتمد: {{ decisions[req._id].approved_price }}
                          </template>
                        </div>
                        <div v-else-if="decisions[req._id].decision === 'modify' && !decisions[req._id].showPricePopup"
                          class="price-badge" @click="decisions[req._id].showPricePopup = true">
                          السعر: {{ decisions[req._id].approved_price ?? 'حدد' }}
                        </div>

                        <div v-if="decisions[req._id].decision === 'modify' && decisions[req._id].showPricePopup"
                          class="price-popup">
                          <label>السعر المعتمد</label>
                          <input type="number" v-model.number="decisions[req._id].approved_price" min="0" step="0.01">
                          <button type="button" class="btn-ghost btn-sm"
                            @click="decisions[req._id].showPricePopup = false">تم</button>
                        </div>

                        <p v-if="decisions[req._id].error" class="error-text small">{{ decisions[req._id].error }}</p>
                      </div>
                    </td>
                  </tr>

                  <tr class="decision-row">
                    <td colspan="7">
                      <div v-if="materialTableData.has(req._id)" class="item-table-wrap">
                        <table class="flat-table">
                          <thead>
                            <tr>
                              <th>صورة المادة</th>
                              <th>المادة</th>
                              <th>الفرع</th>
                              <th>كمية الإدخال</th>
                              <th>عدد المبيعات بهذا السعر</th>
                              <th>سعر المبيع</th>
                              <th>تاريخ أول دخول</th>
                              <th>تاريخ آخر مبيع</th>
                              <th>الرصيد</th>
                              <th>ملاحظة</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr v-for="(r, ri) in materialTableData.get(req._id).flatRows" :key="ri">
                              <td v-if="ri === 0" :rowspan="materialTableData.get(req._id).flatRows.length"
                                class="img-cell" @click="openImagePicker(req.material)">
                                <img v-if="itemImages[req.material]" :src="itemImages[req.material]" class="item-img"
                                  :alt="req.material">
                                <div v-else class="img-placeholder">+</div>
                              </td>
                              <td v-if="ri === 0" :rowspan="materialTableData.get(req._id).flatRows.length"
                                class="code-cell">
                                {{ req.material }}</td>
                              <td v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.branch }}</td>
                              <td v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.inputQuantity }}</td>
                              <td>{{ r.numSales }}</td>
                              <td>{{ r.price }}</td>
                              <td>{{ r.firstInput }}</td>
                              <td>{{ r.dateLastSale }}</td>
                              <td v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount"
                                :class="r._balanceVal > 0 ? 'bal-pos' : 'bal-zero'">{{ r.balance }}</td>
                              <td v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.notes }}</td>
                            </tr>
                            <tr class="totals-row">
                              <td colspan="3">المجموع</td>
                              <td>{{ materialTableData.get(req._id).totals.totalInputQty }}</td>
                              <td>{{ materialTableData.get(req._id).totals.totalSalesQty }}</td>
                              <td></td>
                              <td></td>
                              <td></td>
                              <td>{{ materialTableData.get(req._id).totals.totalBalance }}</td>
                              <td></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <p v-else class="movement-empty-state">لا توجد بيانات حركة لهذه المادة بعد — الصق الحركة أعلاه
                        وحلّلها لعرضها هنا
                      </p>

                      <div class="note-row" :style="{ background: decisions[req._id].noteColor }">
                        <span class="color-dot" :style="{ background: decisions[req._id].noteColor }"
                          @click="openNoteColorPicker(req._id)"></span>
                        <textarea v-model="decisions[req._id].notes" class="note-text" rows="1"
                          aria-label="ملاحظة القرار" placeholder="اكتب ملاحظة هنا..."></textarea>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
    </div>

    <dialog ref="customDialog" class="custom-dialog" aria-labelledby="custom-title" @close="customDraft = null">
      <form v-if="customDraft" @submit.prevent="saveCustomDecision">
        <h2 id="custom-title">اكتب بنفسك — <bdi>{{ customDraft.material }}</bdi></h2>
        <label>نص القرار
          <textarea v-model="customDraft.text" rows="4" dir="auto" required autofocus
            placeholder="اكتب نص القرار الذي سيظهر في التقرير"></textarea>
        </label>
        <label>حالة القرار
          <select v-model="customDraft.status" required>
            <option disabled value="">اختر حالة القرار</option>
            <option v-for="(label, status) in customStatuses" :key="status" :value="status">{{ label }}</option>
          </select>
        </label>
        <label v-if="customDraft.status === 'modify'">السعر المعتمد
          <input v-model.number="customDraft.price" type="number" min="0" step="0.01" required>
        </label>
        <div class="custom-actions">
          <button type="submit" class="btn-primary" :disabled="!customDraft.text.trim() || !customDraft.status">حفظ</button>
          <button type="button" class="btn-ghost" @click="customDialog.close()">إلغاء</button>
        </div>
      </form>
    </dialog>

    <input type="file" accept="image/*" ref="imageFileInputRef" style="display:none" @change="onImageFileChange">
    <input type="color" ref="noteColorInputRef" style="display:none" @input="onNoteColorChange">
    <div ref="pdfReportRef" class="pdf-report-hidden">
      <div v-for="entry in reportItems" :key="entry.item.code" class="item-table-wrap">
        <table class="report-info-table" v-if="entry.rows.length">
          <thead>
            <tr>
              <th>المادة</th>
              <th>الشركة / الفرع</th>
              <th>السعر الحالي</th>
              <th>السعر المطلوب</th>
              <th>مقدّم الطلب</th>
              <th>القرار</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ req, decision } in entry.rows" :key="req._id">
              <td>{{ req.material }}</td>
              <td><bdi>{{ req.company }}</bdi> / <bdi>{{ req.branch }}</bdi></td>
              <td>{{ req.current_price }}</td>
              <td>{{ req.requested_price }}</td>
              <td>{{ req.requester?.name }}</td>
              <td class="report-decision">{{ reportDecisionText(decision) }}</td>
            </tr>
          </tbody>
        </table>
        <table class="flat-table">
          <thead>
            <tr>
              <th>صورة المادة</th>
              <th>المادة</th>
              <th>الفرع</th>
              <th>كمية الإدخال</th>
              <th>عدد المبيعات بهذا السعر</th>
              <th>سعر المبيع</th>
              <th>تاريخ أول دخول</th>
              <th>تاريخ آخر مبيع</th>
              <th>الرصيد</th>
              <th>ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, ri) in entry.flatRows" :key="ri"
              :data-branch-rows="r._isFirstOfBranch ? r._branchRowCount : null">
              <td v-if="ri === 0" :rowspan="entry.flatRows.length" class="img-cell">
                <img v-if="itemImages[entry.item.code]" :src="itemImages[entry.item.code]" class="item-img"
                  :alt="entry.item.code">
                <div v-else class="img-placeholder">+</div>
              </td>
              <td v-if="ri === 0" :rowspan="entry.flatRows.length" class="code-cell">{{ entry.item.code }}</td>
              <td data-branch-left v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.branch }}</td>
              <td data-branch-left v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.inputQuantity }}</td>
              <td>{{ r.numSales }}</td>
              <td>{{ r.price }}</td>
              <td>{{ r.firstInput }}</td>
              <td>{{ r.dateLastSale }}</td>
              <td data-branch-right v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount"
                :class="r._balanceVal > 0 ? 'bal-pos' : 'bal-zero'">{{ r.balance }}</td>
              <td data-branch-right v-if="r._isFirstOfBranch" :rowspan="r._branchRowCount">{{ r.notes }}</td>
            </tr>
            <tr class="totals-row">
              <td colspan="3">المجموع</td>
              <td>{{ entry.totals.totalInputQty }}</td>
              <td>{{ entry.totals.totalSalesQty }}</td>
              <td></td>
              <td></td>
              <td></td>
              <td>{{ entry.totals.totalBalance }}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
        <div v-for="{ req, decision } in entry.notes" :key="req._id" class="note-row note-bottom"
          :style="{ background: decision.noteColor }">
          <span class="color-dot" :style="{ background: decision.noteColor }"></span>
          <div class="note-text">
            <strong v-if="entry.rows.length > 1">{{ req.company }} / {{ req.branch }} — {{ req.requester?.name }} · </strong>
            {{ decision.notes }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import apiClient from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useApprovalDrafts } from './useApprovalDrafts.js';
import TopBar from '@/components/TopBar.vue';
import DuplicateMaterials from './DuplicateMaterials.vue';
import { parseExcelText, groupByCode } from '@/lib/priceAnalysis/parseExcelText.js';
import { splitMaterial, measurePages } from '@/lib/priceAnalysis/reportPagination.js';
import { analyzeData } from '@/lib/priceAnalysis/analyzeData.js';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const changeDate = new Intl.DateTimeFormat('en-GB');
const approvals = ref([]);
const loading = ref(true);
const error = ref('');
const decisionPresets = {
  average: { status: 'approve', text: 'مقبول بسبب الحركة الوسط' },
  slow: { status: 'approve', text: 'مقبول بسبب الحركة السيئة' },
  recent: { status: 'approve', text: 'مقبول بسبب الحركة الوسط آخرة فترة' },
  modify: { status: 'modify', text: 'مقبول مع تعديل السعر' },
  good: { status: 'reject', text: 'مرفوض بسبب الحركة الجيدة' },
  selling: { status: 'reject', text: 'مرفوض بسبب إنها عم تمشي' },
};
const customStatuses = { approve: 'مقبول', modify: 'مقبول مع تعديل', reject: 'مرفوض' };
const customDialog = ref(null);
const customDraft = ref(null);
const submittedDecisions = ref([]);

const companyTabs = [
  { value: 'all', label: 'الكل' },
  { value: 'UAE', label: 'UAE' },
  { value: 'OMAN', label: 'OMAN' },
  { value: 'BHR', label: 'BHR' },
  { value: 'KSA', label: 'KSA' },
  { value: 'TNZ', label: 'TNZ' },
];

const {
  selectedCompany, decisions, movementText, taxPercent, restoreDrafts, deleteDraft, draftError, pendingWrites,
} = useApprovalDrafts(useAuthStore().user?.id, companyTabs);

const materialOrder = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });

const filteredApprovals = computed(() => {
  const rows = selectedCompany.value === 'all'
    ? approvals.value.slice()
    : approvals.value.filter(req => req.company === selectedCompany.value);
  return rows.sort((a, b) => materialOrder.compare(a.material.trim(), b.material.trim()));
});

const duplicatesKey = 'approvals.duplicatesHidden';
const duplicatesHidden = ref(false);
try {
  duplicatesHidden.value = localStorage.getItem(duplicatesKey) === 'true';
} catch { /* Storage is optional. */ }

function setDuplicatesHidden(hidden) {
  duplicatesHidden.value = hidden;
  try {
    localStorage.setItem(duplicatesKey, String(hidden));
  } catch { /* Keep the preference for this visit. */ }
}

const highlightedIds = ref(new Set());
let highlightTimer;
async function jumpToDuplicate(group) {
  clearTimeout(highlightTimer);
  selectedCompany.value = group.company;
  highlightedIds.value = new Set(group.ids);
  await nextTick();
  const first = filteredApprovals.value.find(req => highlightedIds.value.has(req._id));
  const row = first && document.getElementById('approval-' + first._id);
  if (row) {
    row.focus({ preventScroll: true });
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    row.cells[0].scrollIntoView({ behavior, block: 'center', inline: 'nearest' });
  }
  highlightTimer = setTimeout(() => highlightedIds.value.clear(), 3500);
}
onBeforeUnmount(() => clearTimeout(highlightTimer));

const companyCounts = computed(() => {
  const counts = { all: approvals.value.length };
  for (const tab of companyTabs) {
    if (tab.value !== 'all') {
      counts[tab.value] = approvals.value.filter((r) => r.company === tab.value).length;
    }
  }
  return counts;
});

const copiedFeedback = ref(false);

async function copyMaterials() {
  const codes = [...new Set(filteredApprovals.value.map((r) => r.material))];
  if (!codes.length) return;
  try {
    await navigator.clipboard.writeText(codes.join('\n'));
    copiedFeedback.value = true;
    setTimeout(() => { copiedFeedback.value = false; }, 1500);
  } catch (err) {
    console.error(err);
  }
}

// ── تحليل حركة المادة ─────────────────────────────
const analysisResult = ref([]);
const analysisError = ref('');

const analysisByCode = computed(() => {
  const map = new Map();
  for (const item of analysisResult.value) {
    map.set(item.code, item);
  }
  return map;
});

const EXCLUDED_INPUT_BRANCHES = ['Store BR', 'Main Branch', 'ادارة سلطنة عمان', 'STORE'];

function buildFlatRowsForItem(item) {
  const rows = [];
  for (const branch of item.branches) {
    const salesList = branch.sales.length > 0 ? branch.sales : [null];
    const totalInput = (branch.inputRows ?? []).reduce((sum, r) => sum + (r.inputQuantity ?? 0), 0);
    let firstRowOfBranch = true;
    const branchRowCount = salesList.length;

    for (const sale of salesList) {
      rows.push({
        branch: firstRowOfBranch ? (branch.nameBranch ?? '—') : '',
        inputQuantity: firstRowOfBranch ? totalInput : '',
        numSales: sale ? sale.numSales : '',
        price: sale ? sale.priceWithTax : '',
        firstInput: firstRowOfBranch ? (branch.firstInput ?? '—') : '',
        dateLastSale: sale ? sale.dateLastSale : '',
        balance: branch.balance,
        _balanceVal: branch.balance,
        _branchRowCount: firstRowOfBranch ? branchRowCount : 0,
        _isFirstOfBranch: firstRowOfBranch,
        notes: firstRowOfBranch ? (branch.notes ?? '') : '',
      });
      firstRowOfBranch = false;
    }
  }
  return rows;
}

function getItemTotals(item) {
  const totalBalance = item.branches.reduce((sum, b) => sum + (b.balance ?? 0), 0);
  const totalInputQty = item.branches
    .filter((b) => !EXCLUDED_INPUT_BRANCHES.includes(b.nameBranch))
    .reduce((sum, b) => sum + (b.inputRows ?? []).reduce((s, r) => s + (r.inputQuantity ?? 0), 0), 0);
  const totalSalesQty = item.branches.reduce((sum, b) => sum + (b.totalSales ?? 0), 0);
  return { totalBalance, totalInputQty, totalSalesQty };
}

const materialTableData = computed(() => {
  const map = new Map();
  for (const req of filteredApprovals.value) {
    const item = analysisByCode.value.get(req.material);
    if (item) {
      map.set(req._id, {
        flatRows: buildFlatRowsForItem(item),
        totals: getItemTotals(item),
      });
    }
  }
  return map;
});

let movementTimer;
watch([movementText, selectedCompany], ([text]) => {
  clearTimeout(movementTimer);
  cancelImageFetch();
  analysisResult.value = [];
  analysisError.value = '';
  imagesMessage.value = '';
  if (text.trim()) movementTimer = setTimeout(runAnalysis, 350);
});

onBeforeUnmount(() => {
  clearTimeout(movementTimer);
  cancelImageFetch();
});

function runAnalysis() {
  clearTimeout(movementTimer);
  analysisError.value = '';
  try {
    const rows = parseExcelText(movementText.value).filter(row => row.code);
    if (!rows.length && movementText.value.trim()) {
      analysisError.value = 'لم يتم العثور على أكواد مواد. تأكد من نسخ أعمدة الحركة من Excel.';
      return;
    }
    const groups = groupByCode(rows);
    const taxRate = 1 + (Number(taxPercent.value) || 0) / 100;
    analysisResult.value = analyzeData(groups, taxRate);
    if (analysisResult.value.length) fetchImages();
  } catch (err) {
    console.error(err);
    analysisError.value = 'تعذّر تحليل النص الملصوق — تأكد من نسخه كاملاً من Excel';
    analysisResult.value = [];
  }
}

function clearAnalysis() {
  movementText.value = '';
  analysisResult.value = [];
  analysisError.value = '';
  imagesMessage.value = '';
}

// ── تصدير PDF (جميع المواد المحلّلة حالياً، تقرير واحد) ──────────
const pdfReportRef = ref(null);
const exportingPdf = ref(false);
const pdfProgress = ref('');
const pdfError = ref('');

function reportDecisionText(d) {
  if (!d?.decision) return '-';
  const text = d.choice === 'custom' ? d.customText : decisionPresets[d.choice]?.text;
  return d.decision === 'modify' ? `${text} — السعر المعتمد: ${d.approved_price ?? '—'}` : text;
}

const reportItems = computed(() => {
  const byCode = new Map();
  const codeKey = code => code.trim().toUpperCase();
  const addRow = (req, decision) => {
    const key = codeKey(req.material);
    if (!byCode.has(key)) byCode.set(key, []);
    byCode.get(key).push({ req, decision });
  };

  for (const req of filteredApprovals.value) addRow(req, decisions.value[req._id]);
  for (const { req, decision } of submittedDecisions.value) {
    if (selectedCompany.value === 'all' || selectedCompany.value === req.company) addRow(req, decision);
  }

  return analysisResult.value.map(item => {
    const rows = byCode.get(codeKey(item.code)) || [];
    rows.sort((a, b) => a.req.createdAt.localeCompare(b.req.createdAt) || a.req._id.localeCompare(b.req._id));
    return {
      item,
      rows,
      flatRows: buildFlatRowsForItem(item),
      totals: getItemTotals(item),
      notes: rows.filter(({ decision }) => decision && (decision.notes || decision.noteColor !== '#ffffff')),
    };
  });
});

const PX_PER_PT = 96 / 72;
function ptToPx(pt) { return pt * PX_PER_PT; }
function pxToPt(px) { return px / PX_PER_PT; }

function waitForImagesAndFonts(root) {
  const imgs = Array.from(root.querySelectorAll('img'));
  const imgPromises = imgs.map((img) => {
    if (img.complete) return Promise.resolve();
    return new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
  });
  const fontsPromise = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  return Promise.all([...imgPromises, fontsPromise]);
}

function appendPdfPages(doc, canvas, pages, scale, width, margin, firstBatch, usableHeight) {
  for (const [index, { top, bottom }] of pages.entries()) {
    if (!firstBatch || index > 0) doc.addPage();
    const pageCanvas = document.createElement('canvas');
    const y = Math.floor(top * scale);
    pageCanvas.width = canvas.width;
    pageCanvas.height = Math.ceil(bottom * scale) - y;
    const ctx = pageCanvas.getContext('2d', { alpha: false });
    ctx.drawImage(canvas, 0, -y);
    const imgData = pageCanvas.toDataURL('image/jpeg', 0.85);
    pageCanvas.width = pageCanvas.height = 0;
    if (imgData === 'data:,') throw new Error('تعذّر رسم صفحة التقرير');

    // Keep an indivisible branch with its decision or totals, even if they add extra height.
    const height = bottom - top;
    const fit = Math.min(1, usableHeight / height);
    const inset = pxToPt(width * (1 - fit)) / 2;
    doc.addImage(imgData, 'JPEG', margin + inset, margin, pxToPt(width * fit), pxToPt(height * fit));
  }
}

async function exportPdf() {
  const container = pdfReportRef.value;
  if (exportingPdf.value || fetchingImages.value || !container?.children.length) return;
  pdfError.value = '';
  exportingPdf.value = true;
  pdfProgress.value = 'جارٍ تجهيز التقرير…';
  const margin = 36;
  const pageHeight = 841.89;
  const usableHeight = ptToPx(pageHeight - 2 * margin);
  const batch = container.cloneNode(false);

  try {
    await nextTick();
    await waitForImagesAndFonts(container);
    const width = Math.ceil(Math.max(container.scrollWidth, container.getBoundingClientRect().width));
    const pageWidth = pxToPt(width) + 2 * margin;
    const doc = new jsPDF({
      unit: 'pt', format: [pageWidth, pageHeight],
      orientation: pageWidth > pageHeight ? 'landscape' : 'portrait',
      compress: true,
    });

    // Freeze the export contents so tab changes cannot mix two companies mid-export.
    const items = Array.from(container.children).flatMap(el => splitMaterial(el, usableHeight));
    batch.style.width = width + 'px';
    container.after(batch);
    let next = 0;
    while (next < items.length) {
      const firstBatch = next === 0;
      let height = 0;
      do {
        const item = items[next];
        items[next++] = null;
        batch.append(item);
        height = batch.scrollHeight;
      } while (next < items.length && height + usableHeight <= 4000);

      pdfProgress.value = `جارٍ التصدير… ${next} / ${items.length}`;
      await nextTick();
      await waitForImagesAndFonts(batch);
      const pages = measurePages(batch, usableHeight);
      const pixels = width * batch.scrollHeight;
      const scale = Math.min(1.5, 8000 / Math.max(width, batch.scrollHeight), Math.sqrt(10000000 / pixels));
      const canvas = await html2canvas(batch, {
        scale, backgroundColor: '#ffffff', useCORS: true, logging: false,
        // html2canvas otherwise clones the Excel textarea and all other tables for every batch.
        ignoreElements: el => el === container || el.classList.contains('approvals-layout'),
      });
      try {
        appendPdfPages(doc, canvas, pages, scale, width, margin, firstBatch, usableHeight);
      } finally {
        canvas.width = canvas.height = 0;
        batch.replaceChildren();
      }
    }
    doc.save('تقرير_المبيعات.pdf');
  } catch (err) {
    console.error('PDF export failed:', err);
    pdfError.value = 'حدث خطأ أثناء تصدير PDF: ' + err.message;
  } finally {
    batch.remove();
    exportingPdf.value = false;
  }
}

// ── صورة المادة ────────────────────────────────────
const itemImages = ref(Object.create(null));
const pendingImageCode = ref(null);
const imageFileInputRef = ref(null);

function openImagePicker(code) {
  pendingImageCode.value = code;
  imageFileInputRef.value?.click();
}

function onImageFileChange(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !pendingImageCode.value) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    itemImages.value[pendingImageCode.value] = ev.target.result;
    pendingImageCode.value = null;
  };
  reader.readAsDataURL(file);
}

// ── جلب الصور تلقائياً ─────────────────────────────
const fetchingImages = ref(false);
const imagesMessage = ref('');

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

let imageController = null;

function cancelImageFetch() {
  imageController?.abort();
  imageController = null;
  fetchingImages.value = false;
}

async function fetchMaterialImage(code, signal) {
  const res = await apiClient.post('/material_photo', { code }, { responseType: 'blob', signal });
  if (!res.data.type?.startsWith('image/')) throw new Error('الرد ليس صورة');
  return blobToDataUrl(res.data);
}

async function fetchImages() {
  if (fetchingImages.value) return;

  const codes = [...new Set(analysisResult.value.map((i) => i.code))]
    .filter((code) => !itemImages.value[code]);

  if (!codes.length) {
    imagesMessage.value = 'جميع المواد لديها صور بالفعل';
    return;
  }

  const controller = new AbortController();
  imageController = controller;
  const { signal } = controller;
  fetchingImages.value = true;
  imagesMessage.value = '';
  let ok = 0;
  const queue = [...codes];

  const worker = async () => {
    while (queue.length && !signal.aborted) {
      const code = queue.shift();
      try {
        const dataUrl = await fetchMaterialImage(code, signal);
        if (!signal.aborted && !itemImages.value[code]) {
          itemImages.value[code] = dataUrl;
          ok++;
        }
      } catch (err) {
        if (signal.aborted) return;
        console.warn(`تعذّر جلب صورة ${code}:`, err.message);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(4, codes.length) }, worker));

  if (signal.aborted) return;
  imageController = null;
  fetchingImages.value = false;
  imagesMessage.value = `تم جلب ${ok} من ${codes.length} صورة`;
}

// ── لون سطر الملاحظة ───────────────────────────────
const pendingNoteColorReqId = ref(null);
const noteColorInputRef = ref(null);

function openNoteColorPicker(reqId) {
  pendingNoteColorReqId.value = reqId;
  if (noteColorInputRef.value) {
    noteColorInputRef.value.value = decisions.value[reqId].noteColor || '#ffffff';
    noteColorInputRef.value.click();
  }
}

function onNoteColorChange(e) {
  if (!pendingNoteColorReqId.value) return;
  decisions.value[pendingNoteColorReqId.value].noteColor = e.target.value;
}

// ── القرار ─────────────────────────────────────────
function onDecisionChange(req, select) {
  const d = decisions.value[req._id];
  if (select.value === 'custom') {
    // Keep the previous selection until the dialog is saved.
    select.value = d.choice;
    openCustomDecision(req);
    return;
  }
  d.choice = select.value;
  d.decision = decisionPresets[d.choice]?.status || '';
  d.customText = '';
  d.approved_price = null;
  d.showPricePopup = d.decision === 'modify';
  d.error = '';
}

async function openCustomDecision(req) {
  const d = decisions.value[req._id];
  const editing = d.choice === 'custom';
  customDraft.value = {
    id: req._id,
    material: req.material,
    text: d.customText,
    status: editing ? d.decision : '',
    price: editing ? d.approved_price : null,
  };
  await nextTick();
  customDialog.value.showModal();
}

function saveCustomDecision() {
  const { id, text, status, price } = customDraft.value;
  if (!text.trim() || !customStatuses[status]) return;
  if (status === 'modify' && (!Number.isFinite(price) || price < 0)) return;
  Object.assign(decisions.value[id], {
    choice: 'custom',
    customText: text.trim(),
    decision: status,
    approved_price: status === 'modify' ? price : null,
    showPricePopup: false,
    error: '',
  });
  customDialog.value.close();
}

async function submitDecision(req) {
  const d = decisions.value[req._id];
  if (!d.decision) return;

  if (d.decision === 'modify' && (d.approved_price === null || d.approved_price === '' || isNaN(d.approved_price))) {
    d.error = 'الرجاء إدخال السعر المعدَّل';
    d.showPricePopup = true;
    return;
  }

  d.submitting = true;
  d.error = '';

  try {
    const submittedDecision = { ...d };
    const payload = { decision: d.decision, notes: d.notes || undefined };
    if (d.decision === 'modify') payload.approved_price = d.approved_price;

    const { data: saved } = await apiClient.patch(`/approvals/${req._id}`, payload);

    // Keep later requests for the same material up to date without losing edits.
    if (saved.status === 'Approved' || saved.status === 'Approved with Modification') {
      for (const row of approvals.value) {
        if (row.company !== saved.company || row.material !== saved.material) continue;
        if (row.createdAt < saved.createdAt || (row.createdAt === saved.createdAt && row._id <= saved._id)) continue;
        const last = row.lastChange;
        if (last && (last.createdAt > saved.createdAt || (last.createdAt === saved.createdAt && last._id >= saved._id))) continue;
        row.lastChange = {
          _id: saved._id,
          createdAt: saved.createdAt,
          current_price: saved.current_price,
          approved_price: saved.approved_price,
        };
      }
    }

    // Keep the report independent of the pending list and its draft cleanup.
    submittedDecisions.value.push({ req, decision: submittedDecision });
    approvals.value = approvals.value.filter((r) => r._id !== req._id);
    delete decisions.value[req._id];
  } catch (err) {
    d.error = err.response?.data?.error || 'فشل تنفيذ القرار';
  } finally {
    d.submitting = false;
  }
}

onMounted(async () => {
  try {
    const response = await apiClient.get('/approvals');
    await restoreDrafts(response.data);
    approvals.value = response.data;
  } catch (err) {
    error.value = err.response?.data?.error || 'فشل تحميل الطلبات';
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.page-container {
  --primary: #2563eb;
  --primary-hover: #1d4ed8;

  --text: #172033;
  --text-secondary: #64748b;

  --success: #16a34a;
  --success-bg: #f0fdf4;

  --warning: #f59e0b;
  --warning-bg: #fffbeb;

  --danger: #dc2626;
  --danger-bg: #fef2f2;

  --border: #e5eaf1;
  --border-light: #eef2f6;

  --page-bg: #f6f8fb;

  direction: rtl;

  min-height: 100vh;
  background: var(--page-bg);
  color: var(--text);

  padding: 36px 24px 60px;
  box-sizing: border-box;
}

.approvals-layout {
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-start;
  gap: 20px;
  max-width: 1660px;
  margin-inline: auto;
}

.page-container .reopen-duplicates {
  position: fixed;
  top: 40%;
  left: 0;
  z-index: 3;
  writing-mode: vertical-rl;
  padding: 12px 4px;
  color: var(--primary);
  background: white;
  border-radius: 0 8px 8px 0;
  box-shadow: 0 2px 8px rgb(15 23 42 / 10%);
}

.requests-table tr.duplicate-highlight > td {
  background: #fef3c7;
  box-shadow: inset 0 2px #fbbf24, inset 0 -2px #fbbf24;
}

@media (max-width: 900px) {
  .approvals-layout { display: block; }
  .page-container .reopen-duplicates {
    position: static;
    writing-mode: horizontal-tb;
    margin-top: 16px;
    padding: 8px 12px;
    border-radius: 8px;
  }
}

.page-content {
  min-width: 0;
  width: min(1380px, 100%);
  margin-inline: auto;
}

.section {
  margin: 32px auto;
}

.section-card {
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}

.section-header {
  padding: 22px 24px;
  border-bottom: 1px solid var(--border-light);

  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.section-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
}

.section:last-child .section-header {
  border-bottom: none;
}

.draft-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 13px;
}

.draft-actions .delete-draft {
  color: var(--danger);
  border-color: #fecaca;
}

/* Company tabs */

.company-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.company-tab {
  border: 1px solid var(--border);
  background: #ffffff;
  color: var(--text-secondary);

  padding: 7px 14px;
  border-radius: 999px;

  font-family: inherit;
  font-size: 13px;
  font-weight: 600;

  cursor: pointer;

  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease;
}

.company-tab:hover {
  border-color: #cbd5e1;
}

.company-tab.active {
  background: var(--primary);
  color: #ffffff;
  border-color: var(--primary);
}

.tab-count {
  font-weight: 500;
  opacity: 0.75;
  margin-inline-start: 2px;
}

.company-tab.active .tab-count {
  opacity: 0.85;
}

/* Movement panel */

.movement-card-body {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.movement-textarea {
  width: 100%;
  min-height: 140px;
  padding: 12px 14px;
  box-sizing: border-box;

  border: 1px solid var(--border);
  border-radius: 10px;

  background: #ffffff;
  color: var(--text);

  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;

  direction: ltr;
  resize: vertical;

  outline: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.movement-textarea:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.movement-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tax-label {
  align-self: flex-start;

  display: inline-flex;
  align-items: center;
  gap: 8px;

  padding: 6px 10px;

  border: 1px solid var(--border-light);
  border-radius: 10px;
  background: #f8fafc;

  color: var(--text-secondary);
  font-size: 13px;
}

.tax-input {
  width: 70px;
  padding: 7px 9px;

  border: 1px solid var(--border);
  border-radius: 7px;

  background: #ffffff;
  color: var(--text);

  font-family: inherit;
  font-size: 13px;

  outline: none;
}

.tax-input:focus {
  border-color: var(--primary);
}

.movement-actions-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.action-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* Status pills (analysis result / errors) */

.status-pill {
  display: inline-flex;
  align-items: center;

  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;

  font-size: 13px;
  font-weight: 600;
}

.status-pill.success {
  color: var(--success);
  background: var(--success-bg);
}

.status-pill.danger {
  color: var(--danger);
  background: var(--danger-bg);
}

/* Buttons */

.btn-primary {
  border: none;
  background: var(--primary);
  color: #ffffff;

  padding: 9px 16px;
  border-radius: 8px;

  font-family: inherit;
  font-size: 13px;
  font-weight: 600;

  cursor: pointer;

  transition:
    background-color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.btn-primary:hover:not(:disabled) {
  background: var(--primary-hover);
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.22);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(0);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-ghost {
  border: 1px solid var(--border);
  background: #ffffff;
  color: var(--text-secondary);

  padding: 9px 16px;
  border-radius: 8px;

  font-family: inherit;
  font-size: 13px;
  font-weight: 600;

  cursor: pointer;

  transition:
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.btn-ghost:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.btn-ghost:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-sm {
  padding: 7px 12px;
  font-size: 12px;
}

/* Loading / error / empty — section 1 */

.table-state {
  min-height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 30px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 14px;
}

.table-state.error {
  color: var(--danger);
}

.table-state.empty {
  color: var(--text-secondary);
}

/* Requests table */

.requests-table-wrapper {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.requests-table {
  width: 100%;
  border-collapse: collapse;
  text-align: start;
}

.requests-table thead {
  background: #f8fafc;
}

.requests-table th {
  padding: 14px 20px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  white-space: nowrap;
  border-bottom: 1px solid var(--border);
  text-align: start;
}

.requests-table td {
  padding: 18px 20px;
  font-size: 14px;
  color: var(--text);
  border-bottom: 1px solid var(--border-light);
  vertical-align: top;
}

.requests-table tbody tr.stamp-in:hover {
  background: #f8faff;
}

.requested-price {
  color: var(--primary);
  font-weight: 700;
}

.request-reason {
  min-width: 12rem;
  max-width: 24rem;
  white-space: pre-line;
  overflow-wrap: anywhere;
  line-height: 1.6;
}

.last-change {
  white-space: nowrap;
  text-align: center;
  font-variant-numeric: tabular-nums;
  line-height: 1.6;
}

.last-change strong {
  display: block;
}

.custom-dialog {
  width: min(440px, 92vw);
  box-sizing: border-box;
  padding: 24px;
  border: none;
  border-radius: 16px;
  color: var(--text);
  box-shadow: 0 16px 48px #0f172a30;
}

.custom-dialog::backdrop {
  background: #0f172a66;
}

.custom-dialog form,
.custom-dialog label {
  display: grid;
  gap: 16px;
}

.custom-dialog h2 {
  margin: 0;
  font-size: 18px;
  overflow-wrap: anywhere;
}

.custom-dialog label {
  gap: 6px;
  font-size: 14px;
}

.custom-dialog :is(textarea, select, input) {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 10px;
  font: inherit;
  color: inherit;
  background: white;
  border: 1px solid var(--border);
  border-radius: 8px;
  outline-color: var(--primary);
  resize: vertical;
}

.custom-actions {
  display: flex;
  gap: 10px;
}

.custom-summary {
  color: var(--text-secondary);
  font-size: 13px;
}

.report-decision {
  max-width: 28rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* Decision cell */

.decision-cell {
  min-width: 220px;
}

.decision-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.decision-row-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.decision-select {
  min-width: 170px;
  padding: 9px 11px;

  border: 1px solid var(--border);
  border-radius: 8px;

  background: #ffffff;
  color: var(--text);

  font-family: inherit;
  font-size: 13px;

  outline: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.decision-select:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.price-badge {
  align-self: flex-start;

  color: var(--primary);
  background: #eff6ff;
  border: 1px solid #dbeafe;
  border-radius: 999px;

  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;

  cursor: pointer;
}

.price-popup {
  width: 100%;
  margin-top: 2px;
  padding: 14px;
  box-sizing: border-box;

  background: #f8fbff;
  border: 1px solid #dbeafe;
  border-radius: 10px;

  display: grid;
  grid-template-columns: auto minmax(100px, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.price-popup label {
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.price-popup input {
  width: 100%;
  padding: 7px 9px;
  box-sizing: border-box;

  border: 1px solid var(--border);
  border-radius: 7px;

  background: #ffffff;
  color: var(--text);

  font-family: inherit;
  font-size: 13px;
}

.decision-controls .error-text.small {
  margin: 0;
  color: var(--danger);
  background: var(--danger-bg);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
}

/* ===================================================
   Movement / sales table — VISIBLE instance only
   (scoped under .decision-row so the hidden PDF report,
   which shares the same class names, is left untouched)
   =================================================== */

.decision-row td {
  padding: 18px 20px;
  background: #fafbfd;
  border-bottom: 1px solid var(--border-light);
}

.decision-row .item-table-wrap {
  width: 100%;
  margin-top: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;

  border: 1px solid var(--border);
  border-radius: 12px;
  background: #ffffff;
}

.decision-row .flat-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  direction: rtl;
}

.decision-row .flat-table th {
  background: #f8fafc;
  color: var(--text-secondary);

  padding: 9px 10px;
  text-align: center;
  font-weight: 600;
  white-space: nowrap;

  border-bottom: 1px solid var(--border);
}

.decision-row .flat-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--border-light);
  white-space: nowrap;
  text-align: center;

  background: #ffffff;
}

.decision-row .flat-table tr:hover td {
  background: #f8faff;
}

.decision-row .flat-table .code-cell {
  font-weight: 700;
  color: var(--primary);
}

.decision-row .flat-table .bal-pos {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 42px;
  padding: 4px 10px;
  border-radius: 999px;
  color: var(--success);
  background: var(--success-bg);
  font-weight: 700;
}

.decision-row .flat-table .bal-zero {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 42px;
  padding: 4px 10px;
  border-radius: 999px;
  color: var(--danger);
  background: var(--danger-bg);
  font-weight: 700;
}

.decision-row .flat-table .totals-row td {
  font-weight: 700;
  background: #f8fafc;
  border-top: 2px solid var(--border);
  color: var(--text);
}

.decision-row .img-cell {
  text-align: center;
  vertical-align: middle;
  width: 72px;
  min-width: 72px;
  cursor: pointer;
  background: #ffffff;
}

.decision-row .img-placeholder {
  width: 250px;
  height: 250px;
  min-width: 250px;
  min-height: 250px;

  border: 1px dashed var(--border);
  border-radius: 8px;

  display: flex;
  align-items: center;
  justify-content: center;

  background: #f8fafc;
  color: var(--text-secondary);
  font-size: 16px;

  cursor: pointer;
  margin: auto;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.decision-row .img-placeholder:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.decision-row .item-img {
  width: 250px;
  height: 250px;
  min-width: 250px;
  min-height: 250px;

  object-fit: contain;
  border-radius: 8px;
  border: 1px solid var(--border);

  display: block;
  margin: auto;
  background: #ffffff;
}

.decision-row .movement-empty-state {
  background: #f8fafc;
  border: 1px dashed var(--border);
  border-radius: 10px;
  padding: 18px;
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.decision-row .note-row {
  position: relative;
  display: flex;
  align-items: center;

  min-height: 44px;
  padding-inline-start: 44px;
  padding-inline-end: 14px;
  padding-block: 8px;

  border: 1px solid var(--border);
  border-radius: 10px;

  font-size: 13px;
  color: var(--text);

  width: 100%;
  box-sizing: border-box;

  margin-top: 12px;
}

.decision-row .color-dot {
  position: absolute;
  inset-inline-start: 12px;
  top: 50%;
  transform: translateY(-50%);

  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid var(--border);

  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}

.decision-row .color-dot:hover {
  border-color: var(--primary);
}

.decision-row .note-text {
  flex: 1;
  outline: none;
  min-height: 20px;
  line-height: 1.4;
  text-align: center;
}

.decision-row textarea.note-text {
  min-width: 0;
  font: inherit;
  color: inherit;
  border: none;
  background: transparent;
  field-sizing: content;
  resize: vertical;
}

.decision-row .note-text::placeholder {
  color: var(--text-secondary);
}

/* ===================================================
   Legacy styling — PRESERVED for the hidden PDF export
   DOM only. Do not remove: exportPdf()/html2canvas rely
   on this subtree rendering exactly as before.
   =================================================== */

.pdf-report-hidden {
  position: fixed;
  top: 0;
  left: -10000px;
  background: #ffffff;
  width: max-content;
}

.pdf-report-hidden .item-table-wrap {
  margin-bottom: 16px;
  overflow-x: auto;
}

.pdf-report-hidden .flat-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
  direction: rtl;
}

.pdf-report-hidden .flat-table th {
  background: var(--ledger);
  color: var(--surface);
  padding: 8px 12px;
  text-align: center;
  font-weight: 600;
  white-space: nowrap;
}

.pdf-report-hidden .flat-table td {
  padding: 7px 12px;
  border-bottom: 1px solid #e5e7eb;
  white-space: nowrap;
  text-align: center;
}

.pdf-report-hidden .flat-table tr:hover td {
  background: var(--paper);
}

.pdf-report-hidden .flat-table .code-cell {
  font-weight: 700;
  color: var(--ledger);
}

.pdf-report-hidden .flat-table .bal-pos {
  color: var(--ok);
  font-weight: 700;
}

.pdf-report-hidden .flat-table .bal-zero {
  color: var(--danger);
  font-weight: 700;
}

.pdf-report-hidden .flat-table .totals-row td {
  font-weight: 700;
  background: var(--paper);
  border-top: 2px solid var(--brass);
  color: var(--ledger);
}

.pdf-report-hidden .img-cell {
  text-align: center;
  vertical-align: middle;
  width: 100px;
  min-width: 100px;
}

.pdf-report-hidden .img-placeholder {
  width: 250px;
  height: 250px;
  border: 2px dashed #d1d5db;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9ca3af;
  font-size: 1.6rem;
  margin: auto;
}

.pdf-report-hidden .item-img {
  width: 250px;
  height: 250px;
  object-fit: contain;
  border-radius: 8px;
  display: block;
  margin: auto;
  border: 1.5px solid #e5e7eb;
}

.pdf-report-hidden .note-row {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 14px 8px 44px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  font-size: 0.85rem;
  color: var(--ink);
  width: 100%;
  box-sizing: border-box;
}

.pdf-report-hidden .color-dot {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid #d1d5db;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}

.pdf-report-hidden .note-text {
  flex: 1;
  min-height: 20px;
  line-height: 1.4;
  text-align: center;
}

.report-info-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 8px;
  font-size: 14px;
  text-align: center;
}

.report-info-table th {
  color: var(--ledger-dark);
  background: #eaf0fa;
  padding: 8px 12px;
}

.report-info-table td {
  border-bottom: 1px solid var(--line);
  padding: 10px 12px;
}

.report-info-table .report-decision {
  width: 35%;
  font-weight: 600;
  color: var(--ledger-dark);
}

.pdf-report-hidden .note-text {
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* Responsive */

@media (max-width: 768px) {
  .page-container {
    padding: 20px 12px 40px;
  }

  .section-header {
    padding: 18px;
  }

  .section-title {
    font-size: 18px;
  }

  .movement-card-body {
    padding: 18px;
  }

  .company-tabs {
    width: 100%;
    overflow-x: auto;
    flex-wrap: nowrap;
    padding-bottom: 4px;
  }

  .company-tab {
    flex-shrink: 0;
  }

  .requests-table-wrapper,
  .decision-row .item-table-wrap {
    overflow-x: auto;
  }
}
</style>