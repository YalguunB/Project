"use strict";
/* core/feeling-colors.js — The page color is the color of the window you picked (sea, mountain, city, forest, history, desert,
   snow, steppe), and nothing else changes it. */

/* the page's palette: before a window is picked the page is neutral (see core/chrome.js moodFor) */
function feelingPalette(){
  return { mood:WIN.find(x => x.id === S.window).mood, kind:'window' };
}
const isLifting = () => false;
