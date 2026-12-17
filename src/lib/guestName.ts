// A made-up name for a guest, such as "swift-otter-42", so signing up is one tap.

const FIRST = ['swift', 'calm', 'bright', 'brave', 'clever', 'gentle', 'happy', 'lucky', 'quiet', 'sunny', 'witty', 'bold', 'cosy', 'eager', 'merry', 'proud'];
const SECOND = ['otter', 'panda', 'tiger', 'koala', 'falcon', 'heron', 'lotus', 'mango', 'monsoon', 'peacock', 'sparrow', 'cheetah', 'dolphin', 'maple', 'comet', 'river'];

export const suggestName = (random: () => number = Math.random): string => {
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];
  return `${pick(FIRST)}-${pick(SECOND)}-${10 + Math.floor(random() * 90)}`;
};
