const $ = (id) => document.getElementById(id);
const questions = [
  {level:"Лёгкий уровень",pill:"ЛЁГКИЙ",kind:"easy",question:"Как меня зовут?",answers:["Дима","Тима"],correct:0},
  {level:"Лёгкий уровень",pill:"ЛЁГКИЙ",kind:"easy",question:"Через какую программу я помогал тебе настраивать ноутбук?",answers:["AnyDesk","Skype"],correct:0},
  {level:"Средний уровень",pill:"СРЕДНИЙ",kind:"medium",question:"Как зовут моего друга и какая у него фамилия?",answers:["Алексей Никитин","Иван Демчюк"],correct:1},
  {level:"Средний уровень",pill:"СРЕДНИЙ",kind:"medium",question:"Какой у меня ник в Steam?",answers:["s0rrow","Шаббит Хапаев"],correct:0},
  {level:"Сложный уровень",pill:"СЛОЖНЫЙ",kind:"hard",question:"Когда мы познакомились?",answers:["12 ноября","23 октября"],correct:1}
];
let index = 0, locked = false, notificationSent = false;
let voiceEnabled = false;
let russianVoices = [];
const particleRoot = $("particles");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function floatingHearts(count=16, symbols=["♥","♡","✧"]) {
  if (reducedMotion) return;
  for(let i=0;i<count;i++){
    const el=document.createElement("span"); el.className="floaty";
    el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
    el.style.left=Math.random()*100+"%";
    el.style.fontSize=(10+Math.random()*18)+"px";
    el.style.animationDuration=(9+Math.random()*12)+"s";
    el.style.animationDelay=(Math.random()*5)+"s";
    el.style.setProperty("--drift",(Math.random()*120-60)+"px");
    particleRoot.appendChild(el); setTimeout(()=>el.remove(),23000);
  }
}
floatingHearts(22);
setInterval(()=>floatingHearts(7),4200);

function show(id){document.querySelectorAll(".scene").forEach(s=>s.classList.add("hidden"));$(id).classList.remove("hidden")}

// ElevenLabs prerecorded voice clips. If audio files have not been generated yet,
// the browser's built-in Russian speech is used as a fallback.
const voiceToggle = $("voiceToggle");
const voiceToggleText = $("voiceToggleText");
const speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
let activeAudio = null;

const questionSpeech = [
  "Вопрос 1 из пяти. Как меня зовут? Варианты ответа: Дима или Тима.",
  "Вопрос 2 из пяти. Через какую программу я помогал тебе настраивать ноутбук? Варианты ответа: Энидеск или Скайп.",
  "Вопрос 3 из пяти. Как зовут моего друга и какая у него фамилия? Варианты ответа: Алексей Никитин или Иван Демчюк.",
  "Вопрос 4 из пяти. Какой у меня ник в Стиме? Варианты ответа: сорроу или Шаббит Хапаев.",
  "Вопрос 5 из пяти. Когда мы познакомились? Варианты ответа: двенадцатого ноября или двадцать третьего октября."
];

const yesSpeech = "Спасибо, Арина, ты самая лучшая! Я очень рад, что ты согласилась!";
const noSpeech = "Ох, это как-то грустно. Надеюсь, мы останемся друзьями.";

const voiceClips = {
  "Привет, Арина! Это небольшая викторина о тебе и обо мне. Давай же начнём!": "intro.mp3",
  [questionSpeech[0]]: "question-1.mp3",
  [questionSpeech[1]]: "question-2.mp3",
  [questionSpeech[2]]: "question-3.mp3",
  [questionSpeech[3]]: "question-4.mp3",
  [questionSpeech[4]]: "question-5.mp3",
  "Не совсем. Попробуй ещё раз.": "wrong-answer.mp3",
  "Правильно!": "correct-answer.mp3",
  "Ты прошла все пять вопросов. Остался только один, самый важный. Нажми на белое письмо.": "interlude.mp3",
  "Арина, ты будешь моей девушкой?": "final-question.mp3",
  [yesSpeech]: "yes-result.mp3",
  [noSpeech]: "no-result.mp3"
};

function stopSpeech() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (speechSupported) window.speechSynthesis.cancel();
}

function fallbackSpeak(text) {
  if (!speechSupported || !text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ru-RU";
  utterance.rate = 0.94;
  utterance.pitch = 1.03;
  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
}

function speak(text) {
  if (!voiceEnabled || !text) return;
  stopSpeech();
  const filename = voiceClips[text];
  if (!filename) {
    fallbackSpeak(text);
    return;
  }
  const audio = new Audio(`/audio/${filename}`);
  activeAudio = audio;
  audio.preload = "auto";
  audio.playbackRate = 1; // Speed is already applied during ElevenLabs generation.
  if ("preservesPitch" in audio) audio.preservesPitch = true;
  audio.addEventListener("ended", () => { if (activeAudio === audio) activeAudio = null; }, { once: true });
  audio.addEventListener("error", () => {
    if (activeAudio === audio) activeAudio = null;
    fallbackSpeak(text);
  }, { once: true });
  audio.play().catch(() => {
    if (activeAudio === audio) activeAudio = null;
    fallbackSpeak(text);
  });
}

function currentSceneSpeech(){
  if(!$("intro").classList.contains("hidden")) return "Привет, Арина! Это небольшая викторина о тебе и обо мне. Давай же начнём!";
  if(!$("quiz").classList.contains("hidden")) return questionSpeech[index];
  if(!$("interlude").classList.contains("hidden")) return "Ты прошла все пять вопросов. Остался только один, самый важный. Нажми на белое письмо.";
  if(!$("final").classList.contains("hidden")) return "Арина, ты будешь моей девушкой?";
  if(!$("result").classList.contains("hidden")) return document.body.classList.contains("celebrate") ? yesSpeech : noSpeech;
  return "";
}

voiceToggle.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  voiceToggle.setAttribute("aria-pressed", String(voiceEnabled));
  voiceToggle.classList.toggle("active", voiceEnabled);
  voiceToggleText.textContent = voiceEnabled ? "Озвучка включена" : "Включить озвучку";
  if (voiceEnabled) speak(currentSceneSpeech());
  else stopSpeech();
});

