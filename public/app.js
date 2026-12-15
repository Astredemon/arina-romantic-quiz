const $ = (id) => document.getElementById(id);
const questions = [
  {level:"Лёгкий уровень",pill:"ЛЁГКИЙ",kind:"easy",question:"Как меня зовут?",answers:["Дима","Тима"],correct:0},
  {level:"Лёгкий уровень",pill:"ЛЁГКИЙ",kind:"easy",question:"Через какую программу я помогал тебе настраивать ноутбук?",answers:["AnyDesk","Skype"],correct:0},
  {level:"Средний уровень",pill:"СРЕДНИЙ",kind:"medium",question:"Как зовут моего друга и какая у него фамилия?",answers:["Алексей Никитин","Иван Демчюк"],correct:1},
  {level:"Средний уровень",pill:"СРЕДНИЙ",kind:"medium",question:"Какой у меня ник в Steam?",answers:["s0rrow","Шаббит Хапаев"],correct:0},
  {level:"Сложный уровень",pill:"СЛОЖНЫЙ",kind:"hard",question:"Когда мы познакомились?",answers:["12 ноября","23 октября"],correct:1}
];

let index = 0;
let locked = false;
let notificationSent = false;
let voiceEnabled = true;
let activeAudio = null;
let activeResolve = null;
let openingFinal = false;

const particleRoot = $("particles");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const voiceToggle = $("voiceToggle");
const voiceToggleText = $("voiceToggleText");
const speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

const clips = {
  intro: ["intro.mp3", "Привет! Я приготовил для тебя небольшой сюрприз. Надеюсь, тебе понравится. Давай начнём!"],
  questions: [
    ["question-1.mp3", "Первый вопрос. Как меня зовут?"],
    ["question-2.mp3", "Второй вопрос. Через какую программу я помогал тебе настраивать ноутбук?"],
    ["question-3.mp3", "Третий вопрос. Как зовут моего друга и какая у него фамилия?"],
    ["question-4.mp3", "Четвёртый вопрос. Какой у меня ник в Стиме?"],
    ["question-5.mp3", "Пятый вопрос. Когда мы познакомились?"]
  ],
  wrong: ["wrong-answer.mp3", "Ой, кажется, ты ошиблась! Попробуй ещё раз."],
  correct: ["correct-answer.mp3", "Правильно! Ты большая умничка!"],
  interlude: ["interlude.mp3", "Вот мы и добрались до последнего вопроса. Он немного отличается от остальных."],
  final: ["final-question.mp3", "Итак... Я хочу спросить тебя кое о чём. Ты будешь моей девушкой?"],
  yes: ["yes-result.mp3", "Ура! Ты даже не представляешь, насколько я счастлив! Я очень тебя люблю!"],
  no: ["no-result.mp3", "Ничего страшного. Я всё равно рад, что ты прошла этот тест. ❤️"]
};

function floatingHearts(count=16, symbols=["♥","♡","✧"]) {
  if (reducedMotion) return;
  for (let i=0;i<count;i++) {
    const el=document.createElement("span");
    el.className="floaty";
    el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
    el.style.left=Math.random()*100+"%";
    el.style.fontSize=(10+Math.random()*18)+"px";
    el.style.animationDuration=(9+Math.random()*12)+"s";
    el.style.animationDelay=(Math.random()*5)+"s";
    el.style.setProperty("--drift",(Math.random()*120-60)+"px");
    particleRoot.appendChild(el);
    setTimeout(()=>el.remove(),23000);
  }
}
floatingHearts(22);
setInterval(()=>floatingHearts(7),4200);

function show(id) {
  document.querySelectorAll(".scene").forEach(s=>s.classList.add("hidden"));
  $(id).classList.remove("hidden");
}

function stopSpeech() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime=0;
    activeAudio=null;
  }
  if (speechSupported) window.speechSynthesis.cancel();
  if (activeResolve) {
    const resolve=activeResolve;
    activeResolve=null;
    resolve();
  }
}

