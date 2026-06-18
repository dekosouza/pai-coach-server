require("dotenv").config();
const express = require("express");
const admin = require("firebase-admin");
const cron = require("node-cron");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(express.json());

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const usuarios = {};

const notificacoes = [
  { cron: "0 7 * * *",  titulo: "🌅 Bom dia, filho!", mensagem: "Já tomou 2 copos d'água? Café da manhã com proteína hoje!" },
  { cron: "0 10 * * *", titulo: "💪 Hora de se mexer!", mensagem: "Faz 3 séries de 10 flexões agora. Leva só 5 minutos!" },
  { cron: "0 12 * * *", titulo: "🥗 Almoço saudável!", mensagem: "Metade do prato com legumes. Seu corpo agradece." },
  { cron: "0 15 * * *", titulo: "📚 Aprenda algo hoje!", mensagem: "15 minutos de leitura ou 1 vídeo educativo. Vai lá!" },
  { cron: "0 18 * * *", titulo: "🦵 Agachamento!", mensagem: "3 séries de 15 agachamentos. Sem academia, sem desculpa." },
  { cron: "0 20 * * *", titulo: "🍽️ Jantar leve!", mensagem: "Janta leve hoje. Para de comer antes das 21h." },
  { cron: "0 21 * * *", titulo: "📵 Larga o celular!", mensagem: "Desliga as redes sociais agora. Vai dormir bem." },
  { cron: "0 22 * * *", titulo: "😴 Hora de dormir!", mensagem: "Celular longe da cama. Dorme bem, filho." },
];

notificacoes.forEach(({ cron: cronExpr, titulo, mensagem }) => {
  cron.schedule(cronExpr, async () => {
    const tokens = Object.values(usuarios).map(u => u.fcmToken).filter(Boolean);
    for (const token of tokens) {
      try {
        await admin.messaging().send({
          token,
          notification: { title: titulo, body: mensagem },
          android: { priority: "high", notification: { sound: "default" } },
        });
      } catch (err) { console.error("Erro notif:", err.message); }
    }
  }, { timezone: "America/Sao_Paulo" });
});

app.post("/registrar", (req, res) => {
  const { userId, fcmToken, nome } = req.body;
  if (!userId || !fcmToken) return res.status(400).json({ erro: "userId e fcmToken obrigatórios" });
  usuarios[userId] = { fcmToken, nome: nome || "Filho", historico: [] };
  res.json({ ok: true, mensagem: `${nome}, notificações ativadas!` });
});

app.post("/chat", async (req, res) => {
  const { userId, mensagem } = req.body;
  if (!usuarios[userId]) usuarios[userId] = { fcmToken: null, nome: "Filho", historico: [] };
  const usuario = usuarios[userId];
  usuario.historico.push({ role: "user", content: mensagem });
  if (usuario.historico.length > 20) usuario.historico = usuario.historico.slice(-20);
  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      system: `Você é o Pai Coach, um pai carinhoso e motivador brasileiro. Fala com afeto e firmeza. Máximo 3 frases. Começa com "filho".`,
      messages: usuario.historico,
    });
    const resposta = response.content[0].text;
    usuario.historico.push({ role: "assistant", content: resposta });
    res.json({ resposta });
  } catch (err) { res.status(500).json({ erro: err.message }); }
});

app.get("/", (req, res) => {
  res.json({ status: "✅ Pai Coach online", usuarios: Object.keys(usuarios).length });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🌱 Pai Coach rodando na porta ${PORT}`));
