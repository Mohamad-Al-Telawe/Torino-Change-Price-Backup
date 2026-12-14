const express = require('express');
const Request = require('../models/Request');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(verifyToken);
router.use(requireRole('approver'));

// GET /api/v1/approvals — الطلبات بانتظار المراجعة
router.get('/', async (req, res) => {
  try {
    const requests = await Request.find({ status: 'Under Review' })
      .populate('requester', 'name number company branch')
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    if (!requests.length) return res.json([]);

    // Fetch the price history once for the pending materials, across all branches.
    const history = await Request.find({
      status: { $in: ['Approved', 'Approved with Modification'] },
      stage: { $ne: 'Cancelled' },
      company: { $in: [...new Set(requests.map(r => r.company))] },
      material: { $in: [...new Set(requests.map(r => r.material))] },
      createdAt: { $lte: requests[requests.length - 1].createdAt }
    })
      .select('company material createdAt current_price approved_price')
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    // Walk both lists in creation order so each row sees only earlier requests.
    const key = r => JSON.stringify([r.company, r.material]);
    const latest = new Map();
    let i = 0;
    for (const request of requests) {
      while (i < history.length) {
        const previous = history[i];
        const diff = previous.createdAt - request.createdAt;
        if (diff > 0 || (diff === 0 && String(previous._id) >= String(request._id))) break;
        latest.set(key(previous), {
          _id: previous._id,
          createdAt: previous.createdAt,
          current_price: previous.current_price,
          approved_price: previous.approved_price
        });
        i++;
      }
      request.lastChange = latest.get(key(request)) ?? null;
    }
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pending approvals' });
  }
});

// PATCH /api/v1/approvals/:id — قرار الموافقة / التعديل / الرفض
router.patch('/:id', async (req, res) => {
  const { decision, approved_price, notes } = req.body;

  if (!['approve', 'modify', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be "approve", "modify" or "reject"' });
  }

  try {
    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (request.status !== 'Under Review') {
      return res.status(409).json({ error: 'This request has already been decided' });
    }

    if (decision === 'approve') {
      request.status = 'Approved';
      request.approved_price = request.requested_price;
      request.stage = 'Pending Execution';
    } else if (decision === 'modify') {
      if (approved_price === undefined) {
        return res.status(400).json({ error: 'approved_price is required for a modified approval' });
      }
      request.status = 'Approved with Modification';
      request.approved_price = approved_price;
      request.stage = 'Pending Execution';
    } else {
      request.status = 'Rejected';
      request.stage = 'Reviewed';
    }

    if (notes) request.notes = notes;

    await request.save();
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update request' });
  }
});

module.exports = router;