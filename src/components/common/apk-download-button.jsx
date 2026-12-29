import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

const DOWNLOAD_COOLDOWN_MS = 3000;

export function ApkDownloadButton({ href, label, className, descriptionId, onDownload, icon: Icon = Download,
  cooldownLabel = seconds => `Download requested · ${seconds}s` }) {
  const deadline = useRef(0);
  const timer = useRef();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const download = () => {
    if (Date.now() < deadline.current) return;
    deadline.current = Date.now() + DOWNLOAD_COOLDOWN_MS;
    setSeconds(DOWNLOAD_COOLDOWN_MS / 1000);
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer.current);
    }, 250);

    const link = document.createElement('a');
    link.href = href;
    link.download = '';
    document.body.append(link);
    link.click();
    link.remove();
    onDownload?.();
  };

  return <button type="button" className={className} aria-describedby={descriptionId} onClick={download} disabled={seconds > 0}>
    <Icon size={17} aria-hidden="true"/>
    <span>{seconds ? cooldownLabel(seconds) : label}</span>
  </button>;
}
