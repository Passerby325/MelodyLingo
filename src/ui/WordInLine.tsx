import React from 'react';
import { Text } from 'react-native';
import { C } from '../constants';
import { firstWholeWordIndex } from '../domain/importPipeline';

// Used within a text element, so the surrounding line's font size is preserved.
export function WordInLine({ line, word }: { line: string; word: string }) {
  const pos = firstWholeWordIndex(word, line);
  if (pos < 0) return <>{line}</>;
  const end = pos + word.trim().length;
  return (
    <>
      {line.slice(0, pos)}
      <Text style={{ fontWeight: '800', backgroundColor: C.yellow }}>{line.slice(pos, end)}</Text>
      {line.slice(end)}
    </>
  );
}
