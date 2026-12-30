/** TEST-ONLY fixtures shaped like the Vista Theatre response (SeatLayoutData). Invented values, never real data. */
export const seat = (id: string | number | undefined, column: number | undefined, status: unknown, extra: Record<string, unknown> = {}) => ({
  Id: id,
  Status: status,
  OriginalStatus: status,
  SeatStyle: 0,
  Priority: 1,
  SeatsInGroup: null,
  Position: { AreaNumber: 1, ColumnIndex: column, RowIndex: 0 },
  ...extra,
})

export const fullTheatre = {
  ResponseCode: 0,
  SeatLayoutData: {
    BoundaryLeft: 0,
    BoundaryRight: 100,
    BoundaryTop: 0,
    ScreenStart: 20,
    ScreenWidth: 60,
    AreaCategories: [
      { AreaCategoryCode: '0000000002', SeatsToAllocate: 2, SeatsAllocatedCount: 0, SeatsNotAllocatedCount: 2, SelectedSeats: [], IsInSeatDeliveryEnabled: false },
      { AreaCategoryCode: '0000000001', SeatsToAllocate: 0, SeatsAllocatedCount: 0, SeatsNotAllocatedCount: 0, SelectedSeats: null, IsInSeatDeliveryEnabled: true },
    ],
    Areas: [
      {
        Number: 1, AreaCategoryCode: '0000000002', Description: 'General', DescriptionAlt: 'عام', NumberOfSeats: 5, IsAllocatedSeating: true, HasSofaSeatingEnabled: false,
        Left: 10, Top: 20, Height: 30, Width: null, RowCount: 2, ColumnCount: 4,
        Rows: [
          { PhysicalName: 'A', Seats: [seat(1, 0, 0), seat(2, 1, 0, { SeatStyle: 'SofaLeft', SeatsInGroup: '2,3' }), seat(3, 2, 0, { SeatStyle: 3, SeatsInGroup: '2,3' }), seat(8, 3, 0)] },
          { PhysicalName: 'B', Seats: [seat(1, 0, 1), seat(2, 2, 3), seat(3, 3, 7)] },
        ],
      },
      {
        Number: 2, AreaCategoryCode: '0000000001', Description: 'Family', NumberOfSeats: 2, IsAllocatedSeating: true, HasSofaSeatingEnabled: true,
        Left: 10, Top: 60, Height: 10, Width: 40, RowCount: 1, ColumnCount: 2,
        Rows: [{ PhysicalName: 'F', Seats: [seat('1', 0, 0, { Position: { AreaNumber: 2, ColumnIndex: 0, RowIndex: 0 } }), seat('2', 1, 'Sold', { Position: { AreaNumber: 2, ColumnIndex: 1, RowIndex: 0 } })] }],
      },
    ],
  },
}

/** Seats and rows that should each be handled without failing the whole layout. */
export const messyTheatre = {
  SeatLayoutData: {
    Areas: [
      {
        Number: 1, AreaCategoryCode: '0000000002', Description: 'General', NumberOfSeats: 99,
        Rows: [
          { PhysicalName: 'A', Seats: [seat(1, 0, 0), seat(2, 1, 42), seat(3, -1, 0), seat(4, 1.5, 0), seat(undefined, 5, 0), seat(6, undefined, 0), null, seat(7, 6, 0)] },
          { PhysicalName: 'B', Seats: [seat(1, 0, 0), seat(1, 1, 0), seat(2, 2, 0), seat(3, 2, 0)] },
          { PhysicalName: '   ', Seats: [seat(1, 0, 0)] },
          { PhysicalName: 'C', Seats: null },
          { PhysicalName: 'D', Seats: [] },
        ],
      },
      { Number: 2, Description: 'No code', Rows: [{ PhysicalName: 'X', Seats: [seat(1, 0, 0)] }] },
      { Number: 3, AreaCategoryCode: '0000000099', Description: 'Mismatch', Rows: null },
      'not an area',
    ],
    AreaCategories: [{ AreaCategoryCode: '0000000002' }],
  },
}

export const bigTheatre = (rows: number, columns: number) => ({
  SeatLayoutData: {
    Areas: [
      {
        Number: 1, AreaCategoryCode: '0000000002', Description: 'General',
        Rows: Array.from({ length: rows }, (_, r) => ({
          PhysicalName: `R${r}`,
          Seats: Array.from({ length: columns }, (_, c) => seat(c + 1, c, 0)),
        })),
      },
    ],
  },
})