function speakFallback(text) {
  if (!speechSupported || !text) return Promise.resolve();
  return new Promise(resolve=>{
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang="ru-RU";
    utterance.rate=0.94;
    utterance.pitch=1.03;
    utterance.volume=1;
    utterance.onend=()=>resolve();
    utterance.onerror=()=>resolve();
    window.speechSynthesis.speak(utterance);
  });
}

function playVoice(key, questionIndex) {
  if (!voiceEnabled) return Promise.resolve();
  const [filename, fallbackText]=key==="questions" ? clips.questions[questionIndex] : clips[key];
  stopSpeech();
  return new Promise(resolve=>{
    let finished=false;
    const finish=()=>{
      if (finished) return;
      finished=true;
      if (activeAudio===audio) activeAudio=null;
      if (activeResolve===finish) activeResolve=null;
      resolve();
    };
    const audio=new Audio("/audio/"+filename);
    activeAudio=audio;
    activeResolve=finish;
    audio.preload="auto";
    audio.addEventListener("ended",finish,{once:true});
    audio.addEventListener("error",async()=>{
      if (activeAudio===audio) activeAudio=null;
      if (activeResolve===finish) activeResolve=null;
      if (finished) return;
      finished=true;
      await speakFallback(fallbackText);
      resolve();
    },{once:true});
    audio.play().catch(async()=>{
      if (activeAudio===audio) activeAudio=null;
      if (activeResolve===finish) activeResolve=null;
      if (finished) return;
      finished=true;
      await speakFallback(fallbackText);
      resolve();
    });
  });
}

voiceToggle.setAttribute("aria-pressed","true");
voiceToggle.classList.add("active");
voiceToggleText.textContent="Озвучка включена";
voiceToggle.addEventListener("click",()=>{
  voiceEnabled=!voiceEnabled;
  voiceToggle.setAttribute("aria-pressed",String(voiceEnabled));
  voiceToggle.classList.toggle("active",voiceEnabled);
  voiceToggleText.textContent=voiceEnabled?"Озвучка включена":"Включить озвучку";
  if (!voiceEnabled) stopSpeech();
});

async function beginQuiz() {
  const note=$("introNote");
  if (note.dataset.started==="true") return;
  note.dataset.started="true";
  note.style.pointerEvents="none";
  $("introEnvelope").style.pointerEvents="none";
  await playVoice("intro");
  show("quiz");
  await renderQuestion();
}

function runIntro() {
  const env=$("introEnvelope").querySelector(".envelope");
  setTimeout(()=>env.classList.add("open"),650);
  setTimeout(()=>$("introNote").classList.add("show"),1450);
  setTimeout(()=>$("introNote").classList.add("flip"),3500);
  $("introNote").style.cursor="pointer";
  $("introNote").style.pointerEvents="auto";
  $("introEnvelope").style.cursor="pointer";
  $("introEnvelope").setAttribute("role","button");
  $("introEnvelope").setAttribute("tabindex","0");
  $("introEnvelope").setAttribute("aria-label","Нажми на конверт, чтобы начать викторину");
  $("introEnvelope").addEventListener("click",beginQuiz);
  $("introEnvelope").addEventListener("keydown",event=>{
    if (event.key==="Enter" || event.key===" ") {
      event.preventDefault();
      beginQuiz();
    }
  });
  $("introNote").setAttribute("role","button");
  $("introNote").setAttribute("tabindex","0");
  $("introNote").setAttribute("aria-label","Нажми, чтобы начать викторину");
  $("introNote").addEventListener("click",beginQuiz);
  $("introNote").addEventListener("keydown",event=>{
    if (event.key==="Enter" || event.key===" ") {
      event.preventDefault();
      beginQuiz();
    }
  });
}

