import Groq from "groq-sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function transcreverAudio(buffer) {
  const tempPath = path.join(__dirname, `temp_${Date.now()}.ogg`);
  fs.writeFileSync(tempPath, buffer);

  try {
    const transcription = await groq.audio.transcriptions.create({
      file: fs.createReadStream(tempPath),
      model: "whisper-large-v3",
      language: "pt",
      response_format: "text",
    });
    return transcription;
  } finally {
    fs.unlinkSync(tempPath);
  }
}
