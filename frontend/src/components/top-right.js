"use strict";
/* components/top-right.js — The top bar's buttons: Field, language, and the account (the logo goes home) (Sign in, or Profile once signed in). */
COMPONENTS['top-right'] = () => `    <div class="top-r">
      <button class="fieldbtn" id="fieldBtn" type="button" data-act="field"><span class="fb-dot" aria-hidden="true"></span><span>Field</span><b id="fieldCount" hidden></b></button>
      <button class="fieldbtn langbtn" id="langBtn" type="button" data-act="lang" translate="no" lang="mn" aria-label="Монгол хэл рүү шилжих">МН</button>
      <button class="fieldbtn acctbtn" id="acctBtn" type="button" data-act="account" hidden></button>
    </div>`;
