// One audible Aquaria page per origin. Leaving for another app keeps audio
// running. Only a second unlocked Aquaria page can take the output.
export function createTabOutput(setAudible, win = window) {
  const locks = win.navigator.locks;
  if (!locks) {
    setAudible(true);
    return { claim() {}, dispose() {} };
  }
  const name = 'aquaria.audio.output';
  let current, disposed = false;
  function release() {
    const old = current;
    current = null;
    old?.abort.abort();
    old?.finish?.();
    setAudible(false);
  }
  function claim(foreground = true) {
    if (disposed || current?.finish || (current && !foreground)) return;
    release();
    const request = { abort: new AbortController() };
    current = request;
    const options = foreground ? { steal: true } : { signal: request.abort.signal };
    locks.request(name, options, () => {
      if (disposed || current !== request) return;
      return new Promise(resolve => {
        request.finish = resolve;
        setAudible(true);
      });
    }).catch(error => {
      if (disposed || current !== request) return;
      // Stealing a lock rejects the previous owner's request. Queue behind
      // the new owner so closing its tab also restores background music.
      if (error.name === 'AbortError') {
        release();
        claim(false);
      } else {
        // Restricted browser contexts may expose the API but deny its use.
        setAudible(true);
      }
    });
  }
  const focus = () => { if (!win.document.hidden) claim(); };
  const restore = event => { if (event.persisted) focus(); };
  win.addEventListener('focus', focus);
  win.addEventListener('pagehide', release);
  win.addEventListener('pageshow', restore);
  return {
    claim,
    dispose() {
      disposed = true;
      release();
      win.removeEventListener('focus', focus);
      win.removeEventListener('pagehide', release);
      win.removeEventListener('pageshow', restore);
    },
  };
}
