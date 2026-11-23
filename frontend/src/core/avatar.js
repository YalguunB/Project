"use strict";
/* core/avatar.js — How a signed-in traveler's explorer looks.

   Everyone sees the default explorer until they sign in. The first time an account signs in, the character creator opens
   (features/account/creator.js); the look is kept in the account's profile (synced to the database) and, as a quick copy,
   in this browser under the account name. Signed out, the explorer goes back to the default. */
const AVATAR_OPTIONS = {
  skin:     { label:'Skin',     colors:['#F5C8AE', '#F6D9C2', '#E7B48D', '#C98E62', '#A86B45', '#7A4A2E', '#55321F'] },
  hair:     { label:'Hair',     colors:['#5C3824', '#24170F', '#8A5A33', '#C08A4A', '#E6C67E', '#C0533A', '#B9B9B9', '#4A6FA5', '#9A5C9E'] },
  eyes:     { label:'Eyes',     colors:['#693C20', '#8A6A2E', '#4E7A4A', '#4A78A8', '#6F7F88', '#3A2A22'] },
  hatColor: { label:'Hat',      colors:['#D6BE94', '#EFE6D2', '#A8402E', '#5A6338', '#2E4466', '#3B3633', '#D99A3A'] },
  jacket:   { label:'Jacket',   colors:['#5A6338', '#2E4466', '#A8402E', '#C7962E', '#2F7A74', '#6B4468', '#3D3D3D', '#6FA3C8'] },
  shirt:    { label:'Shirt',    colors:['#ECE1CC', '#F7F4EE', '#BFD8EA', '#F0C6C0', '#C9D6B5', '#F2D27A', '#2A2A2A'] },
  shorts:   { label:'Shorts',   colors:['#B8A074', '#3A4E6E', '#5A6338', '#9A968C', '#6E4B30', '#4E6E95', '#2E2E2E'] },
  boots:    { label:'Boots',    colors:['#9C7046', '#2C2622', '#C08A55', '#9E3B2B', '#4D5E3A', '#E9E4DA'] },
  packColor:{ label:'Backpack', colors:['#805636', '#5E6B3A', '#34466A', '#9E3B2B', '#C7962E', '#2E2E2E'] }
};
const AVATAR_CHOICES = {
  hairStyle:{ label:'Hair style', options:[['messy', 'Messy'], ['short', 'Short']] },
  headwear: { label:'Headwear',   options:[['hatGoggles', 'Hat + goggles'], ['hat', 'Bucket hat'], ['none', 'No hat']] },
  pack:     { label:'Backpack',   options:[[true, 'Backpack on'], [false, 'No backpack']] }
};
const DEFAULT_AVATAR = Object.freeze({
  ...Object.fromEntries(Object.entries(AVATAR_OPTIONS).map(([k, o]) => [k, o.colors[0]])),
  hairStyle:'messy', headwear:'hatGoggles', pack:true, name:''
});
const HEX = /^#[0-9A-F]{6}$/i;
function cleanAvatar(v){
  if (!v || typeof v !== 'object') return null;
  const out = { ...DEFAULT_AVATAR };
  for (const k of Object.keys(AVATAR_OPTIONS)) if (HEX.test(v[k] || '')) out[k] = v[k].toUpperCase();
  for (const [k, c] of Object.entries(AVATAR_CHOICES)) if (c.options.some(([val]) => val === v[k])) out[k] = v[k];
  out.name = String(v.name || '').replace(/[<>]/g, '').trim().slice(0, 20);
  return out;
}
const avatarKey = () => BE.account ? 'moodtrip:avatar:' + BE.account.name.toLowerCase() : null;
/* the signed-in traveler's look, or null (the default explorer) */
function myAvatar(){
  if (!BE.account) return null;
  if (profile && profile.avatar) return profile.avatar;
  try { return cleanAvatar(JSON.parse(localStorage.getItem(avatarKey()) || 'null')); } catch (e) { return null; }
}
function saveAvatar(av){
  const a = cleanAvatar(av); if (!a || !BE.account) return Promise.resolve();
  try { localStorage.setItem(avatarKey(), JSON.stringify(a)); } catch (e) {}
  if (!profile) profile = freshProfile();
  profile.avatar = a;
  return persistProfile();
}
const applyAvatar = (av = myAvatar()) => { if (GL.ok && GL.setAvatar) GL.setAvatar(av); };
const randomAvatar = () => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return { ...Object.fromEntries(Object.entries(AVATAR_OPTIONS).map(([k, o]) => [k, pick(o.colors)])),
           ...Object.fromEntries(Object.entries(AVATAR_CHOICES).map(([k, c]) => [k, pick(c.options)[0]])) };
};
