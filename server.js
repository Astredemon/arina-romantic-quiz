import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
app.use(express.json({limit:"10kb"}));
app.use(express.static(path.join(__dirname,"public")));

let notified = false;
app.post("/api/answer", async (req,res) => {
  if (req.body?.answer !== "yes") return res.status(400).json({ok:false});
  if (notified) return res.json({ok:true,duplicate:true});
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.json({ok:true,notificationConfigured:false});
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({chat_id:chatId,text:"💗 Арина согласилась стать твоей девушкой!"})
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error("Telegram API rejected the message");
    notified = true;
    return res.json({ok:true,notificationSent:true});
  } catch (error) {
    console.error("Telegram notification failed:", error.message);
    return res.status(502).json({ok:false,notificationSent:false});
  }
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`Сайт запущен: http://localhost:${PORT}`));
