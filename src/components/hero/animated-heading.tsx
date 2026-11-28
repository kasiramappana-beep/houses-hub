'use client';

import React, { useEffect, useState } from 'react';

interface AnimatedHeadingProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
  initialDelay?: number; // default 200ms
  charDelay?: number; // default 30ms
  duration?: number; // default 500ms
  triggerKey?: number | string; // triggers re-animation when changed (e.g. scroll up)
}

export function AnimatedHeading({
  text,
  className = '',
  style = {},
  initialDelay = 200,
  charDelay = 30,
  duration = 500,
  triggerKey,
}: AnimatedHeadingProps) {
  const [isAnimated, setIsAnimated] = useState(false);

  useEffect(() => {
    setIsAnimated(false);
    const timer = setTimeout(() => {
      setIsAnimated(true);
    }, initialDelay);

    return () => clearTimeout(timer);
  }, [initialDelay, triggerKey]);

  const lines = text.split('\n');

  return (
    <h1 className={className} style={{ letterSpacing: '-0.04em', ...style }}>
      {lines.map((line, lineIndex) => {
        const lineLength = lines[0].length; // (lineIndex * lineLength * charDelay) + (charIndex * charDelay)

        return (
          <div key={lineIndex} className="block overflow-hidden py-0.5">
            {line.split('').map((char, charIndex) => {
              const delayMs =
                (lineIndex * lineLength * charDelay) + (charIndex * charDelay);

              return (
                <span
                  key={charIndex}
                  className="inline-block transition-all ease-out"
                  style={{
                    opacity: isAnimated ? 1 : 0,
                    transform: isAnimated ? 'translateX(0)' : 'translateX(-18px)',
                    transitionDuration: `${duration}ms`,
                    transitionDelay: `${delayMs}ms`,
                  }}
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              );
            })}
          </div>
        );
      })}
    </h1>
  );
}
