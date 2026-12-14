/**
 * branchAnalyzers.js
 * دوال التحليل — تُطبَّق على صفوف فرع واحد
 */

// ── توحيد كتابة الألف ────────────────────────────────────────────────────────
// بيانات المصدر غير متسقة أحياناً في كتابة الهمزة (مثال: "ادخال" بدل "إدخال")
// هذه الدالة توحّد كل أشكال الألف (إ / أ / آ) إلى ألف عادية (ا) قبل المقارنة.

function normalizeAlef(str) {
  return (str ?? '').replace(/[إأآ]/g, 'ا');
}

function typeEquals(billType, constant) {
  return normalizeAlef(billType) === normalizeAlef(constant);
}

function typeIn(billType, list) {
  return list.some(t => typeEquals(billType, t));
}

// ══════════════════════════════════════════════════════════════════════════
// مصفوفات أسماء الفواتير — عدّل/أضف هنا فقط، بدون لمس أي دالة تحت
// ══════════════════════════════════════════════════════════════════════════

/** فواتير تُحتسب ككمية إدخال حقيقية — تدخل في عمود "كمية الإدخال" وتاريخ "أول إدخال" */
const REAL_INPUT_TYPES = [
  'فاتورة الإدخال',
  'فاتورة بضاعة أول المدة',
  'ادخال مواد متجر الكتروني',
  'ادخال مواد الى مستودع أحذية و شنط',
  'فاتورة مشتريات داخل دولة الامارات',
  'فاتورة مشتريات خارج دولة الامارات',
  'ادخال الى الإدارة',
  'ادخال مواد الى مستودع الشنط',
  // عمان
  'ادخال مواد',
  'فاتورة مشتريات عمان',
  'ادخال مواد الى ادارة عمان',
  'فاتورة ادخال بضاعة تالفة',
  'ادخال مواد الى متجر الكتروني',
  'ادخال مواد الى مستودع',
  // السعودية
  'فاتورة مشتريات',
  'فاتورة مشتريات خدمات',
  'ادخال مواد الى المستودع',
  'ادخال مواد الى انستجرام',
  'فاتورة إدخال الى الأندلس مول',
  'فاتورة إدخال الى الجوري مول',
  'فاتورة إدخال الى الرياض',
  'فاتورة إدخال الى النور مول',
  'فاتورة إدخال الى الياسمين مول',
  'فاتورة إدخال الى تبوك',
  'فاتورة إدخال الى ذا فيلج',
  'فاتورة إدخال الى مكه مول',
  'فاتورة إدخال الى يو ووك',
  // البحرين
  'فاتورة مشتريات البحرين',
  'ادخال مواد الى ادارة الكويت',
  'ادخال مواد الى البُديّع',
  'ادخال مواد الى التنين 1',
  'ادخال مواد الى التنين 3',
  'ادخال مواد الى الجهراء',
  'ادخال مواد الى الرفاع',
  'ادخال مواد الى جد علي',
  'ادخال مواد الى ذا جيت مول',
  'ادخال مواد الى رملي مول',
  'ادخال مواد الى متجر الكتروني البحرين',
  'فاتورة بضاعة أول المدة الكويت',
  'فاتورة مشتريات الكويت',
  // تنزانيا
  'فاتورة مشتريات',
  'فاتورة بضاعة أول المدة',
  'ادخال الى الإدارة',
  'فاتورة ادخال اورا مول',
  'فاتورة ادخال دار فيلج مول',
  'فاتورة ادخال قرية بالم',
  'فاتورة ادخال كوندوتشي مول',
  'فاتورة ادخال مليماني سيتي مول',
  'فاتورة ادخال مناقلة',
  'فاتورة إدخال مستودع',
];

