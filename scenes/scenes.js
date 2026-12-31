// Every scene of both channels: what the page draws and where OBS puts the streamer's own sources, [x, y, width, height] on 1920x1080.
// back: the room behind him; behind: what covers the chat under the plates; over: the page lies over the camera; top: the page above the chat, kind 'board', see board.js; low, high, big: the places for a text of his own. Сцены.lua reads this file line by line: one scene, one line.
const SCENES = {
  'kortik-soon': {who: 'kortik', name: 'Скоро начнём', kind: 'leaflet', title: 'Скоро начнём', text: 'Пока возьмите брошюрку', art: 'k-cover', slots: {chat: [1268, 208, 544, 704], goal: [1268, 122, 420, 66], line: [1268, 922, 544, 44]}},
  'kortik-watch': {who: 'kortik', name: 'Смотрим', kind: 'column', top: 'kortik-top', slots: {chat: [16, 104, 524, 896], goal: [16, 16, 392, 64], screen: [555, 0, 1365, 1080], camera: [1400, 800, 520, 280]}},
  'kortik-auction': {who: 'kortik', name: 'Аукцион', kind: 'column', top: 'kortik-top', slots: {chat: [16, 104, 524, 896], goal: [16, 16, 392, 64], gong: [555, 0, 1365, 1080], camera: [1400, 800, 520, 280]}},
  'kortik-talk': {who: 'kortik', name: 'Разговор', kind: 'column', back: 'k-room', top: 'kortik-top', slots: {chat: [16, 104, 524, 896], goal: [16, 16, 392, 64], camera: [555, 312, 1365, 768]}},
  'kortik-top': {who: 'kortik', kind: 'board', behind: 'column', slots: {counters: [16, 104, 516, 178], bingo: [16, 292, 516, 448], low: [579, 866, 797, 190], high: [680, 24, 1115, 170], big: [640, 240, 1195, 480]}},
  'kortik-pause': {who: 'kortik', name: 'Перерыв', kind: 'leaflet', title: 'Перерыв', text: 'Допью чай и вернусь', art: 'k-tea', slots: {chat: [1268, 208, 544, 704], goal: [1268, 122, 420, 66], line: [1268, 922, 544, 44]}},
  'kortik-end': {who: 'kortik', name: 'Конец', kind: 'leaflet', title: 'До встречи', text: 'Брошюрку оставьте себе', art: 'k-leave', slots: {chat: [1268, 208, 544, 704], goal: [1268, 122, 420, 66], line: [1268, 922, 544, 44]}},
  'kitrok-soon': {who: 'kitrok', name: 'Скоро начнём', kind: 'tv', title: 'Скоро начнём', text: 'Картридж не читается, сейчас разберусь', art: 't-look', slots: {chat: [1400, 176, 484, 700], goal: [1400, 88, 484, 66], line: [1400, 24, 484, 44]}},
  'kitrok-game': {who: 'kitrok', name: 'Игра', kind: 'game', over: true, top: 'kitrok-game-top', slots: {chat: [12, 60, 448, 420], goal: [0, 0, 460, 58], game: [0, 0, 1920, 1080], camera: [1400, 800, 520, 280]}},
  'kitrok-game-top': {who: 'kitrok', kind: 'board', slots: {counters: [12, 492, 448, 154], bingo: [12, 656, 448, 388], low: [484, 866, 892, 190], high: [500, 24, 920, 170], big: [484, 240, 952, 480]}},
  'kitrok-talk': {who: 'kitrok', name: 'Разговор', kind: 'night', back: 't-wall', top: 'kitrok-talk-top', slots: {chat: [40, 110, 500, 946], goal: [40, 24, 500, 66], camera: [560, 315, 1360, 765]}},
  'kitrok-talk-top': {who: 'kitrok', kind: 'board', behind: 't-wall', slots: {counters: [40, 110, 500, 172], bingo: [40, 292, 500, 440], low: [584, 866, 797, 190], high: [680, 104, 1120, 170], big: [640, 300, 1200, 480]}},
  'kitrok-pause': {who: 'kitrok', name: 'Перерыв', kind: 'tv', title: 'Пауза', text: 'Отошёл, шляпа сторожит место', art: 't-empty', slots: {chat: [1400, 176, 484, 700], goal: [1400, 88, 484, 66], line: [1400, 24, 484, 44]}},
  'kitrok-end': {who: 'kitrok', name: 'Конец', kind: 'tv', title: 'До встречи', text: 'Уснул на самом интересном', art: 't-sleep', slots: {chat: [1400, 176, 484, 700], goal: [1400, 88, 484, 66], line: [1400, 24, 484, 44]}},
};
