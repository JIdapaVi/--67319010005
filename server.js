const express = require('express');
const cors = require('cors');
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json());

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static(uploadDir)); 

const DATA_PATH = './data.json';
const API_URL = 'http://localhost:3000';

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

function getData() { 
    if (!fs.existsSync(DATA_PATH)) return { users: [], contents: [] };
    const data = JSON.parse(fs.readFileSync(DATA_PATH));
    
    // ซ่อม Path รูปปกบทเรียน
    data.contents = data.contents.map(c => ({
        ...c,
        thumbnail: (c.thumbnail && !c.thumbnail.startsWith('http')) ? `${API_URL}${c.thumbnail}` : (c.thumbnail || 'https://via.placeholder.com/600x400?text=No+Image')
    }));
    
    // ซ่อม Path รูปโปรไฟล์
    data.users = data.users.map(u => ({
        ...u,
        profilePic: (u.profilePic && !u.profilePic.startsWith('http')) ? `${API_URL}${u.profilePic}` : u.profilePic
    }));
    return data;
}

function saveData(data) { fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2)); }

// --- API SECTION ---
app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.json({ success: false });
    res.json({ success: true, url: `/uploads/${req.file.filename}` });
});

app.post('/api/register', (req, res) => {
    const data = getData();
    if (data.users.find(u => u.username === req.body.username)) return res.json({ success: false, msg: "User exists" });
    data.users.push({ ...req.body, profilePic: "" });
    saveData(data);
    res.json({ success: true });
});

app.post('/api/login', (req, res) => {
    const data = getData();
    const user = data.users.find(u => u.username === req.body.username && u.password === req.body.password);
    if (user) res.json({ success: true, user });
    else res.json({ success: false });
});

app.post('/api/update-profile', (req, res) => {
    const data = getData();
    const idx = data.users.findIndex(u => u.username === req.body.username);
    if (idx !== -1) {
        data.users[idx].name = req.body.name;
        data.users[idx].profilePic = req.body.profilePic;
        saveData(data);
        res.json({ success: true, user: data.users[idx] });
    }
});

app.get('/api/contents', (req, res) => res.json(getData().contents));

app.post('/api/contents', (req, res) => {
    const data = getData();
    data.contents.push({ id: Date.now(), ...req.body, comments: [], published: true });
    saveData(data);
    res.json({ success: true });
});

app.post('/api/comments', (req, res) => {
    const data = getData();
    const lesson = data.contents.find(l => l.id == req.body.lessonId);
    if (lesson) {
        lesson.comments.push({ id: Date.now(), ...req.body, date: new Date().toLocaleString() });
        saveData(data);
        res.json({ success: true, comments: lesson.comments });
    }
});

app.post('/api/delete-comment', (req, res) => {
    const data = getData();
    const lesson = data.contents.find(l => l.id == req.body.lessonId);
    if (lesson) {
        lesson.comments = lesson.comments.filter(c => !(c.id == req.body.commentId && c.username === req.body.username));
        saveData(data);
        res.json({ success: true, comments: lesson.comments });
    }
});

app.listen(3000, () => console.log("🚀 Server running on http://localhost:3000"));