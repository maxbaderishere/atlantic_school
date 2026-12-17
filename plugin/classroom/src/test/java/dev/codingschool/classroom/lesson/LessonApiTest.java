package dev.codingschool.classroom.lesson;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.CompletionException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The requests the plugin sends to the school, against a real HTTP server on this machine. */
class LessonApiTest {
    private HttpServer school;
    private LessonApi api;
    private volatile int status = 200;
    private volatile String answer = "";
    private volatile String path;
    private volatile String token;
    private volatile String upgrade;
    private volatile String body;

    @BeforeEach
    void setUp() throws Exception {
        school = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        school.createContext("/", exchange -> {
            path = exchange.getRequestMethod() + " " + exchange.getRequestURI();
            token = exchange.getRequestHeaders().getFirst("X-Classroom-Token");
            upgrade = exchange.getRequestHeaders().getFirst("Upgrade");
            body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        school.start();
        api = new LessonApi("http://" + school.getAddress().getAddress().getHostAddress() + ":"
                + school.getAddress().getPort() + "/", "secret");
    }

    @AfterEach
    void tearDown() {
        school.stop(0);
    }

    @Test
    void startSendsTheNickAndReadsTheLesson() {
        answer = "{\"id\":7,\"ends_at\":\"2026-12-17T15:00:00Z\",\"students\":{\"Steve\":\"owner-1\"}}";

        LessonApi.Slot slot = api.start("Anna").join();

        assertEquals(new LessonApi.Slot(7, Instant.parse("2026-12-17T15:00:00Z"), Map.of("steve", "owner-1")), slot);
        assertEquals("POST /internal/classroom/lessons/start", path);
        assertEquals("secret", token);
        assertEquals("{\"nick\":\"Anna\"}", body);
        assertNull(upgrade, "uvicorn does not speak HTTP/2");
    }

    @Test
    void endNamesTheLesson() {
        status = 204;

        api.end(7, "Anna").join();

        assertEquals("POST /internal/classroom/lessons/7/end", path);
        assertEquals("{\"nick\":\"Anna\"}", body);
    }

    @Test
    void aRefusalCarriesItsStatus() {
        status = 404;
        answer = "{}";

        var failure = assertThrows(CompletionException.class, () -> api.start("Anna").join());

        assertEquals(404, assertInstanceOf(LessonApi.Rejected.class, failure.getCause()).status);
    }
}
