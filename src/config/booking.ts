/**
 * The most seats one booking can hold. The ticket quantity is never asked for up front: it is the number of seats the visitor picks,
 * from 1 up to this limit.
 */
export const maxSeats = 10


/**
 * A showtime is "Late Night" when it starts from midnight up to (not including) this hour, Kuwait local time.
 * Showtimes after midnight still belong to the previous business day, so the hour is read from the start time itself.
 * The client has not given a different rule; change this one number if they do.
 */
export const lateNightBeforeHour = 6
