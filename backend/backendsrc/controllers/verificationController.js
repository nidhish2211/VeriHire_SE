const { Types } = require('mongoose');
const Verification = require('../models/Verification');
const inference = require('../services/inference');

const fields = 'title company verdict model_band fake_probability words flags modelVersion createdAt';

async function create(req, res) {
  const { text, title, company } = req.body || {};
  if (typeof text !== 'string' || !text.replace(/<[^>]+>/g, ' ').trim() || text.length > 20_000 ||
      /^(?:https?:\/\/|www\.)\S+$/i.test(text.trim())) {
    return res.status(400).json({ message: 'Paste the posting text, up to 20,000 characters.' });
  }
  if ([title, company].some(value => value !== undefined &&
      (typeof value !== 'string' || value.length > 160))) {
    return res.status(400).json({ message: 'Title and company must each be at most 160 characters.' });
  }
  const posting = [title?.trim(), company?.trim(), text.trim()].filter(Boolean).join('\n');
  const result = await inference.analyze(posting);
  const saved = await Verification.create({ owner: req.userId, title, company, ...result });
  const { owner, __v, updatedAt, ...verification } = saved.toObject();
  res.status(201).json({ verification });
}

async function list(req, res) {
  const limit = req.query.limit === undefined ? 25 : Number(req.query.limit);
  const before = req.query.before;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (before !== undefined && (typeof before !== 'string' || !/^[a-f0-9]{24}$/i.test(before)))) {
    return res.status(400).json({ message: 'Invalid history pagination.' });
  }
  const where = { owner: req.userId };
  if (before) {
    const anchor = await Verification.findOne({ owner: req.userId, _id: before }).select('createdAt').lean();
    if (!anchor) return res.status(404).json({ message: 'Verification not found.' });
    where.$or = [{ createdAt: { $lt: anchor.createdAt } }, { createdAt: anchor.createdAt, _id: { $lt: before } }];
  }
  const items = await Verification.find(where).select(fields)
    .sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
  const more = items.length > limit;
  if (more) items.pop();
  res.json({ items, nextCursor: more ? items.at(-1)._id : null });
}

async function detail(req, res) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(404).json({ message: 'Verification not found.' });
  }
  const verification = await Verification.findOne({ _id: req.params.id, owner: req.userId }).select(fields).lean();
  if (!verification) return res.status(404).json({ message: 'Verification not found.' });
  res.json({ verification });
}

async function summary(req, res) {
  const owner = new Types.ObjectId(req.userId);
  const [data] = await Verification.aggregate([
    { $match: { owner } },
    { $facet: {
      counts: [{ $group: { _id: '$verdict', count: { $sum: 1 } } }],
      recent: [{ $sort: { createdAt: -1, _id: -1 } }, { $limit: 5 },
        { $project: { owner: 0, __v: 0, updatedAt: 0 } }],
      actionItems: [{ $match: { verdict: { $in: ['LIKELY FAKE', 'SUSPICIOUS'] } } },
        { $sort: { createdAt: -1, _id: -1 } }, { $limit: 10 },
        { $project: { owner: 0, __v: 0, updatedAt: 0 } }],
      activity: [{ $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        checks: { $sum: 1 },
      } }, { $sort: { _id: 1 } }],
      signals: [{ $unwind: '$flags' },
        { $group: { _id: '$flags.rule', name: { $first: '$flags.label' }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } }],
    } },
  ]);
  res.json(data);
}

module.exports = { create, list, detail, summary };
