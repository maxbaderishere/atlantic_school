package dev.codingschool.classroom.lesson;

import org.bukkit.event.Event;
import org.bukkit.event.HandlerList;

/** Fired on the server thread after a live lesson's rules have been removed. */
public final class LessonEndEvent extends Event {
    private static final HandlerList HANDLERS = new HandlerList();
    private final long lessonId;

    public LessonEndEvent(long lessonId) {
        this.lessonId = lessonId;
    }

    public long lessonId() {
        return lessonId;
    }

    @Override
    public HandlerList getHandlers() {
        return HANDLERS;
    }

    public static HandlerList getHandlerList() {
        return HANDLERS;
    }
}
