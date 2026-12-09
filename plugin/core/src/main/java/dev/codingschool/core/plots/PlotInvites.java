package dev.codingschool.core.plots;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Invitations into a plot's union ({@code /plot union}) that wait for an answer. They live only in
 * memory for {@link #TTL}: a restart forgets them, and the owner simply invites again. Main thread only.
 */
public final class PlotInvites {

    /** How long an invitation waits for an answer. */
    public static final Duration TTL = Duration.ofSeconds(60);

    private record Key(UUID host, UUID guest) {
    }

    private final Clock clock;
    private final Map<Key, Instant> expiry = new HashMap<>();

    /** @param clock the time invitations expire by */
    public PlotInvites(Clock clock) {
        this.clock = clock;
    }

    /** Invites the guest into the union of the host's plot; a repeated invitation starts its time again. */
    public void invite(UUID host, UUID guest) {
        expiry.put(new Key(host, guest), clock.instant().plus(TTL));
    }

    /**
     * Takes the host's invitation to the guest away.
     *
     * @return whether it was there and had not expired
     */
    public boolean take(UUID host, UUID guest) {
        Instant until = expiry.remove(new Key(host, guest));
        return until != null && clock.instant().isBefore(until);
    }

    /** The hosts whose invitations are waiting for the guest's answer. */
    public List<UUID> hostsInviting(UUID guest) {
        Instant now = clock.instant();
        expiry.values().removeIf(until -> !now.isBefore(until));
        List<UUID> hosts = new ArrayList<>();
        for (Key key : expiry.keySet()) {
            if (key.guest().equals(guest)) {
                hosts.add(key.host());
            }
        }
        return hosts;
    }
}
