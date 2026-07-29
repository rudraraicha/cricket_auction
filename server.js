require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// Tell Express to serve files from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log("Connected to MongoDB Atlas!"))
    .catch(err => console.error("MongoDB connection error:", err));

// Player Database Schema
const playerSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    role: { type: String, required: true },
    utrNumber: { type: String, required: true, unique: true },
    paymentStatus: { type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED'], default: 'PENDING' },
    registeredAt: { type: Date, default: Date.now }
});
const Player = mongoose.model('Player', playerSchema);

// Player Registration API
app.post('/api/register', async (req, res) => {
    try {
        const { name, phone, role, utrNumber } = req.body;
        if (!name || !phone || !role || !utrNumber) {
            return res.status(400).json({ success: false, message: "All fields are required!" });
        }
        const existingPlayer = await Player.findOne({ utrNumber });
        if (existingPlayer) {
            return res.status(400).json({ success: false, message: "This UPI Transaction ID is already used!" });
        }
        const newPlayer = new Player({ name, phone, role, utrNumber });
        await newPlayer.save();
        res.json({ success: true, message: "Registration submitted! Admin will verify your UTR shorty." });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Admin API: Load Players
app.post('/api/admin/players', async (req, res) => {
    if (req.body.password !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const players = await Player.find().sort({ registeredAt: -1 });
    res.json({ success: true, players });
});

// Admin API: Approve/Reject
app.post('/api/admin/update-status', async (req, res) => {
    const { password, playerId, status } = req.body;
    if (password !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    await Player.findByIdAndUpdate(playerId, { paymentStatus: status });
    res.json({ success: true, message: `Player marked as ${status}` });
});

// Admin API: Get Config for Frontend
app.get('/api/config', (req, res) => {
    res.json({ upiId: process.env.UPI_ID, fee: process.env.REGISTRATION_FEE });
});

app.listen(process.env.PORT, () => {
    console.log(`Server running at http://localhost:${process.env.PORT}`);
});