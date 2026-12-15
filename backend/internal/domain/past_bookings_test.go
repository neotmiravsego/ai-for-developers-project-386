package domain_test

import (
	"encoding/base64"
	"errors"
	"testing"
	"time"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/domain"
)

func TestBookingCursorUsesCanonicalUTCKey(t *testing.T) {
	start := time.Date(2026, 12, 14, 13, 0, 0, 0, time.FixedZone("owner", 3*3600))
	const token = "MjAyNi0xMi0xNFQxMDowMDowMFp8Yi0y"
	key := domain.BookingCursor{Start: start, ID: "b-2"}
	if got := key.Encode(); got != token {
		t.Fatalf("encoded cursor = %q, want %q", got, token)
	}
	got, err := domain.DecodeBookingCursor(token)
	if err != nil || got.ID != "b-2" || !got.Start.Equal(start) || got.Start.Location() != time.UTC {
		t.Fatalf("decoded cursor = %+v, %v", got, err)
	}
}

func TestDecodeBookingCursorRejectsMalformedKeys(t *testing.T) {
	for _, value := range []string{"", "!", "YQ==", "MjAyNi0xMi0xNFQxMDowMDowMFp8\nYi0y", "YR"} {
		if _, err := domain.DecodeBookingCursor(value); !errors.Is(err, domain.ErrInvalidBookingCursor) {
			t.Errorf("cursor %q: %v", value, err)
		}
	}
	for _, payload := range []string{
		"2026-12-14T10:00:00Z", "2026-12-14T10:00:00Z|", "2026-12-14T10:00:00Z| ", "2026-12-14T10:00:00Z|id|extra",
		"2026-02-31T10:00:00Z|id", "2026-12-14T10:00:00.1Z|id", "2026-12-14T10:00:00+00:00|id",
	} {
		value := base64.RawURLEncoding.EncodeToString([]byte(payload))
		if _, err := domain.DecodeBookingCursor(value); !errors.Is(err, domain.ErrInvalidBookingCursor) {
			t.Errorf("cursor payload %q: %v", payload, err)
		}
	}
}

func TestBookingIsPastAtItsEnd(t *testing.T) {
	now := time.Date(2026, 12, 14, 10, 0, 0, 0, time.UTC)
	for _, tc := range []struct {
		endOffset time.Duration
		past      bool
	}{
		{-time.Nanosecond, true},
		{0, true},
		{time.Nanosecond, false},
	} {
		booking := domain.Booking{Start: now.Add(-time.Hour), End: now.Add(tc.endOffset)}
		if got := booking.IsPast(now); got != tc.past {
			t.Errorf("end offset %s: IsPast = %v, want %v", tc.endOffset, got, tc.past)
		}
	}
}