/** فواتير المبيعات — تدخل في عمود المبيعات وحساب الأسعار */
const SALE_TYPES = [
  'فاتورة مبيعات سعر المبيع',
  'فاتورة مبيعات سعر التوزيع',
  'فاتورة مبيعات سعر نصف الجمله',
  'فاتورة مبيعات سعر الجمله',
  'مبيعات متجر الكتروني',
  'فاتورة مبيعات انستغرام',
  // عمان
  'فاتورة مبيعات سعر نصف الجملة',
  'فاتورة مبيعات سعر الجملة',
  'فاتورة مبيعات انستغرام عمان',
  'فاتورة مبيعات متجر إلكتروني',
  // السعودية
  'فاتورة مبيعات الأندلس مول',
  'فاتورة مبيعات الجوري مول',
  'فاتورة مبيعات الرياض',
  'فاتورة مبيعات النور مول',
  'فاتورة مبيعات الياسمين مول',
  'فاتورة مبيعات انستغرام',
  'فاتورة مبيعات تبوك',
  'فاتورة مبيعات ذا فيلج',
  'فاتورة مبيعات مكه مول',
  'فاتورة مبيعات يو ووك',
  // البحرين
  'فاتورة مبيعات البُديّع',
  'فاتورة مبيعات التنين 1',
  'فاتورة مبيعات التنين 3',
  'فاتورة مبيعات الجهراء',
  'فاتورة مبيعات الرفاع',
  'فاتورة مبيعات انستغرام البحرين',
  'فاتورة مبيعات جد علي',
  'فاتورة مبيعات ذا جيت مول',
  'فاتورة مبيعات رملي مول',
  // تنزانيا
  'فاتورة المبيعات اورا مول',
  'فاتورة المبيعات قرية بالم',
  'فاتورة مبيعات دار فيلج مول',
  'فاتورة مبيعات كوندوتشي مول',
  'فاتورة مبيعات مليماني سيتي مول',
];

/** فواتير مرتجع المبيعات — تظهر في الملاحظة "مرتجع N" فقط، ليست إدخال حقيقي ولا مبيعات
 *  ⚠️ مؤكّد عندي فقط النوع الأول (ظاهر في بياناتك). إذا عندك مرتجع بأسعار توزيع/نصف
 *  جملة/جملة أضف أسماءها هنا بالضبط كما تظهر في بياناتك. */
const SALE_RETURN_TYPES = [
  'فاتورة مرتجع مبيعات سعر المبيع',
  'فاتورة مرتجع مبيعات سعر التوزيع',
  'فاتورة مرتجع مبيعات سعر نصف الجمله',
  'فاتورة مرتجع مبيعات سعر الجمله',
  'مرتجع مبيعات انستغرام',
  'مرتجع مبيعات متجر الكتروني',
  // عمان
  'مرتجع مبيعات انستغرام',
  'فاتورة مرتجع مبيعات سعر نصف الجملة',
  // السعودية
  'فاتورة مرتجع مبيعات الأندلس مول',
  'فاتورة مرتجع مبيعات الباسمين مول',
  'فاتورة مرتجع مبيعات الجوري مول',
  'فاتورة مرتجع مبيعات الرياض',
  'فاتورة مرتجع مبيعات النور مول',
  'فاتورة مرتجع مبيعات تبوك',
  'فاتورة مرتجع مبيعات ذا فيلج',
  'فاتورة مرتجع مبيعات مكه مول',
  'فاتورة مرتجع مبيعات يو ووك',
  // البحرين
  'مرتجع مبيعات البُديّع',
  'مرتجع مبيعات التنين 1',
  'مرتجع مبيعات التنين 3',
  'مرتجع مبيعات الجهراء',
  'مرتجع مبيعات الرفاع',
  'مرتجع مبيعات انستغرام',
  'مرتجع مبيعات جد علي',
  'مرتجع مبيعات ذا جيت مول',
  'مرتجع مبيعات رملي مول',
  // تنزانيا
  'فاتورة مرتجع مبيعات اورا مول',
  'فاتورة مرتجع مبيعات دار فيلج مول',
  'فاتورة مرتجع مبيعات قرية بالم',
  'فاتورة مرتجع مبيعات كوندوتشي مول',
  'فاتورة مرتجع مبيعات مليماني سيتي مول',
];

/** فاتورة بضاعة تالفة — تظهر في الملاحظة "إتلاف N" */
const DAMAGED_TYPES = ['فاتورة بضاعة تالفة', 'فاتورة بضاعة تالفة الكويت'];

/** بيان يستثني فاتورة إدخال من "كمية الإدخال" حتى لو نوعها ضمن REAL_INPUT_TYPES */
const DAMAGED_DESC = 'بضاعة تالفة غير قابلة للإصلاح';

