/** TEST-ONLY fixtures shaped like the Vista seat-layout response. They are not real data and must never reach production code. */
const seat = (id: string, column: number, status: number, row = 0) => ({
  Id: id,
  Status: status,
  SeatStyle: 0,
  Position: { AreaNumber: 1, ColumnIndex: column, RowIndex: row },
})

export const standardLayout = {
  ResponseCode: 0,
  ErrorDescription: null,
  SeatLayoutData: {
    Areas: [
      {
        Number: 1,
        AreaCategoryCode: '0000000002',
        Description: 'General',
        ColumnCount: 6,
        RowCount: 2,
        Rows: [
          // Column 2 is an aisle (no seat there); seat 5 is sold; seat 6 is a house seat.
          { PhysicalName: 'A', Seats: [seat('1', 0, 0), seat('2', 1, 0), seat('3', 3, 0), seat('4', 4, 0), seat('5', 5, 1)] },
          { PhysicalName: 'B', Seats: [seat('1', 0, 0, 1), seat('2', 1, 5, 1), seat('3', 2, 2, 1), seat('4', 3, 6, 1), seat('5', 4, 4, 1)] },
        ],
      },
      {
        Number: 2,
        AreaCategoryCode: '0000000001',
        Description: 'Family',
        ColumnCount: 3,
        RowCount: 1,
        Rows: [{ PhysicalName: 'F', Seats: [seat('1', 0, 0), seat('2', 1, 0), seat('3', 2, 1)] }],
      },
    ],
  },
}

export const prices = { '0000000002': 3.5, '0000000001': 5 }

export const errorResponse = { ResponseCode: 2, ErrorDescription: 'Session not found', SeatLayoutData: null }
export const emptyResponse = { ResponseCode: 0, SeatLayoutData: { Areas: [{ AreaCategoryCode: '0000000002', Rows: [{ PhysicalName: 'A', Seats: [seat('1', 0, 6)] }] }] } }
