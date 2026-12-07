package dev.codingschool.mcide.actions.plot;

import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.tasks.Task;
import java.time.Clock;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

/**
 * {@code plot.assign}: the API tells the plugin which plot a user and their player own, and the
 * plugin remembers it in the plot registry of Core ({@link Plots}).
 *
 * <p>It is the API's own request, sent without an owner. It does not move the player: that is up to
 * the {@code /plot} commands. Runs in the main thread; repeating the same assignment changes
 * nothing and is not written to the audit log again.
 */
public final class PlotAssignAction implements Action {
    private final Plots plots;
    private final AuditLog audit;
    private final Clock clock;

    /**
     * @param plots the plot registry of Core
     * @param audit the audit log that records a new assignment
     * @param clock the time of the audit record
     */
    public PlotAssignAction(Plots plots, AuditLog audit, Clock clock) {
        this.plots = plots;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public Task start(Call call) throws ActionException {
        if (!Request.API_OWNER.equals(call.owner())) {
            throw new ActionException(ErrorCode.BAD_REQUEST,
                    "plot.assign is the API's own request: send it without an owner");
        }
        Args args = call.args();
        String owner = args.getString("owner");
        UUID uuid;
        try {
            uuid = UUID.fromString(args.getString("uuid"));
        } catch (IllegalArgumentException e) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'uuid' must be a UUID");
        }
        PlotCell cell = new PlotCell(args.getString("world"), args.getInt("gx"), args.getInt("gz"));
        if (plots.isSpawn(cell)) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "The spawn cell is nobody's plot");
        }

        return Task.instant(() -> {
            boolean known = plots.ofOwner(owner).equals(Optional.of(cell))
                    && plots.ofPlayer(uuid).equals(Optional.of(cell));
            plots.assign(owner, uuid, cell);
            Player online = Bukkit.getPlayer(uuid);
            if (!known) {
                audit.record(new AuditEntry(clock.instant(), McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.assign",
                        new AuditEntry.Party(uuid.toString(), online != null ? online.getName() : uuid.toString()),
                        Map.of("owner", owner, "world", cell.world(),
                                "gx", String.valueOf(cell.gx()), "gz", String.valueOf(cell.gz()))));
            }
            return new JsonObject();
        });
    }
}
