import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config';
import { Chunk, Conversation, Message, Paper, Workspace } from '../models';
import { HttpError, h, isId, ok, uid } from '../utils';
import { ingestPaper } from '../services/ingest';

const r = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadMb * 1024 * 1024 } });

r.get('/', h(async (req, res) => ok(res, await Workspace.find({ ownerId: uid(req) }).sort('-updatedAt'))));

r.post('/', h(async (req, res) => {
  const b = z.object({ name: z.string().min(1).max(120), description: z.string().max(500).optional() }).parse(req.body);
  ok(res, await Workspace.create({ ...b, ownerId: uid(req) }), 201);
}));

async function owned(req: any, id: string) {
  if (!isId(id)) throw new HttpError(404, 'Workspace not found');
  const ws = await Workspace.findOne({ _id: id, ownerId: uid(req) });
  if (!ws) throw new HttpError(404, 'Workspace not found');
  return ws;
}

r.get('/:id', h(async (req, res) => ok(res, await owned(req, req.params.id))));

r.delete('/:id', h(async (req, res) => {
  const ws = await owned(req, req.params.id);
  const papers = await Paper.find({ workspaceId: ws._id }).select('_id');
  for (const p of papers) fs.rmSync(path.join(config.uploadDir, `${p._id}.pdf`), { force: true });
  const convs = await Conversation.find({ workspaceId: ws._id }).select('_id');
  await Message.deleteMany({ conversationId: { $in: convs.map((c) => c._id) } });
  await Promise.all([Conversation.deleteMany({ workspaceId: ws._id }), Chunk.deleteMany({ workspaceId: ws._id }), Paper.deleteMany({ workspaceId: ws._id }), ws.deleteOne()]);
  ok(res, {});
}));

r.get('/:id/papers', h(async (req, res) => {
  const ws = await owned(req, req.params.id);
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Number(req.query.limit) || 50);
  const [items, total] = await Promise.all([
    Paper.find({ workspaceId: ws._id }).select('-summary').sort('-createdAt').skip((page - 1) * limit).limit(limit),
    Paper.countDocuments({ workspaceId: ws._id }),
  ]);
  ok(res, { items, total, page, limit });
}));

r.post('/:id/papers', upload.array('files', 10), h(async (req, res) => {
  const ws = await owned(req, req.params.id);
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files.length) throw new HttpError(400, 'Attach at least one PDF');
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const created = [];
  for (const f of files) {
    const isPdf = f.buffer.subarray(0, 5).toString() === '%PDF-';
    if (!isPdf || !/\.pdf$/i.test(f.originalname)) throw new HttpError(400, `${f.originalname} is not a valid PDF`);
    const paper = await Paper.create({
      workspaceId: ws._id, ownerId: uid(req), originalName: f.originalname, title: f.originalname.replace(/\.pdf$/i, ''), status: 'processing',
    });
    fs.writeFileSync(path.join(config.uploadDir, `${paper._id}.pdf`), f.buffer);
    paper.fileKey = `${paper._id}.pdf`; await paper.save();
    void ingestPaper(String(paper._id), f.buffer);
    created.push(paper);
  }
  ok(res, created, 202);
}));
export default r;
