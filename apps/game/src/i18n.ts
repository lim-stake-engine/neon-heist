export type Locale = "en" | "ru";

export interface Dictionary {
  title: string; balance: string; base: string; cost: string; spin: string; play: string; buy: string;
  result: string; win: string; idle: string; rules: string; speed: string; remaining: string; locked: string; settings: string;
  language: string; motion: string; normal: string; fast: string; reduced: string; cancel: string; confirm: string; spins: string;
  maximum: string; details: string; line: string; chain: string; close: string; unmute: string; mute: string; paytable: string;
  replayPlay: string; replayAgain: string; loading: string; requesting: string; playing: string; resultState: string;
  reconciling: string; blocked: string; replayLoading: string; replayReady: string; replayPlaying: string; replayResult: string;
  buyTitle: string; rulesP1: string; rulesP2: string; rulesP3: string; disclaimer: string;
  retry: string;
  music: string; effects: string;
  maxReached: string; stoppedSpins: string;
  mechanics: string; symbols: string; lines: string; information: string; upgrades: string; bonusRules: string; rtpPending: string;
  technologyBuild: string; serviceActions: string; sessionInformation: string; reelsLabel: string;
  continue: string; skip: string; net: string; bonusName: string; currentSpin: string;
}

const en: Dictionary = {
  title: "NEON HEIST", balance: "Balance", base: "Base bet", cost: "Total cost",
  spin: "Spin", play: "Play", buy: "Buy Blackout", result: "Round result", win: "Win", idle: "Ready", rules: "Rules",
  speed: "Speed", remaining: "Remaining", locked: "Locked", settings: "Settings", language: "Language", motion: "Motion",
  normal: "Normal", fast: "Fast", reduced: "Reduced", cancel: "Cancel", confirm: "Confirm", spins: "Free spins",
  maximum: "Maximum win", details: "Details", line: "Line", chain: "chain", close: "Close", unmute: "Unmute", mute: "Mute",
  paytable: "Paytable", replayPlay: "Play", replayAgain: "Replay again", loading: "Loading", requesting: "Requesting result",
  playing: "Playing", resultState: "Result", reconciling: "Connection uncertain — reload to reconcile", blocked: "Unavailable",
  replayLoading: "Loading replay", replayReady: "Replay ready", replayPlaying: "Playing replay", replayResult: "Replay result",
  buyTitle: "Buy Blackout", retry: "Reload and reconcile", music: "Music", effects: "Effects", maxReached: "Maximum win reached", stoppedSpins: "remaining spins ended",
  mechanics: "Game", symbols: "Symbols", lines: "20 lines", information: "Limits", upgrades: "Vault levels: 0 → 2 → 3 → 5 → 8. Adjacent open vaults join; the largest participating circuit is applied once per line.", bonusRules: "Blackout awards 8/10/12 spins for 3/4/5 Scatter symbols. Two or more Scatters retrigger up to 2 spins, with 20 awarded spins maximum.", rtpPending: "RTP is shown only from an approved frozen math manifest. This engineering build has no approved RTP value.",
  rulesP1: "Five reels, four rows and 20 fixed paylines. Wins pay left to right from the first reel. Only the highest combination on each line pays.",
  rulesP2: "A Key opens its reel as a Vault Wild. Adjacent open vaults form one circuit; their values add and the highest participating circuit multiplier applies once.",
  rulesP3: "Three, four or five Blackout symbols award 8, 10 or 12 free spins. A purchased Blackout costs 100 base bets. The round limit is 20,000 times the base bet.",
  disclaimer: "The theoretical return describes many plays, not one session. Settlement follows the RGS result; browser animations and controls do not determine the payout.",
  technologyBuild: "Technology build · fixture mode", serviceActions: "Service actions", sessionInformation: "Session information",
  reelsLabel: "Five vault reels with four rows each", continue: "Continue", skip: "Skip", net: "Net", bonusName: "Blackout", currentSpin: "spin"
};

