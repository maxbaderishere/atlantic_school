// McIde: runs the students' code commands in the world. Packs the shared api into its jar.
plugins {
    id("com.gradleup.shadow")
}

dependencies {
    "implementation"(project(":api"))
    "implementation"("org.java-websocket:Java-WebSocket:1.6.0")
}

tasks {
    named<com.github.jengelman.gradle.plugins.shadow.tasks.ShadowJar>("shadowJar") {
        archiveBaseName.set("mc-ide")
        archiveClassifier.set("")
        @Suppress("UNCHECKED_CAST")
        destinationDirectory.set(rootProject.extra["pluginJars"] as Provider<Directory>)
        // Own copy of the library, so it cannot clash with another plugin's. The api is not
        // relocated: other plugins see its classes through McIde
        relocate("org.java_websocket", "dev.codingschool.mcide.libs.websocket")
        // Paper already ships SLF4J
        dependencies { exclude(dependency("org.slf4j:.*")) }
    }

    // Only the shaded jar: the server would load a second copy of the plugin otherwise
    named<Jar>("jar") { enabled = false }

    named("build") { dependsOn("shadowJar") }
}
