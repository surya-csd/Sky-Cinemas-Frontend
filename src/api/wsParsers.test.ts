import { describe, expect, it } from 'vitest'
import { experienceFromPriceGroup, languageFromTitle, parseCategories, parseComingSoon, parseServiceDateTime, parseSessionGroups, parseShowDates, parseShowtimesByDate, secureUrl } from './wsParsers'

const root = (body: string) => new DOMParser().parseFromString(body, 'text/xml').documentElement
const ok = '<status><StatusID>1</StatusID><StatusDescription>OK</StatusDescription></status>'

describe('live ASMX parsers', () => {
  it('converts the service date format without a time zone shift', () => {
    expect(parseServiceDateTime('12/21/2026 12:30:00 PM')).toBe('2026-12-21T12:30:00')
    expect(parseServiceDateTime('12/21/2026 12:05:00 AM')).toBe('2026-12-21T00:05:00')
    expect(parseServiceDateTime('1/5/2027 11:45:00 PM')).toBe('2027-01-05T23:45:00')
    expect(parseServiceDateTime('garbage')).toBeNull()
  })

  it('applies the legacy language rule', () => {
    expect(languageFromTitle('FILM [ARABIC]')).toBe('ARABIC')
    expect(languageFromTitle('FILM')).toBe('English')
  })

  it('upgrades poster URLs to https', () => {
    expect(secureUrl('http://www.skycinemaskw.com/a.jpg')).toBe('https://www.skycinemaskw.com/a.jpg')
  })

  it('reads show dates and ignores a failed status', () => {
    const dates = root(`<DateList>${ok}<SessionDateList><SessiondateApp><PassingDate>20261221000000</PassingDate></SessiondateApp></SessionDateList></DateList>`)
    expect(parseShowDates(dates)).toEqual(['2026-12-21'])
    expect(parseShowDates(root('<DateList><status><StatusID>0</StatusID></status></DateList>'))).toEqual([])
  })

  it('reads films and their sessions, leaving unknown fields empty', () => {
    const films = parseShowtimesByDate(
      root(`<MovieitemList>${ok}<Movieitems><Movieitem>
        <Film_strCode>9</Film_strCode><Film_strTitle>X [ARABIC]</Film_strTitle><Movie_strRating>PG12</Movie_strRating>
        <Film_intDuration>151</Film_intDuration><Film_strURLforGraphic>http://h/p.jpg</Film_strURLforGraphic>
        <movieshowtimes><MovieShowTime><Session_strID>5</Session_strID><Movie_strName>ignored</Movie_strName>
        <Session_dtmDate_Time>12/21/2026 1:00:00 PM</Session_dtmDate_Time><Session_decSeats_Available>102</Session_decSeats_Available>
        </MovieShowTime></movieshowtimes></Movieitem></Movieitems></MovieitemList>`),
    )
    expect(films).toHaveLength(1)
    expect(films[0]?.movie).toMatchObject({ id: '9', language: 'ARABIC', runTimeMinutes: 151, posterUrl: 'https://h/p.jpg', trailerId: null })
    expect(films[0]?.sessions[0]).toEqual({ sessionId: '5', startsAt: '2026-12-21T13:00:00', screen: null, experience: null, seatsAvailable: 102 })
  })

  it('reads coming-soon details including the trailer id', () => {
    const [film] = parseComingSoon(
      root(`<MovieInfoList><MovieInfoItem><MovieInfo><Film_strCode>3</Film_strCode><Film_strTitle>T</Film_strTitle>
        <Film_strURLforTrailer>https://www.youtube.com/watch?v=oT7Z4Z0FPKk</Film_strURLforTrailer>
        <Film_dtmOpeningDate>12/24/2026 12:00:00 AM</Film_dtmOpeningDate><Actors>A One,  B Two.</Actors><Director>C  Three.</Director>
        <Film_strDescriptionLong>Story</Film_strDescriptionLong></MovieInfo></MovieInfoItem>${ok}</MovieInfoList>`),
    )
    expect(film).toMatchObject({ synopsis: 'Story', cast: ['A One', 'B Two'], directors: ['C Three'], status: 'coming-soon' })
    expect(film?.movie).toMatchObject({ trailerId: 'oT7Z4Z0FPKk', openingDate: '2026-12-24' })
  })

  it('surfaces the service explanation when a session has no categories', () => {
    expect(() => parseCategories(root('<ListCategory><status><StatusID>0</StatusID><StatusDescription>Sorry</StatusDescription></status></ListCategory>'))).toThrow('No ticket categories are available')
  })

  it('reads the price group of each session and maps only the verified codes to an experience', () => {
    const groups = parseSessionGroups(
      root(
        '<SessiondateTimeList><SessionDateTimeList>' +
          '<SessiondateTimeApp><Session_strID>113264</Session_strID><Price_strGroup_Code>0004</Price_strGroup_Code></SessiondateTimeApp>' +
          '<SessiondateTimeApp><Session_strID>113269</Session_strID><Price_strGroup_Code>0002</Price_strGroup_Code></SessiondateTimeApp>' +
          '</SessionDateTimeList></SessiondateTimeList>',
      ),
    )
    expect(experienceFromPriceGroup(groups.get('113264') ?? null)).toBe('VIP')
    expect(experienceFromPriceGroup(groups.get('113269') ?? null)).toBe('STANDARD')
    expect(experienceFromPriceGroup('0007')).toBe('STANDARD')
    expect(experienceFromPriceGroup('0009')).toBeNull()
    expect(experienceFromPriceGroup(null)).toBeNull()
  })
})
