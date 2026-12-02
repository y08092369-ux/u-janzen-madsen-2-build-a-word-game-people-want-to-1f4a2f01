// Input in arrival order: mouse clicks and key presses both land in one queue, and the
// game takes them in the order they happened, so a fast click never overtakes a key.
export const ACTION = {
  CONFIRM: 1 << 0, // Enter / Space / click on the overlay button
  PAUSE: 1 << 1,
  HINT: 1 << 2,
  SHUFFLE: 1 << 3,
  MUTE: 1 << 4,
  RESTART: 1 << 5,
  ARROW: 1 << 6, // with a direction attached
};

export function createInput(boardEl, overlayCard) {
  const queue = [];
  const push = (event) => queue.push(event);

  function onKeyDown(event) {
    const key = event.key;
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
      push({ action: ACTION.ARROW, dr: key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0, dc: key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0 });
      event.preventDefault();
    } else if (key === 'Enter' || key === ' ') {
      push({ action: ACTION.CONFIRM });
      event.preventDefault();
    } else if (key === 'p' || key === 'P' || key === 'Escape') push({ action: ACTION.PAUSE });
    else if (key === 'h' || key === 'H') push({ action: ACTION.HINT });
    else if (key === 's' || key === 'S') push({ action: ACTION.SHUFFLE });
    else if (key === 'm' || key === 'M') push({ action: ACTION.MUTE });
    else if (key === 'r' || key === 'R') push({ action: ACTION.RESTART });
  }
  document.addEventListener('keydown', onKeyDown);

  function onBoardClick(event) {
    const tile = event.target.closest('.tile');
    if (!tile) return;
    push({ action: 'tile', r: Number(tile.dataset.r), c: Number(tile.dataset.c) });
  }
  boardEl.addEventListener('click', onBoardClick);

  overlayCard.addEventListener('click', (event) => {
    if (event.target.closest('button')) push({ action: ACTION.CONFIRM });
  });

  return {
    takeEvents() {
      return queue.splice(0, queue.length);
    },
  };
}
