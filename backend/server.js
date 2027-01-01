import http from "http";
import { Server } from "socket.io";

const PORT = process.env.PORT || 7000;


const server = http.createServer((req, res) => res.end("ok"));


const io = new Server(server, {
  cors: {
    origin: ["https://sketchroomio.vercel.app", "http://localhost:3000"],
  },
});

// roomId -> array of strokes
const roomHistory = new Map();

// Runs once for every browser tab that connects
io.on("connection", (socket) => {

  // A user opens a board
  socket.on("join", ({ roomId }) => {
    socket.join(roomId); // put them in the room
    socket.emit("history", roomHistory.get(roomId) || []); // send only them the drawing so far
  });

  // A user finishes one stroke
  socket.on("stroke", ({ roomId, stroke }) => {
    if (!stroke) return;
    const history = roomHistory.get(roomId) || [];
    history.push(stroke); // save it
    roomHistory.set(roomId, history);
    socket.to(roomId).emit("stroke", stroke); // send to everyone except the sender
  });

  // Undo, redo or clear: replace the whole drawing
  socket.on("history", ({ roomId, history }) => {
    if (!Array.isArray(history)) return;
    roomHistory.set(roomId, history);
    socket.to(roomId).emit("history", history);
  });
});

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));