async function renderQuestion() {
  const q=questions[index];
  locked=true;
  $("counter").textContent=`Вопрос ${index+1} из 5`;
  $("progressFill").style.width=((index+1)/5*100)+"%";
  $("level").textContent=q.level;
  $("levelPill").textContent=q.pill;
  $("levelPill").className="level-pill "+q.kind;
  $("question").textContent=q.question;
  $("feedback").textContent="";
  $("feedback").className="feedback";
  const list=$("answers");
  list.innerHTML="";
  q.answers.forEach((answer,i)=>{
    const b=document.createElement("button");
    b.className="answer-btn";
    b.textContent=answer;
    b.disabled=true;
    b.addEventListener("click",()=>chooseAnswer(i,b));
    list.appendChild(b);
  });
  const card=$("questionCard");
  card.style.animation="none";
  void card.offsetWidth;
  card.style.animation="";
  await playVoice("questions", index);
  if (!$("quiz").classList.contains("hidden")) {
    locked=false;
    [...list.children].forEach(b=>b.disabled=false);
  }
}

async function chooseAnswer(choice,button) {
  if (locked) return;
  const q=questions[index];
  if (choice!==q.correct) {
    locked=true;
    button.classList.add("wrong");
    $("feedback").textContent="Не совсем! Попробуй ещё раз ❤️";
    $("feedback").className="feedback bad";
    await playVoice("wrong");
    button.classList.remove("wrong");
    if (!$("quiz").classList.contains("hidden")) locked=false;
    return;
  }
  locked=true;
  button.classList.add("correct");
  [...$("answers").children].forEach(b=>b.disabled=true);
  $("feedback").textContent="Правильно! ❤️";
  $("feedback").className="feedback good";
  floatingHearts(10,["♥","♡","💗"]);
  await playVoice("correct");
  await new Promise(resolve=>setTimeout(resolve,350));
  if (index===4) await showInterlude();
  else {
    index++;
    await renderQuestion();
  }
}

async function showInterlude() {
  show("interlude");
  const env=$("interludeEnvelope").querySelector(".envelope");
  const paper=$("letterOpenFinal");
  paper.disabled=true;
  setTimeout(()=>env.classList.add("open"),500);
  await playVoice("interlude");
  paper.disabled=false;
  paper.setAttribute("aria-label","Нажми на письмо, чтобы открыть последний вопрос");
}

$("letterOpenFinal").addEventListener("click",async()=>{
  if (openingFinal || $("letterOpenFinal").disabled) return;
  openingFinal=true;
  $("letterOpenFinal").disabled=true;
  $("interludeEnvelope").querySelector(".envelope").classList.remove("open");
  floatingHearts(18,["♥","♡","✧"]);
  await new Promise(resolve=>setTimeout(resolve,900));
  show("final");
  await playVoice("final");
});

function rain(symbols,amount=48) {
  for (let i=0;i<amount;i++) {
    const el=document.createElement("span");
    el.className="confetti";
    el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
    el.style.left=Math.random()*100+"%";
    el.style.fontSize=(14+Math.random()*25)+"px";
    el.style.animationDuration=(4+Math.random()*5)+"s";
    el.style.animationDelay=(Math.random()*2)+"s";
    el.style.setProperty("--x",(Math.random()*160-80)+"px");
    el.style.setProperty("--rot",(Math.random()*600-300)+"deg");
    particleRoot.appendChild(el);
    setTimeout(()=>el.remove(),11000);
  }
}

$("yesBtn").addEventListener("click",async()=>{
  if (notificationSent) return;
  notificationSent=true;
  document.body.classList.add("celebrate");
  show("result");
  $("resultIcon").textContent="💗";
  $("resultTitle").textContent="Спасибо, Арина, ты самая лучшая! ❤️";
  $("resultText").textContent="Я очень рад, что ты согласилась! 💗";
  playVoice("yes");
  rain(["💗","❤️","💕","♥","✨","💖"],65);
  try {
    await fetch("/api/answer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({answer:"yes"})});
  } catch(e) {
    // Сайт работает и без настройки уведомлений.
  }
});

$("noBtn").addEventListener("click",()=>{
  document.body.classList.add("sad");
  show("result");
  $("resultIcon").textContent="😢";
  $("resultTitle").textContent="Ох, это как-то грустно...";
  $("resultText").textContent="Надеюсь, мы останемся друзьями 😢";
  playVoice("no");
  rain(["😭","😢","🥺"],30);
});

runIntro();
