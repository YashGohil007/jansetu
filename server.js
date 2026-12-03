import express from 'express'
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { fileURLToPath } from 'url'

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const app = express()
const PORT = Number(process.env.PORT) || 5000
const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, 'uploads'))
fs.mkdirSync(uploadDir, { recursive: true })

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet({ contentSecurityPolicy: false }))
app.use(express.json({ limit: '100kb' }))
app.use(express.urlencoded({ extended: true, limit: '100kb' }))
app.use('/uploads', express.static(uploadDir, { fallthrough: false, maxAge: '1d' }))

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => {
    const safeExtension = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype] || '.img'
    callback(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExtension}`)
  },
})
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => allowedMimeTypes.has(file.mimetype) ? callback(null, true) : callback(new Error('Only JPG, PNG or WEBP images are allowed.')),
})
const submitLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many submissions. Please try again later.' } })
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many login attempts. Please try again later.' } })

const issueSchema = new mongoose.Schema({
  customId: { type: String, unique: true, sparse: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  status: { type: String, enum: ['Pending', 'In Progress', 'Resolved'], default: 'Pending' },
  citizen: { type: String, default: 'Anonymous', maxlength: 100 },
  location: { type: String, default: 'Mumbai, Maharashtra', maxlength: 250 },
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  safetyRisk: { type: Boolean, default: false },
  confirmations: { type: Number, default: 0, min: 0 },
  additional: { type: String, maxlength: 2000 },
  imageUrl: { type: String },
}, { timestamps: true })

issueSchema.pre('save', async function () {
  if (!this.customId) {
    const latest = await mongoose.model('Issue').findOne({}, { customId: 1 }).sort({ createdAt: -1 }).lean()
    const previous = Number(latest?.customId?.replace('JS-', '') || 0)
    this.customId = `JS-${String(previous + 1).padStart(6, '0')}`
  }
})
const Issue = mongoose.models.Issue || mongoose.model('Issue', issueSchema, 'issues')

function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: 'Database is not connected. Configure MONGO_URI in the deployment environment.' })
  next()
}
function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : ''
  if (!token || !process.env.JWT_SECRET) return res.status(401).json({ error: 'Administrator authentication required.' })
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    if (payload.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' })
    req.admin = payload
    next()
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' })
  }
}
function formatIssue(issue) {
  const item = issue.toObject ? issue.toObject() : issue
  return {
    id: item.customId || String(item._id), mongoId: String(item._id), customId: item.customId,
    title: item.title, description: item.description, category: item.category,
    priority: item.priority, severity: item.priority, status: item.status,
    citizen: item.citizen, location: item.location, latitude: item.latitude,
    longitude: item.longitude, coordinates: [item.latitude, item.longitude], city: 'Mumbai',
    imageUrl: item.imageUrl || null, confirmations: item.confirmations || 0, createdAt: item.createdAt,
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))

app.post('/api/auth/login', loginLimiter, (req, res) => {
  const { email, password } = req.body || {}
  const expectedEmail = process.env.ADMIN_EMAIL || ''
  const expectedPassword = process.env.ADMIN_PASSWORD || ''
  const secret = process.env.JWT_SECRET || ''
  if (!expectedEmail || !expectedPassword || secret.length < 32) return res.status(503).json({ message: 'Admin login is not configured. Set ADMIN_EMAIL, ADMIN_PASSWORD and a 32+ character JWT_SECRET.' })
  const safeEqual = (a, b) => {
    const left = Buffer.from(String(a))
    const right = Buffer.from(String(b))
    return left.length === right.length && crypto.timingSafeEqual(left, right)
  }
  if (!safeEqual(email || '', expectedEmail) || !safeEqual(password || '', expectedPassword)) return res.status(401).json({ message: 'Incorrect email or password.' })
  const user = { name: 'JanSetu Administrator', email: expectedEmail, role: 'admin' }
  const token = jwt.sign(user, secret, { expiresIn: '8h', issuer: 'jansetu' })
  res.json({ user, token })
})

app.post('/api/complaints', requireDatabase, submitLimiter, (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller.' : 'Upload a JPG, PNG or WEBP image.' })
    next()
  })
}, async (req, res) => {
  try {
    const { title, category, description, severity, priority, location, latitude, longitude, safetyRisk, additional } = req.body
    if (!title?.trim() || !category?.trim() || !description?.trim()) return res.status(400).json({ error: 'Title, category and description are required.' })
    const lat = latitude === undefined || latitude === '' ? undefined : Number(latitude)
    const lng = longitude === undefined || longitude === '' ? undefined : Number(longitude)
    if ((lat !== undefined && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== undefined && (!Number.isFinite(lng) || lng < -180 || lng > 180))) return res.status(400).json({ error: 'Invalid map coordinates.' })
    const issue = await Issue.create({
      title: title.trim(), category: category.trim(), description: description.trim(),
      priority: ['Low', 'Medium', 'High', 'Critical'].includes(severity || priority) ? (severity || priority) : 'Medium',
      location: String(location || 'Mumbai, Maharashtra').slice(0, 250), latitude: lat, longitude: lng,
      safetyRisk: ['true', true].includes(safetyRisk), additional: String(additional || '').slice(0, 2000),
      imageUrl: req.file ? `/uploads/${req.file.filename}` : null,
    })
    res.status(201).json({ message: 'Issue recorded successfully', issue: formatIssue(issue) })
  } catch (error) {
    if (req.file) fs.promises.unlink(req.file.path).catch(() => {})
    console.error('Complaint save failed:', error.message)
    res.status(500).json({ error: 'Failed to record the complaint.' })
  }
})

app.get('/api/reports', requireDatabase, async (_req, res) => {
  try { res.json((await Issue.find().sort({ createdAt: -1 }).limit(500).lean()).map(formatIssue)) }
  catch (error) { console.error(error); res.status(500).json({ error: 'Failed to fetch reports.' }) }
})
const confirmationLimiter = rateLimit({ windowMs: 24 * 60 * 60 * 1000, max: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Daily confirmation limit reached from this connection.' } })
app.post('/api/reports/:id/confirm', requireDatabase, confirmationLimiter, async (req, res) => {
  try {
    const id = req.params.id
    const query = mongoose.isValidObjectId(id) ? { $or: [{ customId: id }, { _id: id }] } : { customId: id }
    const issue = await Issue.findOneAndUpdate(query, { $inc: { confirmations: 1 } }, { new: true })
    if (!issue) return res.status(404).json({ error: 'Complaint not found.' })
    res.json({ confirmations: issue.confirmations })
  } catch { res.status(500).json({ error: 'Unable to confirm this report.' }) }
})

app.get('/api/stats', requireDatabase, async (_req, res) => {
  try {
    const [total, pending, inProgress, resolved] = await Promise.all([
      Issue.countDocuments(), Issue.countDocuments({ status: 'Pending' }),
      Issue.countDocuments({ status: 'In Progress' }), Issue.countDocuments({ status: 'Resolved' }),
    ])
    res.json({ total, pending, inProgress, resolved })
  } catch { res.status(500).json({ error: 'Failed to fetch metrics.' }) }
})
app.get('/api/admin/reports', requireAdmin, requireDatabase, async (_req, res) => {
  try { res.json((await Issue.find().sort({ createdAt: -1 }).limit(500)).map(formatIssue)) }
  catch { res.status(500).json({ error: 'Failed to fetch reports.' }) }
})
app.get('/api/admin/stats', requireAdmin, requireDatabase, async (_req, res) => {
  try {
    const [total, pending, inProgress, resolved] = await Promise.all([
      Issue.countDocuments(), Issue.countDocuments({ status: 'Pending' }),
      Issue.countDocuments({ status: 'In Progress' }), Issue.countDocuments({ status: 'Resolved' }),
    ])
    res.json({ total, pending, inProgress, resolved })
  } catch { res.status(500).json({ error: 'Failed to fetch metrics.' }) }
})
app.get('/api/complaints', requireAdmin, requireDatabase, async (_req, res) => {
  try { res.json({ complaints: (await Issue.find().sort({ createdAt: -1 }).limit(500)).map(formatIssue) }) }
  catch { res.status(500).json({ error: 'Failed to fetch complaints.' }) }
})
app.get('/api/analytics/by-category', requireAdmin, requireDatabase, async (_req, res) => {
  try { res.json({ categories: await Issue.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $project: { _id: 0, category: '$_id', count: 1 } }]) }) }
  catch { res.status(500).json({ error: 'Failed to fetch analytics.' }) }
})
app.get('/api/analytics/by-department', requireAdmin, requireDatabase, async (_req, res) => {
  try { res.json({ departments: await Issue.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $project: { _id: 0, department: '$_id', count: 1 } }]) }) }
  catch { res.status(500).json({ error: 'Failed to fetch analytics.' }) }
})
app.patch('/api/admin/reports/:id/status', requireAdmin, requireDatabase, async (req, res) => {
  try {
    const { status } = req.body || {}
    if (!['Pending', 'In Progress', 'Resolved'].includes(status)) return res.status(400).json({ error: 'Invalid complaint status.' })
    const id = req.params.id
    const query = mongoose.isValidObjectId(id) ? { $or: [{ customId: id }, { _id: id }] } : { customId: id }
    const updated = await Issue.findOneAndUpdate(query, { status }, { new: true, runValidators: true })
    if (!updated) return res.status(404).json({ error: 'Complaint not found.' })
    res.json(formatIssue(updated))
  } catch { res.status(500).json({ error: 'Failed to update complaint status.' }) }
})

// Serve the built React app from the same origin, so production needs one Render service.
const distDir = path.join(__dirname, 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }))
  app.use((req, res, next) => req.path.startsWith('/api/') || req.path.startsWith('/uploads/') ? next() : res.sendFile(path.join(distDir, 'index.html')))
}
app.use((error, _req, res, _next) => {
  console.error('Unhandled request error:', error.message)
  res.status(500).json({ error: 'An unexpected server error occurred.' })
})

if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(() => console.log('Connected to MongoDB'))
    .catch((error) => console.error('MongoDB connection failed:', error.message))
} else {
  console.warn('MONGO_URI is not configured. Database-backed features will return HTTP 503.')
}

app.listen(PORT, '0.0.0.0', () => console.log(`JanSetu server listening on port ${PORT}`))