/** فاتورة الإخراج العادية — تظهر في الملاحظة "تخريج N" (ما عدا حالة IGNORED_COMBOS أدناه) */
const TRANSFER_TYPES = ['فاتورة الإخراج',
  'فاتورة تحويل الى المستودع',
  'فاتورة تحويل الى الفروع',
  'فاتورة مبيعات مستودع أحذية',
  'فاتورة مبيعات مستودع الشنط',
  'اخراج مواد من مستودع أحذية',
  'اخراج مواد من مستودع الشنط',
  'فاتورة مرتجع مشتريات',
  // عمان
  'إخراج مواد',
  'فاتورة تحويل من ادارة عمان',
  'فاتورة مرتجع مشتريات عمان',
  'اخراج مواد من المتجر الالكتروني',
  'اخراج مواد من مستودع',
  // السعودية
  'فاتورة مرتجع مشتريات',
  'اخراج مواد من المستودع',
  'فاتورة إخراج من الأندلس مول',
  'فاتورة إخراج من الجوري مول',
  'فاتورة إخراج من الرياض',
  'فاتورة إخراج من النور مول',
  'فاتورة إخراج من الياسمين مول',
  'فاتورة إخراج من تبوك',
  'فاتورة إخراج من ذا فيلج',
  'فاتورة إخراج من مكه مول',
  'فاتورة إخراج من يو ووك',
  // البحرين
  'فاتورة مرتجع مشتريات البحرين',
  'اخراج مواد من البُديّع',
  'اخراج مواد من التنين 1',
  'اخراج مواد من التنين 3',
  'اخراج مواد من الجهراء',
  'اخراج مواد من الرفاع',
  'اخراج مواد من جد علي',
  'اخراج مواد من ذا جيت مول',
  'اخراج مواد من رملي مول',
  'فاتورة تحويل من ادارة البحرين',
  'فاتورة تحويل من ادارة الكويت',
  'فاتورة مرتجع مشتريات الكويت',
  // تنزانيا
  'فاتورة مرتجع مشتريات',
  'فاتورة إخراج مستودع',
  'فاتورة إخراج اورا مول',
  'فاتورة إخراج دار فيلج مول',
  'فاتورة إخراج قرية بالم',
  'فاتورة إخراج كوندوتشي مول',
  'فاتورة إخراج مليماني سيتي مول',
  'فاتورة تحويل من الامارات',
];

/** فواتير تُتجاهل كلياً — تحتاج تطابق النوع والبيان معاً */
const IGNORED_COMBOS = [
  { billType: 'فاتورة الإخراج', billDescription: 'خربان تم الارسال الى المستودع' },
];

/** فواتير تُعامَل تماماً مثل تسوية موجبة (تُقرأ من inputQuantity) */
const ADJUSTMENT_POSITIVE_TYPES = [
  'فاتورة تسوية موجبة',
  'فاتورة إدخال مواد مستودعية',
  // البحرين
  'فاتورة ادخال مواد مستودعية الكويت',
  'فاتورة تسوية موجبة الكويت',
  // تنزانيا
  'فاتورة ادخال مواد مستودعية',
];

/** فواتير تُعامَل تماماً مثل تسوية سالبة (تُقرأ من outputQuantity) */
const ADJUSTMENT_NEGATIVE_TYPES = [
  'فاتورة تسوية سالبة',
  'فاتورة إخراج مواد مستودعية',
  // البحرين
  'فاتورة إخراج مواد مستودعية الكويت',
  'فاتورة تسوية سالبة الكويت',
  // تنزانيا
];

/** فواتير تُتجاهل كلياً بمجرد تطابق النوع — بلا حاجة لتطابق البيان */
const FULLY_IGNORED_TYPES = [
  'مناقلة',
  // عمان
  'مناقلة أحذية',
  // السعودية
  // البحرين
  'مناقلة الكويت',
  // تنزانيا
  'مناقلة',
];

// ── دوال التصنيف ─────────────────────────────────────────────────────────────

/** صف يُتجاهل كلياً */
function isIgnored(row) {
  return (
    typeIn(row.billType, FULLY_IGNORED_TYPES) ||
    IGNORED_COMBOS.some(c =>
      typeEquals(row.billType, c.billType) && row.billDescription === c.billDescription
    )
  );
}

