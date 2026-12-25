import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function transcreverAudio(buffer) {
  const tempPath = path.join(__dirname, `temp_${Date.now()}.ogg`);
  fs.writeFileSync(tempPath, buffer);

  try {
    // Transcrição via Whisper removida - usar serviço humano ou mensagem de fallback
    return "Transcrição de áudio não disponível no momento. Por favor, envie o texto diretamente ou tente novamente mais tarde.";
  } finally {
    fs.unlinkSync(tempPath);
  }
}
