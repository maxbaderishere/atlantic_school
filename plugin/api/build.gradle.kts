// What the school's plugins share: service interfaces, the audit log, small helpers.
// Not a plugin of its own: Core packs it into its jar, and the plugins that depend on Core
// load these classes from there.
plugins {
    `java-library`
}
