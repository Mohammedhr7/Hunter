import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import bcrypt from 'bcrypt';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-origin' } }));
app.use(rateLimit({ windowMs: 60_000, max: 120 }));
app.use(express.json({ limit: '1mb' }));
app.set('trust proxy', 1);

app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));

const dataDir = path.join(__dirname, 'data');
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const CSV_PATH = path.join(dataDir, 'users.csv');
if (!fs.existsSync(CSV_PATH)) {
  const header = '\uFEFF' + [
    'rowId','type','timestamp','userId','email','username','firstName','lastName',
    'imageOriginalName','imageStoredName','imageName','location','description','fileSizeBytes','mimeType'
  ].join(',') + '\n';
  fs.writeFileSync(CSV_PATH, header, 'utf8');
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const id = Date.now() + '-' + uuidv4();
    const ext = path.extname(file.originalname) || '';
    cb(null, `${id}${ext}`);
  }
});
const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => cb(/image\/(jpeg|png|webp)/.test(file.mimetype) ? null : new Error('Invalid file type'), /image\/(jpeg|png|webp)/.test(file.mimetype)),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';

function requireAuth(req, res, next) { if (!req.session.user) return res.status(401).json({ ok:false, error:'Unauthorized' }); next(); }
function requireAdmin(req, res, next) { if (!req.session.user || req.session.user.email !== ADMIN_EMAIL) return res.status(403).json({ ok:false, error:'Forbidden' }); next(); }

function parseCsvRow(row){const out=[];let cur='';let q=false;for(const ch of row){if(ch==='\"'){q=!q;continue;}if(ch===','&&!q){out.push(cur);cur='';}else{cur+=ch;}}out.push(cur);return out;}
function userOwnsFile(userId, storedName){
  const lines = fs.readFileSync(CSV_PATH,'utf8').split(/\r?\n/).filter(Boolean);
  const header = parseCsvRow(lines[0]); const iStored = header.indexOf('imageStoredName'); const iUser = header.indexOf('userId');
  for(let i=1;i<lines.length;i++){const cols=parseCsvRow(lines[i]); if(cols[iStored]===storedName && cols[iUser]===userId) return true;}
  return false;
}
function appendCsvRow(vals){
  fs.appendFileSync(CSV_PATH, vals.map(v=>{
    if(v===undefined||v===null) return '';
    const s=String(v); return (s.includes(',')||s.includes('\"')||s.includes('\n'))?`\"${s.replace(/\"/g,'\"\"')}\"`:s;
  }).join(',')+'\n', 'utf8');
}

// Public frontend only
app.get('/', (_req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.get('/app.js', (_req,res)=>res.sendFile(path.join(__dirname,'app.js')));
app.get('/style.css', (_req,res)=>res.sendFile(path.join(__dirname,'style.css')));

// Session helpers
app.get('/api/me', (req,res)=>res.json({ ok:true, user:req.session.user||null }));
app.post('/api/logout', (req,res)=>{ req.session.destroy(()=>res.json({ ok:true })); });

// Signup
app.post('/api/signup', async (req,res)=>{
  const { email, username, firstName, lastName, password } = req.body||{};
  if(!email||!username||!firstName||!lastName||!password) return res.status(400).json({ ok:false, error:'Missing fields' });
  const userId = uuidv4(); const now = new Date().toISOString();
  const hashedPassword = await bcrypt.hash(password, 10);
  appendCsvRow([uuidv4(),'signup',now,userId,email,username,firstName,lastName,'','','','','','','']);
  req.session.user = { id:userId, email, username, firstName, lastName, passwordHash: hashedPassword };
  res.json({ ok:true, userId });
});

// Signin
app.post('/api/signin', async (req,res)=>{
  const { emailOrUsername, password } = req.body||{};
  if(!emailOrUsername||!password) return res.status(400).json({ ok:false, error:'Missing fields' });
  // For demo: check against session user (in production, lookup from CSV)
  if (req.session.user) {
    const ok = await bcrypt.compare(password, req.session.user.passwordHash || '');
    if (ok && (req.session.user.email === emailOrUsername || req.session.user.username === emailOrUsername)) {
      return res.json({ ok:true, userId: req.session.user.id });
    }
  }
  res.status(401).json({ ok:false, error:'Invalid credentials' });
});

// Upload
app.post('/api/upload', requireAuth, upload.single('file'), (req,res)=>{
  if(!req.file) return res.status(400).json({ ok:false, error:'No file' });
  const { imageName='', location='', description='' } = req.body||{}; const now = new Date().toISOString();
  appendCsvRow([uuidv4(),'upload',now,req.session.user.id,req.session.user.email,req.session.user.username,req.session.user.firstName,req.session.user.lastName,req.file.originalname,req.file.filename,imageName,location,description,req.file.size,req.file.mimetype]);
  res.json({ ok:true, storedName:req.file.filename });
});

// Owner/admin gated file delivery
app.get('/files/:name', requireAuth, (req,res)=>{
  const name = path.basename(req.params.name); const filePath = path.join(uploadsDir,name);
  if(!fs.existsSync(filePath)) return res.status(404).end();
  const isOwner = userOwnsFile(req.session.user.id, name); const isAdmin = req.session.user.email===ADMIN_EMAIL;
  if(!isOwner && !isAdmin) return res.status(403).json({ ok:false, error:'Not your file' });
  res.sendFile(filePath);
});

// Admin-only table
app.get('/admin/users_table.html', requireAuth, requireAdmin, (_req,res)=>{
  const p = path.join(dataDir,'users_table.html'); if(!fs.existsSync(p)) return res.status(404).end(); res.sendFile(p);
});

app.listen(PORT, ()=>console.log(`Server running on port ${PORT}`));