const ru: Dictionary = {
  title: "NEON HEIST", balance: "Баланс", base: "Базовая ставка", cost: "Полная стоимость",
  spin: "Вращать", play: "Играть", buy: "Купить Blackout", result: "Итог раунда", win: "Выплата", idle: "Готово", rules: "Правила",
  speed: "Темп", remaining: "Осталось", locked: "Закрыт", settings: "Настройки", language: "Язык", motion: "Движение",
  normal: "Обычное", fast: "Быстрое", reduced: "Уменьшенное", cancel: "Отмена", confirm: "Подтвердить", spins: "Бесплатные вращения",
  maximum: "Максимальная выплата", details: "Детали", line: "Линия", chain: "цепь", close: "Закрыть", unmute: "Включить звук", mute: "Выключить звук",
  paytable: "Таблица выплат", replayPlay: "Воспроизвести", replayAgain: "Повторить", loading: "Загрузка", requesting: "Запрос результата",
  playing: "Воспроизведение", resultState: "Результат", reconciling: "Статус соединения неизвестен — перезагрузите для сверки", blocked: "Недоступно",
  replayLoading: "Загрузка повтора", replayReady: "Повтор готов", replayPlaying: "Воспроизведение повтора", replayResult: "Результат повтора",
  buyTitle: "Купить Blackout", retry: "Перезагрузить и сверить", music: "Музыка", effects: "Эффекты", maxReached: "Достигнут максимум", stoppedSpins: "оставшихся вращений прекращено",
  mechanics: "Игра", symbols: "Символы", lines: "20 линий", information: "Лимиты", upgrades: "Уровни сейфа: 0 → 2 → 3 → 5 → 8. Соседние открытые сейфы объединяются; один наибольший участвующий множитель применяется к линии один раз.", bonusRules: "Blackout даёт 8/10/12 вращений за 3/4/5 Scatter. Два и более Scatter добавляют до 2 вращений; максимум выдачи — 20.", rtpPending: "RTP выводится только из утверждённого замороженного math manifest. У инженерной сборки нет утверждённого RTP.",
  rulesP1: "Пять барабанов, четыре строки и 20 фиксированных линий. Совпадения оплачиваются слева направо от первого барабана. На линии учитывается только старшая комбинация.",
  rulesP2: "Ключ открывает весь барабан как Wild. Соседние сейфы образуют одну цепь; их значения складываются, а наибольший участвующий множитель применяется один раз.",
  rulesP3: "Три, четыре или пять Blackout дают 8, 10 или 12 бесплатных вращений. Покупка Blackout стоит 100 базовых ставок. Максимум раунда — 20 000 базовых ставок.",
  disclaimer: "Теоретический возврат описывает большое число игр, а не отдельную сессию. Выплату определяет RGS; анимация и управление в браузере на неё не влияют.",
  technologyBuild: "Технологическая сборка · режим фикстур", serviceActions: "Служебные действия", sessionInformation: "Информация о сессии",
  reelsLabel: "Пять сейфовых барабанов по четыре строки", continue: "Продолжить", skip: "Пропустить", net: "Итог", bonusName: "Blackout", currentSpin: "вращение"
};

const socialEn: Dictionary = {
  ...en, balance: "Coin balance", base: "Base play amount", cost: "Play cost", spin: "Play", buy: "Get Blackout",
  result: "Play result", rules: "Win table", paytable: "Win table", spins: "Free plays", buyTitle: "Get Blackout", stoppedSpins: "remaining plays ended",
  rulesP1: "Five reels, four rows and 20 fixed lines. Matching symbols give results from the leftmost reel. Only the highest combination on each line counts.",
  rulesP2: "A Key opens its reel as a Vault Wild. Adjacent open vaults form one circuit; their values add and the highest participating circuit multiplier applies once.",
  rulesP3: "Three, four or five Blackout symbols give 8, 10 or 12 free plays. Get Blackout costs 100 base play amounts. The maximum result is 20,000 base play amounts."
};

const socialRu: Dictionary = {
  ...ru, balance: "Баланс монет", base: "Базовая сумма игры", cost: "Стоимость игры", spin: "Играть", buy: "Открыть Blackout",
  result: "Итог игры", rules: "Таблица результатов", paytable: "Таблица результатов", spins: "Бесплатные игры", buyTitle: "Открыть Blackout", stoppedSpins: "оставшихся игр прекращено",
  rulesP1: "Пять барабанов, четыре строки и 20 фиксированных линий. Совпадения дают результат слева направо от первого барабана. На линии учитывается только старшая комбинация.",
  rulesP2: "Ключ открывает весь барабан как Wild. Соседние сейфы образуют одну цепь; их значения складываются, а наибольший участвующий множитель применяется один раз.",
  rulesP3: "Три, четыре или пять Blackout дают 8, 10 или 12 бесплатных игр. Открытие Blackout стоит 100 базовых сумм игры. Максимальный результат — 20 000 базовых сумм игры."
};

export const dictionaries = { en, ru, socialEn, socialRu } as const;
export function selectLocale(value: string | null): Locale { return value?.toLowerCase() === "ru" ? "ru" : "en"; }
export function selectDictionary(locale: Locale, social: boolean): Dictionary {
  if (social) return locale === "ru" ? dictionaries.socialRu : dictionaries.socialEn;
  return dictionaries[locale];
}
