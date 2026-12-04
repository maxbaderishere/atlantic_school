// What the school's plugins share: service interfaces, the audit log, small helpers.
// Not a plugin of its own: McIde packs it into its jar, and the plugins that depend on McIde
// load these classes from there.
plugins {
    `java-library`
}
