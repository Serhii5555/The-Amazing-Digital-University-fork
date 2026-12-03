(() => {
  const api = typeof browser !== 'undefined' ? browser : chrome;
  if (!api?.runtime?.onInstalled) return;

  api.runtime.onInstalled.addListener((details) => {
    if (details?.reason !== 'install') return;
    const url = api.runtime.getURL('welcome/welcome.html');
    if (api.tabs?.create) {
      api.tabs.create({ url });
    }
  });
})();
