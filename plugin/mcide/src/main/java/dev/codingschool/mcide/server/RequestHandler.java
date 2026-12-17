package dev.codingschool.mcide.server;

import com.google.gson.JsonObject;
import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.mcide.McIdeAudit;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.marks.BlockMarkers;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import dev.codingschool.mcide.protocol.Responses;
import dev.codingschool.mcide.tasks.Job;
import dev.codingschool.mcide.tasks.TaskScheduler;
import dev.codingschool.mcide.workspace.Workspaces;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.function.Predicate;
import java.util.logging.Logger;

/**
 * Turns messages from the API into jobs: the interpreter of the protocol.
 *
 * <p>Runs on the socket threads. It checks the token, finds the action and puts a {@link Job} into
 * the owner's queue; the workspace is the request's {@code plot};
 * the scheduler starts the action on the main thread and the job's completion
 * sends the response. A request on behalf of a player runs only while they are in the game:
 * otherwise it fails with {@code player_not_found}. No Bukkit calls here, so it is tested without a server.
 *
 * <p>Connections of the API go to the audit log: {@code api.connect} for a right token,
 * {@code api.auth_failed} for a wrong one, with the address in the details.
 */
public final class RequestHandler {
    private static final String AUTH_ACTION = "auth";

    private final byte[] token;
    private final ActionRegistry actions;
    private final TaskScheduler scheduler;
    private final Workspaces workspaces;
    private final BlockMarkers markers;
    private final Predicate<String> online;
    private final AuditLog audit;
    private final Consumer<Session> onAuthenticated;
    private final Clock clock;
    private final Logger log;

    /**
     * Creates the handler.
     *
     * @param online          whether the player with this exact name is in the game; asked on the
     *                        main thread when a request starts
     * @param onAuthenticated called on the socket thread after a right token, for example to tell
     *                        the API who is already in the game
     */
    public RequestHandler(String token, ActionRegistry actions, TaskScheduler scheduler,
                          Workspaces workspaces, BlockMarkers markers,
                          Predicate<String> online, AuditLog audit,
                          Consumer<Session> onAuthenticated, Clock clock, Logger log) {
        this.token = token.getBytes(StandardCharsets.UTF_8);
        this.actions = actions;
        this.scheduler = scheduler;
        this.workspaces = workspaces;
        this.markers = markers;
        this.online = online;
        this.audit = audit;
        this.onAuthenticated = onAuthenticated;
        this.clock = clock;
        this.log = log;
    }

    public void handle(Session session, String raw) {
        Request request;
        try {
            request = Request.parse(raw);
        } catch (Request.Malformed e) {
            session.send(Responses.error(e.id(), ErrorCode.BAD_REQUEST, e.getMessage()));
            return;
        }

        if (request.action().equals(AUTH_ACTION)) {
            authenticate(session, request);
            return;
        }
        if (!session.authenticated()) {
            session.send(Responses.error(request.id(), ErrorCode.UNAUTHORIZED, "Send the auth action first"));
            return;
        }

        Optional<Action> action = actions.find(request.action());
        if (action.isEmpty()) {
            session.send(Responses.error(request.id(), ErrorCode.UNKNOWN_ACTION,
                    "Unknown action '" + request.action() + "'"));
            return;
        }

        Job job = new Job(
                action.get().queue(request.owner()),
                () -> {
                    requireOnline(request.player());
                    return action.get().start(new Call(new Args(request.args()), request.owner(),
                            workspaces.forRequest(request.plot(), request.player()),
                            markers.forPlayer(request.player())));
                },
                new Job.Completion() {
                    @Override
                    public void succeeded(JsonObject data) {
                        session.send(Responses.ok(request.id(), data));
                    }

                    @Override
                    public void failed(ErrorCode code, String message) {
                        session.send(Responses.error(request.id(), code, message));
                    }
                });
        if (!scheduler.submit(job)) {
            session.send(Responses.error(request.id(), ErrorCode.QUEUE_FULL,
                    "Too many commands at once: wait for the previous ones"));
        }
    }

    /** Requests of the API itself have no player and always pass. */
    private void requireOnline(String player) throws ActionException {
        if (player != null && !online.test(player)) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + player + "' is not online");
        }
    }

    private void authenticate(Session session, Request request) {
        String given;
        try {
            given = new Args(request.args()).getString("token");
        } catch (ActionException e) {
            given = "";
        }
        // Constant-time comparison, so the token cannot be guessed from response times
        if (MessageDigest.isEqual(token, given.getBytes(StandardCharsets.UTF_8))) {
            session.authenticate();
            recordConnection("api.connect", session);
            session.send(Responses.ok(request.id(), new JsonObject()));
            onAuthenticated.accept(session);
        } else {
            log.warning("API connection from " + session.remote() + " sent a wrong token");
            recordConnection("api.auth_failed", session);
            session.send(Responses.error(request.id(), ErrorCode.UNAUTHORIZED, "Wrong token"));
            session.reject("Wrong token");
        }
    }

    private void recordConnection(String action, Session session) {
        audit.record(new AuditEntry(clock.instant(), McIdeAudit.SOURCE, AuditEntry.Party.API, action, null,
                Map.of("address", session.remote())));
    }
}
