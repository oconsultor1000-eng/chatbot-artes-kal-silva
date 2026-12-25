# RELATÓRIO — PADRÕES CORRIGIDOS PARA CHATBOT WHATSAPP (BAILEYS)

> Relatório gerado em 01/09/2026 após diagnóstico completo do bot "Galeria de Artes"
> Objetivo: montar outro chatbot já funcionando pelos padrões corrigidos.

---

## 1. RESUMO DO PROBLEMA ORIGINAL

**Sintoma:** O bot recebia as mensagens (loravam `Mensagem recebida`) mas as respostas NUNCA chegavam no WhatsApp do cliente.

**Diagnóstico real (em 3 camadas):**

1. **Erro 463 (MissingTcToken / Reach-out Timelock):**
   - O `sendMessage` retornava `status=1` (PENDING) e ficava preso para sempre.
   - O WhatsApp aceitava a mensagem (gerava ID) mas NÃO entregava.
   - Causa: Baileys `6.7.24` NÃO tem suporte a tc-token.
   - Quando o envio falhava, o ack mostrava `error="463"`.
   - Corrigido atualizando para Baileys `7.0.0-rc13` (que tem suporte a tc-token).

2. **Erro 428 (Precondition Required) — conexão/QR não apareciam:**
   - Depois de atualizar para o rc13, o bot NÃO conectava: `Connection Terminated`, status 428, nenhum QR gerado.
   - Causa: `Browsers.macOS("Desktop")` passou a ser REJEITADO pelo WhatsApp nas versões rc.
   - Corrigido trocando para `Browsers.macOS("Chrome")` (issue #2671 do Baileys).

3. **Erro 463 em contatos com LID (Linked ID):**
   - Enviar para a PN (`558681368849@s.whatsapp.net`) quando o contato tem LID mapeado causava falha silenciosa.
   - O rc13 roteia automaticamente para o LID correto (`...@lid`) — aí a entrega funciona.

---

## 2. VERSÕES CORRETAS (IMPORTANTE)

| Item | Versão correta | Observação |
|------|---------------|------------|
| Node.js | 20+ (testado com 22.22) | O Baileys exige Node 20+ |
| `@whiskeysockets/baileys` | **`7.0.0-rc13`** | Suporte a tc-token + roteamento LID. NÃO usar 6.7.x |
| `pino` | ^9.x | |
| `qrcode-terminal` | ^0.12.0 | |

**Aviso de segurança:** NÃO usar `7.0.0-rc11` — tem vulnerabilidade zero-day (GHSA-qvv5-jq5g-4cgg, spoofing de mensagens). Usar rc12+ ou 6.7.22+ ou rc13.

---

## 3. CONFIGURAÇÃO DO index.js (conexão — padrão corrigido)

```js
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
  const delay = Math.min(1000 * 2 ** attempt, 60000); // backoff: 1s,2s,4s... máx 60s
  attempt += 1;
  console.log(`\n⚠️  Desconectado (código: ${statusCode}). Reconectando em ${delay / 1000}s...`);
  setTimeout(connectToWhatsApp, delay);
};

const connectToWhatsApp = async () => {
  const logger = pino({ level: "warn" }); // "silent" = logs limpos; "warn" = vê erros de ack
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    auth: state,
    browser: Browsers.macOS("Chrome"), // 🔥 "Chrome" resolve erro 428. NÃO usar "Desktop"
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
        console.log("\n❌ Sessão deslogada (loggedOut). Exclua 'sessions' e reinicie.");
        return;
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        console.log("\n❌ Sessão substituída por outro dispositivo. Feche o WhatsApp Web em outro lugar.");
        return;
      }

      if (statusCode === DisconnectReason.badSession) {
        clearSession();
        attempt = 0;
        console.log("\n🧹 Sessão inválida. Escaneie um novo QR Code para relinkar.");
        return;
      }

      // 515 (restartRequired) é NORMAL: o Baileys reinicia uma vez p/ carregar config nova.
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

  // Log de ack para CONFIRMAR entrega (status 1=PENDING, 2=SENT, 3=DELIVERED)
  sock.ev.on("messages.update", (updates) => {
    for (const u of updates) {
      const st = u.status;
      const errInfo = u.messageStubParameters?.[0] || u.ack || "";
      if (st !== undefined) {
        console.log(`[ack] status=${st} p/ ${u.key?.remoteJid} id=${u.key?.id}${errInfo ? ` extra=${errInfo}` : ""}`);
      }
    }
  });

  return sock;
};

connectToWhatsApp();
```

---

## 4. messageHandler.js (padrão corrigido)

```js
import { getReplyFromBot } from "../services/botService.js";
import { OWNER_NUMBER } from "../config.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const safeSend = async (sock, jid, content, options = {}) => {
  const trySend = async () => {
    const result = await sock.sendMessage(jid, content, options);
    console.log(`[safeSend] sendMessage retornou status=${result?.status} para ${jid}`);
    return result;
  };
  try {
    await trySend();
  } catch (err) {
    console.error(`[safeSend] Erro ao enviar para ${jid}:`, err?.message || err);
    await sleep(2000);
    try {
      await trySend();
    } catch (retryErr) {
      console.error(`[safeSend] Retry também falhou para ${jid}:`, retryErr?.message || retryErr);
    }
  }
};

export const handleMessage = async (sock, msg) => {
  try {
    if (msg.key?.remoteJid === "status@broadcast") return;
    if (msg.key?.fromMe) return;

    const text =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.imageMessage?.caption ||
      msg.message?.videoMessage?.caption ||
      "";

    if (!text.trim()) {
      console.log("[handler] Mensagem sem texto ignorada. Tipo:", Object.keys(msg.message || {}));
      return;
    }

    const jid = msg.key.remoteJid;
    const sender = (msg.key.participant || jid || "").split("@")[0];
    console.log(`[handler] Mensagem de ${sender}: "${text}"`);

    const { reply, alertOwner } = getReplyFromBot(text);
    console.log(`[handler] Resposta gerada: "${reply}" (alertar dono: ${alertOwner})`);

    await safeSend(sock, jid, { text: reply }, { quoted: msg });
    console.log(`[handler] Resposta enviada para ${jid}`);

    if (alertOwner && OWNER_NUMBER) {
      const ownerJid = OWNER_NUMBER + "@s.whatsapp.net";
      const source = jid.endsWith("@g.us") ? "no grupo" : "privado";
      const info = `*Nova mensagem para atendimento humano:*\n\nDe: *${sender || "desconhecido"}*\nCanal: ${source}\n\nMensagem: "${text}"`;
      await safeSend(sock, ownerJid, { text: info });
      console.log(`[handler] Alerta enviado para owner`);
    }
  } catch (err) {
    console.error("[handler] Erro não tratado em handleMessage:", err?.message || err);
  }
};
```

---

## 5. CONFIG (config.js)

```js
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SESSION_DIR = path.join(__dirname, "..", "sessions");

// ⚠️ Número que RECEBE o alerta de atendimento humano.
// Deve ser um número que JÁ tem conversa com o número do bot (contato "quente"),
// senão o WhatsApp pode bloquear o envio (463/timelock).
export const OWNER_NUMBER = "5586XXXXXXXXX";
```

---

## 6. GOTCHAS / LIÇÕES APRENDIDAS (LEIA ANTES DE MONTAR OUTRO BOT)

### Mensagem presa em `status=1` (PENDING) → não chega
- É o **erro 463** (tc-token / reach-out timelock).
- **Solução:** usar Baileys `7.0.0-rc13+`. As versões `6.7.x` não têm tc-token.

### Erro 428 "Connection Terminated" antes de gerar QR
- Causa: **browser string `Desktop` rejeitado** nas versões rc.
- **Solução:** `browser: Browsers.macOS("Chrome")`. Teste também `Browsers.windows("Chrome")`.

### Erro 463 quando contato tem LID
- No rc13 o envio é roteado automaticamente; não precisa de fix manual.
- Se aparecer `...@lid` no log do envio, está correto (use o `msg.key.remoteJid` da mensagem recebida, NÃO o número PN).

### QR code não escaneável via redirecionamento de terminal
- Use o terminal REAL do usuário, não console redirecionado/interface de chat.
- Alternativa: código de pareamento (`requestPairingCode`) — digitar 8 dígitos em "Vincular com número de telefone".

### "Bad MAC" / "Failed to decrypt message"
- Sessão corrompida (libsignal dessincronizado).
- **Solução:** apagar pasta `sessions/` e re-escanear o QR.

### Sessão não é portável entre versões grandes do Baileys
- Ao trocar de 6.7.x para 7.x-rc, apague `sessions/` e re-paree.
- Nunca rode 2 instâncias do mesmo número ao mesmo tempo → 440 (connectionReplaced) e risco de BAN.

### Loop de reconexão = risco de ban
- Usar SEMPRE backoff exponencial com teto (máx 60s) e guarda de tentativas.
- Nunca reconectar desenfreado a cada 5s fixos.

### Código 515 (restartRequired) é normal
- O Baileys reinicia a conexão uma vez após conectar. Auto-reconecta. Não é erro.

### Versão que não deve ser usada (segurança)
- `7.0.0-rc11` tem vulnerabilidade zero-day (GHSA-qvv5-jq5g-4cgg). Ir de rc10 para rc12+.

---

## 7. CHECKLIST RÁPIDO PARA NOVO CHATBOT

- [ ] Node 20+ instalado (`node --version`)
- [ ] `npm install @whiskeysockets/baileys@7.0.0-rc13 pino qrcode-terminal`
- [ ] `index.js`: `Browsers.macOS("Chrome")`
- [ ] `index.js`: backoff exponencial (1s→60s) no reconnect
- [ ] `messageHandler.js`: `safeSend` com retry + log do status
- [ ] `messageHandler.js`: extrair texto de `conversation`, `extendedTextMessage`, captions de imagem/vídeo
- [ ] `messageHandler.js` + listener `messages.upsert`: try/catch sempre (erro engolido = diagnóstico impossível)
- [ ] Logger de ack (`messages.update`) para confirmar status 2/3
- [ ] `OWNER_NUMBER` = número com conversa existente com o bot
- [ ] Teste: enviar msg → log mostra `status=1` depois `status=2` → `status=3` = entregue
- [ ] Em caso de 428 → conferir browser string; em caso de 463 persistente → conferir versão do Baileys