function isInput(row) {
  return row.inputQuantity > 0 && typeIn(row.billType, REAL_INPUT_TYPES);
}

function isSale(row) {
  return typeIn(row.billType, SALE_TYPES) && row.outputQuantity > 0;
}

/** إدخال حقيقي — النوع ضمن REAL_INPUT_TYPES، ويستثني بيان البضاعة التالفة */
function isRealInput(row) {
  return (
    row.inputQuantity > 0 &&
    typeIn(row.billType, REAL_INPUT_TYPES) &&
    row.billDescription !== DAMAGED_DESC
  );
}

// ── دالة مساعدة — تحليل التاريخ لأي صيغة شائعة ──────────────────────────────
// المشكلة: بيانات المصدر قد تصل بأكثر من صيغة تاريخ (لا صيغة ثابتة)، مثال:
//   "2026-01-07"  (سنة-شهر-يوم، فاصل شرطة)
//   "7/1/2026"    (يوم-شهر-سنة، فاصل شرطة مائلة)
// مقارنة هذه النصوص مباشرة بـ < أو > تُعطي ترتيباً أبجدياً خاطئاً كلما اختلف
// طول الأجزاء أو ترتيبها. هذه الدالة تحوّل أي صيغة منهما إلى timestamp رقمي
// صالح للمقارنة الزمنية الصحيحة — تُستخدم فقط داخلياً للمقارنة؛ النص الأصلي
// (billDate) يبقى كما هو دائماً لغرض العرض في الجدول/PDF/Excel.
//
// آلية الاكتشاف: تُقسَّم القيمة على أي فاصل من - أو / أو . ثم:
//   • إن كان الجزء الأول 4 أرقام  → سنة-شهر-يوم (ISO)
//   • غير ذلك                     → يوم-شهر-سنة (الصيغة المعتمدة في بياناتنا)
// إن أردتم لاحقاً دعم صيغة شهر-يوم-سنة (الشائعة في أمريكا) بدل يوم-شهر-سنة،
// عدّلوا فقط قسم else أدناه.

function parseFlexibleDate(raw) {
  if (!raw) return null;

  const parts = String(raw).trim().split(/[-/.]/).map(p => p.trim());
  if (parts.length !== 3) return null;

  const [p1, p2, p3] = parts;
  let year, month, day;

  if (p1.length === 4) {
    // سنة-شهر-يوم (ISO): 2026-01-07
    year = Number(p1);
    month = Number(p2);
    day = Number(p3);
  } else {
    // يوم-شهر-سنة: 7/1/2026  أو  13/8/2026
    day = Number(p1);
    month = Number(p2);
    year = Number(p3.length === 2 ? '20' + p3 : p3);
  }

  if (
    !Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) ||
    month < 1 || month > 12 || day < 1 || day > 31
  ) {
    return null;
  }

  const ts = Date.UTC(year, month - 1, day);
  return Number.isNaN(ts) ? null : ts;
}

// ── دالة التحليل 1 — أول إدخال ───────────────────────────────────────────────

function getFirstInput(branchRows) {
  const inputRows = branchRows.filter(isInput);
  if (!inputRows.length) return null;

  const earliestRow = inputRows.reduce((earliest, row) => {
    const earliestTs = parseFlexibleDate(earliest.billDate);
    const rowTs = parseFlexibleDate(row.billDate);

    // إن تعذّر تحليل تاريخ الصف الحالي، نتجاهله ونُبقي على الأقدم المعروف حتى الآن
    if (rowTs === null) return earliest;
    if (earliestTs === null || rowTs < earliestTs) return row;
    return earliest;
  });

  return earliestRow.billDate; // نُعيد النص الأصلي كما ورد، للعرض فقط
}

// ── دالة التحليل 2 — الرصيد الحالي ──────────────────────────────────────────

function getCurrentBalance(branchRows) {
  // const lastPerVariant = new Map();
  // for (const row of branchRows) {
  //   lastPerVariant.set(row.color + '|' + row.size, row);
  // }

  // let total = 0;
  // for (const row of lastPerVariant.values()) {
  //   total += (row.balance ?? 0);
  // }
  let total = 0;
  for (const row of branchRows) {
    total += (row.inputQuantity ?? 0) - (row.outputQuantity ?? 0);
  }
  return total;
}

