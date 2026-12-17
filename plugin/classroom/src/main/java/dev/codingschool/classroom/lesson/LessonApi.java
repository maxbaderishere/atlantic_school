package dev.codingschool.classroom.lesson;

import com.google.gson.Gson;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/** The private schedule endpoints. Network I/O stays off the server thread. Not final: tests answer in its place. */
class LessonApi {
    record Slot(long id, Instant endsAt, Map<String, String> students) {}

    private record SlotResponse(long id, String ends_at, Map<String, String> students) {}

    static final class Rejected extends RuntimeException {
        final int status;

        Rejected(int status) {
            super("Classroom API returned HTTP " + status);
            this.status = status;
        }
    }

    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final Gson JSON = new Gson();
    private final String url;
    private final String token;
    // HTTP/1.1: the default client asks every plain-HTTP server to upgrade to HTTP/2, which uvicorn does not speak
    private final HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1).connectTimeout(TIMEOUT).build();

    LessonApi(String url, String token) {
        this.url = url.replaceFirst("/+$", "");
        this.token = token;
    }

    /** The API named by the server's environment; by default the one running on this machine. */
    static LessonApi fromEnvironment() {
        return new LessonApi(System.getenv().getOrDefault("CLASSROOM_API_URL", "http://localhost:8000"),
                System.getenv().getOrDefault("PLUGIN_TOKEN", ""));
    }

    CompletableFuture<Slot> start(String nick) {
        return post("/start", nick).thenApply(body -> {
            SlotResponse slot = JSON.fromJson(body, SlotResponse.class);
            Map<String, String> students = new HashMap<>();
            slot.students().forEach((name, owner) -> students.put(name.toLowerCase(Locale.ROOT), owner));
            return new Slot(slot.id(), Instant.parse(slot.ends_at()), Map.copyOf(students));
        });
    }

    CompletableFuture<String> end(long lessonId, String nick) {
        return post("/" + lessonId + "/end", nick);
    }

    private CompletableFuture<String> post(String path, String nick) {
        try {
            if (token.isBlank()) {
                throw new IllegalStateException("PLUGIN_TOKEN is missing");
            }
            var request = HttpRequest.newBuilder(URI.create(url + "/internal/classroom/lessons" + path))
                    .timeout(TIMEOUT)
                    .header("Content-Type", "application/json")
                    .header("X-Classroom-Token", token)
                    .POST(HttpRequest.BodyPublishers.ofString(JSON.toJson(Map.of("nick", nick))))
                    .build();
            return client.sendAsync(request, HttpResponse.BodyHandlers.ofString()).thenApply(response -> {
                if (response.statusCode() >= 400) {
                    throw new Rejected(response.statusCode());
                }
                return response.body();
            });
        } catch (RuntimeException failure) {
            return CompletableFuture.failedFuture(failure);
        }
    }
}
