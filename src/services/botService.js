import { ATENDIMENTO } from "../config.js";

const userStates = new Map();
const conversationHistory = new Map();
const MAX_HISTORY = 10;

const MENU_PRINCIPAL = `Olá! 👋 Bem-vindo ao assistente de Kal Silva — Artes Manuais e Digitais. 🎨

Com o que posso te ajudar hoje?

*1* — 🖼️ Obras de Arte
   Desenhos, pinturas e criações manuais do artista.

*2* — 🎓 Cursos de Arte
   Conheça os cursos disponíveis.

*3* — 💻 Projetos Digitais
   Fotos e vídeos por IA, criação de sites, aplicativos e chatbots.

*9* — 🔗 Links Rápidos
   Acesse todos os portfólios e sites.

*0* — 💬 Outro assunto
   Falar sobre algo diferente dos temas acima.

_Digite o número da opção desejada._`;

const LINKS_RAPIDOS = `🔗 *Links Rápidos*

📸 *Galeria de Artes:*
https://sites.google.com/view/artesgalerycicau/início

🎨 *Cursos e Bio:*
https://biodeartesdkalsilva.netlify.app

💻 *Portfólios Digitais:*
• https://kal-art-studio.lovable.app/
• https://kal-art-hub.lovable.app/
• https://parceirobolten.netlify.app/

Digite *menu* para voltar ao menu principal.`;

export function getReplyFromBot(sender, messageText) {
  const normalizedText = messageText.toLowerCase().trim();
  const currentState = userStates.get(sender) || "MENU_PRINCIPAL";

  if (["oi", "oii", "olá", "ola", "menu", "bom dia", "boa tarde", "boa noite", "iniciar", "start", "ajuda", "voltar"].includes(normalizedText)) {
    userStates.set(sender, "MENU_PRINCIPAL");
    return MENU_PRINCIPAL;
  }

  if (normalizedText === "0") {
    return `💬 *Atendimento Pessoal*

Para falar diretamente com o Kal sobre assuntos pessoais ou outros temas:

📱 WhatsApp: wa.me/5586981368849

Estou à disposição! 😊`;
  }

  if (normalizedText === "9") {
    userStates.set(sender, "LINKS_RAPIDOS");
    return LINKS_RAPIDOS;
  }

  if (normalizedText === "1") {
    userStates.set(sender, "OBRAS_ARTE");
    return `🖼️ *Obras de Arte*

Acesse a galeria completa:
https://sites.google.com/view/artesgalerycicau/início

Para encomendar uma obra ou tirar dúvidas, fale diretamente com o artista:
wa.me/${ATENDIMENTO.artes}

Digite *0* para voltar ao menu.`;
  }

  if (normalizedText === "2") {
    userStates.set(sender, "CURSOS_ARTE");
    return `🎓 *Cursos de Arte*

Conheça os cursos:
https://biodeartesdkalsilva.netlify.app

Para informações sobre matrículas e valores:
wa.me/${ATENDIMENTO.artes}

Digite *0* para voltar ao menu.`;
  }

  if (normalizedText === "3") {
    userStates.set(sender, "PROJETOS_DIGITAIS");
    return `💻 *Projetos Digitais*

Veja os portfólios:
• https://kal-art-studio.lovable.app/
• https://kal-art-hub.lovable.app/
• https://parceirobolten.netlify.app/

Para orçamento personalizado:
wa.me/${ATENDIMENTO.digital}

Digite *0* para voltar ao menu.`;
  }

  return `Desculpa, não entendi. Digite *menu* para ver as opções.`;
}

export function resetUserState(sender) {
  userStates.delete(sender);
  conversationHistory.delete(sender);
}