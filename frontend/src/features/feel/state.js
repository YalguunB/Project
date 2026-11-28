"use strict";
/* features/feel/state.js — Feel: the five rounds and what has been answered. */
/* ---------- the game: five rounds on one page ---------- */
const ROUNDS = [
  { n:1, key:'Window',   title:'What would you like to see?', sub:'' },
  { n:2, key:'Energy',   title:'How is your energy?', sub:'' },
  { n:3, key:'Bag',      title:'What goes in your bag?',   sub:'You can pick up to 3.' },
  { n:4, key:'Sound',    title:'What would you like to hear?', sub:'' },
  { n:5, key:'Feeling',  title:'How do you want to feel coming home?', sub:'Finish the sentence.' }
];
const PREFILLED = new Set([2, 3]); // rounds that start with a suggested answer: "Keep this" counts as answering
const touched = new Set(); // rounds the traveler has answered
let gRound = 1; // the round currently in view
let gIO = null;
