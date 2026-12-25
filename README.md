# 🤖 chatbot-artes

Chatbot para WhatsApp usando **Node.js** e a biblioteca **[Baileys](https://github.com/WhiskeySockets/Baileys)**.

## 📦 Requisitos

- Node.js 18 ou superior
- npm

## 🚀 Instalação

```bash
npm install
```

## ⚙️ Configuração

Edite o arquivo `src/config.js` e preencha seu número (opcional, usado para validações de dono):

```js
export const OWNER_NUMBER = "5511999999999"; // Seu número com DDI + DDD
```

## ▶️ Como usar

```bash
npm start
```

Ou, em modo de desenvolvimento (com reinício automático):

```bash
npm run dev
```

Ao iniciar, um **QR Code** será exibido no terminal. Abra o WhatsApp no celular → **Dispositivos vinculados** → **Vincular um dispositivo** e escaneie o código.

A sessão fica salva na pasta `sessions/` para que você **não precise escanear o QR Code** a cada execução.

## 📁 Estrutura do projeto

```
chatbot-artes/
├── src/
│   ├── index.js                 # Ponto de entrada (conexão Baileys)
│   ├── config.js                # Configurações (pasta de sessão, número do dono)
│   ├── handlers/
│   │   └── messageHandler.js    # Processa mensagens recebidas
│   └── services/
│       └── botService.js        # Lógica das respostas do bot
├── sessions/                    # Credenciais de sessão (geradas automaticamente)
├── .gitignore
└── package.json
```

## 🛠️ Comandos do bot

| Comando | Descrição |
|---------|-----------|
| `oi` | Inicia a conversa |
| `horario` | Mostra a hora atual |
| `data` | Mostra a data atual |
| `sobre` | Fala sobre o bot |
| `ajuda` / `help` | Lista os comandos |

Digite qualquer outra coisa e o bot responderá com uma mensagem padrão.

## ⚠️ Aviso

Use o Baileys de forma responsável e em conformidade com os [Termos de Serviço do WhatsApp](https://www.whatsapp.com/legal/terms-of-service). Contas podem ser bloqueadas por uso indevido.
