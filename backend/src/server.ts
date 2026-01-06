import https from 'node:https';
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import express, { Express, Request, Response } from 'express';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import dicesRouter from './routes/dices.js';
import 'dotenv/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Determine which certificate to use based on the environment
const isProduction = process.env.NODE_ENV === 'production';

let options: https.ServerOptions;
if (isProduction) {
  options = {
    key: fs.readFileSync(path.join(__dirname, '..', 'certs', 'private-key.pem')),
    cert: fs.readFileSync(path.join(__dirname, '..', 'certs', 'server-cert-prod.pem')),
  };
} else {
  options = {
    key: fs.readFileSync(path.join(__dirname, '..', 'certs', 'private-key.pem')),
    cert: fs.readFileSync(path.join(__dirname, '..', 'certs', 'server-cert.pem')),
  };
}

// Create the Express app
const app: Express = express();

// Example routes
app.get("/", (req: Request, res: Response) => {
  res.send("Hello, HTTPS with Express!");
});

app.get("/about", (req: Request, res: Response) => {
  res.send("This is pure Kniffel fun");
});

app.use('/dices', dicesRouter);

// Start the HTTPS server with Express
const server = https.createServer(options, app).listen(3000, () => {
  console.log(`HTTPS server running on https://localhost:3000`);
});

// Set up WebSocket server
const wss = new (WebSocket as any).Server({ server });

// Handle WebSocket connections
let lobbies: { [key: string]: Array<{ userId: string; ws: WebSocket }> } = {};
wss.on("connection", (ws: WebSocket) => {
  console.log("New client connected");

  // Set up event listeners for this WebSocket connection
  ws.on("message", (message: Buffer) => {
    console.log("Received: %s", message);
    
    const data = JSON.parse(message.toString());

    if (data.type === "joinLobby") {
      // If it's a request to join a lobby
      const { lobbyId, userId } = data;
      if (!lobbies[lobbyId]) {
        lobbies[lobbyId] = [];
      }
      lobbies[lobbyId].push({ userId, ws });

      // Notify all members of the lobby
      lobbies[lobbyId].forEach(client => {
        client.ws.send(JSON.stringify({
          type: "lobbyUpdate",
          users: lobbies[lobbyId].map(u => u.userId),
        }));
      });
      ws.send(JSON.stringify({ type: "joinedLobby", lobbyId }));
    }

    // Handle other message types (game events, chat messages, etc.)
  });

  // When client disconnects
  ws.on("close", () => {
    console.log("Client disconnected");
    // Remove the client from any lobbies they were in
    for (let lobbyId in lobbies) {
      lobbies[lobbyId] = lobbies[lobbyId].filter(client => client.ws !== ws);
      if (lobbies[lobbyId].length === 0) {
        delete lobbies[lobbyId]; // Delete empty lobbies
      }
    }
  });
});
