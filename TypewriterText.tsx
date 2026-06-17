import { useEffect, useState } from 'react';

interface TypewriterTextProps {
  text: string;
  speed?: number;
}

export default function TypewriterText({ text, speed = 12 }: TypewriterTextProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    let index = 0;
    setDisplayedText('');
    setIsDone(false);

    const intervalId = setInterval(() => {
      setDisplayedText((prev) => {
        const nextChar = text.charAt(index);
        index++;
        if (index >= text.length) {
          clearInterval(intervalId);
          setIsDone(true);
        }
        return prev + nextChar;
      });
    }, speed);

    return () => clearInterval(intervalId);
  }, [text, speed]);

  return (
    <span className="font-mono">
      {displayedText}
      {!isDone && (
        <span className="animate-pulse inline-block w-1.5 h-3 ml-0.5 bg-indigo-500 dark:bg-cyan-400 align-middle" />
      )}
    </span>
  );
}
