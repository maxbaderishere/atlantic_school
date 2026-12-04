// Classroom: the school's rules in the game (/build, later lessons). Needs McIde on the server:
// the shared api comes from McIde's jar, so it is not packed here.
dependencies {
    "compileOnly"(project(":api"))
    "testImplementation"(project(":api"))
}

tasks.named<Jar>("jar") {
    archiveBaseName.set("classroom")
    @Suppress("UNCHECKED_CAST")
    destinationDirectory.set(rootProject.extra["pluginJars"] as Provider<Directory>)
}
