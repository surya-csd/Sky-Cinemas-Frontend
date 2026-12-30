/** TEST-ONLY XML shaped like the ASMX answers (AreaList, BlockSeatResponse, Status). Not real data. */
const seat = (id: string, status: string, row: string, col: number, area = '0000000002') =>
  `<SeatEntity><Id>${id}</Id><SeatNumber>${row}${id}</SeatNumber><SeatStyle>Normal</SeatStyle><Status>${status}</Status><AreaCode>${area}</AreaCode><PassingValue>#${area}|1|0|${col}|${id}</PassingValue></SeatEntity>`
const space = '<SeatEntity><Id></Id><SeatNumber></SeatNumber><AreaCode></AreaCode><Status>Space</Status><SeatStyle></SeatStyle><PassingValue></PassingValue></SeatEntity>'

export const areaListXml = `<?xml version="1.0" encoding="utf-8"?>
<AreaList xmlns="http://tempuri.org/"><status><StatusID>1</StatusID><StatusDescription>Success</StatusDescription></status><ScreenName>Cinema 1</ScreenName>
<arealist><AreaEntity><AreaCode>0000000002</AreaCode><AreaDescription>General</AreaDescription><TicketTypeCode>0001</TicketTypeCode><PriceInAed>3.50</PriceInAed>
<rowlist><RowEntity><PhysicalName>B</PhysicalName><seatlist>${seat('1', 'Empty', 'B', 0)}${space}${seat('2', 'Empty', 'B', 2)}${seat('3', 'Placeholder', 'B', 3)}</seatlist></RowEntity>
<RowEntity><PhysicalName>A</PhysicalName><seatlist>${seat('1', 'Empty', 'A', 0)}${seat('2', 'Sold', 'A', 1)}${seat('3', 'Empty', 'A', 2)}</seatlist></RowEntity></rowlist></AreaEntity>
<AreaEntity><AreaCode>0000000001</AreaCode><AreaDescription>Family</AreaDescription><TicketTypeCode>0002</TicketTypeCode><PriceInAed>5.00</PriceInAed>
<rowlist><RowEntity><PhysicalName>F</PhysicalName><seatlist>${seat('1', 'Empty', 'F', 0, '0000000001')}${seat('2', 'Empty', 'F', 1, '0000000001')}</seatlist></RowEntity></rowlist></AreaEntity></arealist></AreaList>`

export const soldOutXml = '<AreaList><status><StatusID>0</StatusID><StatusDescription>Seats  Sold  Out</StatusDescription></status></AreaList>'
export const holdOkXml = `<BlockSeatResponse><status><StatusID>1</StatusID><StatusDescription>Success</StatusDescription></status><TotalTicketPrice>7.00</TotalTicketPrice><TotalPrice>7.00</TotalPrice><BookingInfoId>501</BookingInfoId><strTicketDesc>General</strTicketDesc><strTicketqty>2</strTicketqty><SeatList>A1, A3</SeatList><UserSessionID>abc123</UserSessionID><SingleTicketAmount>3.50</SingleTicketAmount></BlockSeatResponse>`
export const holdFailXml = '<BlockSeatResponse><status><StatusID>0</StatusID><StatusDescription>An error occured, Please select the seats again.</StatusDescription></status></BlockSeatResponse>'
export const statusOkXml = '<Status><StatusID>1</StatusID><StatusDescription>OK</StatusDescription></Status>'
