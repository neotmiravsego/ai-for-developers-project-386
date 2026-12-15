package domain

import (
	"encoding/base64"
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// ErrInvalidBookingCursor means a continuation token is not a valid booking key.
var ErrInvalidBookingCursor = errors.New("invalid booking cursor")

// BookingCursor is the exclusive sort key for the next page of past bookings.
type BookingCursor struct {
	Start time.Time
	ID    string
}

// IsPast reports whether the booking has ended at the given instant.
func (b Booking) IsPast(now time.Time) bool {
	return !b.End.After(now)
}

// Encode serializes the key as an opaque, unpadded base64url token.
func (c BookingCursor) Encode() string {
	return base64.RawURLEncoding.EncodeToString([]byte(c.Start.UTC().Format(time.RFC3339) + "|" + c.ID))
}

// DecodeBookingCursor validates the wire format without requiring the key to exist.
func DecodeBookingCursor(token string) (BookingCursor, error) {
	data, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil || base64.RawURLEncoding.EncodeToString(data) != token {
		return BookingCursor{}, ErrInvalidBookingCursor
	}
	stamp, id, found := strings.Cut(string(data), "|")
	if !found || id == "" || !utf8.ValidString(id) || strings.ContainsRune(id, '|') || strings.IndexFunc(id, unicode.IsSpace) >= 0 || strings.IndexFunc(id, unicode.IsControl) >= 0 {
		return BookingCursor{}, ErrInvalidBookingCursor
	}
	start, err := time.Parse(time.RFC3339, stamp)
	if err != nil || start.UTC().Format(time.RFC3339) != stamp {
		return BookingCursor{}, ErrInvalidBookingCursor
	}
	return BookingCursor{Start: start.UTC(), ID: id}, nil
}
