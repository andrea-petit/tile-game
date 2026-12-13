import { describe, expect, it } from "vitest";
import { createPathfinder } from "../../src/world/pathfinding.js";

function buildPathfinder(rows) {
  const cols = rows[0].length;
  return createPathfinder({
    cols,
    rows: rows.length,
    isWall: (col, row) => row < 0
      || col < 0
      || row >= rows.length
      || col >= cols
      || rows[row][col] === 1,
  });
}

describe("pathfinding A*", () => {
  it("encuentra la ruta más corta en un pasillo recto", () => {
    const findPath = buildPathfinder([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(findPath({ col: 0, row: 0 }, { col: 3, row: 0 })).toEqual([
      { col: 1, row: 0 },
      { col: 2, row: 0 },
      { col: 3, row: 0 },
    ]);
  });

  it("rodea un muro intermedio", () => {
    const findPath = buildPathfinder([
      [0, 0, 0],
      [1, 1, 0],
      [0, 0, 0],
    ]);
    const path = findPath({ col: 0, row: 0 }, { col: 0, row: 2 });
    expect(path.length).toBe(6);
    expect(path[0]).toEqual({ col: 1, row: 0 });
    expect(path[path.length - 1]).toEqual({ col: 0, row: 2 });
    expect(path.every((tile) => tile.col >= 1 || tile.row === 2)).toBe(true);
  });

  it("devuelve [] si el destino es un muro", () => {
    const findPath = buildPathfinder([
      [0, 1],
      [0, 0],
    ]);
    expect(findPath({ col: 0, row: 0 }, { col: 1, row: 0 })).toEqual([]);
  });

  it("devuelve [] si no existe ruta", () => {
    const findPath = buildPathfinder([
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ]);
    expect(findPath({ col: 0, row: 0 }, { col: 2, row: 0 })).toEqual([]);
  });

  it("devuelve [] cuando origen y destino coinciden", () => {
    const findPath = buildPathfinder([[0, 0]]);
    expect(findPath({ col: 0, row: 0 }, { col: 0, row: 0 })).toEqual([]);
  });

  it("reutiliza sus buffers entre llamadas", () => {
    const findPath = buildPathfinder([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]);
    expect(findPath({ col: 0, row: 0 }, { col: 2, row: 2 })).toHaveLength(4);
    expect(findPath({ col: 0, row: 0 }, { col: 0, row: 2 })).toHaveLength(2);
    expect(findPath({ col: 2, row: 0 }, { col: 0, row: 0 })).toHaveLength(2);
  });
});
