import "dotenv/config";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import fs from "fs";
import { handleMessage } from "./handlers/messageHandler.js";
import { SESSION_DIR } from "./config.js";

const clearSession = () => {
  try {
    fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    console.log("\n🧹 Sessão corrompida removida.");
  } catch (err) {
    console.error("\n[DEBUG] Erro ao limpar sessão:", err.message);
  }
};

let attempt = 0;

const scheduleReconnect = (statusCode) => {
  const delay = Math.min(1000 * 2 ** attempt, 60000);
  attempt += 1;
  console.log(`\n⚠️  Desconectado (código: ${statusCode}). Reconectando em ${delay / 1000}s...`);
  setTimeout(connectToWhatsApp, delay);
};

const connectToWhatsApp = async () => {
  // Log de inicialização
  console.log('\n===========================================');
  console.log('🚀 Iniciando Chatbot Kal Silva...');
  console.log('📅 Data:', new Date().toLocaleString('pt-BR'));
  console.log('🖥️  Ambiente:', process.env.NODE_ENV || 'development');
  console.log('===========================================\n');

  const logger = pino({ level: "warn" });
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    auth: state,
    browser: Browsers.macOS("Chrome"),
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      attempt = 0;
      console.log("\n=== Escaneie o QR Code abaixo com o WhatsApp ===");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      attempt = 0;
      console.log("\n✅ Conectado ao WhatsApp!");
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const errorMessage = lastDisconnect?.error?.message || "desconhecido";

      if (statusCode === DisconnectReason.loggedOut) {
        console.log("\n❌ Sessão deslogada (loggedOut). Exclua a pasta 'sessions' e reinicie o bot.");
        return;
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        console.log("\n❌ Sessão substituída por outro dispositivo. Feche o WhatsApp Web em outro lugar e reinicie o bot.");
        return;
      }

      if (statusCode === DisconnectReason.badSession) {
        clearSession();
        attempt = 0;
        console.log("\n🧹 Sessão inválida. Escaneie um novo QR Code para relinkar.");
        return;
      }

      console.error("\n[DEBUG] Conexão fechada. Mensagem:", errorMessage);
      scheduleReconnect(statusCode);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      try {
        await handleMessage(sock, msg);
      } catch (err) {
        console.error("[index] Erro no loop de mensagens:", err?.message || err);
      }
    }
  });

  sock.ev.on("messages.update", (updates) => {
    for (const u of updates) {
      const st = u.status;
      const errInfo = u.messageStubParameters?.[0] || u.ack || "";
      if (st !== undefined) {
        console.log(`[ack] status=${st} para ${u.key?.remoteJid} id=${u.key?.id}${errInfo ? ` extra=${errInfo}` : ""}`);
      }
    }
  });

  return sock;
};

// Tratamento de erros não capturados
process.on('unhandledRejection', (reason, promise) => {
  console.error('\n❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('\n❌ Uncaught Exception:', error);
  process.exit(1);
});

// Inicialização
connectToWhatsApp();
