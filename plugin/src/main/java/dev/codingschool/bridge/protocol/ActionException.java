package dev.codingschool.bridge.protocol;

/** A request that cannot be carried out; becomes an error response with {@link #code()}. */
public final class ActionException extends Exception {
    private final ErrorCode code;

    public ActionException(ErrorCode code, String message) {
        super(message);
        this.code = code;
    }

    public ErrorCode code() {
        return code;
    }
}
