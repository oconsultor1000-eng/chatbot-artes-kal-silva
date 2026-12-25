import { getReplyFromBot } from "../services/botService.js";
import { transcreverAudio } from "../services/audioService.js";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import fs from "fs";
import { OWNER_NUMBER, HANDOFF_PAUSE_MS, HANDOFF_FILE } from "../config.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const loadHandoffPauses = () => {
  try {
    return JSON.parse(fs.readFileSync(HANDOFF_FILE, "utf8"));
  } catch {
    return {};
  }
};

const handoffPauses = loadHandoffPauses();

const saveHandoffPauses = () => {
  try {
    fs.writeFileSync(HANDOFF_FILE, JSON.stringify(handoffPauses, null, 2));
  } catch (err) {
    console.error("[handler] Erro ao salvar pausas de atendimento:", err?.message || err);
  }
};

const safeSend = async (sock, jid, content, options = {}) => {
  const trySend = async () => {
    const result = await sock.sendMessage(jid, content, options);
    console.log(`[safeSend] status=${result?.status} para ${jid}`);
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
      console.error(`[safeSend] Retry falhou para ${jid}:`, retryErr?.message || retryErr);
    }
  }
};

const sendWithTyping = async (sock, jid, text, options = {}) => {
  try {
    const typingDuration = Math.min(text.length * 30, 3000);

    await sock.sendPresenceUpdate("composing", jid);
    await sleep(typingDuration);
    await sock.sendPresenceUpdate("paused", jid);

    await safeSend(sock, jid, { text }, options);
  } catch (err) {
    console.error(`[sendWithTyping] Erro ao enviar com digitação para ${jid}:`, err?.message || err);
  }
};

export const handleMessage = async (sock, msg) => {
  try {
    if (msg.key?.remoteJid === "status@broadcast") return;
    if (msg.key?.fromMe) return;

    const jid = msg.key.remoteJid;

    // BLOQUEIA GRUPOS E COMUNIDADES
    if (jid.endsWith("@g.us")) {
      console.log(`[handler] Mensagem de grupo ${jid} ignorada.`);
      return;
    }
    if (jid.endsWith("@newsletter")) {
      console.log(`[handler] Mensagem de comunidade ${jid} ignorada.`);
      return;
    }

    const pausedUntil = handoffPauses[jid];
    if (pausedUntil) {
      if (Date.now() < pausedUntil) {
        console.log(
          `[handler] ${jid} em pausa (atendimento humano) até ${new Date(pausedUntil).toLocaleString("pt-BR")}. Mensagem ignorada.`
        );
        return;
      }
      delete handoffPauses[jid];
      saveHandoffPauses();
      console.log(`[handler] Pausa de 48h expirada para ${jid}. Atendimento automático retomado.`);
    }

    let text =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.imageMessage?.caption ||
      msg.message?.videoMessage?.caption ||
      "";

    if (!text && msg.message?.audioMessage) {
      console.log("[handler] Áudio recebido, transcrevendo...");
      try {
        const buffer = await downloadMediaMessage(msg, "buffer", {});
        text = await transcreverAudio(buffer);
        console.log(`[handler] Áudio transcrito: "${text}"`);
      } catch (err) {
        console.error("[handler] Erro ao transcrever áudio:", err?.message || err);
        return;
      }
    }

    if (!text?.trim()) {
      console.log("[handler] Mensagem sem texto ignorada. Tipo:", Object.keys(msg.message || {}));
      return;
    }

    const sender = (msg.key.participant || jid || "").split("@")[0];
    console.log(`[handler] Mensagem de ${sender}: "${text}"`);

    const { reply, alertOwner, handoff } = await getReplyFromBot(sender, text);
    console.log(`[handler] Resposta gerada: "${reply}" | alertar dono: ${alertOwner}`);

    await sendWithTyping(sock, jid, reply, { quoted: msg });
    console.log(`[handler] Resposta enviada para ${jid}`);

    if (handoff) {
      handoffPauses[jid] = Date.now() + HANDOFF_PAUSE_MS;
      saveHandoffPauses();
      console.log(
        `[handler] Encaminhado ao atendimento humano. Bot em silêncio por 48h com ${jid} (até ${new Date(handoffPauses[jid]).toLocaleString("pt-BR")}).`
      );
    }

    if (alertOwner && OWNER_NUMBER) {
      const ownerJid = OWNER_NUMBER + "@s.whatsapp.net";
      const info = `*Nova mensagem para atendimento humano:*\n\nDe: *${sender || "desconhecido"}*\nCanal: privado\nTema: ${text}\n\nMensagem: "${text}"`;
      await safeSend(sock, ownerJid, { text: info });
      console.log(`[handler] Alerta enviado para owner`);
    }
  } catch (err) {
    console.error("[handler] Erro em handleMessage:", err?.message || err);
  }
};