function runIntro(){
  const env=$("introEnvelope").querySelector(".envelope");
  setTimeout(()=>env.classList.add("open"),650);
  setTimeout(()=>{$("introNote").classList.add("show")},1450);
  setTimeout(()=>{$("introNote").classList.add("flip")},3500);
  setTimeout(()=>{$("introNote").style.opacity="0";$("introNote").style.transform="translateY(30px) scale(.8)"},5400);
  setTimeout(()=>{show("quiz");renderQuestion()},6350);
}
function renderQuestion(){
  const q=questions[index];locked=false;
  $("counter").textContent=`Вопрос ${index+1} из 5`;
  $("progressFill").style.width=((index+1)/5*100)+"%";
  $("level").textContent=q.level;$("levelPill").textContent=q.pill;$("levelPill").className="level-pill "+q.kind;
  $("question").textContent=q.question;$("feedback").textContent="";$("feedback").className="feedback";
  const list=$("answers");list.innerHTML="";
  q.answers.forEach((answer,i)=>{
    const b=document.createElement("button");b.className="answer-btn";b.textContent=answer;
    b.addEventListener("click",()=>chooseAnswer(i,b));list.appendChild(b);
  });
  const card=$("questionCard");card.style.animation="none";void card.offsetWidth;card.style.animation="";
  speak(questionSpeech[index]);
}
function chooseAnswer(choice,button){
  if(locked)return;
  const q=questions[index];
  if(choice!==q.correct){
    button.classList.add("wrong");$("feedback").textContent="Не совсем! Попробуй ещё раз ❤️";$("feedback").className="feedback bad";
    speak("Не совсем. Попробуй ещё раз.");
    setTimeout(()=>button.classList.remove("wrong"),650);return;
  }
  locked=true;button.classList.add("correct");
  [...$("answers").children].forEach(b=>b.disabled=true);
  $("feedback").textContent="Правильно! ❤️";$("feedback").className="feedback good";
  speak("Правильно!");
  floatingHearts(10,["♥","♡","💗"]);
  setTimeout(()=>{if(index===4)showInterlude();else{index++;renderQuestion()}},voiceEnabled?1650:1150);
}
function showInterlude(){
  show("interlude");
  speak("Ты прошла все пять вопросов. Остался только один, самый важный. Нажми на белое письмо.");
  const env=$("interludeEnvelope").querySelector(".envelope");
  const paper=$("letterOpenFinal");
  paper.disabled=true;
  setTimeout(()=>env.classList.add("open"),500);
  // Wait until the sheet has fully slid out of the envelope before enabling it.
  setTimeout(()=>{paper.disabled=false;paper.setAttribute("aria-label","Нажми на письмо, чтобы открыть последний вопрос")},2050);
}
let openingFinal=false;
$("letterOpenFinal").addEventListener("click",()=>{
  if(openingFinal || $("letterOpenFinal").disabled)return;
  openingFinal=true;
  $("letterOpenFinal").disabled=true;
  $("interludeEnvelope").querySelector(".envelope").classList.remove("open");
  floatingHearts(18,["♥","♡","✧"]);
  setTimeout(()=>{show("final");speak("Арина, ты будешь моей девушкой?")},900);
});
function rain(symbols,amount=48){
  for(let i=0;i<amount;i++){
    const el=document.createElement("span");el.className="confetti";el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
    el.style.left=Math.random()*100+"%";el.style.fontSize=(14+Math.random()*25)+"px";
    el.style.animationDuration=(4+Math.random()*5)+"s";el.style.animationDelay=(Math.random()*2)+"s";
    el.style.setProperty("--x",(Math.random()*160-80)+"px");el.style.setProperty("--rot",(Math.random()*600-300)+"deg");
    particleRoot.appendChild(el);setTimeout(()=>el.remove(),11000);
  }
}
$("yesBtn").addEventListener("click",async()=>{
  if(notificationSent)return;notificationSent=true;
  document.body.classList.add("celebrate");show("result");
  $("resultIcon").textContent="💗";$("resultTitle").textContent="Спасибо, Арина, ты самая лучшая! ❤️";
  $("resultText").textContent="Я очень рад, что ты согласилась! 💗";
  speak(yesSpeech);
  rain(["💗","❤️","💕","♥","✨","💖"],65);
  // Notification is optional. The server keeps the Telegram token out of browser code.
  try{await fetch("/api/answer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({answer:"yes"})})}catch(e){/* The site still works without notification setup. */}
});
$("noBtn").addEventListener("click",()=>{
  document.body.classList.add("sad");show("result");
  $("resultIcon").textContent="😢";$("resultTitle").textContent="Ох, это как-то грустно...";
  $("resultText").textContent="Надеюсь, мы останемся друзьями 😢";
  speak(noSpeech);
  rain(["😭","😢","🥺"],30);
});
runIntro();
