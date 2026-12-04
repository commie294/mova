const SAVE_KEY = "mova_vandrounik_full_v2";

    function createDefaultState(){
      return {
        xp: 0,
        currentLessonId: 1,
        completedLessons: [],
        unlockedWords: [],
        lessonBest: {},
        streak: 1,
        activeScreen: "home",
        dailyWordIndex: 0,
        uiLang: null,
        voiceURI: null,
        levelBand: "A0",
        placementLevel: null,
        placementDone: false,
        placementProgress: { index: 0, score: 0, answers: [] },
        unlockedLocations: ["station", "home"],
        storyFlags: [],
        playing: {
          lessonId: null,
          stepIndex: 0,
          errors: [],
          errorsCount: 0,
          earnedXp: 0,
          builderAnswer: [],
          hintUsed: false,
          lastFeedback: null
        }
      };
    }

    const state = createDefaultState();

    let audioCtx = null;
    let currentDictFilter = "all";

    function t(key){
      return STR[state.uiLang || "ru"][key] ?? key;
    }

    function normalize(str){
      return String(str)
        .toLowerCase()
        .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?«»"']/g, "")
        .replace(/[’']/g, "")
        .replace(/\s+/g, " ")
        .trim();
    }

    function shuffle(arr){
      const a = arr.slice();
      for(let i = a.length - 1; i > 0; i--){
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function uniqueWords(words){
      const map = new Map();
      words.forEach(w => map.set(w.by + "::" + w.ru, w));
      return [...map.values()];
    }

    function getRank(xp){
      if(xp >= 260) return state.uiLang === "be" ? "Суразмоўца" : "Собеседник";
      if(xp >= 140) return state.uiLang === "be" ? "Вандроўнік" : "Путешественник";
      if(xp >= 60) return state.uiLang === "be" ? "Пачатковец" : "Новичок+";
      return state.uiLang === "be" ? "Навічок" : "Новичок";
    }

    function getLessonById(id){
      return LESSONS.find(l => l.id === id);
    }

    function isLessonUnlocked(id){
      const lesson = getLessonById(id);
      if(!lesson) return false;
      const reqLessons = Array.isArray(lesson.unlockRequires) ? lesson.unlockRequires : [];
      const reqFlags = Array.isArray(lesson.requiredFlags) ? lesson.requiredFlags : [];
      const lessonsOk = reqLessons.every(req => state.completedLessons.includes(req));
      const flagsOk = reqFlags.every(flag => state.storyFlags.includes(flag));
      return lessonsOk && flagsOk;
    }

    function getNextUnlockedLessonId(){
      const firstIncompleteUnlocked = LESSONS.find(lesson => isLessonUnlocked(lesson.id) && !state.completedLessons.includes(lesson.id));
      return firstIncompleteUnlocked ? firstIncompleteUnlocked.id : LESSONS[LESSONS.length - 1].id;
    }

    function getLessonStatus(id){
      if(state.completedLessons.includes(id)) return "done";
      const currentId = getNextUnlockedLessonId();
      if(isLessonUnlocked(id) && id === currentId) return "current";
      if(isLessonUnlocked(id)) return "open";
      return "locked";
    }

    function initAudio(){
      if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    function playCorrectSound(){
      initAudio();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = "sine";
      o.frequency.setValueAtTime(660, audioCtx.currentTime);
      o.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12);
      g.gain.setValueAtTime(0.14, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);
      o.start();
      o.stop(audioCtx.currentTime + 0.28);
    }

    function playWrongSound(){
      initAudio();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = "square";
      o.frequency.setValueAtTime(220, audioCtx.currentTime);
      o.frequency.setValueAtTime(150, audioCtx.currentTime + 0.14);
      g.gain.setValueAtTime(0.1, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.32);
      o.start();
      o.stop(audioCtx.currentTime + 0.32);
    }

    function animateCard(type){
      const card = document.getElementById("playCard") || document.getElementById("mainCard");
      card.classList.add(type);
      setTimeout(() => card.classList.remove(type), 400);
      if(navigator.vibrate){
        try { navigator.vibrate(type === "shake" ? 60 : 25); } catch(e){}
      }
    }

    function saveState(){
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    }

    function loadState(){
      const base = createDefaultState();
      const raw = localStorage.getItem(SAVE_KEY);

      if(!raw){
        Object.assign(state, base);
        state.dailyWordIndex = Math.floor(Math.random() * GLOBAL_WORD_BANK.length);
        return;
      }

      try{
        const parsed = JSON.parse(raw);
        Object.assign(state, base, parsed);
        state.completedLessons = Array.isArray(parsed.completedLessons) ? parsed.completedLessons : base.completedLessons;
        state.unlockedWords = Array.isArray(parsed.unlockedWords) ? parsed.unlockedWords : base.unlockedWords;
        state.storyFlags = Array.isArray(parsed.storyFlags) ? parsed.storyFlags : base.storyFlags;
        state.unlockedLocations = Array.isArray(parsed.unlockedLocations) ? parsed.unlockedLocations : base.unlockedLocations;
        state.lessonBest = parsed.lessonBest && typeof parsed.lessonBest === "object" ? parsed.lessonBest : base.lessonBest;
        state.placementProgress = parsed.placementProgress && typeof parsed.placementProgress === "object"
          ? { ...base.placementProgress, ...parsed.placementProgress }
          : { ...base.placementProgress };
        state.playing = parsed.playing && typeof parsed.playing === "object"
          ? { ...base.playing, ...parsed.playing }
          : { ...base.playing };
      } catch(e){
        Object.assign(state, base);
        state.dailyWordIndex = Math.floor(Math.random() * GLOBAL_WORD_BANK.length);
      }

      if(typeof state.dailyWordIndex !== "number") {
        state.dailyWordIndex = Math.floor(Math.random() * GLOBAL_WORD_BANK.length);
      }

      state.unlockedWords = uniqueWords(state.unlockedWords);
    }

    function normalizeBel(text = ""){
      return String(text)
        .toLowerCase()
        .replace(/[.,!?;:«»"()—–-]/g, " ")
        .replace(/ё/g, "е")
        .replace(/\s+/g, " ")
        .trim();
    }

    function grantStoryFlags(flags = []){
      flags.forEach(flag => {
        if(flag && !state.storyFlags.includes(flag)) state.storyFlags.push(flag);
      });
    }

    function ensureLocationUnlocked(locationId){
      if(locationId && !state.unlockedLocations.includes(locationId)) {
        state.unlockedLocations.push(locationId);
      }
    }

    function evaluateStepAnswer(step, rawInput){
      const isRu = state.uiLang !== "be";

      if(step.type === "choice") {
        const expected = typeof step.correctIndex === "number"
          ? step.options?.[step.correctIndex]
          : (step.correct ?? step.correctAnswer);
        const actual = typeof rawInput === "number" ? step.options?.[rawInput] : rawInput;
        const isCorrect = normalizeBel(actual) === normalizeBel(expected);

        return isCorrect
          ? { status: "correct", shouldAdvance: true, message: isRu ? "Верно! Отличный выбор." : "Правільна! Выдатны выбар." }
          : { status: "wrong", shouldAdvance: false, message: isRu ? "Не совсем так. Попробуй выбрать другой вариант — задание остаётся активным." : "Не зусім так. Паспрабуй абраць іншы варыянт — заданне застаецца актыўным." };
      }

      if(step.type === "builder") {
        const built = normalizeBel(Array.isArray(rawInput) ? rawInput.join(" ") : rawInput);
        const variants = (step.correctVariants || []).map(v => Array.isArray(v) ? v.join(" ") : v);
        const accepted = [step.answer, ...(step.acceptedAnswers || []), ...variants].filter(Boolean).map(normalizeBel);

        if(accepted.includes(built)) {
          return { status: "correct", shouldAdvance: true, message: isRu ? "Отлично! Фраза собрана верно." : "Выдатна! Фраза сабрана правільна." };
        }

        const target = normalizeBel((variants[0] || step.answer || ""));
        const targetTokens = target.split(" ").filter(Boolean);
        const currentTokens = built.split(" ").filter(Boolean);
        const hasRightWords = currentTokens.length === targetTokens.length && targetTokens.every(token => currentTokens.includes(token));

        return hasRightWords
          ? { status: "almost", shouldAdvance: false, message: isRu ? "Слова верные, но порядок слов стоит поправить. Попробуй ещё раз." : "Словы правільныя, але парадак слоў варта паправіць. Паспрабуй яшчэ раз." }
          : { status: "wrong", shouldAdvance: false, message: isRu ? "Фраза пока не совпадает с переводом. Собери её заново." : "Фраза пакуль не супадае з перакладам. Сабяры яе наноў." };
      }

      if(step.type === "input") {
        const norm = normalizeBel(rawInput);
        if(!norm) {
          return { status: "wrong", shouldAdvance: false, message: isRu ? "Напиши ответ перед проверкой." : "Напішы адказ перад праверкай." };
        }

        if(step.answerType === "name") {
          if(/^мяне завуць [а-яёіўa-z-]+$/i.test(norm) || /^я [а-яёіўa-z-]+$/i.test(norm)) return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if(norm.startsWith("мяне завуць") || norm.startsWith("я ")) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти верно! Допиши имя полностью." : "Амаль правільна! Дапішы імя поўнасцю." };
          return { status: "wrong", shouldAdvance: false, message: (step.retryHint && step.retryHint[state.uiLang]) || (isRu ? "Пока неверно. Повтори попытку — мы не пойдём дальше, пока не получится." : "Пакуль няправільна. Паўтары спробу — не пойдзем далей, пакуль не атрымаецца.") };
        }

        if(step.answerType === "city") {
          if(/^я з [а-яёіўa-z-]+$/i.test(norm)) return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if(norm.startsWith("я з")) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти верно! Нужна полная фраза с городом." : "Амаль правільна! Патрэбна поўная фраза з горадам." };
          return { status: "wrong", shouldAdvance: false, message: (step.retryHint && step.retryHint[state.uiLang]) || (isRu ? "Ответ пока не подходит. Скажи по модели «Я з ...»." : "Адказ пакуль не пасуе. Скажыце па мадэлі «Я з ...».") };
        }

        if(step.answerType === "age") {
          if(/^мне \d+ гадоў$/i.test(norm)) return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if(norm.startsWith("мне") && norm.includes("гадоў")) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти верно! Проверь число или форму целиком." : "Амаль правільна! Правер лічбу або форму цалкам." };
          return { status: "wrong", shouldAdvance: false, message: (step.retryHint && step.retryHint[state.uiLang]) || (isRu ? "Попробуй ответить по модели «Мне ... гадоў»." : "Паспрабуй адказаць па мадэлі «Мне ... гадоў».") };
        }

        if(step.answerType === "mood") {
          if(norm === "добра" || norm === "дрэнна") return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if("добра".startsWith(norm) || "дрэнна".startsWith(norm)) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти правильно — допишите слово полностью." : "Амаль правільна — дапішыце слова цалкам." };
          return { status: "wrong", shouldAdvance: false, message: isRu ? "Для настроения здесь нужно одно слово: «добра» или «дрэнна»." : "Для настрою тут патрэбна адно слова: «добра» або «дрэнна»." };
        }

        if(step.answerType === "yesno") {
          if(norm === "так" || norm === "не") return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if("так".startsWith(norm) || "не".startsWith(norm)) return { status: "almost", shouldAdvance: false, message: isRu ? "Ответ почти верный — допиши слово полностью." : "Адказ амаль правільны — дапішы слова цалкам." };
          return { status: "wrong", shouldAdvance: false, message: isRu ? "Здесь ожидается короткий ответ: «так» или «не»." : "Тут чакаецца кароткі адказ: «так» або «не»." };
        }

        if(step.answerType === "shop_help") {
          if(norm === "дапамажыце калі ласка" || norm === "дапамажыце, калі ласка") return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if(norm.startsWith("дапамажыце")) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти верно. Добавь вежливую форму полностью." : "Амаль правільна. Дадай ветлівую форму поўнасцю." };
          return { status: "wrong", shouldAdvance: false, message: isRu ? "Попробуй вежливо попросить о помощи: «Дапамажыце, калі ласка»." : "Паспрабуй ветліва папрасіць дапамогу: «Дапамажыце, калі ласка»." };
        }

        if(step.answerType === "recipe_action") {
          if(norm === "я гатую") return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
          if("я гатую".startsWith(norm)) return { status: "almost", shouldAdvance: false, message: isRu ? "Почти правильно — допишите фразу полностью." : "Амаль правільна — дапішыце фразу цалкам." };
          return { status: "wrong", shouldAdvance: false, message: isRu ? "Здесь нужна короткая фраза «Я гатую»." : "Тут патрэбна кароткая фраза «Я гатую»." };
        }

        const accepted = (step.acceptedAnswers || []).map(normalizeBel);
        if(accepted.includes(norm)) {
          return { status: "correct", shouldAdvance: true, message: isRu ? "Точно! Засчитано." : "Дакладна! Залічана." };
        }

        return {
          status: "wrong",
          shouldAdvance: false,
          message: (step.retryHint && step.retryHint[state.uiLang]) || (isRu ? "Пока неверно. Повтори попытку — мы не пойдём дальше, пока не получится." : "Пакуль няправільна. Паўтары спробу — не пойдзем далей, пакуль не атрымаецца.")
        };
      }

      return { status: "wrong", shouldAdvance: false, message: isRu ? "Ответ не распознан." : "Адказ не распазнаны." };
    }

    function applyAnswerResult(step, result){
      state.playing.lastFeedback = result;

      if(result.status === "correct") {
        let earned = step.xp || 0;
        if(step.type === "input" && state.playing.hintUsed) {
          earned = Math.max(0, earned - (step.hintCost || 6));
        }
        state.xp += earned;
        state.playing.earnedXp += earned;
        result.earnedXp = earned;
        playCorrectSound();
        animateCard("bounce");
        saveState();
        renderHUD();
        setTimeout(nextPlayStep, 900);
        return;
      }

      state.playing.errorsCount += 1;
      state.playing.errors.push(step.prompt?.[state.uiLang] || step.type);
      playWrongSound();
      animateCard(result.status === "almost" ? "bounce" : "shake");
      saveState();
    }

    function unlockWords(words){
      words.forEach(w => {
        if(!state.unlockedWords.find(x => x.by === w.by && x.ru === w.ru)){
          state.unlockedWords.push(w);
        }
      });
      state.unlockedWords = uniqueWords(state.unlockedWords);
    }

    function applyUIStrings(){
      document.getElementById("uiTitle").textContent = t("title");
      document.getElementById("uiSubtitle").textContent = t("subtitle");
      document.getElementById("uiXp").textContent = t("xp");
      document.getElementById("uiLoc").textContent = t("loc");
      document.getElementById("uiLearned").textContent = t("learned");
      const levelBandLabel = state.uiLang === "be" ? "Старт" : "Старт";
      document.getElementById("uiLevelBand").textContent = levelBandLabel;
      document.getElementById("uiSettings").textContent = t("settings");

      document.getElementById("uiHomeHeader").textContent = t("homeHeader");
      document.getElementById("uiHomeText").textContent = t("homeText");
      document.getElementById("uiStop1").textContent = t("stop1");
      document.getElementById("uiStop2").textContent = t("stop2");
      document.getElementById("uiStop3").textContent = t("stop3");
      document.getElementById("uiStop4").textContent = t("stop4");
      document.getElementById("uiCurLevel").textContent = t("curLevel");
      document.getElementById("uiDoneLevels").textContent = t("doneLevels");
      document.getElementById("uiRank").textContent = t("rank");
      document.getElementById("uiStartLevel").textContent = state.uiLang === "be" ? "Стартавы ўзровень" : "Стартовый уровень";
      document.getElementById("uiStreak").textContent = t("streak");
      document.getElementById("continueBtn").textContent = t("continue");
      document.getElementById("goLevelsBtn").textContent = t("allLevels");

      document.getElementById("uiWordDay").textContent = t("wordDay");
      document.getElementById("newDailyWordBtn").textContent = t("wordDayBtn");
      document.getElementById("uiWordDayNote").textContent = t("wordDayNote");
      document.getElementById("uiUnlockedNow").textContent = t("unlockedNow");

      document.getElementById("uiLevelsHeader").textContent = t("levelsHeader");
      document.getElementById("uiLevelsText").textContent = t("levelsText");

      document.getElementById("uiLessonProgress").textContent = t("lessonProgress");

      document.getElementById("uiDictHeader").textContent = t("dictHeader");
      document.getElementById("uiDictText").textContent = t("dictText");
      document.getElementById("filterAll").textContent = t("filterAll");
      document.getElementById("filterLearned").textContent = t("filterLearned");
      document.getElementById("filterGreetings").textContent = t("filterGreetings");
      document.getElementById("filterCity").textContent = t("filterCity");
      document.getElementById("filterTravel").textContent = t("filterTravel");

      document.getElementById("uiProgHeader").textContent = t("progHeader");
      document.getElementById("uiTotalXp").textContent = t("totalXp");
      document.getElementById("uiRank2").textContent = t("rank");
      document.getElementById("uiStartLevel2").textContent = state.uiLang === "be" ? "Стартавы ўзровень" : "Стартовый уровень";
      document.getElementById("uiDoneLevels2").textContent = t("doneLevels2");
      document.getElementById("uiWordsOpened").textContent = t("wordsOpened");
      document.getElementById("resetProgressBtn").textContent = t("reset");

      document.getElementById("uiAboutHeader").textContent = t("aboutHeader");
      document.getElementById("uiAboutText").textContent = t("aboutText");

      document.getElementById("navHome").textContent = t("navHome");
      document.getElementById("navLevels").textContent = t("navLevels");
      document.getElementById("navDict").textContent = t("navDict");
      document.getElementById("navProg").textContent = t("navProg");

      document.getElementById("uiFirstRunTitle").textContent = t("firstRunTitle");
      document.getElementById("uiFirstRunText").textContent = t("firstRunText");

      document.getElementById("uiSettingsTitle").textContent = t("settingsTitle");
      document.getElementById("uiLangLabel").textContent = t("langLabel");
      document.getElementById("uiVoiceLabel").textContent = t("voiceLabel");
      document.getElementById("uiCloseSettings").textContent = t("close");
      document.getElementById("uiSaveSettings").textContent = t("save");
      document.getElementById("uiVoiceNote").textContent = t("voiceNote");
    }

    function renderHUD(){
      const cur = getLessonById(state.currentLessonId) || LESSONS[0];
      document.getElementById("hudXp").textContent = state.xp;
      document.getElementById("hudLocation").textContent = cur.mapLocation[state.uiLang] || cur.mapLocation.be;
      document.getElementById("hudLearned").textContent = state.unlockedWords.length;
    }

    function refreshDailyWord(force = false){
      if(force){
        state.dailyWordIndex = Math.floor(Math.random() * GLOBAL_WORD_BANK.length);
        saveState();
      }
      const w = GLOBAL_WORD_BANK[state.dailyWordIndex];
      document.getElementById("dailyWordBy").textContent = w.by;
      document.getElementById("dailyWordRu").textContent = w.ru;
      document.getElementById("dailyWordExample").textContent = w.exampleBy;
      document.getElementById("dailySpeakBtn").textContent = t("listen");
      document.getElementById("dailySpeakBtn").onclick = () => speak(w.by + ". " + w.exampleBy);
    }

    function placementLabel(level){
      if(level === "A0") return t("placementA0");
      if(level === "A1") return t("placementA1");
      if(level === "A2") return t("placementA2");
      if(level === "B1") return t("placementB1");
      return t("placementNotDone");
    }

        const PLACEMENT_QUESTIONS = [
      {
        prompt: { be: "Што значыць «добры дзень»?", ru: "Что значит «добры дзень»?" },
        help: { be: "Можна адказаць па-руску.", ru: "Можно ответить по-русски." },
        check: value => /(добрый день|здравствуйте)/i.test(value)
      },
      {
        prompt: { be: "Напішыце па-беларуску: «Меня зовут Алекс»", ru: "Напишите по-белорусски: «Меня зовут Алекс»" },
        help: { be: "Пачніце з «Мяне завуць».", ru: "Начните с «Мяне завуць»." },
        check: value => /мяне завуць/i.test(value)
      },
      {
        prompt: { be: "Як будзе па-беларуску «Сколько стоит хлеб?»", ru: "Как будет по-белорусски «Сколько стоит хлеб?»" },
        help: { be: "Галоўныя словы: «колькі каштуе».", ru: "Главные слова: «колькі каштуе»." },
        check: value => /колькі каштуе/i.test(value)
      },
      {
        prompt: { be: "Напішыце па-беларуску: «Это очень вкусно»", ru: "Напишите по-белорусски: «Это очень вкусно»" },
        help: { be: "У адказе павінна быць «вельмі смачна».", ru: "В ответе должно быть «вельмі смачна»." },
        check: value => /вельмі смачна/i.test(value)
      }
    ];

    function openPlacementTest(){
      state.placementProgress = { index: 0, score: 0, answers: [] };
      document.getElementById('placementOverlay').classList.remove('hidden');
      renderPlacementQuestion();
    }

    function closePlacementTest(){
      document.getElementById('placementOverlay').classList.add('hidden');
    }

    function renderPlacementQuestion(){
      const q = PLACEMENT_QUESTIONS[state.placementProgress.index];
      const isDone = !q;
      const questionEl = document.getElementById('placementQuestion');
      const helpEl = document.getElementById('placementHelp');
      const inputEl = document.getElementById('placementInput');
      const feedbackEl = document.getElementById('placementFeedback');
      const nextBtn = document.getElementById('placementNextBtn');

      if(isDone){
        let level = 'A0';
        if(state.placementProgress.score >= 2) level = 'A1';
        if(state.placementProgress.score >= 3) level = 'A2';
        if(state.placementProgress.score >= 4) level = 'B1';
        state.placementLevel = level;
        state.levelBand = level;
        state.placementDone = true;
        if(level === 'A0') state.currentLessonId = 1;
        if(level === 'A1') state.currentLessonId = 2;
        if(level === 'A2') state.currentLessonId = 3;
        if(level === 'B1') state.currentLessonId = 4;
        saveState();
        questionEl.innerHTML = `${t('placementResult')}: <span class="level-band-chip">${level}</span> ${placementLabel(level)}`;
        helpEl.textContent = state.uiLang === 'be' ? 'Можна закрываць акно і працягваць сюжэт.' : 'Можно закрывать окно и продолжать сюжет.';
        document.getElementById("placementProgressLine").textContent = state.uiLang === 'be' ? 'Тэст завершаны' : 'Тест завершён';
        inputEl.style.display = 'none';
        feedbackEl.className = 'feedback ok';
        feedbackEl.textContent = `${state.uiLang === 'be' ? 'Вынік' : 'Результат'}: ${state.placementProgress.score}/${PLACEMENT_QUESTIONS.length}`;
        nextBtn.textContent = state.uiLang === 'be' ? 'Гатова' : 'Готово';
        nextBtn.onclick = () => {
          closePlacementTest();
          renderHome();
          renderLevels();
        };
        return;
      }

      inputEl.style.display = '';
      inputEl.value = '';
      inputEl.focus();
      feedbackEl.textContent = '';
      feedbackEl.className = 'feedback';
      document.getElementById("placementProgressLine").textContent = `${state.uiLang === "be" ? "Пытанне" : "Вопрос"} ${state.placementProgress.index + 1}/${PLACEMENT_QUESTIONS.length}`;
      questionEl.textContent = q.prompt[state.uiLang];
      helpEl.textContent = q.help[state.uiLang];
      nextBtn.textContent = state.uiLang === 'be' ? 'Адказаць' : 'Ответить';
      nextBtn.onclick = submitPlacementAnswer;
    }

    function submitPlacementAnswer(){
      const q = PLACEMENT_QUESTIONS[state.placementProgress.index];
      const inputEl = document.getElementById('placementInput');
      const feedbackEl = document.getElementById('placementFeedback');
      const value = (inputEl.value || '').trim();
      if(!value) return;
      const ok = q.check(value.toLowerCase());
      state.placementProgress.answers.push({ value, ok });
      if(ok){
        state.placementProgress.score += 1;
        feedbackEl.className = 'feedback ok';
        feedbackEl.textContent = state.uiLang === 'be' ? 'Правільна.' : 'Правильно.';
      } else {
        feedbackEl.className = 'feedback bad';
        feedbackEl.textContent = state.uiLang === 'be' ? 'Не страшна, ідзём далей.' : 'Ничего страшного, идём дальше.';
      }
      state.placementProgress.index += 1;
      setTimeout(renderPlacementQuestion, 700);
    }

    function renderHome(){
      renderHUD();
      refreshDailyWord(false);

      const nextLessonId = getNextUnlockedLessonId();
      document.getElementById("homeCurrentLevel").textContent = nextLessonId;
      document.getElementById("homeCompletedLevels").textContent = state.completedLessons.length;
      document.getElementById("homeRank").textContent = getRank(state.xp);
      document.getElementById("homeLevelBand").textContent = state.levelBand || state.placementLevel || "A0";
      document.getElementById("homeStreak").textContent = state.streak;

      const latest = state.unlockedWords.slice(-8);
      const el = document.getElementById("homeUnlockedWords");
      if(!latest.length){
        el.textContent = state.uiLang === "be"
          ? "Пакуль вы не адкрылі словы. Прайдзіце першы ўзровень, каб пачаць."
          : "Пока вы не открыли слова. Пройдите первый уровень, чтобы начать.";
      } else {
        el.innerHTML = latest.map(w => `<span class="badge">${w.by} → ${w.ru}</span>`).join("");
      }

      const mapStops = [
        { el: document.getElementById("mapStop1"), id: 1 },
        { el: document.getElementById("mapStop2"), id: 2 },
        { el: document.getElementById("mapStop3"), id: 3 },
        { el: document.getElementById("mapStop4"), id: 4 }
      ];

      mapStops.forEach(({el, id}) => {
        const lesson = getLessonById(id);
        const status = getLessonStatus(id);
        el.className = "stop " + status;
        const label = el.querySelector('.label');
        if(label && lesson){
          label.textContent = lesson.mapLocation[state.uiLang];
        }
        el.title = lesson?.unlockText?.[state.uiLang] || "";
      });

      document.getElementById("continueBtn").onclick = () => startLesson(nextLessonId);
      document.getElementById("goLevelsBtn").onclick = () => showScreen("levels");

      const placementBadge = document.getElementById("placementBadge");
      const startPlacementBtn = document.getElementById("startPlacementBtn");
      const continuePlacementBtn = document.getElementById("continuePlacementBtn");
      document.getElementById("uiPlacementTitle").textContent = t("placementTitle");
      document.getElementById("uiPlacementText").textContent = t("placementText");
      placementBadge.textContent = `${t("placementResult")}: ${placementLabel(state.placementLevel)}`;
      const placementStatusNote = document.getElementById("placementStatusNote");
      placementStatusNote.textContent = state.placementDone
        ? (state.uiLang === "be" ? `Мы падабралі для вас старт: ${state.levelBand || state.placementLevel || "A0"}. Тэст можна прайсці яшчэ раз.` : `Мы подобрали для вас старт: ${state.levelBand || state.placementLevel || "A0"}. Тест можно пройти заново.`)
        : (state.uiLang === "be" ? "Кароткі тэст дапаможа адразу пачаць з прыдатнага ўзроўню." : "Короткий тест поможет сразу начать с подходящего уровня.");
      startPlacementBtn.textContent = state.placementDone ? t("placementRestart") : t("placementStart");
      continuePlacementBtn.textContent = t("placementContinue");
      startPlacementBtn.onclick = openPlacementTest;
      continuePlacementBtn.onclick = () => startLesson(nextLessonId);
    }

    function renderLevels(){
      renderHUD();
      const wrap = document.getElementById("levelsList");
      wrap.innerHTML = "";

      LESSONS.forEach(lesson => {
        const unlocked = isLessonUnlocked(lesson.id);
        const completed = state.completedLessons.includes(lesson.id);
        const best = state.lessonBest[lesson.id];
        const status = getLessonStatus(lesson.id);

        const item = document.createElement("div");
        item.className = "lesson-item" + (unlocked ? "" : " locked");
        const lockNote = !unlocked && lesson.unlockText?.[state.uiLang] ? `<div class="lesson-lock-note">${lesson.unlockText[state.uiLang]}</div>` : "";

        item.innerHTML = `
          <div>
            <div class="lesson-title">${lesson.id}. ${lesson.title[state.uiLang]}</div>
            <div class="lesson-meta">${lesson.location[state.uiLang]} · ${lesson.subtitle[state.uiLang]}</div>
            <div style="margin-top:6px;">
              ${completed ? `<span class="badge">${t("completed")}</span>` : ""}
              ${status === "current" ? `<span class="badge">✨ ${t("unlockedNow")}</span>` : ""}
              ${best ? `<span class="badge">⭐ ${best.stars}/3</span>` : ""}
              <span class="badge">📍 ${lesson.location[state.uiLang]}</span>
              <span class="badge">🆕 ${lesson.introWords.length}</span>
            </div>
            ${!unlocked ? `<div class="lesson-meta" style="margin-top:8px;">🔒 ${lesson.unlockText?.[state.uiLang] || (state.uiLang === 'be' ? 'Пакуль закрыта' : 'Пока закрыто')}</div>` : ``}
          </div>
          <div>
            <button class="btn ${unlocked ? "btn-primary" : "btn-secondary"}" ${unlocked ? "" : "disabled"}>
              ${completed ? t("replay") : unlocked ? t("start") : t("locked")}
            </button>
          </div>
        `;

        item.querySelector("button").onclick = () => {
          if(unlocked) startLesson(lesson.id);
        };

        wrap.appendChild(item);
      });
    }

    function showScreen(screen){
      state.activeScreen = screen;
      document.querySelectorAll(".screen").forEach(el => el.classList.remove("active"));
      document.getElementById("screen-" + screen).classList.add("active");

      document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.screen === screen);
      });

      if(screen === "home") renderHome();
      if(screen === "levels") renderLevels();
      if(screen === "dictionary") renderDictionary(currentDictFilter);
      if(screen === "progress") renderProgress();

      saveState();
    }

    function renderDictionary(filter = "all"){
      currentDictFilter = filter;
      renderHUD();

      document.querySelectorAll(".tag").forEach(tg => {
        tg.classList.toggle("active", tg.dataset.filter === filter);
      });

      const content = document.getElementById("dictionaryContent");
      let words = state.unlockedWords.slice();

      if(filter === "topic_greetings") words = words.filter(w => w.topic === "greetings");
      if(filter === "topic_city") words = words.filter(w => w.topic === "city");
      if(filter === "topic_travel") words = words.filter(w => w.topic === "travel");

      words = uniqueWords(words);

      if(!words.length){
        content.innerHTML = `<div class="card" style="background:rgba(255,255,255,.55); border:2px dashed #ddccb2; text-align:center; color:var(--muted);">${t("emptyDict")}</div>`;
        return;
      }

      const grid = document.createElement("div");
      grid.className = "cards-grid";

      words.forEach(word => {
        const card = document.createElement("div");
        card.className = "word-card";
        const topicLabel = TOPIC_LABEL[state.uiLang][word.topic || "general"] || "";

        card.innerHTML = `
          <div class="word-card-inner">
            <div class="word-card-face">
              <div>
                <div class="word-main">${word.by}</div>
                <div class="tiny" style="margin-top:8px;">${t("clickToFlip")}</div>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="tiny">${topicLabel}</span>
                <button class="speaker-btn" title="${t("listen")}">🔊</button>
              </div>
            </div>
            <div class="word-card-face word-card-back">
              <div>
                <div class="word-main">${word.ru}</div>
                <div class="word-example" style="margin-top:8px;">${word.exampleBy || ""}</div>
              </div>
              <div class="tiny">${state.uiLang === "be" ? "Беларускае:" : "Белорусское:"} ${word.by}</div>
            </div>
          </div>
        `;

        card.onclick = (e) => {
          if(e.target.classList.contains("speaker-btn")) return;
          card.classList.toggle("flipped");
        };

        card.querySelector(".speaker-btn").onclick = (e) => {
          e.stopPropagation();
          speak(word.by + ". " + (word.exampleBy || ""));
        };

        grid.appendChild(card);
      });

      content.innerHTML = "";
      content.appendChild(grid);
    }

    function renderProgress(){
      renderHUD();
      document.getElementById("progressXp").textContent = state.xp;
      document.getElementById("progressRank").textContent = getRank(state.xp);
      document.getElementById("progressLevels").textContent = state.completedLessons.length;
      document.getElementById("progressWords").textContent = state.unlockedWords.length;
    }

    async function getVoicesSafe(){
      return new Promise(resolve => {
        let voices = speechSynthesis.getVoices();
        if(voices && voices.length) return resolve(voices);
        speechSynthesis.onvoiceschanged = () => resolve(speechSynthesis.getVoices());
        setTimeout(() => resolve(speechSynthesis.getVoices()), 250);
      });
    }

    async function fillVoiceSelect(){
      const sel = document.getElementById("voiceSelect");
      sel.innerHTML = "";

      if(!("speechSynthesis" in window)){
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "TTS unavailable";
        sel.appendChild(opt);
        sel.disabled = true;
        return;
      }

      const voices = await getVoicesSafe();
      const sorted = voices.slice().sort((a, b) => (a.lang || "").localeCompare(b.lang || ""));

      sorted.forEach(v => {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} — ${v.lang}`;
        sel.appendChild(opt);
      });

      sel.disabled = false;

      if(state.voiceURI) {
        sel.value = state.voiceURI;
      } else {
        const be = sorted.find(v => /be/i.test(v.lang));
        const ru = sorted.find(v => /ru/i.test(v.lang));
        sel.value = (be || ru || sorted[0] || {}).voiceURI || "";
      }
    }

    function speak(text){
      if(!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const voices = speechSynthesis.getVoices();

      let v = null;
      if(state.voiceURI) v = voices.find(x => x.voiceURI === state.voiceURI) || null;
      if(!v) v = voices.find(x => /be/i.test(x.lang)) || voices.find(x => /ru/i.test(x.lang)) || voices[0] || null;

      if(v) u.voice = v;
      u.lang = v?.lang || "be-BY";
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    }

    function openSettings(){
      document.getElementById("settingsOverlay").classList.remove("hidden");
      document.getElementById("uiLangSelect").value = state.uiLang || "ru";
      fillVoiceSelect();
    }

    function closeSettings(){
      document.getElementById("settingsOverlay").classList.add("hidden");
    }

    function saveSettings(){
      state.uiLang = document.getElementById("uiLangSelect").value;
      state.voiceURI = document.getElementById("voiceSelect").value || null;
      applyUIStrings();
      renderHUD();
      renderHome();
      if(state.activeScreen === "levels") renderLevels();
      if(state.activeScreen === "dictionary") renderDictionary(currentDictFilter);
      if(state.activeScreen === "progress") renderProgress();
      closeSettings();
      saveState();
    }

    function setUILang(lang){
      state.uiLang = lang;
      applyUIStrings();
      saveState();
    }

    function closeFirstRun(){
      document.getElementById("firstRunOverlay").classList.add("hidden");
      applyUIStrings();
      renderHUD();
      renderHome();
      saveState();
    }

    function maybeShowFirstRun(){
      if(!state.uiLang){
        document.getElementById("firstRunOverlay").classList.remove("hidden");
        state.uiLang = "ru";
        applyUIStrings();
      }
    }

    function tokenizeClickable(text){
      return text.match(/[\wа-яёўі’'-]+|[^\s\w]/gi) || [];
    }

    function findTranslationForToken(token, lesson){
      const all = uniqueWords([...lesson.introWords, ...state.unlockedWords, ...GLOBAL_WORD_BANK]);
      const norm = normalize(token);
      const exact = all.find(w => normalize(w.by) === norm);
      if(exact) return exact.ru;
      const partial = all.find(w => normalize(w.by).includes(norm) || norm.includes(normalize(w.by)));
      return partial ? partial.ru : null;
    }

    function startLesson(lessonId){
      const lesson = getLessonById(lessonId);
      if(!lesson || !isLessonUnlocked(lessonId)) return;

      state.playing.lessonId = lessonId;
      state.playing.stepIndex = 0;
      state.playing.errors = [];
      state.playing.errorsCount = 0;
      state.playing.earnedXp = 0;
      state.playing.builderAnswer = [];
      state.playing.hintUsed = false;
      state.playing.lastFeedback = null;

      unlockWords(lesson.introWords || []);
      ensureLocationUnlocked(lesson.locationId);

      showScreen("play");
      renderPlay();
    }

    function renderPlay(){
      renderHUD();
      const lesson = getLessonById(state.playing.lessonId);
      if(!lesson) return;

      document.getElementById("playBreadcrumbs").textContent = lesson.location[state.uiLang];
      document.getElementById("playTitle").textContent = lesson.title[state.uiLang];
      document.getElementById("playSubtitle").textContent = lesson.subtitle[state.uiLang];

      const total = lesson.scenes.length;
      const idx = state.playing.stepIndex;

      document.getElementById("lessonProgress").style.width = Math.round((idx / total) * 100) + "%";
      document.getElementById("progressText").textContent = `${t("step")} ${Math.min(idx + 1, total)} ${t("of")} ${total}`;

      const content = document.getElementById("playContent");
      content.innerHTML = "";

      if(idx >= total){
        renderLessonEnd(content, lesson);
        return;
      }

      const step = lesson.scenes[idx];
      if(step.type === "intro") renderIntroStep(content, lesson, step);
      if(step.type === "choice") renderChoiceStep(content, lesson, step);
      if(step.type === "builder") renderBuilderStep(content, lesson, step);
      if(step.type === "input") renderInputStep(content, lesson, step);
    }

    function renderIntroStep(container, lesson, step){
      const box = document.createElement("div");

      box.innerHTML = `
        <div class="character">
          <div class="avatar">${step.avatar || "🧑"}</div>
          <div class="speech">
            <div class="name">${step.speaker[state.uiLang]}</div>
            <div class="text" id="introText"></div>
            <div class="hint-box" id="introHint">${t("introClick")}</div>
          </div>
        </div>

        <div class="card" style="background:#fffaf3; border-radius:18px; border:1px solid #ebdcc3;">
          <h3 style="margin-top:0;">${t("newWords")}</h3>
          <div>${lesson.introWords.map(w => `<span class="badge">${w.by} → ${w.ru}</span>`).join("")}</div>
        </div>

        <div style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-secondary" id="introSpeak">${t("listen")}</button>
          <button class="btn btn-primary" id="introNext">${t("next")}</button>
        </div>
      `;

      container.appendChild(box);

      const introText = document.getElementById("introText");
      const hint = document.getElementById("introHint");

      tokenizeClickable(step.textBy).forEach(tok => {
        if(/^[\wа-яёўі’'-]+$/i.test(tok)){
          const chip = document.createElement("span");
          chip.className = "word-chip";
          chip.textContent = tok;
          chip.onclick = () => {
            const tr = findTranslationForToken(tok, lesson);
            hint.textContent = tr ? `${tok} → ${tr}` : `${tok} → —`;
          };
          introText.appendChild(chip);
          introText.appendChild(document.createTextNode(" "));
        } else {
          introText.appendChild(document.createTextNode(tok + " "));
        }
      });

      document.getElementById("introSpeak").onclick = () => speak(step.textBy);
      document.getElementById("introNext").onclick = nextPlayStep;
    }

    function renderChoiceStep(container, lesson, step){
      const box = document.createElement("div");
      box.className = "exercise-box";
      box.innerHTML = `
        <div class="exercise-title">${step.prompt[state.uiLang]}</div>
        <div class="muted">${(step.hint && step.hint[state.uiLang]) || ""}</div>
        <div class="options" id="choiceOptions"></div>
        <div class="feedback" id="choiceFeedback"></div>
      `;
      container.appendChild(box);

      const wrap = document.getElementById("choiceOptions");
      const feedback = document.getElementById("choiceFeedback");
      const options = (step.options || []).map((opt, index) => ({ opt, index }));

      shuffle(options).forEach(({ opt, index }) => {
        const btn = document.createElement("button");
        btn.className = "option-btn";
        btn.textContent = opt;
        btn.onclick = () => {
          const result = evaluateStepAnswer(step, index);
          feedback.className = `feedback ${result.status === "correct" ? "ok" : result.status === "almost" ? "mid" : "bad"}`;
          feedback.textContent = result.status === "correct"
            ? t("correct").replace("{xp}", step.xp)
            : result.message;

          if(result.shouldAdvance){
            document.querySelectorAll(".option-btn").forEach(b => b.disabled = true);
            btn.classList.add("correct");
          } else {
            btn.classList.add("wrong");
            setTimeout(() => btn.classList.remove("wrong"), 900);
          }

          applyAnswerResult(step, result);
        };
        wrap.appendChild(btn);
      });
    }

    function renderBuilderStep(container, lesson, step){
      state.playing.builderAnswer = [];

      const box = document.createElement("div");
      box.className = "exercise-box";
      box.innerHTML = `
        <div class="exercise-title">${step.prompt[state.uiLang]}</div>
        <div class="muted">${step.translation?.[state.uiLang] || (step.hint && step.hint[state.uiLang]) || ""}</div>

        <div class="builder-answer" id="builderAnswer"></div>
        <div class="builder-bank" id="builderBank"></div>

        <div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-secondary" id="builderReset">${t("clear")}</button>
          <button class="btn btn-primary" id="builderCheck">${t("check")}</button>
        </div>

        <div class="feedback" id="builderFeedback"></div>
      `;
      container.appendChild(box);

      const bank = document.getElementById("builderBank");
      const ans = document.getElementById("builderAnswer");
      const feedback = document.getElementById("builderFeedback");

      const render = () => {
        ans.innerHTML = "";
        bank.innerHTML = "";

        state.playing.builderAnswer.forEach((tok, i) => {
          const b = document.createElement("button");
          b.className = "token-btn";
          b.textContent = tok;
          b.onclick = () => {
            state.playing.builderAnswer.splice(i, 1);
            render();
          };
          ans.appendChild(b);
        });

        (step.bankTokens || []).forEach(tok => {
          const used = state.playing.builderAnswer.filter(x => x === tok).length;
          const total = step.bankTokens.filter(x => x === tok).length;
          if(used >= total) return;

          const b = document.createElement("button");
          b.className = "token-btn";
          b.textContent = tok;
          b.onclick = () => {
            state.playing.builderAnswer.push(tok);
            render();
          };
          bank.appendChild(b);
        });
      };

      render();

      document.getElementById("builderReset").onclick = () => {
        state.playing.builderAnswer = [];
        feedback.textContent = "";
        feedback.className = "feedback";
        render();
      };

      document.getElementById("builderCheck").onclick = () => {
        const result = evaluateStepAnswer(step, state.playing.builderAnswer);
        feedback.className = `feedback ${result.status === "correct" ? "ok" : result.status === "almost" ? "mid" : "bad"}`;
        feedback.textContent = result.status === "correct"
          ? t("correct").replace("{xp}", step.xp)
          : result.message;
        applyAnswerResult(step, result);
      };
    }

    function renderKeyboard(){
      const kb = document.getElementById("keyboard");
      kb.innerHTML = "";

      BELARUSIAN_KEYS.forEach(k => {
        const btn = document.createElement("button");
        btn.className = "key";
        btn.textContent = k;
        btn.onclick = () => {
          const inp = document.getElementById("userInput");
          const start = inp.selectionStart ?? inp.value.length;
          inp.value = inp.value.slice(0, start) + k + inp.value.slice(start);
          inp.focus();
          inp.setSelectionRange(start + k.length, start + k.length);
        };
        kb.appendChild(btn);
      });
    }

    function checkInputAnswer(value, type){
      const norm = normalize(value);

      if(type === "name"){
        if(/^мяне завуць [а-яёіўa-z-]+$/i.test(norm)) return "correct";
        if(/^я [а-яёіўa-z-]+$/i.test(norm)) return "correct";
        if(norm.startsWith("мяне завуць") || norm.startsWith("я ")) return "almost";
        return "wrong";
      }

      if(type === "city"){
        if(/^я з [а-яёіўa-z-]+$/i.test(norm)) return "correct";
        if(norm.startsWith("я з")) return "almost";
        return "wrong";
      }

      if(type === "age"){
        if(/^мне \d+ гадоў$/i.test(norm)) return "correct";
        if(norm.startsWith("мне") && norm.includes("гадоў")) return "almost";
        return "wrong";
      }

      if(type === "mood"){
        if(norm === "добра" || norm === "дрэнна") return { status: "correct" };
        if("добра".startsWith(norm) || "дрэнна".startsWith(norm)) return { status: "almost", message: state.uiLang === "be" ? "Амаль правільна — дапішыце слова цалкам." : "Почти правильно — допишите слово полностью." };
        return { status: "wrong", message: state.uiLang === "be" ? "Для настрою тут патрэбна адно слова: «добра» або «дрэнна»." : "Для настроения здесь нужно одно слово: «добра» или «дрэнна»." };
      }

      if(type === "yesno"){
        if(norm === "так" || norm === "не") return "correct";
        if("так".startsWith(norm) || "не".startsWith(norm)) return "almost";
        return "wrong";
      }

      if(type === "shop_help"){
        if(norm === "дапамажыце калі ласка" || norm === "дапамажыце, калі ласка") return "correct";
        if(norm.startsWith("дапамажыце")) return "almost";
        return "wrong";
      }

      if(type === "recipe_action"){
        if(norm === "я гатую") return "correct";
        if("я гатую".startsWith(norm)) return "almost";
        return "wrong";
      }

      return "wrong";
    }

    function renderInputStep(container, lesson, step){
      const box = document.createElement("div");
      box.className = "exercise-box";
      box.innerHTML = `
        <div class="exercise-title">${step.prompt[state.uiLang]}</div>
        <div class="muted">${t("hintHidden")}</div>

        <div class="input-area">
          <input type="text" id="userInput" placeholder="${state.uiLang === "be" ? "Напішыце па-беларуску..." : "Напишите по-белорусски..."}" autocomplete="off" />
          <div class="keyboard" id="keyboard"></div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-secondary" id="showHintBtn">${t("showHint")}</button>
            <button class="btn btn-primary" id="checkInputBtn">${t("check")}</button>
          </div>
        </div>

        <div class="feedback" id="inputFeedback"></div>
        <div class="tiny" id="hintArea" style="margin-top:8px;"></div>
      `;
      container.appendChild(box);

      renderKeyboard();

      const input = document.getElementById("userInput");
      const feedback = document.getElementById("inputFeedback");
      const hintArea = document.getElementById("hintArea");
      input.focus();

      let hintShown = false;

      document.getElementById("showHintBtn").onclick = () => {
        if(hintShown) return;
        hintShown = true;
        state.playing.hintUsed = true;
        hintArea.textContent = step.hint[state.uiLang];
        feedback.className = "feedback mid";
        feedback.textContent = t("exampleShown");
      };

      document.getElementById("checkInputBtn").onclick = () => {
        const val = input.value.trim();
        if(!val) return;

        const res = checkInputAnswer(val, step.answerType);
        const status = typeof res === "string" ? res : res.status;
        const customMessage = typeof res === "string" ? "" : (res.message || "");

        if(status === "correct"){
          const earned = hintShown ? Math.max(0, step.xp - (step.hintCost || 6)) : step.xp;
          feedback.className = "feedback ok";
          feedback.textContent = t("correct").replace("{xp}", earned);
          state.xp += earned;
          state.playing.earnedXp += earned;
          playCorrectSound();
          animateCard("bounce");
          saveState();
          renderHUD();
          setTimeout(nextPlayStep, 1300);
        } else if(status === "almost"){
          feedback.className = "feedback mid";
          feedback.textContent = customMessage || t("almost");
        } else {
          feedback.className = "feedback bad";
          feedback.textContent = customMessage || t("wrong").replace("{ans}", step.correctExamples[0]);
          state.playing.errors.push(step.prompt[state.uiLang]);
          playWrongSound();
          animateCard("shake");
          saveState();
        }
      };

      input.addEventListener("keydown", e => {
        if(e.key === "Enter") document.getElementById("checkInputBtn").click();
      });
    }

    function nextPlayStep(){
      state.playing.stepIndex++;
      saveState();
      renderPlay();
    }

    function renderLessonEnd(container, lesson){
      const errors = state.playing.errorsCount || state.playing.errors.length;
      let stars = 3;
      if(errors >= 2) stars = 2;
      if(errors >= 4) stars = 1;
      if(state.playing.hintUsed && stars === 3) stars = 2;

      if(!state.completedLessons.includes(lesson.id)) state.completedLessons.push(lesson.id);

      state.lessonBest[lesson.id] = {
        stars: Math.max(stars, state.lessonBest[lesson.id]?.stars || 0),
        xp: Math.max(state.playing.earnedXp, state.lessonBest[lesson.id]?.xp || 0)
      };

      grantStoryFlags(lesson.storyFlags || []);
      ensureLocationUnlocked(lesson.locationId);
      ensureLocationUnlocked(lesson.unlockLocationId);

      if(state.placementDone && state.placementLevel) {
        state.levelBand = state.placementLevel;
      }

      if(lesson.id < LESSONS.length){
        state.currentLessonId = getNextUnlockedLessonId();
      }

      saveState();
      renderHUD();

      const starsHtml = [1,2,3].map(i => `<span class="${i <= stars ? "filled" : ""}">★</span>`).join("");

      container.innerHTML = `
        <div class="level-end">
          <div class="stars">${starsHtml}</div>
          <h2>${t("levelDone")}</h2>
          <p class="muted">${t("gained")} <b>${state.playing.earnedXp} XP</b>.</p>
          <p class="muted">${t("errors")}: <b>${errors}</b>.</p>
          <div style="margin:14px 0;">
            ${lesson.introWords.slice(0,10).map(w => `<span class="badge">+ ${w.by}</span>`).join(" ")}
            ${lesson.introWords.length > 10 ? `<span class="badge">+${lesson.introWords.length - 10} …</span>` : ""}
          </div>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:16px;">
            <button class="btn btn-secondary" onclick="showScreen('home')">${t("home")}</button>
            <button class="btn btn-primary" onclick="${lesson.id < LESSONS.length ? `startLesson(${lesson.id + 1})` : `showScreen('levels')`}">
              ${lesson.id < LESSONS.length ? t("nextLoc") : t("toLevels")}
            </button>
          </div>
        </div>
      `;
    }

    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => showScreen(btn.dataset.screen));
    });

    document.getElementById("newDailyWordBtn").onclick = () => refreshDailyWord(true);
    document.getElementById("openSettingsBtn").onclick = openSettings;
    document.getElementById("placementCloseBtn").onclick = closePlacementTest;
    document.getElementById("placementInput").addEventListener("keydown", e => {
      if(e.key === "Enter") document.getElementById("placementNextBtn").click();
    });

    document.querySelectorAll(".tag").forEach(tag => {
      tag.addEventListener("click", () => renderDictionary(tag.dataset.filter));
    });

    document.getElementById("resetProgressBtn").onclick = () => {
      if(!confirm(state.uiLang === "be" ? "Сапраўды скінуць прагрэс?" : "Точно сбросить прогресс?")) return;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    };

    function init(){
      loadState();
      if(typeof state.dailyWordIndex !== "number"){
        state.dailyWordIndex = Math.floor(Math.random() * GLOBAL_WORD_BANK.length);
      }
      maybeShowFirstRun();
      applyUIStrings();
      renderHUD();
      renderHome();
      saveState();
    }

    init();
