// A* puro sobre una rejilla. No importa Three ni toca el DOM: recibe las
// dimensiones, el test de muro y devuelve celdas { col, row }.
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createPathfinder({ cols, rows, isWall }) {
  const size = cols * rows;
  const gScore = new Float32Array(size);
  const fScore = new Float32Array(size);
  const cameFrom = new Int32Array(size);
  const closed = new Uint8Array(size);
  const inOpen = new Uint8Array(size);

  return function findPath(start, goal) {
    if (isWall(goal.col, goal.row)) return [];
    const startIndex = start.row * cols + start.col;
    const goalIndex = goal.row * cols + goal.col;
    if (startIndex === goalIndex) return [];

    gScore.fill(Infinity);
    fScore.fill(Infinity);
    cameFrom.fill(-1);
    closed.fill(0);
    inOpen.fill(0);

    const open = [startIndex];
    gScore[startIndex] = 0;
    fScore[startIndex] = Math.abs(start.col - goal.col) + Math.abs(start.row - goal.row);
    inOpen[startIndex] = 1;

    while (open.length) {
      let bestIndex = 0;
      for (let i = 1; i < open.length; i += 1) {
        if (fScore[open[i]] < fScore[open[bestIndex]]) bestIndex = i;
      }
      const current = open.splice(bestIndex, 1)[0];
      inOpen[current] = 0;
      if (current === goalIndex) {
        const path = [];
        let cursor = current;
        while (cursor !== startIndex && cursor >= 0) {
          path.push({ col: cursor % cols, row: Math.floor(cursor / cols) });
          cursor = cameFrom[cursor];
        }
        return path.reverse();
      }
      closed[current] = 1;
      const currentCol = current % cols;
      const currentRow = Math.floor(current / cols);
      for (const [dc, dr] of DIRECTIONS) {
        const col = currentCol + dc;
        const row = currentRow + dr;
        if (isWall(col, row)) continue;
        const neighbor = row * cols + col;
        if (closed[neighbor]) continue;
        const tentative = gScore[current] + 1;
        if (tentative < gScore[neighbor]) {
          cameFrom[neighbor] = current;
          gScore[neighbor] = tentative;
          fScore[neighbor] = tentative + Math.abs(col - goal.col) + Math.abs(row - goal.row);
          if (!inOpen[neighbor]) {
            open.push(neighbor);
            inOpen[neighbor] = 1;
          }
        }
      }
    }
    return [];
  };
}
