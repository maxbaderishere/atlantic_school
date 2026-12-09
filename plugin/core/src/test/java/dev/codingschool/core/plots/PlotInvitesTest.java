package dev.codingschool.core.plots;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PlotInvitesTest {

    private final UUID host = new UUID(0, 1);
    private final UUID guest = new UUID(0, 2);

    /** A clock moved by hand. */
    private static final class TestClock extends Clock {
        Instant now = Instant.parse("2026-12-08T10:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @Test
    void anInvitationIsTakenOnce() {
        PlotInvites invites = new PlotInvites(new TestClock());
        invites.invite(host, guest);

        assertEquals(List.of(host), invites.hostsInviting(guest));
        assertTrue(invites.take(host, guest));
        assertFalse(invites.take(host, guest));
        assertFalse(invites.take(guest, host));
    }

    @Test
    void anInvitationExpiresAfterAMinute() {
        TestClock clock = new TestClock();
        PlotInvites invites = new PlotInvites(clock);
        invites.invite(host, guest);

        clock.now = clock.now.plus(PlotInvites.TTL).minus(Duration.ofSeconds(1));
        assertEquals(List.of(host), invites.hostsInviting(guest));
        clock.now = clock.now.plus(Duration.ofSeconds(1));
        assertEquals(List.of(), invites.hostsInviting(guest));
        assertFalse(invites.take(host, guest));
    }

    @Test
    void invitingAgainStartsTheTimeAgain() {
        TestClock clock = new TestClock();
        PlotInvites invites = new PlotInvites(clock);
        invites.invite(host, guest);
        clock.now = clock.now.plus(Duration.ofSeconds(50));
        invites.invite(host, guest);
        clock.now = clock.now.plus(Duration.ofSeconds(50));

        assertTrue(invites.take(host, guest));
    }
}
