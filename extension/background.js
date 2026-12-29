chrome.action.onClicked.addListener(async () => {
  await chrome.storage.local.set({ enabled: true });
  chrome.tabs.create({ url: 'https://www.facebook.com/marketplace/' });
});
