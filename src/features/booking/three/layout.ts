// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
// Auditorium geometry. Units are metres.
// Axes: +x = audience right, +y = up, +z = towards the back of the hall.
// The screen sits at z = 0 and the audience faces -z.

export const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const AUDITORIUM = {
  hall: { halfWidth: 11, frontZ: -1.4, backZ: 21.5, height: 12 },
  // 2.39:1 scope screen
  screen: { width: 14, height: 5.86, bottom: 1.7, z: 0, curveRadius: 30 },
  rows: { firstZ: 7.4, pitch: 1.15, rise: 0.3, curve: 0.009 },
  seat: {
    pitch: 0.66,
    aisleGap: 1.2,
    eyeHeight: 1.12, // seated eye height above the floor the seat stands on
    eyeSetback: 0.12, // head sits slightly behind the cushion centre
    focusZ: -14, // seats toe-in towards a point behind the screen
  },
};

export const screenCentreY = () => AUDITORIUM.screen.bottom + AUDITORIUM.screen.height / 2;

/**
 * Turns plain seat records (no coordinates) into positioned seats.
 * Input seat: { id, row: 'A', number: 1, category, status, price }
 * Output adds: rowIndex, colIndex, x, y, z, yaw, index
 * This is the only place coordinates are derived, so a backend seat map only
 * needs row + number to be rendered.
 */
export function layoutSeats(rawSeats) {
  const { rows, seat } = AUDITORIUM;
  // Rows keep the order the seat plan lists them in, nearest the screen first. Labels such as V1 are fine.
  // Recliner lounges get wider spacing and deeper rows.
  const wide = rawSeats.length > 0 && rawSeats.every((s) => s.category === 'vip');
  const pitchX = seat.pitch * (wide ? 1.3 : 1);
  const pitchZ = rows.pitch * (wide ? 1.3 : 1);
  const rowLetters = [...new Set(rawSeats.map((s) => s.row))];
  const rowCounts = {};
  // A seat with `col` sits at that grid column (gaps in the data stay gaps); otherwise it is numbered along the row.
  const slot = (s) => (s.col != null ? s.col + 1 : s.number);
  for (const s of rawSeats) rowCounts[s.row] = Math.max(rowCounts[s.row] ?? 0, slot(s));

  const rowsMeta = rowLetters.map((row, index) => ({
    row,
    index,
    count: rowCounts[row],
    z: rows.firstZ + index * pitchZ,
    y: index * rows.rise,
  }));

  const seats = rawSeats.map((s, index) => {
    const rowIndex = rowLetters.indexOf(s.row);
    const gridded = s.col != null;
    const n = gridded ? s.cols : rowCounts[s.row];
    const colIndex = slot(s) - 1;
    const split = Math.floor(n / 2);
    const x = gridded
      ? (colIndex - (n - 1) / 2) * pitchX
      : (colIndex - (n - 1) / 2) * pitchX + (colIndex >= split ? seat.aisleGap / 2 : -seat.aisleGap / 2);
    const z = rowsMeta[rowIndex].z + rows.curve * x * x;
    const y = rowsMeta[rowIndex].y;
    const yaw = Math.atan2(x, z - seat.focusZ);
    return { ...s, index, rowIndex, colIndex, x, y, z, yaw };
  });

  return { seats, rowsMeta };
}

/** Eye position of a person seated in `seat`. */
export function getEyePosition(seat) {
  const { seat: cfg } = AUDITORIUM;
  // the head is slightly behind the cushion centre along the seat's facing direction
  const back = cfg.eyeSetback;
  return {
    x: seat.x + Math.sin(seat.yaw) * back,
    y: seat.y + cfg.eyeHeight,
    z: seat.z + Math.cos(seat.yaw) * back,
  };
}
