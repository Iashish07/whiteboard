/*1. io.on('connection', (socket) => {})
Fires when a client connects. socket is that specific client's connection.

2. socket.on('event', (data) => {})
Listen for a message from that client.

3. socket.emit('event', data)
Send a message to that client only.

4. io.to(roomId).emit('event', data)
Send a message to everyone in a room.*/



import http from "http";
import express from "express";
import path from "path";
import cors from "cors";
import { Server } from "socket.io"

const server = http.createServer();
const app = express();
app.use(cors());
const PORT = process.env.PORT || 7000;

const io = new Server(server, {
    cors: {
        origin: "https://sketchroomio.vercel.app/",
        methods: ["GET", "POST"]

    }
});
const roomHistory = new Map();
io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);
    socket.on('history', ({ roomId, history }) => {
        roomHistory.set(roomId, history);
        socket.to(roomId).emit('history', history);
    });
    
});

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});


