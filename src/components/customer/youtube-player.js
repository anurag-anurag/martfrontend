let pending;

export function loadYouTubePlayer() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const previous = window.onYouTubeIframeAPIReady;
    const finish = (error) => {
      clearTimeout(timeout);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      if (error) {
        pending = null;
        script.remove();
        reject(error);
      } else resolve(window.YT);
    };
    function ready() {
      finish();
      if (typeof previous === 'function') previous();
    }
    const timeout = setTimeout(() => finish(new Error('YouTube player was unavailable.')), 10000);
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => finish(new Error('YouTube player could not load.'));
    document.head.append(script);
  });
  return pending;
}
