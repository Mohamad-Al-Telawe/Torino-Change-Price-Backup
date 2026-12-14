const express = require('express');
const Request = require('../models/Request');
const User = require('../models/User');
const { notifyPriceChanges } = require('../services/telegram');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(verifyToken);
router.use(requireRole('price_editor'));

// GET /api/v1/price-edits — طلبات بانتظار تنفيذ التعديل
router.get('/', async (req, res) => {
  try {
    const requests = await Request.find({ stage: 'Pending Execution' })
      .populate('requester', 'name number company branch')
      .sort({ createdAt: 1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pending price edits' });
  }
});

// Only the caller that changes the stage may send a notification.
function finishEdit(id, company, branches) {
  return Request.findOneAndUpdate(
    { _id: id, company, stage: 'Pending Execution' },
    { $set: { stage: 'Completed', branches_not_updated: branches, branches_updated: [] } },
    { returnDocument: 'after' }
  ).lean();
}

router.post('/complete-all', async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id))) {
    return res.status(400).json({ error: 'قائمة الطلبات غير صالحة.' });
  }
  try {
    const pending = await Request.find({ _id: { $in: ids }, stage: 'Pending Execution' })
      .select('company').sort({ createdAt: 1, _id: 1 }).lean();
    const groups = new Map();
    for (const row of pending) {
      if (!groups.has(row.company)) groups.set(row.company, []);
      groups.get(row.company).push(row._id);
    }

    const completedIds = [];
    const notificationFailures = [];
    await Promise.all([...groups].map(async ([company, group]) => {
      const branches = await User.distinct('branch', { company }).catch(() => null);
      if (!branches) return;
      const codes = [];
      for (let i = 0; i < group.length; i += 20) {
        const results = await Promise.allSettled(
          group.slice(i, i + 20).map(id => finishEdit(id, company, branches))
        );
        for (const result of results) {
          if (result.status !== 'fulfilled' || !result.value) continue;
          completedIds.push(result.value._id);
          codes.push(result.value.material);
        }
      }
      if (!await notifyPriceChanges(company, codes)) notificationFailures.push(company);
    }));
    res.json({ completedIds, notificationFailures });
  } catch {
    res.status(500).json({ error: 'تعذّر إتمام التعديلات. حدّث الصفحة للتحقق.' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const item = await Request.findById(req.params.id).select('company stage').lean();
    if (!item) return res.status(404).json({ error: 'Request not found' });
    if (item.stage !== 'Pending Execution') return res.status(409).json({ error: 'الطلب غير معلّق للتنفيذ.' });
    const branches = await User.distinct('branch', { company: item.company });
    const saved = await finishEdit(item._id, item.company, branches);
    if (!saved) return res.status(409).json({ error: 'لم يعد الطلب بانتظار التعديل.' });
    const notified = await notifyPriceChanges(saved.company, [saved.material]);
    res.json({ ...saved, notified });
  } catch {
    res.status(500).json({ error: 'Failed to update request' });
  }
});

// GET /api/v1/price-edits/materials-status — مواد تم تعديل سعرها وبانتظار تأكيد بعض الأفرع
router.get('/materials-status', async (req, res) => {
  try {
    const items = await Request.find({
      stage: 'Completed',
      branches_not_updated: { $ne: [] }
    }).sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch materials status' });
  }
});

router.get('/reversals', async (req, res) => {
  try {
    const items = await Request.find({
      stage: 'Cancelled',
      branches_pending_reversal: { $exists: true }
    }).sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch {
    res.status(500).json({ error: 'تعذّر تحميل متابعة التراجع' });
  }
});

router.patch('/:id/cancel', async (req, res) => {
  try {
    const item = await Request.findById(req.params.id).lean();
    if (!item) return res.status(404).json({ error: 'الطلب غير موجود' });
    if (item.stage !== 'Completed' || !item.branches_not_updated?.length) {
      return res.status(409).json({ error: 'لم يعد هذا الطلب ضمن التعديلات المعلّقة لدى الأفرع.' });
    }

    const newer = await Request.exists({
      company: item.company,
      status: { $in: ['Approved', 'Approved with Modification'] },
      stage: { $ne: 'Cancelled' },
      createdAt: { $gt: item.createdAt },
      $expr: {
        $eq: [
          { $toUpper: { $trim: { input: '$material' } } },
          { $literal: item.material.trim().toUpperCase() }
        ]
      }
    });
    if (newer) {
      return res.status(409).json({ error: 'لا يمكن إلغاء التعديل لوجود طلب مقبول أحدث للمادة نفسها في هذه الشركة.' });
    }

    // Match the branch snapshot so a concurrent confirmation cannot be lost.
    const cancelled = await Request.findOneAndUpdate(
      { _id: item._id, stage: 'Completed', branches_not_updated: item.branches_not_updated },
      { $set: { stage: 'Cancelled', branches_pending_reversal: item.branches_updated, branches_not_updated: [] } },
      { returnDocument: 'after' }
    );
    if (!cancelled) return res.status(409).json({ error: 'تغيّرت حالة الأفرع. راجع القائمة المحدّثة قبل الإلغاء.' });
    res.json(cancelled);
  } catch {
    res.status(500).json({ error: 'تعذّر إلغاء التعديل' });
  }
});

router.patch('/:id/reversal', async (req, res) => {
  const branch = req.body?.branch;
  const closeEmpty = req.body?.finish === true;
  if (closeEmpty ? branch !== undefined : typeof branch !== 'string' || !branch.trim()) {
    return res.status(400).json({ error: 'حدّد الفرع المطلوب تأكيد تراجعه.' });
  }
  try {
    const item = await Request.findOne({
      _id: req.params.id, stage: 'Cancelled', branches_pending_reversal: { $exists: true }
    }).lean();
    const pending = item?.branches_pending_reversal;
    if (!pending || (closeEmpty ? pending.length || item.branches_updated.length : !pending.includes(branch))) {
      return res.status(409).json({ error: 'لم تعد هذه المتابعة معلّقة. راجع القائمة المحدّثة.' });
    }
    const remaining = pending.filter(name => name !== branch);
    const updated = await Request.findOneAndUpdate(
      { _id: item._id, stage: 'Cancelled', branches_pending_reversal: pending },
      remaining.length
        ? { $set: { branches_pending_reversal: remaining } }
        : { $unset: { branches_pending_reversal: 1 } },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(409).json({ error: 'تغيّرت قائمة المتابعة. راجعها وحاول مجددًا.' });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'تعذّر تحديث متابعة التراجع' });
  }
});

module.exports = router;