package dev.codingschool.mcide.config;

/** Environment variables by name; tests give their own instead of the process's. */
@FunctionalInterface
public interface Env {

    /** @return the variable's value, or null if it is not set */
    String get(String name);

    /** The environment of the server's process. */
    static Env system() {
        return System::getenv;
    }
}
