importScripts('geo.js');

chrome.action.onClicked.addListener(async () => {
  await chrome.storage.local.set({ enabled: true });
  chrome.tabs.create({ url: 'https://www.facebook.com/marketplace/' });
});

// The place table lives here so that Facebook tabs do not each hold a copy.
let table;
const places = () => table ??= fetch(chrome.runtime.getURL('data/places.txt')).then(r => r.text()).then(GEO.load);
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== 'locate') return;
  places().then(map => reply(msg.names.map(n => GEO.locate(map, n))), () => reply(null));
  return true;
});
