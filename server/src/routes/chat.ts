import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { Conversation, Message, Paper, Workspace } from '../models';
import { HttpError, h, isId, ok, uid } from '../utils';
import { chat } from '../services/llm';
import { GROUNDING_RULES, citedIds, formatEvidence, publicSources, retrieve } from '../services/rag';

const r = Router();

r.post('/chat', h(async (req, res) => {
  const b = z.object({
    workspaceId: z.string(), question: z.string().min(2).max(2000),
    paperIds: z.array(z.string()).optional(), conversationId: z.string().optional(),
  }).parse(req.body);
  if (!isId(b.workspaceId) || !(await Workspace.exists({ _id: b.workspaceId, ownerId: uid(req) }))) throw new HttpError(404, 'Workspace not found');
  const filter: any = { workspaceId: b.workspaceId, ownerId: uid(req), status: 'ready' };
  if (b.paperIds?.length) filter._id = { $in: b.paperIds.filter(isId) };
  const papers = await Paper.find(filter).select('_id');
  if (!papers.length) throw new HttpError(400, 'No processed papers in this scope yet');

  let conv = b.conversationId && isId(b.conversationId) ? await Conversation.findOne({ _id: b.conversationId, userId: uid(req) }) : null;
  if (!conv) conv = await Conversation.create({ userId: uid(req), workspaceId: b.workspaceId, title: b.question.slice(0, 60) });

  const sources = await retrieve({ ownerId: uid(req), paperIds: papers.map((p) => p._id), query: b.question, k: 8 });
  const answer = await chat([
    { role: 'system', content: GROUNDING_RULES },
    { role: 'user', content: `Question: ${b.question}\n\nRetrieved evidence:\n${formatEvidence(sources)}\n\nReturn:\n1. Direct answer\n2. Evidence and citations\n3. Differences or uncertainty\n4. What the sources do not establish` },
  ]);
  const used = new Set(citedIds(answer));
  const citations = publicSources(sources.filter((s) => used.has(s.id)));
  await Message.create({ conversationId: conv._id, role: 'user', content: b.question });
  const msg = await Message.create({ conversationId: conv._id, role: 'assistant', content: answer, citations, retrievedChunkIds: sources.map((s) => s.chunkId), model: config.llm.model });
  conv.updatedAt = new Date(); await conv.save();
  ok(res, { conversationId: conv._id, messageId: msg._id, answer, sources: publicSources(sources), citations });
}));

r.get('/conversations', h(async (req, res) => {
  const q: any = { userId: uid(req) }; if (isId(req.query.workspaceId)) q.workspaceId = req.query.workspaceId;
  ok(res, await Conversation.find(q).sort('-updatedAt').limit(50));
}));

r.get('/conversations/:id', h(async (req, res) => {
  if (!isId(req.params.id)) throw new HttpError(404, 'Conversation not found');
  const c = await Conversation.findOne({ _id: req.params.id, userId: uid(req) });
  if (!c) throw new HttpError(404, 'Conversation not found');
  const page = Math.max(1, Number(req.query.page) || 1);
  ok(res, { conversation: c, messages: await Message.find({ conversationId: c._id }).sort('createdAt').skip((page - 1) * 100).limit(100) });
}));

r.post('/messages/:id/feedback', h(async (req, res) => {
  const { feedback } = z.object({ feedback: z.enum(['up', 'down']) }).parse(req.body);
  const m = isId(req.params.id) ? await Message.findById(req.params.id) : null;
  const c = m && (await Conversation.findOne({ _id: m.conversationId, userId: uid(req) }));
  if (!m || !c) throw new HttpError(404, 'Message not found');
  m.feedback = feedback; await m.save(); ok(res, {});
}));
export default r;
