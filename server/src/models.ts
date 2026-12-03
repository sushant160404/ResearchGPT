import mongoose, { Schema } from 'mongoose';
const oid = Schema.Types.ObjectId;
const M = Schema.Types.Mixed;

export const User = mongoose.model('User', new Schema(
  { name: String, email: { type: String, unique: true, lowercase: true, trim: true }, passwordHash: String },
  { timestamps: true }));

export const Workspace = mongoose.model('Workspace', new Schema(
  { ownerId: { type: oid, index: true }, name: String, description: String },
  { timestamps: true }));

export const Paper = mongoose.model('Paper', new Schema({
  workspaceId: { type: oid, index: true }, ownerId: { type: oid, index: true },
  title: String, originalName: String, authors: [String], year: Number, doi: String, abstract: String,
  fileKey: String, status: { type: String, default: 'processing' }, error: String, pageCount: Number, summary: M,
}, { timestamps: true }));

export const Chunk = mongoose.model('Chunk', new Schema({
  paperId: { type: oid, index: true }, workspaceId: { type: oid, index: true }, ownerId: { type: oid, index: true },
  pageNumber: Number, chunkIndex: Number, text: String, embedding: [Number], embeddingModel: String,
}));

export const Conversation = mongoose.model('Conversation', new Schema(
  { userId: { type: oid, index: true }, workspaceId: { type: oid, index: true }, title: String },
  { timestamps: true }));

export const Message = mongoose.model('Message', new Schema({
  conversationId: { type: oid, index: true }, role: String, content: String,
  citations: M, retrievedChunkIds: [oid], model: String, feedback: String,
}, { timestamps: true }));