// ── دالة الضريبة ─────────────────────────────────────────────────────────────

function addTax(price, taxRate) {
  const result = (price * taxRate).toFixed(1);
  return result.endsWith(".0") ? result.slice(0, -2) : result;
}

// return Math.round(price * taxRate);

// ── دالة التحليل 3 — المبيعات ────────────────────────────────────────────────

function getSalesAnalysis(branchRows, taxRate = 1.05) {
  const saleRows = branchRows.filter(isSale);

  const priceMap = new Map();

  for (const row of saleRows) {
    const price = row.outputPrice;
    const qty = row.outputQuantity;
    const date = row.billDate;
    const dateTs = parseFlexibleDate(date);

    if (!priceMap.has(price)) {
      priceMap.set(price, { numSales: 0, dateLastSale: date, dateLastSaleTs: dateTs });
    }

    const entry = priceMap.get(price);
    entry.numSales += qty;

    // نفس مبدأ getFirstInput: المقارنة عبر timestamp، والتخزين كنص أصلي للعرض
    if (dateTs !== null && (entry.dateLastSaleTs === null || dateTs > entry.dateLastSaleTs)) {
      entry.dateLastSale = date;
      entry.dateLastSaleTs = dateTs;
    }
  }

  const sales = [...priceMap.entries()].map(([price, data]) => ({
    price,
    priceWithTax: addTax(price, taxRate),
    numSales: data.numSales,
    dateLastSale: data.dateLastSale,
  }));

  const totalSales = sales.reduce((sum, s) => sum + s.numSales, 0);

  return { totalSales, sales };
}

// ── دالة التحليل 4 — الملاحظات ───────────────────────────────────────────────

function getBranchNotes(branchRows) {
  let returns = 0;
  let damaged = 0;
  let transfer = 0;
  let adjustmentPositive = 0;
  let adjustmentNegative = 0;

  for (const row of branchRows) {
    if (isIgnored(row)) {
      console.log('IGNORED:', row.billType, row.billDescription);
      continue;
    }

    if (typeIn(row.billType, SALE_RETURN_TYPES) && row.inputQuantity > 0) {
      console.log('RETURN +', row.inputQuantity, row.billType);
      returns += row.inputQuantity;
    } else if (typeIn(row.billType, DAMAGED_TYPES) && row.outputQuantity > 0) {
      console.log('DAMAGED +', row.outputQuantity, row.billType);
      damaged += row.outputQuantity;
    } else if (typeIn(row.billType, TRANSFER_TYPES) && row.outputQuantity > 0) {
      console.log('TRANSFER +', row.outputQuantity, row.billType);
      transfer += row.outputQuantity;
    } else if (typeIn(row.billType, ADJUSTMENT_POSITIVE_TYPES) && row.inputQuantity > 0) {
      console.log('ADJUSTMENT + (positive/warehouse-in) +', row.inputQuantity, row.billType);
      adjustmentPositive += row.inputQuantity;
    } else if (typeIn(row.billType, ADJUSTMENT_NEGATIVE_TYPES) && row.outputQuantity > 0) {
      console.log('ADJUSTMENT - (negative/warehouse-out) +', row.outputQuantity, row.billType);
      adjustmentNegative += row.outputQuantity;
    }
  }

  const adjustmentNet = adjustmentPositive - adjustmentNegative;

  console.log(
    'NOTES RESULT → returns:', returns,
    '| damaged:', damaged,
    '| transfer:', transfer,
    '| adjustmentNet:', adjustmentNet
  );

  const parts = [];
  if (returns > 0) parts.push(`مرتجع ${returns}`);
  if (damaged > 0) parts.push(`إتلاف ${damaged}`);
  if (transfer > 0) parts.push(`تخريج ${transfer}`);
  if (adjustmentNet > 0) parts.push(`تسوية +${adjustmentNet}`);
  else if (adjustmentNet < 0) parts.push(`تسوية ${adjustmentNet}`);

  return parts.length ? `(${parts.join(' + ')})` : '';
}

export { getFirstInput, getCurrentBalance, getSalesAnalysis, getBranchNotes, isRealInput };