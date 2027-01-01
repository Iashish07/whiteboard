'use client'
import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client"


export default function Home() {

  const socketRef = useRef<Socket | null>(null);

  const [roomId, setRoomId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const roomurl = searchParams.get("room");
    const id = roomurl || crypto.randomUUID();
    setRoomId(id);
    window.history.replaceState(null, '', `?room=${id}`);  // id, not roomId
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const socket = io("https://whiteboard-backend-tbvl.onrender.com/");
    socketRef.current = socket;

    socket.emit("join", { roomId });

    socket.on("history", (history) => {
      historystack.current = history;
      redrawCanvas();
    });

    socket.on("stroke", (stroke) => {
      historystack.current.push(stroke);
      redrawCanvas();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId]);



  type Point = {
    x: number;
    y: number;
  };

  type HistoryItem = {
    tool: 'pen' | 'rectangle' | "eraser";
    points: Point[];
  };
  const historystack = useRef<HistoryItem[]>([]);

  const redostack = useRef<HistoryItem[]>([]);


  const redrawCanvas = () => {
    const canvas = canvasref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear the canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Redraw all actions in the history stack
    historystack.current.forEach((item) => {
      if (item.tool === 'pen') {
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;


        ctx.beginPath();
        item.points.forEach((point, index) => {
          if (index === 0) {
            ctx.moveTo(point.x, point.y);
          } else {
            ctx.lineTo(point.x, point.y);
          }
        });
        ctx.stroke();
      } else if (item.tool === 'rectangle') {
        const startPoint = item.points[0];
        const endPoint = item.points[1];
        const width = endPoint.x - startPoint.x;
        const height = endPoint.y - startPoint.y;
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.strokeRect(startPoint.x, startPoint.y, width, height);
      }
    });
  };


  const undo = () => {

    // Remove the last action from the history stack
    console.log(historystack.current);
    redostack.current.push(historystack.current[historystack.current.length - 1]);
    historystack.current.pop();
    socketRef.current?.emit("history", { roomId, history: historystack.current });
    redrawCanvas();
  };
  const redo = () => {

    // Remove the last action from the redo stack
    const item = redostack.current.pop();
    if (!item) return;

    // Add the action back to the history stack
    historystack.current.push(item);
    socketRef.current?.emit("history", { roomId, history: historystack.current });
    // Redraw the canvas
    redrawCanvas();
  };



  const clear = () => {
    const canvas = canvasref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    historystack.current = [];
    redostack.current = [];
    socketRef.current?.emit("history", { roomId, history: historystack.current });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link", err);
    }
  };

  const canvasref = useRef<HTMLCanvasElement>(null);

  const isDrawing = useRef(false);
  const lastx = useRef(0);
  const lasty = useRef(0);
  let startX = useRef(0);
  let startY = useRef(0);

  const mousetrack = useRef({
    isDown: false,
    isUp: true,
    isMoving: false
  });



  const activeTool = useRef<'pen' | 'rectangle' | "eraser">('pen');

  const snapshot = useRef<ImageData | null>(null);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement, MouseEvent>) => {

    mousetrack.current.isUp = false;
    mousetrack.current.isMoving = false;

    const canvas = canvasref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawing.current = true;
    startX.current = e.nativeEvent.offsetX;
    startY.current = e.nativeEvent.offsetY;
    lastx.current = e.nativeEvent.offsetX;
    lasty.current = e.nativeEvent.offsetY;

    // Save the current canvas state so we can restore it while drawing the rectangle preview
    snapshot.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historystack.current.push({
      tool: activeTool.current,
      points: [{ x: startX.current, y: startY.current }]
    });

  };

  const handleMouseUp = () => {
    isDrawing.current = false;
    mousetrack.current.isDown = false;
    mousetrack.current.isUp = true;
    mousetrack.current.isMoving = false;
    // Reset snapshot 
    snapshot.current = null;

    socketRef.current?.emit('stroke', { roomId, stroke: historystack.current[historystack.current.length - 1] });

  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement, MouseEvent>) => {
    mousetrack.current.isDown = false;
    mousetrack.current.isUp = false;
    mousetrack.current.isMoving = true;
    if (!isDrawing.current) return;

    const canvas = canvasref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentX = e.nativeEvent.offsetX;
    const currentY = e.nativeEvent.offsetY;


    if (activeTool.current === 'pen') {
      if (e.nativeEvent.buttons === 1) {
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lastx.current, lasty.current);
        ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
        ctx.stroke();

        lastx.current = e.nativeEvent.offsetX;
        lasty.current = e.nativeEvent.offsetY;
        historystack.current[historystack.current.length - 1].points.push({ x: lastx.current, y: lasty.current });

      }
    }

    else if (activeTool.current === 'eraser') {
      if (e.nativeEvent.buttons === 1) {
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(lastx.current, lasty.current);
        ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
        ctx.stroke();

        lastx.current = e.nativeEvent.offsetX;
        lasty.current = e.nativeEvent.offsetY;
        historystack.current[historystack.current.length - 1].points.push({ x: lastx.current, y: lasty.current });
        // socketRef.current?.emit("history", historystack.current);
      }
    }

    else if (activeTool.current === 'rectangle') {

      if (snapshot.current) {
        ctx.putImageData(snapshot.current, 0, 0);
      }


      const width = currentX - startX.current;
      const height = currentY - startY.current;

      ctx.strokeStyle = 'black';
      ctx.lineWidth = 2;
      ctx.strokeRect(startX.current, startY.current, width, height);
      // socketRef.current?.emit("history", historystack.current);
      historystack.current[historystack.current.length - 1].points[1] = { x: currentX, y: currentY };

    }
  };


  return (
    <div className="min-h-screen w-screen bg-[#f1f1ef] p-4 sm:p-7">
      <div className="mx-auto flex h-[calc(100vh-2rem)] max-w-[1600px] flex-col overflow-hidden rounded-2xl border border-[#deded9] bg-white shadow-sm sm:h-[calc(100vh-3.5rem)]">

        <div className="flex items-center justify-between border-b border-[#e8e8e4] px-6 py-5">
          <h1 className="text-base font-semibold tracking-tight text-[#252525]">
            Drawing board
          </h1>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[#888882]">
              Untitled
            </span>
            <button
              onClick={copyLink}
              className="rounded-lg border border-[#292929] bg-[#292929] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#444444]"
            >
              {copied ? "Copied!" : "Share link"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e8e4] bg-[#fafaf9] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { activeTool.current = 'pen'; }}
              className="rounded-lg border border-[#292929] bg-[#292929] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#444444] focus:outline-none focus:ring-2 focus:ring-[#a3a3a3] focus:ring-offset-2"
            >
              Pen
            </button>

            <button
              onClick={() => { activeTool.current = 'eraser'; }}
              className="rounded-lg border border-[#deded9] bg-white px-4 py-2 text-sm font-medium text-[#454540] transition-colors hover:border-[#bdbdb6] hover:bg-[#f3f3f0] focus:outline-none focus:ring-2 focus:ring-[#c5c5bf] focus:ring-offset-2"
            >
              Eraser
            </button>

            <button
              onClick={() => { activeTool.current = 'rectangle'; }}
              className="rounded-lg border border-[#deded9] bg-white px-4 py-2 text-sm font-medium text-[#454540] transition-colors hover:border-[#bdbdb6] hover:bg-[#f3f3f0] focus:outline-none focus:ring-2 focus:ring-[#c5c5bf] focus:ring-offset-2"
            >
              Rectangle
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="mr-1 hidden h-5 w-px bg-[#e1e1dc] sm:block"></div>

            <button
              onClick={undo}
              className="rounded-lg border border-[#deded9] bg-white px-3.5 py-2 text-sm font-medium text-[#454540] transition-colors hover:bg-[#f3f3f0] focus:outline-none focus:ring-2 focus:ring-[#c5c5bf] focus:ring-offset-2"
            >
              Undo
            </button>

            <button
              onClick={redo}
              className="rounded-lg border border-[#deded9] bg-white px-3.5 py-2 text-sm font-medium text-[#454540] transition-colors hover:bg-[#f3f3f0] focus:outline-none focus:ring-2 focus:ring-[#c5c5bf] focus:ring-offset-2"
            >
              Redo
            </button>

            <button
              onClick={clear}
              className="rounded-lg border border-[#e5ceca] bg-white px-3.5 py-2 text-sm font-medium text-[#a14d43] transition-colors hover:border-[#d7b4ae] hover:bg-[#fbf4f2] focus:outline-none focus:ring-2 focus:ring-[#e5ceca] focus:ring-offset-2"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col bg-[#f7f7f5] p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between px-1">
            <p className="text-sm font-medium text-[#454540]">
              Canvas
            </p>
            <p className="text-xs text-[#888882]">
              1300 × 400
            </p>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-xl border border-[#e2e2dd] bg-white p-3">
            <canvas
              id="canvas"
              width={1300}
              height={400}
              className="h-100 w-325 shrink-0 rounded-lg border border-[#eeeeea] bg-white"
              ref={canvasref}
              onMouseDown={handleMouseDown}
              onMouseUp={handleMouseUp}
              onMouseMove={handleMouseMove}
            ></canvas>
          </div>

          <div className="flex items-center justify-between gap-3 px-1 pt-3">
            <p className="text-xs text-[#92928c]">
              Draw something. Click "Share link" and send it to a friend to draw together.
            </p>
            <p className="text-xs text-[#92928c]">
              Select a tool to begin
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}